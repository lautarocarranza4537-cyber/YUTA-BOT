// Conexión a WhatsApp con Baileys.
//
// - Vinculación SOLO con código de 8 dígitos (nunca QR): el código sale
//   en la consola/logs de Render para copiarlo desde ahí.
// - El número viene predeterminado en config.js (PHONE_NUMBER en Render).
// - Solo responde al usuario vinculado: mensajes que no sean del propio
//   número (fromMe) se ignoran en silencio.

import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestWaWebVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { config } from './config.js';
import { handleCommand } from './commands.js';
import { iniciarRecordatorios } from './commands-v3.js';
import { rmSync } from 'node:fs';

let state = 'iniciando';
let currentSock = null;
let lastPairingCode = null;
let lastPairingCodeAt = 0;
let pairingBackoffUntil = 0;
export const getWhatsAppState = () => state;

/**
 * Pide un código de vinculación para la página web. Solo acepta el
 * número del owner: el bot es personal y no debe generar códigos
 * para terceros.
 */
export async function requestPairingCodeFor(phoneRaw) {
  const phone = String(phoneRaw || '').replace(/\D/g, '');
  if (!phone) throw new Error('Escribe tu número sin el +.');
  if (phone !== config.phoneNumber) {
    throw new Error('Este bot es personal: solo acepta el número del owner.');
  }
  if (state === 'conectado') throw new Error('El bot ya está vinculado a WhatsApp.');
  if (!currentSock) throw new Error('El bot todavía está arrancando, espera unos segundos.');
  // Código fresco ya generado: se devuelve el mismo.
  if (lastPairingCode && Date.now() - lastPairingCodeAt < 2 * 60 * 1000) {
    return { code: lastPairingCode, reused: true };
  }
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
    printPairingCode(code);
    return { code, reused: false };
  } catch (error) {
    if (/rate-overlimit/i.test(error.message || '')) {
      throw new Error('WhatsApp limitó los pedidos de código por un momento (rate-overlimit). Vuelve a tocar Vincular en unos segundos.');
    }
    throw new Error(`WhatsApp rechazó el código: ${error.message}`);
  }
}

const processedIds = new Set();

function digitsOf(jid = '') {
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}

function isOwnerMessage(message) {
  if (message.key.fromMe) return true;
  const sender = message.key.participant || message.key.remoteJid || '';
  return digitsOf(sender) === config.phoneNumber;
}

