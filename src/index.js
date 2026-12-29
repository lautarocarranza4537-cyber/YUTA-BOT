process.on('uncaughtException', (e) => console.error('⚠️ Error no capturado:', e.message));
process.on('unhandledRejection', (e) => console.error('⚠️ Promesa rechazada:', e?.message || e));

// YUTA BOT — arranque.
// 1) API HTTP (Render necesita un puerto abierto y el /health).
// 2) Conexión a WhatsApp con código de vinculación de 8 dígitos.

import { config } from './config.js';
import { startApi } from './api.js';
import { startWhatsApp, getWhatsAppState } from './whatsapp.js';
import { iniciarBackupAutomatico } from './backup.js';

console.log(`🤖 ${config.botName} iniciando…`);
console.log(`📱 Número predeterminado: +${config.phoneNumber}`);
console.log(`⌨️  Prefijo de comandos: ${config.prefix}`);

iniciarBackupAutomatico();
await startApi({ getWhatsAppState });

if (config.disableWhatsApp) {
  console.log('ℹ️ WhatsApp desactivado (DISABLE_WHATSAPP=1), solo corre la API.');
} else {
  await startWhatsApp();
}

// Anti-sueño: Render free duerme el servicio sin tráfico; un ping
// propio cada 10 minutos lo mantiene despierto.
const externalUrl = process.env.RENDER_EXTERNAL_URL;
if (externalUrl) {
  setInterval(() => {
    fetch(`${externalUrl}/health`, { signal: AbortSignal.timeout(15_000) }).catch(() => {});
  }, 10 * 60 * 1000).unref?.();
}
