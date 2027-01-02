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
let estado = { chats: {}, usuarios: {} };
try {
  if (existsSync(archivo)) estado = { ...estado, ...JSON.parse(readFileSync(archivo, 'utf8')) };
} catch {}
if (!estado.chats || typeof estado.chats !== 'object') estado.chats = {};
if (!estado.usuarios || typeof estado.usuarios !== 'object') estado.usuarios = {};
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
export function registrarMensajeChat(jid, nombre, texto, { propio = false } = {}) {
  const limpio = recortar(texto, 240);
  if (!jid || !limpio || /^(bot (on|off)|\S?ia\b)/i.test(limpio)) return;
  const chat = estado.chats[jid] || { turnos: [], actualizado: 0 };
  chat.turnos.push(`${propio ? 'Cocardo' : recortar(nombre, 30) || 'Alguien'}: ${limpio}`);
  chat.turnos = chat.turnos.slice(-20);
  chat.actualizado = Date.now();
  estado.chats[jid] = chat;
  const jids = Object.keys(estado.chats).sort((a, b) => estado.chats[a].actualizado - estado.chats[b].actualizado);
  while (jids.length > 100) delete estado.chats[jids.shift()];
  guardar();
}
export function historialChat(jid, max = 12) {
  return (estado.chats[jid]?.turnos || []).slice(-max);
}
export function resetIaChat(jid) {
  delete estado.chats[jid];
  guardar();
}

// Memoria explícita por usuario: solo lo que pide guardar con
// "ia recuerda ...". Nada sensible (claves/tokens/cookies).
const SENSIBLE = /contrase|password|clave|token|cookie|api.?key|tarjeta|cuenta bancaria|cbu|cvu/i;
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
  guardar();
  return `🧠 Guardado: ${limpio}`;
}
export function olvidarDato(id, dato) {
  const u = estado.usuarios[id];
  if (!u?.datos?.length) return '🧠 No tengo nada guardado de vos.';
  if (!dato || /^(todo|toda|todos)$/i.test(dato.trim())) {
    delete estado.usuarios[id];
    guardar();
    return '🧠 Borré toda tu memoria de la IA.';
  }
  const antes = u.datos.length;
  u.datos = u.datos.filter((d) => !sinAcentos(d).includes(sinAcentos(dato)));
  guardar();
  return u.datos.length < antes ? '🧠 Olvidado.' : '🧠 No encontré eso en tu memoria.';
}

