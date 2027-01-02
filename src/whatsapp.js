// Conexión a WhatsApp con Baileys.
//
// - Vinculación SOLO con código de 8 dígitos (nunca QR): el código sale
//   en la consola/logs de Render para copiarlo desde ahí.
// - El código sale para config.pairingNumber (env PAIRING_NUMBER,
//   default subbot); el owner es config.ownerNumber.
// - Responde a cualquiera solo en chats con bot on; en bot off
//   responde absolutamente solo al owner, que es el único que
//   puede prender/apagar (ver commands.js).

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestWaWebVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { config } from './config.js';
import { handleCommand } from './commands.js';
import { registrarContactoConocido } from './commands-canal.js';
import { envolverSockMensajesBot } from './mensajes-bot.js';
import { registrarContactoConNombre, registrarNombreContacto } from './nombres.js';
import { iniciarRecordatorios } from './commands-v3.js';
import { rmSync, readFileSync, writeFileSync, mkdirSync, existsSync, renameSync, cpSync } from 'node:fs';
import { join } from 'node:path';

let state = 'iniciando';
let currentSock = null;
let lastPairingCode = null;
let lastPairingCodeAt = 0;
let pairingBackoffUntil = 0;
let lastPairingError = null;
let pairingAttempts = 0;
// Backoff persistido en disco: un reinicio/deploy NO lo borra, así no
// se vuelve a pedir código en cadena tras un rate-overlimit.
const pairingStatePath = () => join(config.dataDir, 'pairing-state.json');
try { pairingBackoffUntil = JSON.parse(readFileSync(pairingStatePath(), 'utf8')).backoffUntil || 0; } catch {}
function setPairingBackoff(hours) {
  pairingBackoffUntil = Date.now() + hours * 60 * 60 * 1000;
  try { mkdirSync(config.dataDir, { recursive: true }); writeFileSync(pairingStatePath(), JSON.stringify({ backoffUntil: pairingBackoffUntil })); } catch {}
}
let sessionResetInfo = null;
let lastDisconnectInfo = null;
function backupAndWipeSession(label) {
  mkdirSync(config.dataDir, { recursive: true });
  let backup = null;
  if (existsSync(config.authDir)) {
    backup = join(config.dataDir, `session-backup-${label}`);
    try { renameSync(config.authDir, backup); }
    catch { cpSync(config.authDir, backup, { recursive: true }); rmSync(config.authDir, { recursive: true, force: true }); }
  }
  return Boolean(backup);
}
// Reseteo único de sesión: si RESET_SESSION_TOKEN trae un token nuevo,
// la sesión guardada se respalda en DATA_DIR y se borra UNA sola vez
// (queda un marcador con ese token). Sirve cuando la sesión local dice
// "registrado" pero WhatsApp ya la dio de baja y nunca se pide código.
function maybeResetSession() {
  const token = (process.env.RESET_SESSION_TOKEN || '').trim();
  if (!token) return;
  const marker = join(config.dataDir, `session-reset-${token}.done`);
  if (existsSync(marker)) return;
  try {
    const backup = backupAndWipeSession(token);
    writeFileSync(marker, new Date().toISOString());
    sessionResetInfo = { token, backup, at: new Date().toISOString() };
    console.log('🧹 Sesión vieja respaldada y borrada; arranque limpio para vincular.');
  } catch (e) {
    console.error('⚠️ No se pudo resetear la sesión:', e.message);
  }
}
export const getWhatsAppState = () => state;
export const getPairingDiagnostics = () => ({
  attempts: pairingAttempts,
  lastError: lastPairingError,
  backoffUntil: pairingBackoffUntil > Date.now() ? new Date(pairingBackoffUntil).toISOString() : null,
  sessionRegistered: Boolean(currentSock?.authState?.creds?.registered),
  sessionSuffix: (currentSock?.authState?.creds?.me?.id || '').split('@')[0].split(':')[0].replace(/\D/g, '').slice(-4) || null,
  sessionReset: sessionResetInfo,
  lastDisconnect: lastDisconnectInfo,
});
globalThis.__yutaPairingDiag = getPairingDiagnostics;
globalThis.__yutaPairing = (phone) => requestPairingCodeFor(phone);
globalThis.__yutaCodigo = () => (lastPairingCode && Date.now() - lastPairingCodeAt < 2*60*1000) ? lastPairingCode : null;

