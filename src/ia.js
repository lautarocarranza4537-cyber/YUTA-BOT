// IA de Cocardo v2: contexto real de WhatsApp (citado + historial
// reciente del chat), conocimiento del registro de comandos por
// recuperación por palabras clave, memoria explícita por usuario y
// capa de acciones seguras. Gratis: Groq/Gemini/Pollinations en serie
// con breaker; sin cuota, fallback local útil (comandos/citado/fecha).
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';
import { limpiarRespuestaIA } from './commands-v4.js';

const archivo = join(config.dataDir, 'ia-mega.json');
let estado = { chats: {}, usuarios: {}, vozChats: {}, resumenes: { chats: {}, usuarios: {} } };
try {
  if (existsSync(archivo)) estado = { ...estado, ...JSON.parse(readFileSync(archivo, 'utf8')) };
} catch {}
if (!estado.chats || typeof estado.chats !== 'object') estado.chats = {};
if (!estado.usuarios || typeof estado.usuarios !== 'object') estado.usuarios = {};
if (!estado.vozChats || typeof estado.vozChats !== 'object') estado.vozChats = {};
if (!estado.resumenes || typeof estado.resumenes !== 'object') estado.resumenes = { chats: {}, usuarios: {} };
estado.resumenes.chats ||= {}; estado.resumenes.usuarios ||= {};
let guardarTimer = null;
function guardar() {
  if (guardarTimer) return;
  guardarTimer = setTimeout(() => {
    guardarTimer = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      writeFileSync(`${archivo}.tmp`, JSON.stringify(estado));
      renameSync(`${archivo}.tmp`, archivo);
    } catch {}
  }, 1200);
  guardarTimer.unref?.();
}
const sinAcentos = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const recortar = (t, n) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, n);

// Historial reciente por chat: solo mensajes que el bot ya ve en
// chats ON (o del owner), acotado y persistido. Privacidad: el
// owner puede borrarlo con "ia reset" en ese chat.
const SENSIBLE = /contrase|password|clave|token|cookie|api.?key|tarjeta|cuenta bancaria|cbu|cvu/i;
// Privacidad del contexto: nunca números, JIDs ni claves al prompt
// ni a la memoria persistida. Se redacta antes de guardar/usar.
export function sanitizarContexto(texto) {
  return String(texto || '')
    .replace(/\b\d{7,}@(s\.whatsapp\.net|lid|g\.us|newsletter)\b/g, '[id]')
    .replace(/\b(?:bearer\s+)?[A-Za-z0-9_-]{28,}\b/g, '[clave]')
    .replace(/(?:\+?\d[\s().-]?){8,}\d/g, '[número]')
    .replace(/\s+/g, ' ').trim();
}
const horaArgentina = (cuando = Date.now()) => new Date(cuando)
  .toLocaleTimeString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', hour12: false });

// Memoria automática SOLO de hechos/preferencias explícitos en
// primera persona. Nada sensible, números ni inferencias.
const PATRONES_MEMORIA_AUTO = [
  /\bme gusta(?:n)?\s+([^.!?\n]{3,80})/i,
  /\bprefiero\s+([^.!?\n]{3,80})/i,
  /\bmi\s+(?:comida|musica|música|cancion|canción|anime|juego|color|equipo)\s+ favorit[oa]\s+es\s+([^.!?\n]{2,80})/i,
  /\bsoy\s+(?:de|fan de|hincha de)\s+([^.!?\n]{2,80})/i,
  /\bvivo en\s+([^.!?\n]{2,60})/i,
  /\bme llamo\s+([A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2,30})\b/i,
];
export function extraerMemoriaAutomatica(texto) {
  const limpio = sanitizarContexto(texto);
  if (!limpio || SENSIBLE.test(limpio)) return [];
  const datos = [];
  for (const patron of PATRONES_MEMORIA_AUTO) {
    const m = limpio.match(patron);
    if (m) datos.push(recortar(m[0].split(/\[(?:número|clave|id)\]/)[0].replace(/[,;]+\s*$/, ''), 120));
  }
  return [...new Set(datos)];
}
function actualizarResumenUsuario(id) {
  const datos = estado.usuarios[id]?.datos || [];
  if (datos.length) estado.resumenes.usuarios[id] = recortar(datos.slice(0, 8).join('; '), 500);
  else delete estado.resumenes.usuarios[id];
}
function actualizarResumenChat(jid) {
  const turnos = estado.chats[jid]?.turnos || [];
  if (turnos.length >= 6) {
    estado.resumenes.chats[jid] = recortar(turnos.slice(-8).join(' | '), 700);
  }
}
export function resumenUsuario(id) { return estado.resumenes.usuarios[id] || ''; }
export function resumenChat(jid) { return estado.resumenes.chats[jid] || ''; }

export function registrarMensajeChat(jid, nombre, texto, { propio = false, usuarioId = '', cuando = Date.now() } = {}) {
  const limpio = recortar(sanitizarContexto(texto), 240);
  if (!jid || !limpio || /^(bot (on|off)|\S?ia\b)/i.test(limpio)) return;
  const autor = propio ? 'Cocardo' : recortar(sanitizarContexto(nombre), 30) || 'Alguien';
  const chat = estado.chats[jid] || { turnos: [], actualizado: 0 };
  const linea = `[${horaArgentina(cuando)}] ${autor}: ${limpio}`;
  if (chat.turnos.at(-1) !== linea) chat.turnos.push(linea);
  chat.turnos = chat.turnos.slice(-30);
  chat.actualizado = Date.now();
  estado.chats[jid] = chat;
  const jids = Object.keys(estado.chats).sort((a, b) => estado.chats[a].actualizado - estado.chats[b].actualizado);
  while (jids.length > 100) { const viejo = jids.shift(); delete estado.chats[viejo]; delete estado.resumenes.chats[viejo]; }
  if (!propio && usuarioId) {
    const nuevos = extraerMemoriaAutomatica(limpio);
    if (nuevos.length) {
      const u = estado.usuarios[usuarioId] || { datos: [] };
      u.datos = [...new Set([...nuevos, ...u.datos])].slice(0, 20);
      estado.usuarios[usuarioId] = u;
      actualizarResumenUsuario(usuarioId);
    }
  }
  actualizarResumenChat(jid);
  guardar();
}
export function historialChat(jid, max = 20) {
  return (estado.chats[jid]?.turnos || []).slice(-max);
}
export function resetIaChat(jid) {
  delete estado.chats[jid];
  delete estado.resumenes.chats[jid];
  guardar();
}