// Mensaje citado: texto/caption/tipo/autor para que la IA "lea" lo
// que el usuario responde. Media: tipo, duración, nombre, miniatura.
function desenvolver(m) {
  return m?.ephemeralMessage?.message || m?.viewOnceMessage?.message
    || m?.viewOnceMessageV2?.message || m?.documentWithCaptionMessage?.message || m || {};
}
export function extraerCitado(message) {
  const m = desenvolver(message?.message);
  const ctx = m.extendedTextMessage?.contextInfo || m.imageMessage?.contextInfo
    || m.videoMessage?.contextInfo || m.documentMessage?.contextInfo
    || m.audioMessage?.contextInfo || m.stickerMessage?.contextInfo || {};
  if (!ctx.quotedMessage) return null;
  const q = desenvolver(ctx.quotedMessage);
  const media = q.imageMessage ? ['imagen', q.imageMessage]
    : q.videoMessage ? ['video', q.videoMessage]
      : q.audioMessage ? ['audio', q.audioMessage]
        : q.stickerMessage ? ['sticker', q.stickerMessage]
          : q.documentMessage ? ['documento', q.documentMessage] : null;
  const texto = recortar(q.conversation || q.extendedTextMessage?.text
    || media?.[1]?.caption || '', 600);
  return {
    texto,
    tipo: media ? media[0] : 'texto',
    autor: ctx.participant || '',
    segundos: Number(media?.[1]?.seconds?.toString?.() ?? media?.[1]?.seconds) || 0,
    nombreArchivo: media?.[1]?.fileName || '',
    miniatura: media?.[1]?.jpegThumbnail || null,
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

const circuitos = new Map();
const cache = new Map();
function circuitoAbierto(f) { const c = circuitos.get(f); return Boolean(c && c.hasta > Date.now()); }
function fallo(f) {
  const c = circuitos.get(f) || { fallos: 0, hasta: 0 };
  c.fallos += 1;
  if (c.fallos >= 3) { c.hasta = Date.now() + 10 * 60_000; c.fallos = 0; }
  circuitos.set(f, c);
}

export function fallbackIAv2(pregunta, { citado = null, comandos = [], prefijo = '¢' } = {}) {
  const q = sinAcentos(pregunta);
  if (citado?.texto && /resum|que dice|qué dice|explica|traduc/.test(q)) {
    return `🌴 El mensaje citado dice: "${recortar(citado.texto, 300)}"`;
  }
  const relevantes = buscarComandos(pregunta, comandos, 5);
  if (/comando|como hago|cómo hago|como se|para que sirve|qué comando|que comando/.test(q) && relevantes.length) {
    return `🌴 Para eso tenés: ${relevantes.map((c) => `*${prefijo}${c}*`).join(', ')}. Detalle con *${prefijo}ayuda ${relevantes[0]}* o todo en *${prefijo}menu*.`;
  }
  if (/\b(hola|buenas|hey)\b/.test(q)) return '🌴 ¡Hola! Soy Cocardo. Pedime música, citá un mensaje y preguntame por él, o mirá *' + prefijo + 'menu*.';
  if (/hora|fecha|que dia/.test(q)) {
    return `🌴 Ahora es ${new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' })} en Argentina.`;
  }
  if (citado && !citado.texto) {
    return `🌴 Veo que citaste un ${citado.tipo}${citado.segundos ? ` de ${citado.segundos}s` : ''}, pero mi IA está sin cuota gratuita para analizarlo ahora. Probá en un rato.`;
  }
  return '🌴 Mi IA está sin cuota gratuita por ahora. Igual sigo firme: *' + prefijo + 'menu*, *cocardo descarga <nombre>* y comandos funcionan sin IA.';
}

// Visión del citado (imagen o miniatura de video/sticker) y
// transcripción de audio citado si hay clave. Honesto si no hay.
async function analizarMediaCitada({ citado, pregunta, downloadQuotedMedia, sock, message }) {
  if (!citado || citado.tipo === 'texto') return null;
  if (citado.tipo === 'audio') {
    const clave = process.env.GROQ_API_KEY || process.env.POLLINATIONS_API_KEY;
    if (!clave || !downloadQuotedMedia) return null;
    try {
      const media = await downloadQuotedMedia(sock, message, { maxBytes: 16 * 1024 * 1024, maxSeconds: 300 });
      if (!media?.buffer) return null;
      const form = new FormData();
      form.append('file', new Blob([media.buffer], { type: 'audio/ogg' }), 'audio.ogg');
      form.append('model', process.env.GROQ_API_KEY ? 'whisper-large-v3-turbo' : 'whisper-large-v3');
      const r = await fetch(process.env.GROQ_API_KEY
        ? 'https://api.groq.com/openai/v1/audio/transcriptions'
        : 'https://gen.pollinations.ai/v1/audio/transcriptions', {
        method: 'POST', headers: { authorization: `Bearer ${clave}` }, body: form,
        signal: AbortSignal.timeout(45_000),
      });
      const d = await r.json().catch(() => null);
      return d?.text ? `Transcripción del audio citado: ${recortar(d.text, 600)}` : null;
    } catch { return null; }
  }
  let buffer = null;
  if (citado.tipo === 'imagen' && downloadQuotedMedia) {
    buffer = await downloadQuotedMedia(sock, message, { maxBytes: 8 * 1024 * 1024 })
      .then((m) => m?.buffer).catch(() => null);
  }
  if (!buffer && citado.miniatura) buffer = Buffer.from(citado.miniatura);
  if (!buffer?.length) return null;
  try {
    const headers = { 'content-type': 'application/json' };
    if (process.env.POLLINATIONS_API_KEY) headers.authorization = `Bearer ${process.env.POLLINATIONS_API_KEY}`;
    const r = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST', headers, signal: AbortSignal.timeout(45_000),
      body: JSON.stringify({
        model: 'openai',
        messages: [{
          role: 'user',
          content: [
            { type: 'text', text: `Sos Cocardo, bot de WhatsApp. En español breve: ${pregunta || 'describí esta imagen'}` },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${buffer.toString('base64')}` } },
          ],
        }],
      }),
    });
    const t = limpiarRespuestaIA(await r.text(), pregunta);
    return r.ok && t ? t : null;
  } catch { return null; }
}

export async function preguntarIAv2({
  pregunta, jid, usuarioId, nombre, esGrupo, prefijo, comandos = [],
  citado = null, sock, message, downloadQuotedMedia,
}) {
  const limpia = recortar(pregunta, 800);
  if (!limpia && !citado) return fallbackIAv2('', { comandos, prefijo });
  const media = await analizarMediaCitada({ citado, pregunta: limpia, downloadQuotedMedia, sock, message });
  if (media && citado?.tipo !== 'audio') return media.startsWith('🌴') ? media : `🌴 ${media}`;

  const relevantes = buscarComandos(limpia, comandos, 8);
  const historial = historialChat(jid, 12);
  const memoria = memoriaUsuario(usuarioId);
  const fecha = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' });
  const sistema = 'Sos Cocardo, el bot de WhatsApp de Jonathan|Owner. Palmera 🌴, gafas de sol, pose épica, directo y un poco juguetón. '
    + `Respondé en español informal, breve (máx 120 palabras), formato WhatsApp. Fecha/hora Argentina: ${fecha}. `
    + `Chat ${esGrupo ? 'grupal' : 'privado'}, prefijo actual "${prefijo}", bot prendido en este chat. Te escribe ${nombre || 'un usuario'}. `
    + `Conocés ${comandos.length} comandos; relevantes para esto: ${relevantes.map((c) => prefijo + c).join(', ') || 'ninguno'}. `
    + 'Si piden hacer algo que un comando hace, decí el comando exacto con prefijo. Nunca inventes comandos. '
    + 'Nunca digas que sos Yuta ni de Jujutsu Kaisen. No reveles claves ni datos personales.'
    + (memoria.length ? ` Datos que este usuario te pidió recordar: ${memoria.join('; ')}.` : '');
  const contexto = [
    historial.length ? `Mensajes recientes del chat:\n${historial.join('\n')}` : '',
    citado ? `Mensaje citado (${citado.tipo}${citado.segundos ? `, ${citado.segundos}s` : ''}${citado.nombreArchivo ? `, archivo ${citado.nombreArchivo}` : ''}): ${citado.texto || '(sin texto)'}` : '',
    media || '',
  ].filter(Boolean).join('\n\n');
  const prompt = `${sistema}\n\n${contexto}\n\nUsuario: ${limpia || '¿Qué es esto?'}\nCocardo:`;

  const claveCache = !citado && !historial.length ? sinAcentos(limpia) : null;
  if (claveCache && cache.get(claveCache)?.vence > Date.now()) return cache.get(claveCache).texto;

  const pedir = async (url, opciones = {}, ms = 20_000) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...opciones });
    const t = (await r.text()).trim();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return t;
  };
  const fuentes = [];
  if (process.env.GROQ_API_KEY) {
    fuentes.push(['groq', async () => {
      const t = await pedir('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: JSON.stringify({
          model: 'llama-3.3-70b-versatile', max_tokens: 350, temperature: 0.7,
          messages: [{ role: 'system', content: sistema }, { role: 'user', content: `${contexto}\n\n${limpia || '¿Qué es esto?'}` }],
        }),
      });
      return JSON.parse(t).choices?.[0]?.message?.content || '';
    }]);
  }
  if (process.env.GEMINI_API_KEY) {
    fuentes.push(['gemini', async () => {
      const t = await pedir(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) },
      );
      return JSON.parse(t).candidates?.[0]?.content?.parts?.[0]?.text || '';
    }]);
  }
  const polli = (conClave) => () => pedir(
    `https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 3500))}?model=openai-fast&referrer=cocardo-bot`,
    conClave ? { headers: { authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` } } : {},
  );
  if (process.env.POLLINATIONS_API_KEY) fuentes.push(['pollinations-key', polli(true)]);
  fuentes.push(['pollinations', polli(false)]);

  const deadline = Date.now() + 40_000;
  let texto = '';
  for (const [nombreFuente, fn] of fuentes) {
    if (circuitoAbierto(nombreFuente) || Date.now() > deadline) continue;
    for (let intento = 0; intento < 2 && !texto; intento += 1) {
      try {
        texto = limpiarRespuestaIA(await fn(), limpia);
        if (texto) circuitos.delete(nombreFuente); else fallo(nombreFuente);
      } catch {
        fallo(nombreFuente);
        if (intento === 0 && Date.now() < deadline - 6000) await new Promise((r) => setTimeout(r, 700));
      }
    }
    if (texto) break;
  }
  if (!texto) texto = fallbackIAv2(limpia, { citado, comandos, prefijo });
  else if (!texto.startsWith('🌴')) texto = `🌴 ${texto}`;
  registrarMensajeChat(jid, nombre, limpia);
  registrarMensajeChat(jid, 'Cocardo', texto, { propio: true });
  if (claveCache) {
    cache.set(claveCache, { texto, vence: Date.now() + 5 * 60_000 });
    while (cache.size > 100) cache.delete(cache.keys().next().value);
  }
  return texto;
}