/**
 * Pide un código de vinculación para la página web. Solo acepta el
 * número de vinculación configurado (subbot), no terceros.
 */
export async function requestPairingCodeFor(phoneRaw) {
  const phone = String(phoneRaw || '').replace(/\D/g, '');
  if (!phone) throw new Error('Escribe tu número sin el +.');
  if (phone !== config.pairingNumber) {
    throw new Error('Solo acepta el número de vinculación configurado.');
  }
  if (state === 'conectado') throw new Error('El bot ya está vinculado a WhatsApp.');
  if (!currentSock) throw new Error('El bot todavía está arrancando, espera unos segundos.');
  if (config.pairingPaused) throw new Error('reintentando');
  if (Date.now() < pairingBackoffUntil) throw new Error('reintentando');
  // Código fresco ya generado: se devuelve el mismo.
  if (lastPairingCode && Date.now() - lastPairingCodeAt < 2 * 60 * 1000) {
    return { code: lastPairingCode, reused: true };
  }
  pairingAttempts += 1;
  try {
    const code = await Promise.race([
      currentSock.requestPairingCode(phone, config.pairingCode || undefined),
      new Promise((_, reject) => setTimeout(
        () => reject(new Error('WhatsApp tardó en responder. Toca Vincular de nuevo.')),
        25_000,
      )),
    ]);
    lastPairingCode = code;
    lastPairingCodeAt = Date.now();
    state = 'esperando código de vinculación';
    lastPairingCode = code; lastPairingCodeAt = Date.now();
    printPairingCode(code);
    return { code, reused: false };
  } catch (error) {
    lastPairingError = { message: error.message, status: error?.output?.statusCode || null, at: new Date().toISOString() };
    if (/rate-overlimit/i.test(error.message || '')) {
      setPairingBackoff(6);
      throw new Error('reintentando');
    }
    throw new Error(`WhatsApp rechazó el código: ${error.message}`);
  }
}

const processedIds = new Set();

function digitsOf(jid = '') {
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}


function printPairingCode(code) {
  const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
  console.log(`🔑 CÓDIGO DE VINCULACIÓN: ${formatted}`);
}

let reiniciando = false;
/** Reinicia la conexión sin perder la sesión vinculada. */
export async function reiniciarConexion() {
  if (reiniciando) return false;
  reiniciando = true;
  try {
    console.log('↻ Reload pedido: reiniciando conexión (sesión intacta)…');
    try { currentSock?.end(undefined); } catch {}
    await new Promise((r) => setTimeout(r, 2000));
    await startWhatsApp();
    return true;
  } finally {
    reiniciando = false;
  }
}
globalThis.__yutaReload = reiniciarConexion;

// Vigilante SOLO para una sesión ya vinculada que quedó muerta.
// Sin vincular NUNCA reinicia solo: cada reinicio pedía un código nuevo
// y eso mantenía vivo el rate-overlimit de WhatsApp sobre el número.
// La vinculación se intenta una vez por conexión, con Jonathan listo.
let ultimoReinicioWatchdog = 0;
setInterval(() => {
  const registrado = currentSock?.authState?.creds?.registered;
  if (!registrado || state === 'conectado' || reiniciando) return;
  if (Date.now() - ultimoReinicioWatchdog < 3 * 60_000) return;
  if (state === 'desconectado, reintentando') {
    ultimoReinicioWatchdog = Date.now();
    console.log('↻ Vigilante: reiniciando conexión vinculada muerta…');
    reiniciarConexion().catch((e) => console.error('[watchdog]', e));
  }
}, 60_000).unref?.();