function printPairingCode(code) {
  const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
  console.log('');
  console.log('╔══════════════════════════════════════════════════╗');
  console.log(`║  🤖 ${config.botName} — VINCULACIÓN POR CÓDIGO`);
  console.log(`║  📱 Número predeterminado: +${config.phoneNumber}`);
  console.log('║');
  console.log(`║  🔑 CÓDIGO DE 8 DÍGITOS:  ${formatted}`);
  console.log(`║  (sin guion, para copiar: ${code})`);
  console.log('║');
  console.log('║  En tu WhatsApp:');
  console.log('║  Ajustes → Dispositivos vinculados →');
  console.log('║  Vincular un dispositivo →');
  console.log('║  "Vincular con el número de teléfono"');
  console.log('║  y escribe el código de arriba.');
  console.log('╚══════════════════════════════════════════════════╝');
  console.log('');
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

// Vigilante: si la conexión muere sin vincular (QR refs ended,
// rate-overlimit), reinicia el socket solo tras la pausa.
let ultimoReinicioWatchdog = 0;
setInterval(() => {
  const registrado = currentSock?.authState?.creds?.registered;
  if (registrado || state === 'conectado' || reiniciando) return;
  if (Date.now() < pairingBackoffUntil) return;
  if (Date.now() - ultimoReinicioWatchdog < 3 * 60_000) return;
  if (state === 'desconectado, reintentando' || state === 'esperando vinculación') {
    ultimoReinicioWatchdog = Date.now();
    console.log('↻ Vigilante: reiniciando conexión para pedir código…');
    reiniciarConexion().catch((e) => console.error('[watchdog]', e));
  }
}, 60_000).unref?.();

export async function startWhatsApp() {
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
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
  });

  currentSock = sock;
  let pairingRequested = false;
  const requestPairingCode = async () => {
    if (pairingRequested || sock.authState.creds.registered) return;
    if (Date.now() < pairingBackoffUntil) {
      // Sin esto, si el qr llega durante la pausa nadie vuelve a pedir
      // el código y el bot queda esperando para siempre.
      setTimeout(() => { requestPairingCode().catch(() => {}); },
        pairingBackoffUntil - Date.now() + 1000).unref?.();
      return;
    }
    pairingRequested = true;
    try {
      console.log(`🔑 Pidiendo código de vinculación para +${config.phoneNumber}…`);
      const code = await sock.requestPairingCode(
        config.phoneNumber,
        config.pairingCode || undefined,
      );
      state = 'esperando código de vinculación';
      lastPairingCode = code;
      lastPairingCodeAt = Date.now();
      printPairingCode(code);
    } catch (error) {
      pairingRequested = false;
      // Si WhatsApp limita, insistir cada 20s perpetúa el bloqueo:
      // pausa interna de 5 minutos solo tras un rechazo.
      if (/rate-overlimit/i.test(error.message || '')) {
        pairingBackoffUntil = Date.now() + 5 * 60 * 1000;
      }
      const status = error?.output?.statusCode;
      console.error(
        `⚠️ WhatsApp rechazó el código de vinculación${status ? ` (${status})` : ''}: ${error.message}`,
      );
      console.error('   Se reintenta cuando WhatsApp vuelva a ofrecer vinculación.');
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
      state = sock.authState.creds.registered ? 'conectando' : 'esperando vinculación';
    }

    if (connection === 'open') {
      state = 'conectado';
      iniciarRecordatorios(sock);
      console.log(`✅ ${config.botName} conectado como +${digitsOf(sock.user?.id || config.phoneNumber)}`);
      console.log(`⌨️  Prefijo: ${config.prefix}  ·  Prueba escribiendo ${config.prefix}menu`);
    }

    if (connection === 'close') {
      if (reiniciando) return;
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      // Permite pedir un código nuevo si la conexión se reinicia.
      pairingRequested = false;
      state = loggedOut ? 'sesión cerrada' : 'desconectado, reintentando';
      console.log(`🔌 Conexión cerrada (código ${statusCode ?? '—'}).`);
      if (loggedOut) {
        console.log('⚠️ La sesión fue cerrada desde WhatsApp. Limpio la sesión');
        console.log('   y genero un código de vinculación nuevo en 5 s…');
        try { rmSync(config.authDir, { recursive: true, force: true }); } catch {}
        setTimeout(() => { startWhatsApp().catch((e) => console.error(e)); }, 5000).unref?.();
        return;
      }
      // Con autoConnect:false Baileys reconecta solo; el 515 es el cierre
      // normal justo después de vincular con el código.
      console.log('↻ Baileys reconecta automáticamente…');
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    for (const message of messages) {
      try {
        const jid = message.key.remoteJid || '';
        if (!message.message) continue;
        if (jid === 'status@broadcast' || jid.endsWith('@newsletter')) continue;
        if (processedIds.has(message.key.id)) continue;
        processedIds.add(message.key.id);
        // FIFO: borrar solo el más viejo (clear() dejaba pasar duplicados).
        if (processedIds.size > 500) processedIds.delete(processedIds.values().next().value);

        // 🔒 Solo el usuario vinculado puede usar el bot.
        if (!isOwnerMessage(message)) continue;

        // Sin await: una descarga larga no debe frenar los demás
        // comandos (la cola de descargas ordena lo que haga falta).
        handleCommand(sock, message, getWhatsAppState)
          .catch((error) => console.error('Error procesando mensaje:', error));
      } catch (error) {
        console.error('Error procesando mensaje:', error);
      }
    }
  });

  await sock.connect();
  return sock;
}
