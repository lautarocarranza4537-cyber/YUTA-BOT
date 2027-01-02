// Registro persistente y acotado de mensajes enviados por Cocardo.
//
// WhatsApp no siempre identifica al autor citado con el número
// telefónico: en grupos puede venir como @lid, en privado puede
// faltar participant y, como el bot corre en el número de Jonathan,
// el autor "owner" también puede ser un mensaje manual suyo. El
// stanzaId citado contra este registro es la señal confiable de
// "respondió a un mensaje del bot" y además evita loops cuando el
// propio envío vuelve por messages.upsert como fromMe.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

const archivo = join(config.dataDir, 'mensajes-bot.json');
const MAX_CHATS = 100;
const MAX_POR_CHAT = 200;
let estado = { chats: {} };
try {
  if (existsSync(archivo)) {
    const cargado = JSON.parse(readFileSync(archivo, 'utf8'));
    if (cargado?.chats && typeof cargado.chats === 'object') estado = cargado;
  }
} catch {}
for (const [jid, ids] of Object.entries(estado.chats)) {
  if (!Array.isArray(ids)) { delete estado.chats[jid]; continue; }
  estado.chats[jid] = [...new Set(ids.filter((id) => typeof id === 'string' && id))].slice(-MAX_POR_CHAT);
}

let guardarTimer = null;
export function guardarMensajesBotAhora() {
  if (guardarTimer) { clearTimeout(guardarTimer); guardarTimer = null; }
  try {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(`${archivo}.tmp`, JSON.stringify(estado));
    renameSync(`${archivo}.tmp`, archivo);
  } catch {}
}
function guardar() {
  if (guardarTimer) return;
  guardarTimer = setTimeout(guardarMensajesBotAhora, 800);
  guardarTimer.unref?.();
}

export function registrarMensajeBot(jid, id) {
  if (!jid || !id || typeof id !== 'string') return false;
  const ids = estado.chats[jid] || [];
  if (ids.includes(id)) return true;
  ids.push(id);
  // Mover el chat al final para podar primero los menos recientes.
  delete estado.chats[jid];
  estado.chats[jid] = ids.slice(-MAX_POR_CHAT);
  const jids = Object.keys(estado.chats);
  while (jids.length > MAX_CHATS) delete estado.chats[jids.shift()];
  guardar();
  return true;
}

export function esMensajeBot(jid, id) {
  return Boolean(jid && id && estado.chats[jid]?.includes(id));
}

const CONTENIDO_NO_MENSAJE = ['react', 'edit', 'delete'];
function esContenidoMensaje(contenido) {
  if (!contenido || typeof contenido !== 'object') return false;
  return !CONTENIDO_NO_MENSAJE.some((clave) => clave in contenido);
}

// Envuelve sendMessage/relayMessage una sola vez. Todos los módulos
// reciben el mismo sock, así quedan registrados textos, media,
// documentos, botones/listas y carruseles/álbumes por relay.
export function envolverSockMensajesBot(sock) {
  if (!sock || sock.__cocardoMensajesBot) return sock;
  const sendOriginal = sock.sendMessage?.bind(sock);
  if (sendOriginal) {
    sock.sendMessage = async (jid, contenido, opciones) => {
      const resultado = await sendOriginal(jid, contenido, opciones);
      if (esContenidoMensaje(contenido)) {
        registrarMensajeBot(jid, resultado?.key?.id || opciones?.messageId);
      }
      return resultado;
    };
  }
  const relayOriginal = sock.relayMessage?.bind(sock);
  if (relayOriginal) {
    sock.relayMessage = async (jid, mensaje, opciones) => {
      const resultado = await relayOriginal(jid, mensaje, opciones);
      registrarMensajeBot(jid, opciones?.messageId || resultado?.key?.id);
      return resultado;
    };
  }
  Object.defineProperty(sock, '__cocardoMensajesBot', { value: true });
  return sock;
}