export async function startWhatsApp() {
  maybeResetSession();
  const { state: authState, saveCreds } = await useMultiFileAuthState(config.authDir);
  const { version } = await fetchLatestWaWebVersion().catch(() => ({ version: undefined }));

  const sock = makeWASocket({
    version,
    auth: authState,
    logger: pino({ level: process.env.BAILEYS_LOG_LEVEL || 'warn' }),
    // autoConnect:false + sock.connect() es el patrón actual de Baileys
    // para vincular por código; el socket se reconecta solo (incluido el
    // cierre 515 que WhatsApp hace justo después de vincular).
    autoConnect: false,
    // OJO: la identidad del navegador importa. WhatsApp rechaza el código
    // (bad-request) con etiquetas no canónicas como "Chrome (Ubuntu)";
    // "Chrome (Mac OS)" es la que acepta.
    browser: Browsers.macOS('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
  });

  envolverSockMensajesBot(sock);
  currentSock = sock;
  let pairingRequested = false;
  let openedOnce = false;
  let registeredCloses = 0;
  const requestPairingCode = async () => {
    if (config.pairingPaused) { state = 'vinculación pausada'; return; }
    if (pairingRequested || sock.authState.creds.registered) return;
    if (Date.now() < pairingBackoffUntil) {
      // Backoff tras rate-overlimit: no se programa ningún reintento.
      // Se vuelve a intentar solo despausando con Jonathan listo.
      state = 'vinculación pausada';
      return;
    }
    pairingRequested = true;
    pairingAttempts += 1;
    try {
      console.log(`🔑 Pidiendo código de vinculación para el subbot …${config.pairingNumber.slice(-4)}…`);
      const code = await sock.requestPairingCode(
        config.pairingNumber,
        config.pairingCode || undefined,
      );
      state = 'esperando código de vinculación';
      lastPairingCode = code;
      lastPairingCodeAt = Date.now();
      printPairingCode(code);
    } catch (error) {
      // Un solo intento por conexión: pairingRequested queda en true.
      lastPairingError = { message: error.message, status: error?.output?.statusCode || null, at: new Date().toISOString() };
      if (/rate-overlimit/i.test(error.message || '')) {
        setPairingBackoff(6);
        state = 'vinculación pausada';
      }
      const status = error?.output?.statusCode;
      console.error(
        `⚠️ WhatsApp rechazó el código de vinculación${status ? ` (${status})` : ''}: ${error.message}`,
      );
      console.error('   Pausa larga: no se reintenta en cadena (rate-overlimit por número).');
    }
  };

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // El evento qr solo avisa que WhatsApp está listo para vincular:
    // ahí se pide el código de 8 dígitos. El QR nunca se muestra.
    // Pedirlo antes (al conectar) hace que WhatsApp lo rechace.
    if (qr) await requestPairingCode();

    if (connection === 'connecting') {
      state = sock.authState.creds.registered ? 'conectando' : (config.pairingPaused ? 'vinculación pausada' : 'esperando vinculación');
    }

    if (connection === 'open') {
      openedOnce = true;
      registeredCloses = 0;
      state = 'conectado';
      iniciarRecordatorios(sock);
      console.log(`✅ ${config.botName} conectado como +${digitsOf(sock.user?.id || config.pairingNumber)}`);
      console.log(`⌨️  Prefijo: ${config.prefix}  ·  Prueba escribiendo ${config.prefix}menu`);
    }

    if (connection === 'close') {
      if (reiniciando) return;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      // Nueva conexión = nuevo intento permitido, salvo que el último
      // rechazo haya sido rate-overlimit (ahí manda el backoff de 6 h).
      if (Date.now() >= pairingBackoffUntil) pairingRequested = false;
      state = loggedOut ? 'sesión cerrada' : (config.pairingPaused && !sock.authState.creds.registered ? 'vinculación pausada' : 'desconectado, reintentando');
      console.log(`🔌 Conexión cerrada (código ${statusCode ?? '—'}).`);
      lastDisconnectInfo = { status: statusCode ?? null, at: new Date().toISOString() };
      if (loggedOut) {
        // Desvinculado desde WhatsApp: respaldo + borrado automático y
        // arranque limpio para pedir un código nuevo.
        console.log('⚠️ La sesión fue cerrada desde WhatsApp. Respaldo y limpio');
        console.log('   la sesión para generar un código nuevo en 5 s…');
        try { backupAndWipeSession(`logout-${Date.now()}`); } catch {}
        setTimeout(() => { startWhatsApp().catch((e) => console.error(e)); }, 5000).unref?.();
        return;
      }
      // Sesión "registrada" que nunca abre y se cierra en cadena = sesión
      // muerta (WhatsApp la dio de baja sin avisar loggedOut). Tras 3
      // cierres sin abrir (sin contar el 515 normal), respaldo + borrado
      // automático para poder vincular de nuevo. Sin esto, el bot cree
      // que ya está vinculado y jamás pide código.
      if (sock.authState.creds.registered && !openedOnce && statusCode !== 515) {
        registeredCloses += 1;
        if (registeredCloses >= 3) {
          console.log('🧹 Sesión registrada muerta: respaldo y borrado automático.');
          try { backupAndWipeSession(`stale-${Date.now()}`); } catch {}
          try { sock.end(undefined); } catch {}
          setTimeout(() => { startWhatsApp().catch((e) => console.error(e)); }, 3000).unref?.();
          return;
        }
      }
      // Con autoConnect:false Baileys reconecta solo; el 515 es el cierre
      // normal justo después de vincular con el código.
      console.log('↻ Baileys reconecta automáticamente…');
    }
  });

  // Contactos conocidos para la audiencia de Estados (subirvoz):
  // pares LID->PN de mensajes, contactos y chats que Baileys ve.
  const registrarContactoYNombre = (c) => {
    if (!c) return;
    registrarContactoConocido(c.id, c.lid || c.phoneNumber || '');
    registrarContactoConNombre(c);
  };
  sock.ev.on('contacts.upsert', (contactos) => {
    for (const c of contactos || []) registrarContactoYNombre(c);
  });
  sock.ev.on('contacts.update', (contactos) => {
    for (const c of contactos || []) registrarContactoYNombre(c);
  });
  sock.ev.on('chats.upsert', (chats) => {
    for (const c of chats || []) {
      registrarContactoConocido(c.id, c.lid || '');
      // En chats privados el nombre del chat puede ser el visible
      // del contacto; en grupos sería el asunto y no se guarda.
      if (!String(c.id || '').endsWith('@g.us')) {
        registrarNombreContacto([c.id, c.lid], c.name || c.notify || '');
      }
    }
  });
  sock.ev.on('group-participants.update', ({ participants }) => {
    for (const participante of participants || []) registrarContactoYNombre(participante);
  });
  sock.ev.on('messaging-history.set', ({ contacts, chats }) => {
    for (const c of contacts || []) registrarContactoYNombre(c);
    for (const c of chats || []) {
      registrarContactoConocido(c.id, c.lid || '');
      if (!String(c.id || '').endsWith('@g.us')) {
        registrarNombreContacto([c.id, c.lid], c.name || c.notify || '');
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) {
      try {
        registrarContactoConocido(message.key.participant, message.key.participantAlt || message.key.participantPn || '');
        registrarContactoConocido(message.key.remoteJid, message.key.remoteJidAlt || message.key.remoteJidPn || '');
        const jid = message.key.remoteJid || '';
        if (!message.message) continue;
        if (jid === 'status@broadcast' || jid.endsWith('@newsletter')) continue;
        if (processedIds.has(message.key.id)) continue;
        processedIds.add(message.key.id);
        // FIFO: borrar solo el más viejo (clear() dejaba pasar duplicados).
        if (processedIds.size > 500) processedIds.delete(processedIds.values().next().value);

        // El gate bot on/off (owner-only) + owner para pesados/admin
        // vive en handleCommand; acá pasan todos los mensajes.

        // Sin await: una descarga larga no debe frenar los demás
        // comandos (la cola de descargas ordena lo que haga falta).
        handleCommand(sock, message, getWhatsAppState)
          .catch((error) => console.error('Error procesando mensaje:', error));
      } catch (error) {
        console.error('Error procesando mensaje:', error);
      }
    }
  });

  // Respaldo: si el evento qr no llega en 12 s, un único intento.
  if (!sock.authState.creds.registered && !config.pairingPaused) {
    setTimeout(() => { requestPairingCode().catch(() => {}); }, 12_000).unref?.();
  }
  await sock.connect();
  return sock;
}