// Modo voz por chat: lo prende/apaga solo el owner (gate en
// commands.js). Persistido junto al historial/memoria de la IA.
export function iaVozActiva(jid) { return Boolean(estado.vozChats[jid]); }
export function setIaVoz(jid, activa) {
  if (activa) estado.vozChats[jid] = true; else delete estado.vozChats[jid];
  guardar();
  return Boolean(activa);
}
// Texto hablable: sin markdown/emojis/links; si es largo, resumen
// de las primeras oraciones para la nota de voz (el texto completo
// va aparte cuando supera el tope).
export function textoParaVoz(texto, max = 600) {
  const limpio = String(texto || '')
    .replace(/https?:\/\/\S+/g, 'un enlace')
    .replace(/[*_`~>#]/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/\s+/g, ' ').trim();
  if (limpio.length <= max) return limpio;
  const oraciones = limpio.match(/[^.!?]+[.!?]?/g) || [limpio];
  let salida = '';
  for (const o of oraciones) {
    if ((salida + o).length > max - 40) break;
    salida += o;
  }
  return `${(salida || limpio.slice(0, max - 40)).trim()} Te dejo el resto por texto.`;
}

// Memoria explícita por usuario: solo lo que pide guardar con
// "ia recuerda ...". Nada sensible (claves/tokens/cookies).
export function memoriaUsuario(id) {
  return estado.usuarios[id]?.datos || [];
}
export function recordarDato(id, dato) {
  const limpio = recortar(dato, 160);
  if (!id || !limpio) return 'Decime qué querés que recuerde: *ia recuerda* que me gusta el lofi.';
  if (SENSIBLE.test(limpio)) return '🔒 Eso no lo guardo: nunca me pases claves, tokens ni cookies por el chat.';
  const u = estado.usuarios[id] || { datos: [] };
  if (!u.datos.includes(limpio)) u.datos = [limpio, ...u.datos].slice(0, 20);
  estado.usuarios[id] = u;
  actualizarResumenUsuario(id);
  guardar();
  return `🧠 Guardado: ${limpio}`;
}
export function olvidarDato(id, dato) {
  const u = estado.usuarios[id];
  if (!u?.datos?.length) return '🧠 No tengo nada guardado de vos.';
  if (!dato || /^(todo|toda|todos)$/i.test(dato.trim())) {
    delete estado.usuarios[id];
    delete estado.resumenes.usuarios[id];
    guardar();
    return '🧠 Borré toda tu memoria de la IA.';
  }
  const antes = u.datos.length;
  u.datos = u.datos.filter((d) => !sinAcentos(d).includes(sinAcentos(dato)));
  actualizarResumenUsuario(id);
  guardar();
  return u.datos.length < antes ? '🧠 Olvidado.' : '🧠 No encontré eso en tu memoria.';
}

// Mensaje citado: texto/caption/tipo/autor para que la IA "lea" lo
// que el usuario responde. Media: tipo, duración, nombre, miniatura.
function desenvolver(m) {
  return m?.ephemeralMessage?.message || m?.viewOnceMessage?.message
    || m?.viewOnceMessageV2?.message || m?.documentWithCaptionMessage?.message || m || {};
}
function contextoDeMensaje(m) {
  const d = desenvolver(m);
  return d.extendedTextMessage?.contextInfo || d.imageMessage?.contextInfo
    || d.videoMessage?.contextInfo || d.documentMessage?.contextInfo
    || d.audioMessage?.contextInfo || d.stickerMessage?.contextInfo
    || d.buttonsMessage?.contextInfo || d.templateMessage?.contextInfo
    || d.interactiveMessage?.contextInfo || d.listMessage?.contextInfo
    || d.contactMessage?.contextInfo || d.locationMessage?.contextInfo || {};
}
function describirMensaje(m) {
  const q = desenvolver(m);
  const media = q.imageMessage ? ['imagen', q.imageMessage]
    : q.videoMessage ? ['video', q.videoMessage]
      : q.audioMessage ? ['audio', q.audioMessage]
        : q.stickerMessage ? ['sticker', q.stickerMessage]
          : q.documentMessage ? ['documento', q.documentMessage] : null;
  return {
    texto: recortar(sanitizarContexto(q.conversation || q.extendedTextMessage?.text
      || media?.[1]?.caption || ''), 600),
    tipo: media ? media[0] : 'texto',
    segundos: Number(media?.[1]?.seconds?.toString?.() ?? media?.[1]?.seconds) || 0,
    nombreArchivo: recortar(sanitizarContexto(media?.[1]?.fileName || ''), 80),
    miniatura: media?.[1]?.jpegThumbnail || null,
    mimetype: media?.[1]?.mimetype || '',
  };
}
export function extraerCitado(message) {
  const ctx = contextoDeMensaje(message?.message);
  if (!ctx.quotedMessage) return null;
  const cadena = [];
  let actual = ctx;
  while (actual?.quotedMessage && cadena.length < 3) {
    const d = describirMensaje(actual.quotedMessage);
    cadena.push({
      texto: d.texto, tipo: d.tipo, id: actual.stanzaId || '',
      autor: actual.participant || '',
      autorAlt: actual.participantAlt || actual.participantPn || '',
    });
    actual = contextoDeMensaje(actual.quotedMessage);
  }
  const principal = describirMensaje(ctx.quotedMessage);
  return {
    ...principal,
    autor: ctx.participant || '',
    autorAlt: ctx.participantAlt || ctx.participantPn || '',
    id: ctx.stanzaId || '',
    cadena,
    reenviadoCanal: Boolean(ctx.forwardedNewsletterMessageInfo)
      || Boolean(contextoDeMensaje(ctx.quotedMessage)?.forwardedNewsletterMessageInfo),
  };
}

// Conocimiento de comandos: recuperación por palabras clave sobre el
// registro completo (1433+), sin meter todo en el prompt.
const SINONIMOS = {
  descargar: ['play', 'mp4', 'dl', 'tiktok', 'instagram', 'audio'],
  musica: ['play', 'audio', 'sp', 'sc', 'lyrics'],
  cancion: ['play', 'audio', 'sp', 'sc', 'lyrics', 'shazam'],
  video: ['mp4', 'dl', 'tiktok', 'instagram', 'pinvideo'],
  sticker: ['sticker', 'saud', 'ttsticker', 'brat', 'ttp'],
  foto: ['imagen', 'pin', 'hd', 'sinfondo', 'pfp'],
  imagen: ['imagen', 'pin', 'hd', 'imagina', 'reconocer'],
  clima: ['clima'], tiempo: ['clima', 'hora'], hora: ['hora'],
  canal: ['enviar', 'canal'], estado: ['subirvoz', 'botinfo'],
  voz: ['subirvoz', 'voz', 'transcribir', 'sendvoice'],
  juego: ['uno', 'tateti', 'trivia', 'ascensor', 'gd'],
  grupo: ['tagall', 'kick', 'promote', 'grupo', 'link'],
  letra: ['lyrics'], anime: ['anime', 'manga', 'hug', 'kiss'],
  menu: ['menu', 'lista', 'ayuda'], comandos: ['menu', 'lista', 'ayuda'],
};
export function buscarComandos(consulta, comandos, max = 8) {
  const q = sinAcentos(consulta);
  const palabras = q.split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  const puntaje = new Map();
  const sumar = (c, n) => puntaje.set(c, (puntaje.get(c) || 0) + n);
  for (const c of comandos) {
    const nombre = sinAcentos(c);
    if (q.includes(nombre) && nombre.length > 2) sumar(c, 10);
    for (const w of palabras) {
      if (nombre === w) sumar(c, 8);
      else if (nombre.startsWith(w) || w.startsWith(nombre)) sumar(c, 3);
    }
  }
  for (const w of palabras) for (const c of SINONIMOS[w] || []) if (comandos.includes(c)) sumar(c, 6);
  return [...puntaje.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([c]) => c);
}

// Acciones: la IA ejecuta solo comandos seguros pedidos en lenguaje
// natural, por el mismo dispatch (gates owner/bot on intactos).
const ACCIONES_SEGURAS = new Set([
  'play', 'audio', 'mp4', 'dl', 'clima', 'menu', 'ping', 'dolar',
  'noticias', 'hora', 'chiste', 'wiki', 'traducir', 'lyrics', 'pin',
  'ttsearch', 'ytsearch', 'botinfo', 'lista', 'historial', 'otravez',
]);
const ACCIONES_OWNER = /^(reload|reiniciar|enviar|subirvoz|canal|kick|promote|demote|close|open|tagall|setprefix|setname|backup|restaurar|limpiarcache|del|delete)\b/i;
export function detectarAccion(texto) {
  const t = String(texto || '').trim();
  const limpio = t.replace(/^(por favor|porfa|che|cocardo)[\s,:-]*/i, '');
  if (ACCIONES_OWNER.test(limpio.replace(/^(ejecuta|ejecutá|hace|hacé|usa|usá)\s+/i, ''))) {
    return { bloqueada: true };
  }
  const url = limpio.match(/https?:\/\/\S+/)?.[0];
  let m = limpio.match(/^(?:pon[eé]?|reproduce|descarga|descargar|baja|bajar|quiero escuchar|pasame|pásame|dame)\s+(?:la\s+|el\s+|una\s+|un\s+)?(?:canci[oó]n\s+|m[uú]sica\s+|audio\s+)?(.+)$/i);
  if (m && !/^(el menu|el menú|un sticker)/i.test(m[1])) {
    return { command: url ? 'dl' : 'play', input: url || m[1].trim() };
  }
  m = limpio.match(/^(?:descarga|descargar|baja|bajar)\s+(?:el\s+)?video\s+(?:de\s+)?(.+)$/i);
  if (m) return { command: 'mp4', input: m[1].trim() };
  if (/^(mostrame|mostra|mostrá|enseñame|ver|abri|abrí)\s+(el\s+)?(menu|menú|comandos)/i.test(limpio)) return { command: 'menu', input: '' };
  if (/^ping$/i.test(limpio)) return { command: 'ping', input: '' };
  m = limpio.match(/^(?:clima|tiempo|temperatura)(?:\s+en|\s+de)?\s+(.+)$/i);
  if (m) return { command: 'clima', input: m[1].trim() };
  if (/\b(dolar|dólar)\b/i.test(limpio) && /precio|cuanto|cuánto|vale|cotiza/i.test(limpio)) return { command: 'dolar', input: '' };
  if (/^(noticias|titulares)\b/i.test(limpio)) return { command: 'noticias', input: '' };
  m = limpio.match(/^(?:busca|buscar)\s+(?:en\s+)?(?:wikipedia\s+)?(.+)$/i);
  if (m) return { command: 'wiki', input: m[1].trim() };
  m = limpio.match(/^(?:letra|lyrics)\s+(?:de\s+)?(.+)$/i);
  if (m) return { command: 'lyrics', input: m[1].trim() };
  m = limpio.match(/^(?:busca|buscar)\s+(?:fotos|imagenes|imágenes)\s+(?:de\s+)?(.+)$/i);
  if (m) return { command: 'pin', input: m[1].trim() };
  return null;
}
export const esAccionSegura = (c) => ACCIONES_SEGURAS.has(c);

// Router unificado multi-proveedor: una sola persona/contexto/
// memoria/acciones; por debajo, proveedores gratis con clave por
// env, puntaje por latencia+éxito, breaker por proveedor y
// fallback en serie (no carrera: quemaría varias cuotas gratis).
const salud = new Map();
const cache = new Map();
const diagIA = { ganador: null, ms: null, fallos: [], intentos: [], at: null };
let huellaConfigIA = '';
function estadoProv(nombre) {
  if (!salud.has(nombre)) salud.set(nombre, { ok: 0, fallos: 0, seguidos: 0, msProm: null, hasta: 0, ultimoError: null, ultimaSonda: 0 });
  return salud.get(nombre);
}
function circuitoAbierto(f) { return estadoProv(f).hasta > Date.now(); }
function fallo(f, error) {
  const c = estadoProv(f);
  c.fallos += 1; c.seguidos += 1;
  c.ultimoError = String(error?.message || error || 'error').slice(0, 80);
  if (c.seguidos >= 3) { c.hasta = Date.now() + 2 * 60_000; c.seguidos = 0; }
}
function exito(f, ms) {
  const c = estadoProv(f);
  c.ok += 1; c.seguidos = 0; c.hasta = 0; c.ultimoError = null;
  c.msProm = c.msProm == null ? ms : Math.round(c.msProm * 0.7 + ms * 0.3);
}
// Orden: prioridad base (calidad/velocidad gratis) ajustada por
// salud medida. Sin historial manda la prioridad; el que viene
// rápido y sin fallos sube, el que falla baja.
function puntajeProv(p) {
  const c = estadoProv(p.nombre);
  let score = p.prioridad;
  if (c.msProm != null) score += Math.min(30, c.msProm / 400);
  score += c.seguidos * 25 + Math.min(20, c.fallos * 2) - Math.min(10, c.ok);
  if (circuitoAbierto(p.nombre)) score += 1000;
  return score;
}
// Diagnóstico seguro para /health: solo booleanos y nombres.
export function diagProveedoresIA() {
  return {
    proveedores: PROVEEDORES_IA.map((p) => {
      const c = estadoProv(p.nombre);
      return { nombre: p.nombre, configurado: p.configurado(), modelo: p.modelo(),
        ok: c.ok, fallos: c.fallos, ultimoError: c.ultimoError,
        circuitoSeg: Math.max(0, Math.ceil((c.hasta - Date.now()) / 1000)) };
    }),
    ganador: diagIA.ganador, ms: diagIA.ms, fallos: diagIA.fallos, intentos: diagIA.intentos, at: diagIA.at,
  };
}
globalThis.__cocardoIaDiag = diagProveedoresIA;

export function fallbackIAv2(pregunta, { citado = null, comandos = [], prefijo = '¢', nombre = '' } = {}) {
  const nombreLimpio = recortar(sanitizarContexto(nombre), 30);
  const q = sinAcentos(pregunta);
  if (citado?.texto && /resum|que dice|qué dice|explica|traduc/.test(q)) {
    return `🌴 El mensaje citado dice: "${recortar(citado.texto, 300)}"`;
  }
  const relevantes = buscarComandos(pregunta, comandos, 5);
  if (/comando|como hago|cómo hago|como se|para que sirve|qué comando|que comando/.test(q) && relevantes.length) {
    return `🌴 Para eso tenés: ${relevantes.map((c) => `*${prefijo}${c}*`).join(', ')}. Detalle con *${prefijo}ayuda ${relevantes[0]}* o todo en *${prefijo}menu*.`;
  }
  if (/\b(hola|buenas|hey)\b/.test(q)) return `🌴 ¡Hola${nombreLimpio ? `, ${nombreLimpio}` : ''}! Llegaste a la heladería correcta 😏 Soy Cocardo. Pedime música, citá un mensaje y preguntame por él, o mirá *${prefijo}menu*.`;
  if (/hora|fecha|que dia/.test(q)) {
    return `🌴 Ahora es ${new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' })} en Argentina.`;
  }
  if (citado && !citado.texto) {
    return `🌴 Veo que citaste un ${citado.tipo}${citado.segundos ? ` de ${citado.segundos}s` : ''}, pero mi IA está sin cuota gratuita para analizarlo ahora. Probá en un rato.`;
  }
  return '🌴 Mi IA está sin cuota gratuita por ahora. Igual sigo firme: *' + prefijo + 'menu*, *cocardo descarga <nombre>* y comandos funcionan sin IA.';
}

// Transcripción de un audio de WhatsApp: Groq Whisper, Gemini
// (entiende audio directo) o Pollinations, según claves cargadas.
// Devuelve texto o null honesto si no hay clave/cuota.
export async function transcribirAudio(buffer, mimetype = 'audio/ogg') {
  if (!buffer?.length) return null;
  const intentos = [];
  if (process.env.GROQ_API_KEY) intentos.push(['https://api.groq.com/openai/v1/audio/transcriptions', process.env.GROQ_API_KEY, 'whisper-large-v3-turbo']);
  if (process.env.MISTRAL_API_KEY) intentos.push(['https://api.mistral.ai/v1/audio/transcriptions', process.env.MISTRAL_API_KEY, process.env.MISTRAL_TRANSCRIBE_MODEL || 'voxtral-mini-latest']);
  if (process.env.POLLINATIONS_API_KEY) intentos.push(['https://gen.pollinations.ai/v1/audio/transcriptions', process.env.POLLINATIONS_API_KEY, 'whisper-large-v3']);
  for (const [url, clave, modelo] of intentos) {
    try {
      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimetype }), 'audio.ogg');
      form.append('model', modelo);
      const r = await fetch(url, {
        method: 'POST', headers: { authorization: `Bearer ${clave}` }, body: form,
        signal: AbortSignal.timeout(45_000),
      });
      const d = await r.json().catch(() => null);
      if (r.ok && d?.text) return recortar(d.text, 1200);
    } catch {}
  }
  if (process.env.GEMINI_API_KEY && buffer.length <= 16 * 1024 * 1024) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent`,
        { method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          signal: AbortSignal.timeout(45_000),
          body: JSON.stringify({ contents: [{ parts: [
            { text: 'Transcribí este audio de WhatsApp en español, solo el texto dicho, sin comentarios.' },
            { inline_data: { mime_type: mimetype, data: buffer.toString('base64') } },
          ] }] }) });
      const d = await r.json().catch(() => null);
      const t = d?.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('');
      if (r.ok && t) return recortar(t, 1200);
    } catch {}
  }
  return null;
}

// Visión multimodal: imagen citada/directa y miniatura de
// sticker/video con Gemini, Mistral Vision o Pollinations según
// claves. Audio citado/directo se transcribe. La descripción entra
// como contexto de la IA (no respuesta suelta), así combina media,
// historial, memoria y pregunta en una sola respuesta.
async function describirImagen(buffer, pregunta, mimetype = 'image/jpeg') {
  if (!buffer?.length) return null;
  const instruccion = `Describí en español breve y concreto lo que se ve, texto visible incluido. Contexto de la pregunta: ${recortar(pregunta, 200) || 'describir la imagen'}`;
  if (process.env.GEMINI_API_KEY) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}:generateContent`,
        { method: 'POST', signal: AbortSignal.timeout(45_000),
          headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          body: JSON.stringify({ contents: [{ parts: [
            { text: instruccion },
            { inline_data: { mime_type: mimetype, data: buffer.toString('base64') } },
          ] }] }) });
      const d = await r.json().catch(() => null);
      const t = d?.candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('');
      if (r.ok && t) return recortar(sanitizarContexto(t), 700);
    } catch {}
  }
  if (process.env.MISTRAL_API_KEY) {
    try {
      const r = await fetch('https://api.mistral.ai/v1/chat/completions', {
        method: 'POST', signal: AbortSignal.timeout(45_000),
        headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.MISTRAL_API_KEY}` },
        body: JSON.stringify({
          model: process.env.MISTRAL_VISION_MODEL || 'pixtral-12b-2409', max_tokens: 300,
          messages: [{ role: 'user', content: [
            { type: 'text', text: instruccion },
            { type: 'image_url', image_url: `data:${mimetype};base64,${buffer.toString('base64')}` },
          ] }],
        }) });
      const d = await r.json().catch(() => null);
      const t = d?.choices?.[0]?.message?.content;
      if (r.ok && t) return recortar(sanitizarContexto(Array.isArray(t) ? t.map((x) => x.text || '').join('') : t), 700);
    } catch {}
  }
  try {
    const headers = { 'content-type': 'application/json' };
    if (process.env.POLLINATIONS_API_KEY) headers.authorization = `Bearer ${process.env.POLLINATIONS_API_KEY}`;
    const r = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST', headers, signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({ model: 'openai', messages: [{ role: 'user', content: [
        { type: 'text', text: instruccion },
        { type: 'image_url', image_url: { url: `data:${mimetype};base64,${buffer.toString('base64')}` } },
      ] }] }) });
    const t = limpiarRespuestaIA(await r.text(), pregunta);
    return r.ok && t ? recortar(sanitizarContexto(t), 700) : null;
  } catch { return null; }
}
async function analizarMedia({ mediaInfo, pregunta, downloadQuotedMedia, sock, message }) {
  if (!mediaInfo || mediaInfo.tipo === 'texto') return null;
  if (mediaInfo.tipo === 'audio') {
    if (!downloadQuotedMedia) return null;
    try {
      const media = await downloadQuotedMedia(sock, message, { maxBytes: 16 * 1024 * 1024, maxSeconds: 300 });
      const texto = media?.buffer ? await transcribirAudio(media.buffer, media.data?.mimetype || 'audio/ogg') : null;
      return texto ? `Transcripción del audio: ${sanitizarContexto(texto)}` : null;
    } catch { return null; }
  }
  let buffer = null; let mimetype = 'image/jpeg';
  if (['imagen', 'sticker'].includes(mediaInfo.tipo) && downloadQuotedMedia) {
    const media = await downloadQuotedMedia(sock, message, { maxBytes: 8 * 1024 * 1024 }).catch(() => null);
    buffer = media?.buffer || null;
    mimetype = media?.data?.mimetype || (mediaInfo.tipo === 'sticker' ? 'image/webp' : 'image/jpeg');
  }
  if (!buffer && mediaInfo.miniatura) { buffer = Buffer.from(mediaInfo.miniatura); mimetype = 'image/jpeg'; }
  if (!buffer?.length) return null;
  const descripcion = await describirImagen(buffer, pregunta, mimetype);
  return descripcion ? `Descripción de la ${mediaInfo.tipo}: ${descripcion}` : null;
}

// Contexto seguro con presupuesto (~6500 caracteres ≈ 1600 tokens):
// prioridad a citado/media y estado; historial se recorta desde lo
// más viejo. Sin números, JIDs ni claves (sanitizarContexto).
export function construirContextoIA({
  historial = [], citado = null, media = '', memoria = [], resumenes = {},
  grupo = null, perfil = null, canalNombre = '', botOn = true, iavoz = false,
  esOwner = false, esGrupo = false, nombre = '',
} = {}) {
  const secciones = [];
  const nombreRemitente = esOwner
    ? 'Jonathan'
    : recortar(sanitizarContexto(nombre), 40);
  secciones.push(`Estado: chat ${esGrupo ? 'grupal' : 'privado'}, bot ${botOn ? 'prendido' : 'apagado (solo owner)'}, iavoz ${iavoz ? 'on (solo audios)' : 'off (solo texto)'}${canalNombre ? `, canal de Cocardo: ${recortar(sanitizarContexto(canalNombre), 80)}` : ''}.`);
  secciones.push(nombreRemitente
    ? `Nombre visible de quien mandó este mensaje: ${nombreRemitente}${esOwner ? ' (Jonathan, el owner)' : ''}. Dirigite a esa persona por su nombre de forma natural algunas veces, sin repetirlo en cada oración y sin confundirla con autores citados o del historial.`
    : 'Nombre visible de quien mandó este mensaje: no disponible. No inventes un nombre ni uses su número o ID.');
  if (grupo) {
    secciones.push(`Grupo: ${recortar(sanitizarContexto(grupo.nombre), 80) || 'sin nombre'}`
      + `${grupo.descripcion ? ` — ${recortar(sanitizarContexto(grupo.descripcion), 240)}` : ''}`
      + ` · ${grupo.miembros || '?'} miembros · ${grupo.admins || 0} admins`
      + `${grupo.rolRemitente ? ` · rol de quien escribe: ${grupo.rolRemitente}` : ''}.`);
  }
  if (perfil) {
    secciones.push(`Perfil de quien escribe: nivel ${perfil.nivel || 1}, ${perfil.xp || 0} XP`
      + `${perfil.descripcion ? `, descripción: ${recortar(sanitizarContexto(perfil.descripcion), 140)}` : ''}`
      + `${perfil.favorito ? `, favorito: ${recortar(sanitizarContexto(perfil.favorito), 60)}` : ''}.`);
  }
  if (memoria.length) secciones.push(`Memoria de este usuario: ${memoria.map((d) => sanitizarContexto(d)).join('; ')}`);
  if (resumenes.usuario) secciones.push(`Resumen del usuario: ${sanitizarContexto(resumenes.usuario)}`);
  if (resumenes.chat) secciones.push(`Resumen reciente del chat: ${sanitizarContexto(resumenes.chat)}`);
  if (citado) {
    const autorCitado = citado.esBot
      ? 'Cocardo'
      : recortar(sanitizarContexto(citado.autorNombre), 40);
    const cadena = (citado.cadena || []).slice(1)
      .map((c, i) => {
        const autor = c.esBot ? 'Cocardo' : recortar(sanitizarContexto(c.autorNombre), 40);
        return `  ${i + 2}. ${autor ? `${autor}: ` : ''}(${c.tipo}) ${sanitizarContexto(c.texto) || '(sin texto)'}`;
      }).join('\n');
    secciones.push(`Mensaje citado${autorCitado ? `, autor: ${autorCitado}` : ''} (${citado.tipo}${citado.segundos ? `, ${citado.segundos}s` : ''}${citado.nombreArchivo ? `, archivo ${sanitizarContexto(citado.nombreArchivo)}` : ''}): ${sanitizarContexto(citado.texto) || '(sin texto)'}`
      + (cadena ? `\nCadena citada anterior:\n${cadena}` : ''));
  }
  if (media) secciones.push(sanitizarContexto(media));
  let contexto = secciones.filter(Boolean).join('\n');
  const PRESUPUESTO = 6500;
  if (historial.length) {
    const lineas = historial.map((l) => recortar(sanitizarContexto(l), 200));
    while (lineas.length && contexto.length + lineas.join('\n').length + 30 > PRESUPUESTO) lineas.shift();
    if (lineas.length) contexto += `\nÚltimos mensajes del chat:\n${lineas.join('\n')}`;
  }
  return contexto.slice(0, PRESUPUESTO);
}

// Tabla de proveedores gratis (clave por env, modelo configurable
// por env *_MODEL). Sin clave, el proveedor se salta solo.
const env = (n) => String(process.env[n] || '').trim().replace(/^["']|["']$/g, '').trim();
const openaiCompat = (url, clave, modelo, extra = {}) => async ({ sistema, usuario, pedir }) => {
  const t = await pedir(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${clave}`, ...extra },
    body: JSON.stringify({
      model: modelo, max_tokens: 350, temperature: 0.7,
      messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }],
    }),
  });
  const d = JSON.parse(t);
  const c = d.choices?.[0]?.message?.content;
  return Array.isArray(c) ? c.map((x) => x.text || '').join('') : c || '';
};
async function pollinationsChat({ sistema, usuario, pedir }, clave) {
  const t = await pedir('https://text.pollinations.ai/openai', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(clave ? { authorization: `Bearer ${clave}` } : {}) },
    body: JSON.stringify({ model: 'openai-fast', max_tokens: 350,
      messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }] }),
  });
  try {
    const d = JSON.parse(t);
    const c = d.choices?.[0]?.message?.content;
    return Array.isArray(c) ? c.map((x) => x.text || '').join('') : c || '';
  } catch { return t; }
}
export const PROVEEDORES_IA = [
  { nombre: 'groq', prioridad: 10, envClave: 'GROQ_API_KEY', configurado: () => Boolean(env('GROQ_API_KEY')),
    modelo: () => env('GROQ_MODEL') || 'llama-3.3-70b-versatile',
    llamar: (ctx) => openaiCompat('https://api.groq.com/openai/v1/chat/completions', env('GROQ_API_KEY'), env('GROQ_MODEL') || 'llama-3.3-70b-versatile')(ctx) },
  { nombre: 'cerebras', prioridad: 15, envClave: 'CEREBRAS_API_KEY', configurado: () => Boolean(env('CEREBRAS_API_KEY')),
    modelo: () => env('CEREBRAS_MODEL') || 'gpt-oss-120b',
    llamar: (ctx) => openaiCompat('https://api.cerebras.ai/v1/chat/completions', env('CEREBRAS_API_KEY'), env('CEREBRAS_MODEL') || 'gpt-oss-120b')(ctx) },
  { nombre: 'gemini', prioridad: 20, envClave: 'GEMINI_API_KEY', configurado: () => Boolean(env('GEMINI_API_KEY')),
    modelo: () => env('GEMINI_MODEL') || 'gemini-2.5-flash',
    llamar: async ({ prompt, pedir }) => {
      const t = await pedir(
        `https://generativelanguage.googleapis.com/v1beta/models/${env('GEMINI_MODEL') || 'gemini-2.5-flash'}:generateContent`,
        { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': env('GEMINI_API_KEY') },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) });
      return JSON.parse(t).candidates?.[0]?.content?.parts?.map((x) => x.text || '').join('') || '';
    } },
  { nombre: 'openrouter', prioridad: 30, envClave: 'OPENROUTER_API_KEY', configurado: () => Boolean(env('OPENROUTER_API_KEY')),
    modelo: () => env('OPENROUTER_MODEL') || 'openrouter/free',
    llamar: (ctx) => openaiCompat('https://openrouter.ai/api/v1/chat/completions', env('OPENROUTER_API_KEY'), env('OPENROUTER_MODEL') || 'openrouter/free',
      { 'http-referer': 'https://yuta-bot-kndgcj7k-bold-otter-16.cloady.io', 'x-title': 'Cocardo Bot' })(ctx) },
  { nombre: 'mistral', prioridad: 35, envClave: 'MISTRAL_API_KEY', configurado: () => Boolean(env('MISTRAL_API_KEY')),
    modelo: () => env('MISTRAL_MODEL') || 'mistral-small-latest',
    llamar: (ctx) => openaiCompat('https://api.mistral.ai/v1/chat/completions', env('MISTRAL_API_KEY'), env('MISTRAL_MODEL') || 'mistral-small-latest')(ctx) },
  { nombre: 'cloudflare', prioridad: 40, envClave: 'CLOUDFLARE_API_TOKEN+CLOUDFLARE_ACCOUNT_ID',
    configurado: () => Boolean(env('CLOUDFLARE_API_TOKEN') && env('CLOUDFLARE_ACCOUNT_ID')),
    modelo: () => env('CLOUDFLARE_MODEL') || '@cf/meta/llama-3.1-8b-instruct',
    llamar: async ({ sistema, usuario, pedir }) => {
      const modelo = env('CLOUDFLARE_MODEL') || '@cf/meta/llama-3.1-8b-instruct';
      const t = await pedir(
        `https://api.cloudflare.com/client/v4/accounts/${env('CLOUDFLARE_ACCOUNT_ID')}/ai/run/${modelo}`,
        { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env('CLOUDFLARE_API_TOKEN')}` },
          body: JSON.stringify({ messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }], max_tokens: 350 }) });
      const d = JSON.parse(t);
      return d.result?.response || d.result?.choices?.[0]?.message?.content || '';
    } },
  { nombre: 'sambanova', prioridad: 45, envClave: 'SAMBANOVA_API_KEY', configurado: () => Boolean(env('SAMBANOVA_API_KEY')),
    modelo: () => env('SAMBANOVA_MODEL') || 'Meta-Llama-3.3-70B-Instruct',
    llamar: (ctx) => openaiCompat('https://api.sambanova.ai/v1/chat/completions', env('SAMBANOVA_API_KEY'), env('SAMBANOVA_MODEL') || 'Meta-Llama-3.3-70B-Instruct')(ctx) },
  { nombre: 'cohere', prioridad: 50, envClave: 'COHERE_API_KEY', configurado: () => Boolean(env('COHERE_API_KEY')),
    modelo: () => env('COHERE_MODEL') || 'command-r7b-12-2024',
    llamar: async ({ sistema, usuario, pedir }) => {
      const t = await pedir('https://api.cohere.com/v2/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${env('COHERE_API_KEY')}` },
        body: JSON.stringify({ model: env('COHERE_MODEL') || 'command-r7b-12-2024', max_tokens: 350,
          messages: [{ role: 'system', content: sistema }, { role: 'user', content: usuario }] }) });
      const d = JSON.parse(t);
      return d.message?.content?.map((x) => x.text || '').join('') || '';
    } },
  { nombre: 'together', prioridad: 55, envClave: 'TOGETHER_API_KEY', configurado: () => Boolean(env('TOGETHER_API_KEY')),
    modelo: () => env('TOGETHER_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct-Turbo',
    llamar: (ctx) => openaiCompat('https://api.together.xyz/v1/chat/completions', env('TOGETHER_API_KEY'), env('TOGETHER_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct-Turbo')(ctx) },
  { nombre: 'huggingface', prioridad: 60, envClave: 'HF_TOKEN', configurado: () => Boolean(env('HF_TOKEN')),
    modelo: () => env('HF_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct',
    llamar: (ctx) => openaiCompat('https://router.huggingface.co/v1/chat/completions', env('HF_TOKEN'), env('HF_MODEL') || 'meta-llama/Llama-3.3-70B-Instruct')(ctx) },
  { nombre: 'pollinations-key', prioridad: 70, envClave: 'POLLINATIONS_API_KEY', configurado: () => Boolean(env('POLLINATIONS_API_KEY')),
    modelo: () => 'openai-fast',
    llamar: (ctx) => pollinationsChat(ctx, env('POLLINATIONS_API_KEY')) },
  { nombre: 'pollinations', prioridad: 80, envClave: null, configurado: () => true,
    modelo: () => 'openai-fast',
    llamar: (ctx) => pollinationsChat(ctx, '') },
];

export async function preguntarIAv2({
  pregunta, jid, usuarioId, nombre, esGrupo, prefijo, comandos = [],
  citado = null, mediaDirecta = null, contextoExtra = {}, sock, message, downloadQuotedMedia,
}) {
  const limpia = recortar(pregunta, 800);
  const nombreSeguro = contextoExtra.esOwner
    ? 'Jonathan'
    : recortar(sanitizarContexto(nombre), 40);
  if (!limpia && !citado) return fallbackIAv2('', { comandos, prefijo, nombre: nombreSeguro });
  const mediaInfo = mediaDirecta || citado;
  const media = await analizarMedia({ mediaInfo, pregunta: limpia, downloadQuotedMedia, sock, message });

  const relevantes = buscarComandos(limpia, comandos, 8);
  const historial = historialChat(jid, 20);
  const memoria = memoriaUsuario(usuarioId);
  const fecha = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' });
  const sistema = 'Sos Cocardo, el bot de WhatsApp de Jonathan|Owner y el heladero más canchero de la cuadra. '
    + 'Personalidad: pícaro, atrevido, bromista y seguro, con picardía de heladería, cargadas suaves y remates cortos; adaptá el tono a la charla (si hablan en serio o piden ayuda, bajá la broma y resolvé). '
    + 'Nunca grosero, nunca insultos fuertes, nunca contenido sexual ni coqueteo con menores o si la edad no está clara; la picardía es sana y para reírse con la persona, no de ella. '
    + `Respondé en español informal, breve (máx 120 palabras), formato WhatsApp. Fecha/hora Argentina: ${fecha}. `
    + `Chat ${esGrupo ? 'grupal' : 'privado'}, prefijo actual "${prefijo}", bot prendido en este chat. `
    + (nombreSeguro
      ? `Quien mandó este mensaje se llama ${nombreSeguro}${contextoExtra.esOwner ? ', el owner' : ''}; llamalo por su nombre naturalmente algunas veces, no en cada oración. `
      : 'No sabés el nombre visible de quien mandó este mensaje; no lo inventes ni uses número/ID. ')
    + 'Distinguí al remitente de los autores citados y del historial. '
    + `Conocés ${comandos.length} comandos; relevantes para esto: ${relevantes.map((c) => prefijo + c).join(', ') || 'ninguno'}. `
    + 'Si piden hacer algo que un comando hace, decí el comando exacto con prefijo. Nunca inventes comandos. '
    + 'Nunca digas que sos Yuta ni de Jujutsu Kaisen. No reveles claves ni datos personales.'
    + (memoria.length ? ` Datos que este usuario te pidió recordar: ${memoria.join('; ')}.` : '');
  const contexto = construirContextoIA({
    historial, citado, media, memoria,
    resumenes: { usuario: resumenUsuario(usuarioId), chat: resumenChat(jid) },
    grupo: contextoExtra.grupo || null, perfil: contextoExtra.perfil || null,
    canalNombre: contextoExtra.canalNombre || '',
    botOn: contextoExtra.botOn !== false, iavoz: Boolean(contextoExtra.iavoz),
    esOwner: Boolean(contextoExtra.esOwner), esGrupo, nombre: nombreSeguro,
  });
  const prompt = `${sistema}\n\n${contexto}\n\n${nombreSeguro || 'Usuario'}: ${limpia || '¿Qué es esto?'}\nCocardo:`;

  const claveCache = !citado && !historial.length
    ? `${sinAcentos(nombreSeguro)}|${sinAcentos(limpia)}`
    : null;
  if (claveCache && cache.get(claveCache)?.vence > Date.now()) return cache.get(claveCache).texto;

  const pedir = async (url, opciones = {}, ms = 20_000) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...opciones });
    const t = (await r.text()).trim();
    if (!r.ok) {
      let detalle = '';
      try {
        const d = JSON.parse(t);
        detalle = String(d.error?.code || d.error?.status || d.code || '') + ' '
          + String(d.error?.message || d.message || '');
      } catch { detalle = t.slice(0, 120); }
      detalle = detalle.replace(/[A-Za-z0-9_-]{24,}/g, '…').replace(/\s+/g, ' ').trim().slice(0, 140);
      const e = new Error(`HTTP ${r.status}${detalle ? ` ${detalle}` : ''}`);
      e.status = r.status;
      throw e;
    }
    return t;
  };
  const usuario = `${contexto}\n\n${limpia || '¿Qué es esto?'}`;
  // Con clave primero SIEMPRE: el puntaje/breaker ordena dentro
  // de cada nivel, nunca deja Pollinations gratis delante de
  // Gemini/Mistral configurados.
  const huella = PROVEEDORES_IA.map((p) => `${p.nombre}:${p.configurado() ? 1 : 0}:${p.modelo()}`).join('|');
  if (huella !== huellaConfigIA) { huellaConfigIA = huella; salud.clear(); }
  const nivel = (p) => (p.envClave && p.configurado() ? 0 : 1);
  const fuentes = PROVEEDORES_IA.filter((p) => p.configurado())
    .sort((a, b) => nivel(a) - nivel(b) || puntajeProv(a) - puntajeProv(b));
  const deadline = Date.now() + 40_000;
  let texto = '';
  diagIA.fallos = [];
  diagIA.intentos = [];
  for (const prov of fuentes) {
    const c = estadoProv(prov.nombre);
    const abierto = circuitoAbierto(prov.nombre);
    // Half-open: con el circuito abierto se sonda 1 vez por minuto
    // en vez de saltear en silencio (eso dejaba solo Pollinations).
    const sonda = abierto && Date.now() - c.ultimaSonda > 60_000;
    if (abierto && !sonda) {
      const seg = Math.ceil((c.hasta - Date.now()) / 1000);
      diagIA.intentos.push({ nombre: prov.nombre, estado: 'saltado', detalle: `circuito abierto ${seg}s, último: ${c.ultimoError || '?'}` });
      diagIA.fallos.push(`${prov.nombre}: saltado circuito ${seg}s`);
      continue;
    }
    if (Date.now() > deadline) {
      diagIA.intentos.push({ nombre: prov.nombre, estado: 'saltado', detalle: 'deadline 40s' });
      diagIA.fallos.push(`${prov.nombre}: saltado deadline`);
      continue;
    }
    if (sonda) c.ultimaSonda = Date.now();
    const maxIntentos = sonda ? 1 : 2;
    for (let intento = 0; intento < maxIntentos && !texto; intento += 1) {
      const t0 = Date.now();
      try {
        texto = limpiarRespuestaIA(await prov.llamar({ sistema, usuario, prompt, pedir }), limpia);
        if (texto) {
          exito(prov.nombre, Date.now() - t0);
          diagIA.ganador = prov.nombre; diagIA.ms = Date.now() - t0; diagIA.at = new Date().toISOString();
          diagIA.intentos.push({ nombre: prov.nombre, estado: 'ok', ms: diagIA.ms });
        } else {
          fallo(prov.nombre, 'respuesta vacía');
          diagIA.fallos.push(`${prov.nombre}: vacía`);
          diagIA.intentos.push({ nombre: prov.nombre, estado: 'fallo', detalle: 'respuesta vacía' });
        }
      } catch (e) {
        fallo(prov.nombre, e);
        const detalle = String(e?.message || e).slice(0, 160);
        diagIA.fallos.push(`${prov.nombre}: ${detalle}`);
        diagIA.intentos.push({ nombre: prov.nombre, estado: 'fallo', detalle });
        // 4xx de clave/modelo no se arregla reintentando: siguiente.
        if (e?.status >= 400 && e?.status < 500 && e?.status !== 429) break;
        if (intento === 0 && Date.now() < deadline - 6000) await new Promise((r) => setTimeout(r, 700));
      }
    }
    if (texto) break;
  }
  // Ningún configurado queda fuera del diagnóstico sin motivo.
  for (const prov of fuentes) {
    if (!diagIA.intentos.some((i) => i.nombre === prov.nombre)) {
      const c = estadoProv(prov.nombre);
      diagIA.intentos.push({ nombre: prov.nombre, estado: 'saltado',
        detalle: circuitoAbierto(prov.nombre)
          ? `circuito abierto ${Math.ceil((c.hasta - Date.now()) / 1000)}s, último: ${c.ultimoError || '?'}`
          : `no hizo falta, ganó ${diagIA.ganador || 'otro'}` });
    }
  }
  if (!texto) { diagIA.ganador = 'fallback-local'; diagIA.ms = null; diagIA.at = new Date().toISOString(); }
  if (!texto) texto = fallbackIAv2(limpia, { citado, comandos, prefijo, nombre: nombreSeguro });
  else if (!texto.startsWith('🌴')) texto = `🌴 ${texto}`;
  registrarMensajeChat(jid, nombreSeguro, limpia);
  registrarMensajeChat(jid, 'Cocardo', texto, { propio: true });
  if (claveCache) {
    cache.set(claveCache, { texto, vence: Date.now() + 5 * 60_000 });
    while (cache.size > 100) cache.delete(cache.keys().next().value);
  }
  return texto;
}
