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
  fetchLatestBaileysVersion,
  Browsers,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { config } from './config.js';
import { handleCommand } from './commands.js';

let state = 'iniciando';
export const getWhatsAppState = () => state;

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

export async function startWhatsApp() {
  const { state: authState, saveCreds } = await useMultiFileAuthState(config.authDir);
  const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));

  const sock = makeWASocket({
    version,
    auth: authState,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false,
    browser: Browsers.ubuntu('Chrome'),
    markOnlineOnConnect: false,
    syncFullHistory: false,
    generateHighQualityLinkPreview: false,
  });

  let pairingRequested = false;
  const requestPairingCode = async () => {
    if (pairingRequested || sock.authState.creds.registered) return;
    pairingRequested = true;
    try {
      // Pequeña espera para que el socket termine de negociar.
      await new Promise((resolve) => setTimeout(resolve, 3000));
      const code = await sock.requestPairingCode(config.phoneNumber);
      state = 'esperando código de vinculación';
      printPairingCode(code);
    } catch (error) {
      pairingRequested = false;
      console.error('⚠️ No se pudo pedir el código de vinculación:', error.message);
      console.error('   Revisa que el número sea correcto y que no haya otra sesión abierta.');
    }
  };

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // Si WhatsApp ofrece QR, igual pedimos código: nunca se muestra el QR.
    if (qr) await requestPairingCode();

    if (connection === 'connecting') {
      state = 'conectando';
      if (!sock.authState.creds.registered) await requestPairingCode();
    }

    if (connection === 'open') {
      state = 'conectado';
      console.log(`✅ ${config.botName} conectado como +${digitsOf(sock.user?.id || config.phoneNumber)}`);
      console.log(`⌨️  Prefijo: ${config.prefix}  ·  Prueba escribiendo ${config.prefix}menu`);
    }

    if (connection === 'close') {
      const statusCode = lastDisconnect?.error?.output?.statusCode;
      const loggedOut = statusCode === DisconnectReason.loggedOut;
      state = loggedOut ? 'sesión cerrada' : 'desconectado, reintentando';
      console.log(`🔌 Conexión cerrada (código ${statusCode ?? '—'}).`);
      if (loggedOut) {
        console.log('⚠️ La sesión fue cerrada desde WhatsApp.');
        console.log(`   Borra la carpeta de sesión (${config.authDir}) y reinicia`);
        console.log('   para generar un código de vinculación nuevo.');
        return;
      }
      setTimeout(() => {
        startWhatsApp().catch((error) => console.error('Error al reconectar:', error));
      }, 5000);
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
        if (processedIds.size > 500) processedIds.clear();

        // 🔒 Solo el usuario vinculado puede usar el bot.
        if (!isOwnerMessage(message)) continue;

        await handleCommand(sock, message, getWhatsAppState);
      } catch (error) {
        console.error('Error procesando mensaje:', error);
      }
    }
  });

  return sock;
}
