// Comandos estilo teto agregados a Cocardo (2027-01-01, pedido de
// Jonathan): alias de comandos existentes + comandos nuevos livianos
// y funcionales. Sin economía, sin NSFW, sin spam/OTP/doxeo.
// Todo estado propio vive en DATA_DIR (JSON chicos, escritura diferida).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';
import { isBotOn, setBotOn } from './chat-state.js';
import { tiktokPublicacion, tiktokBuscar, descargarArchivo } from './social.js';
import { contextoDescargaCanal } from './commands-canal.js';
import { camposNotaVoz } from './ondas.js';
const marcaCanal = (ctx) => { const c = contextoDescargaCanal(ctx.sock); return c ? { contextInfo: c } : {}; };

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const need = (input, ejemplo) => {
  if (!input?.trim()) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  return input.trim();
};

// Alias teto -> comando Cocardo existente (verificado contra el
// registro vivo; ninguno pisa un comando real).
export const ALIAS_TETO = {
  cal: 'calcular', tiempo: 'clima', whatmusic: 'shazam',
  enhance: 'hd', remini: 'hd', gp: 'infogrupo', poll: 'encuesta',
  getpic: 'pfp', saudio: 'saud', play2: 'play', aio: 'dl',
  pinvid: 'pinvideo', tiktoks: 'tiktoksearch', yts: 'ytsearch',
  estado: 'botinfo', say: 'decir', matematicas: 'mates',
  buscarpalabra: 'sopa', pareja: 'ship', groupname: 'gpname',
  groupdesc: 'gpdesc', mediafiresearch: 'mfsearch', warn: 'advertir',
  warning: 'advertir', rollwaifu: 'roll', rw: 'roll', ginfo: 'gachainfo',
  aibanana: 'editar', infoanime: 'anime',
  stickerpack: 'ttsticker', getpack: 'ttsticker',
};

// ---------------------------------------------------------------- estado
const ARCHIVO = join(config.dataDir, 'teto-estado.json');
let estado = null;
let guardarTimer = null;
function cargar() {
  if (estado) return estado;
  try { estado = JSON.parse(readFileSync(ARCHIVO, 'utf8')); } catch { estado = {}; }
  estado.xp ||= {}; estado.meta ||= {}; estado.perfil ||= {};
  estado.sugerencias ||= []; estado.reportes ||= [];
  estado.actividad ||= {}; estado.ultimoXp ||= {};
  return estado;
}
function guardar() {
  if (guardarTimer) return;
  guardarTimer = setTimeout(() => {
    guardarTimer = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      writeFileSync(ARCHIVO, JSON.stringify(estado));
    } catch {}
  }, 2000);
  guardarTimer.unref?.();
}

// XP por usar comandos (con freno de 60 s por usuario) + actividad en
// grupos para fantasmas. Lo llama handleCommand en cada mensaje.
export function registrarActividadXp(jid, senderJid) {
  if (!senderJid) return;
  const e = cargar();
  if (jid?.endsWith('@g.us')) {
    e.actividad[jid] ||= {};
    e.actividad[jid][senderJid] = Date.now();
  }
  const ahora = Date.now();
  if (ahora - (e.ultimoXp[senderJid] || 0) >= 60_000) {
    e.ultimoXp[senderJid] = ahora;
    e.xp[senderJid] = (e.xp[senderJid] || 0) + 5;
  }
  guardar();
}
const nivelDe = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1;
const nombreCorto = (jid) => {
  const d = String(jid).split('@')[0].split(':')[0].replace(/\D/g, '');
  return d ? `····${d.slice(-4)}` : 'usuario';
};
const mencionDe = (jid) => `@${String(jid).split('@')[0].split(':')[0]}`;

// ------------------------------------------------------------- stickers
function exifConMeta(webp, pack, autor) {
  if (!Buffer.isBuffer(webp) || webp.length < 21
    || webp.toString('latin1', 0, 4) !== 'RIFF'
    || webp.toString('latin1', 8, 12) !== 'WEBP') return webp;
  // Quitar EXIF anterior (chunk a chunk) para poder reemplazarlo.
  const chunks = [];
  let offset = 12;
  let esVp8x = false;
  while (offset + 8 <= webp.length) {
    const tag = webp.toString('latin1', offset, offset + 4);
    const size = webp.readUInt32LE(offset + 4);
    if (tag === 'VP8X') esVp8x = true;
    if (tag !== 'EXIF') chunks.push(webp.subarray(offset, offset + 8 + size + (size % 2)));
    offset += 8 + size + (size % 2);
  }
  if (!esVp8x) return webp; // sin VP8X no se puede marcar EXIF
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': 'cocardo-bot',
    'sticker-pack-name': pack || config.botName,
    'sticker-pack-publisher': autor || config.ownerName,
    emojis: ['🌴'],
  }), 'utf8');
  const exif = Buffer.alloc(22 + json.length);
  exif.write('II*\0', 0, 'latin1');
  exif.writeUInt32LE(8, 4); exif.writeUInt16LE(1, 8);
  exif.writeUInt16LE(0x5741, 10); exif.writeUInt16LE(7, 12);
  exif.writeUInt32LE(json.length, 14); exif.writeUInt32LE(22, 18);
  json.copy(exif, 22);
  const chunk = Buffer.alloc(8 + exif.length + (exif.length % 2));
  chunk.write('EXIF', 0, 'latin1');
  chunk.writeUInt32LE(exif.length, 4);
  exif.copy(chunk, 8);
  const cuerpo = Buffer.concat([...chunks, chunk]);
  const salida = Buffer.alloc(12 + cuerpo.length);
  salida.write('RIFF', 0, 'latin1');
  salida.writeUInt32LE(4 + cuerpo.length, 4);
  salida.write('WEBP', 8, 'latin1');
  cuerpo.copy(salida, 12);
  salida[20] |= 0x08;
  return salida;
}

const FUENTES = [
  '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
  '/usr/share/fonts/truetype/noto/NotoSans-Bold.ttf',
  '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf',
];
const fuente = () => FUENTES.find((f) => existsSync(f)) || '';
const escaparDrawtext = (t) => t.replace(/\\/g, '\\\\').replace(/:/g, '\\:')
  .replace(/'/g, "\\'").replace(/%/g, '\\%').slice(0, 120);

async function stickerTexto(ctx, texto, { fondo = 'white', color = 'black', animado = false } = {}) {
  const f = fuente();
  const fontArg = f ? `fontfile=${f}:` : '';
  const lineas = [];
  let resto = texto.trim();
  while (resto.length > 18 && lineas.length < 4) {
    let corte = resto.lastIndexOf(' ', 18);
    if (corte < 6) corte = 18;
    lineas.push(resto.slice(0, corte).trim());
    resto = resto.slice(corte).trim();
  }
  if (resto) lineas.push(resto.slice(0, 36));
  const draw = lineas.map((l, i) =>
    `drawtext=${fontArg}text='${escaparDrawtext(l)}':fontsize=44:fontcolor=${color}:x=(w-text_w)/2:y=${190 + i * 56}`).join(',');
  const args = animado
    ? ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', `color=c=${fondo}:s=512x512:r=8:d=1.5`,
      '-vf', `${draw},hue=h='t*240',format=yuv420p`,
      '-vcodec', 'libwebp_anim', '-lossless', '0', '-q:v', '70', '-loop', '0', '-an', '-f', 'webp', 'pipe:1']
    : ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
      '-i', `color=c=${fondo}:s=512x512`,
      '-frames:v', '1', '-vf', `${draw},format=rgba`,
      '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '85', '-f', 'webp', 'pipe:1'];
  const webp = await ctx.ffmpegFromBuffer(Buffer.alloc(0), 'bin', () => args,
    { timeoutMs: 30_000 }).catch(() => null);
  if (!webp?.length) throw new Error('No pude crear el sticker de texto. Prueba con un texto más corto.');
  const meta = cargar().meta[ctx.senderJid] || {};
  return exifConMeta(webp, meta.pack, meta.autor);
}

// ---------------------------------------------------------------- juegos
const partidasTtt = new Map(); // jid -> { tablero, turno, rival }
const LINEAS_TTT = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
const ganadorTtt = (t) => {
  for (const [a, b, c] of LINEAS_TTT) if (t[a] && t[a] === t[b] && t[a] === t[c]) return t[a];
  return t.every(Boolean) ? 'empate' : null;
};
const tableroTexto = (t) => [0, 1, 2].map((f) =>
  [0, 1, 2].map((c) => t[f * 3 + c] || String(f * 3 + c + 1)).join(' │ ')).join('\n──┼──┼──\n');
function jugadaBotTtt(t) {
  const libres = t.map((v, i) => (v ? null : i)).filter((v) => v !== null);
  for (const marca of ['O', 'X']) {
    for (const i of libres) {
      const copia = [...t]; copia[i] = marca;
      if (ganadorTtt(copia) === marca) return i;
    }
  }
  return t[4] ? pick(libres) : 4;
}

const FACTOS = [
  'El que madruga, encuentra al bot despierto.',
  'No es lag, es que el grupo está pensando.',
  'Un sticker vale más que mil audios de 5 minutos.',
  'El admin que no responde, está en línea igual.',
  'La batería al 1% dura más que la paciencia en un grupo.',
  'Quien manda "jaja" sin reírse, es el 90% del grupo.',
];
const PIROPOS = [
  'Si fueras un comando, serías el favorito del menú.',
  'Tu foto de perfil debería ser el banner del bot.',
  'Ni el play más rápido descarga tan bien como tu sonrisa.',
  'Eres el sticker que todos quieren guardar.',
  'Contigo hasta el grupo silenciado se despierta.',
];
const GENIOS = [
  ['Tengo ciudades pero no casas, ríos pero no agua. ¿Qué soy?', 'un mapa'],
  ['Cuanto más me quitas, más grande soy. ¿Qué soy?', 'un agujero'],
  ['Tengo agujas pero no coso. ¿Qué soy?', 'un reloj'],
  ['Siempre viene pero nunca llega. ¿Qué es?', 'mañana'],
  ['Tiene dientes pero no muerde. ¿Qué es?', 'un peine'],
];
const genioActivo = new Map();

async function miembrosGrupo(ctx) {
  if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
  const metadata = await ctx.sock.groupMetadata(ctx.jid);
  return metadata.participants.map((x) => x.id);
}
async function responderMenciones(ctx, texto, jids) {
  await ctx.sock.sendMessage(ctx.jid, { text: texto, mentions: jids }, { quoted: ctx.message });
}

// -------------------------------------------------------------- comandos
export const TETO_COMMANDS = {
  // Descargas
  tikaudio: async (ctx) => {
    const link = ctx.input.match(/https?:\/\/\S+/)?.[0];
    if (link) {
      const pub = await tiktokPublicacion(link);
      if (!pub.audioUrl) throw new Error('Ese TikTok no trae audio descargable.');
      const archivo = await descargarArchivo(pub.audioUrl, 20 * 1024 * 1024);
      const ogg = await ctx.ffmpegFromBuffer(archivo.buffer, 'm4a', (input) => [
        '-hide_banner', '-loglevel', 'error', '-i', input, '-vn',
        '-ac', '1', '-ar', '48000',
        '-codec:a', 'libopus', '-b:a', '96k', '-compression_level', '0', '-f', 'ogg', 'pipe:1',
      ], { timeoutMs: 60_000 });
      const { _ondas, ...notaVoz } = await camposNotaVoz(ogg);
      await ctx.reply({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ...notaVoz, fileName: 'tiktok-audio.ogg', ...marcaCanal(ctx) });
      return;
    }
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media || media.kind !== 'video') {
      throw new Error(`Pega un link de TikTok o cita un video: *${p}tikaudio* <link>`);
    }
    const ogg = await ctx.ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
      '-hide_banner', '-loglevel', 'error', '-i', input, '-vn',
      '-ac', '1', '-ar', '48000',
      '-codec:a', 'libopus', '-b:a', '96k', '-compression_level', '0', '-f', 'ogg', 'pipe:1',
    ], { timeoutMs: 60_000 });
    const { _ondas, ...notaVoz } = await camposNotaVoz(ogg);
    await ctx.reply({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ...notaVoz, fileName: 'tiktok-audio.ogg', ...marcaCanal(ctx) });
  },
  gitclone: async (ctx) => {
    const m = need(ctx.input, 'gitclone https://github.com/usuario/repo')
      .match(/github\.com\/([\w.-]+)\/([\w.-]+?)(?:\.git)?(?:\/|$)/i);
    if (!m) throw new Error(`Pega un repo de GitHub. Ejemplo: *${p}gitclone* https://github.com/usuario/repo`);
    const [, owner, repo] = m;
    for (const rama of ['main', 'master']) {
      try {
        const archivo = await descargarArchivo(
          `https://codeload.github.com/${owner}/${repo}/zip/refs/heads/${rama}`,
          50 * 1024 * 1024);
        await ctx.reply({
          document: archivo.buffer, mimetype: 'application/zip',
          fileName: `${repo}-${rama}.zip`,
          caption: `📦 *${owner}/${repo}* (rama ${rama})`, ...marcaCanal(ctx),
        });
        return;
      } catch { /* probar la otra rama */ }
    }
    throw new Error('No pude bajar ese repo (¿existe? ¿rama main/master? ¿pesa más de 50 MB?).');
  },
  tiktokrandom: async (ctx) => {
    const tema = ctx.input.trim() || pick(['edit anime', 'phonk edit', 'goku edit', 'futbol edit', 'meme']);
    const videos = await tiktokBuscar(tema, 10);
    if (!videos.length) throw new Error(`No encontré TikToks de *${tema}*.`);
    const elegido = pick(videos);
    try {
      const archivo = await descargarArchivo(elegido.url, 30 * 1024 * 1024);
      await ctx.reply({ video: archivo.buffer, mimetype: 'video/mp4', caption: `🎵 ${elegido.titulo || tema}\n@${elegido.autor}`, ...marcaCanal(ctx) });
    } catch {
      await ctx.reply({ text: `🎵 TikTok random de *${tema}*:\n${elegido.titulo || ''}\n@${elegido.autor}\n${elegido.url}` });
    }
  },
  lyrics: async (ctx) => {
    const q = need(ctx.input, 'lyrics montagem apollo');
    const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(q)}`,
      { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const datos = res?.ok ? await res.json().catch(() => []) : [];
    const hit = datos.find((d) => d.plainLyrics);
    if (!hit) throw new Error(`No encontré la letra de *${q}*. Prueba con artista + canción.`);
    await ctx.reply({ text: `🎤 *${hit.trackName}* — ${hit.artistName}\n\n${hit.plainLyrics.slice(0, 3500)}` });
  },

  // Stickers
  setmeta: async (ctx) => {
    const [pack, autor] = need(ctx.input, 'setmeta Mi Pack | Jonathan').split('|').map((s) => s.trim());
    cargar().meta[ctx.senderJid] = { pack: pack.slice(0, 40), autor: (autor || '').slice(0, 40) };
    guardar();
    await ctx.reply({ text: `🎨 Pack de stickers guardado: *${pack}*${autor ? ` · autor *${autor}*` : ''}.\nSe aplica con *${p}wm* citando un sticker y en los stickers de texto.` });
  },
  delmeta: async (ctx) => {
    delete cargar().meta[ctx.senderJid];
    guardar();
    await ctx.reply({ text: '🎨 Pack personal borrado. Vuelves al pack de Cocardo.' });
  },
  wm: async (ctx) => {
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media || media.kind !== 'sticker') throw new Error(`Cita un sticker y escribe *${p}wm* para cambiarle el pack.`);
    const meta = cargar().meta[ctx.senderJid] || {};
    const [pack, autor] = ctx.input.split('|').map((s) => s.trim());
    await ctx.reply({ sticker: exifConMeta(media.buffer, pack || meta.pack, autor || meta.autor) });
  },
  qc: async (ctx) => {
    const texto = ctx.input.trim() || ctx.quotedText || '';
    if (!texto) throw new Error(`Ejemplo: *${p}qc* hola grupo (o cita un mensaje)`);
    await ctx.reply({ sticker: await stickerTexto(ctx, texto, { fondo: '0x1f2c34', color: 'white' }) });
  },
  brat: async (ctx) => {
    await ctx.reply({ sticker: await stickerTexto(ctx, need(ctx.input, 'brat hola')) });
  },
  ttp: async (ctx) => {
    await ctx.reply({ sticker: await stickerTexto(ctx, need(ctx.input, 'ttp hola'), { fondo: '0x111111', color: 'white' }) });
  },
  attp: async (ctx) => {
    await ctx.reply({
      sticker: await stickerTexto(ctx, need(ctx.input, 'attp hola'), { fondo: '0x222222', color: 'white', animado: true }),
      isAnimated: true,
    });
  },
  emojimix: async (ctx) => {
    const emojis = [...ctx.input.trim()].filter((c) => /\p{Extended_Pictographic}/u.test(c));
    if (emojis.length < 2) throw new Error(`Ejemplo: *${p}emojimix* 😀🔥`);
    const codigo = (e) => [...e].map((c) => c.codePointAt(0).toString(16)).join('-');
    const urls = emojis.slice(0, 2).map((e) =>
      `https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/72x72/${codigo(e)}.png`);
    const imgs = [];
    for (const url of urls) {
      const archivo = await descargarArchivo(url, 2 * 1024 * 1024).catch(() => null);
      if (!archivo) throw new Error('No encontré uno de esos emojis. Prueba con otros.');
      imgs.push(archivo.buffer);
    }
    // Componer lado a lado sobre fondo transparente con ffmpeg.
    const { mkdtempSync, writeFileSync, rmSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const dir = mkdtempSync(join(tmpdir(), 'cocardo-mix-'));
    try {
      writeFileSync(join(dir, 'a.png'), imgs[0]);
      writeFileSync(join(dir, 'b.png'), imgs[1]);
      const webp = await ctx.ffmpegFromBuffer(Buffer.alloc(0), 'bin', () => [
        '-hide_banner', '-loglevel', 'error',
        '-i', join(dir, 'a.png'), '-i', join(dir, 'b.png'),
        '-filter_complex',
        '[0:v]scale=300:300[a];[1:v]scale=300:300[b];color=c=0x00000000:s=512x512,format=rgba[bg];[bg][a]overlay=20:106[tmp];[tmp][b]overlay=192:106,format=rgba',
        '-frames:v', '1', '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '85', '-f', 'webp', 'pipe:1',
      ], { timeoutMs: 30_000 });
      const meta = cargar().meta[ctx.senderJid] || {};
      await ctx.reply({ sticker: exifConMeta(webp, meta.pack, meta.autor) });
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  },

  // Herramientas
  fake: async (ctx) => {
    const target = ctx.mentions?.[0] || ctx.quotedParticipant;
    const texto = ctx.input.replace(/@\d+/g, '').trim();
    if (!target || !texto) throw new Error(`Ejemplo: *${p}fake* @usuario yo dije esto`);
    await ctx.sock.sendMessage(ctx.jid, { text: '👆 (mensaje de broma, no lo escribió esa persona)' }, {
      quoted: {
        key: { remoteJid: ctx.jid, id: `FAKE${Date.now()}`, participant: target, fromMe: false },
        message: { conversation: texto.slice(0, 300) },
      },
    });
  },
  sendvoice: async (ctx) => {
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media || !['audio', 'video'].includes(media.kind)) {
      throw new Error(`Cita un audio o video y escribe *${p}sendvoice*.`);
    }
    const ogg = await ctx.ffmpegFromBuffer(media.buffer, media.kind === 'video' ? 'mp4' : 'ogg', (input) => [
      '-hide_banner', '-loglevel', 'error', '-i', input, '-vn', '-ac', '1', '-ar', '48000',
      '-codec:a', 'libopus', '-b:a', '48k', '-f', 'ogg', 'pipe:1',
    ], { timeoutMs: 60_000 });
    const { _ondas, ...notaVoz } = await camposNotaVoz(ogg);
    await ctx.reply({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ...notaVoz });
  },
  todoc: async (ctx) => {
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media) throw new Error(`Cita una imagen, video o audio y escribe *${p}todoc*.`);
    const ext = { image: 'jpg', video: 'mp4', audio: 'ogg', sticker: 'webp', document: 'bin' }[media.kind] || 'bin';
    await ctx.reply({
      document: media.buffer,
      mimetype: media.data?.mimetype || 'application/octet-stream',
      fileName: `cocardo-${Date.now()}.${ext}`,
    });
  },
  length: async (ctx) => {
    const ancho = Math.min(1920, Math.max(64, Number(ctx.input.match(/\d+/)?.[0]) || 640));
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media || !['image', 'video'].includes(media.kind)) {
      throw new Error(`Cita una imagen o video: *${p}length* 640`);
    }
    if (media.kind === 'image') {
      const jpg = await ctx.ffmpegFromBuffer(media.buffer, 'jpg', (input) => [
        '-hide_banner', '-loglevel', 'error', '-i', input,
        '-vf', `scale=${ancho}:-2`, '-frames:v', '1', '-f', 'image2', 'pipe:1',
      ], { timeoutMs: 30_000 });
      await ctx.reply({ image: jpg, caption: `📐 Ancho ${ancho}px` });
    } else {
      const mp4 = await ctx.ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
        '-hide_banner', '-loglevel', 'error', '-i', input,
        '-vf', `scale=${ancho}:-2`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
        '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k',
        '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
      ], { timeoutMs: 90_000 });
      await ctx.reply({ video: mp4, mimetype: 'video/mp4', caption: `📐 Ancho ${ancho}px` });
    }
  },
  sug: async (ctx) => {
    const e = cargar();
    if (ctx.input.trim().toLowerCase() === 'lista' && ctx.esOwner) {
      await ctx.reply({ text: e.sugerencias.length
        ? `💡 *Sugerencias*\n${e.sugerencias.slice(-15).map((s, i) => `${i + 1}. ${s.texto}`).join('\n')}`
        : '💡 Todavía no hay sugerencias.' });
      return;
    }
    e.sugerencias.push({ texto: need(ctx.input, 'sug un comando de memes').slice(0, 200), at: Date.now() });
    e.sugerencias = e.sugerencias.slice(-100);
    guardar();
    await ctx.reply({ text: '💡 Sugerencia guardada. ¡Gracias!' });
  },
  reporte: async (ctx) => {
    const e = cargar();
    if (ctx.input.trim().toLowerCase() === 'lista' && ctx.esOwner) {
      await ctx.reply({ text: e.reportes.length
        ? `🐞 *Reportes*\n${e.reportes.slice(-15).map((s, i) => `${i + 1}. ${s.texto}`).join('\n')}`
        : '🐞 Todavía no hay reportes.' });
      return;
    }
    e.reportes.push({ texto: need(ctx.input, 'reporte el play tardó mucho').slice(0, 200), at: Date.now() });
    e.reportes = e.reportes.slice(-100);
    guardar();
    await ctx.reply({ text: '🐞 Reporte guardado. Jonathan lo va a revisar.' });
  },

  // Perfil y niveles (sin economía: XP solo por usar comandos)
  level: async (ctx) => {
    const objetivo = ctx.mentions?.[0] || ctx.quotedParticipant || ctx.senderJid;
    const xp = cargar().xp[objetivo] || 0;
    await responderMenciones(ctx,
      `⭐ ${mencionDe(objetivo)} · Nivel *${nivelDe(xp)}* · XP *${xp}*`, [objetivo]);
  },
  lb: async (ctx) => {
    const top = Object.entries(cargar().xp).sort((a, b) => b[1] - a[1]).slice(0, 10);
    if (!top.length) throw new Error('Todavía nadie tiene XP. Usa comandos y suma puntos.');
    await responderMenciones(ctx,
      `🏆 *Top de niveles*\n${top.map(([jid, xp], i) =>
        `${i + 1}. ${mencionDe(jid)} · Nivel ${nivelDe(xp)} · ${xp} XP`).join('\n')}`,
      top.map(([jid]) => jid));
  },
  confesiones: async (ctx) => {
    const texto = need(ctx.input, 'confesiones me gusta alguien del grupo').slice(0, 500);
    await ctx.sock.sendMessage(ctx.jid, {
      text: `🤫 *Confesión anónima*\n\n${texto}`,
    });
  },
  setgenre: async (ctx) => {
    const e = cargar();
    e.perfil[ctx.senderJid] = { ...e.perfil[ctx.senderJid], genero: need(ctx.input, 'setgenre femenino').slice(0, 30) };
    guardar();
    await ctx.reply({ text: '👤 Género guardado en tu perfil.' });
  },
  delgenre: async (ctx) => {
    const e = cargar();
    if (e.perfil[ctx.senderJid]) delete e.perfil[ctx.senderJid].genero;
    guardar();
    await ctx.reply({ text: '👤 Género borrado de tu perfil.' });
  },
  setbirth: async (ctx) => {
    const fecha = need(ctx.input, 'setbirth 15/03/2005');
    if (!/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(fecha)) throw new Error(`Formato: *${p}setbirth* 15/03/2005`);
    const e = cargar();
    e.perfil[ctx.senderJid] = { ...e.perfil[ctx.senderJid], nacimiento: fecha };
    guardar();
    await ctx.reply({ text: '🎂 Fecha de nacimiento guardada.' });
  },
  delbirth: async (ctx) => {
    const e = cargar();
    if (e.perfil[ctx.senderJid]) delete e.perfil[ctx.senderJid].nacimiento;
    guardar();
    await ctx.reply({ text: '🎂 Fecha de nacimiento borrada.' });
  },
  setdescription: async (ctx) => {
    const e = cargar();
    e.perfil[ctx.senderJid] = { ...e.perfil[ctx.senderJid], descripcion: need(ctx.input, 'setdescription Amo el anime').slice(0, 120) };
    guardar();
    await ctx.reply({ text: '📝 Descripción guardada.' });
  },
  deldescription: async (ctx) => {
    const e = cargar();
    if (e.perfil[ctx.senderJid]) delete e.perfil[ctx.senderJid].descripcion;
    guardar();
    await ctx.reply({ text: '📝 Descripción borrada.' });
  },
  perfilcocardo: async (ctx) => {
    const e = cargar();
    const perfil = e.perfil[ctx.senderJid] || {};
    const xp = e.xp[ctx.senderJid] || 0;
    await ctx.reply({ text:
`🌴 *Tu perfil Cocardo*
⭐ Nivel ${nivelDe(xp)} · ${xp} XP
👤 Género: ${perfil.genero || 'sin definir'}
🎂 Nacimiento: ${perfil.nacimiento || 'sin definir'}
📝 ${perfil.descripcion || 'Sin descripción'}` });
  },

  // Grupos
  grupo: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    const accion = ctx.input.trim().toLowerCase();
    if (['abrir', 'open'].includes(accion) || ['cerrar', 'close'].includes(accion)) {
      if (!ctx.esOwner) throw new Error('🔒 Solo el owner puede abrir/cerrar el grupo con el bot.');
      const abrir = ['abrir', 'open'].includes(accion);
      await ctx.sock.groupSettingUpdate(ctx.jid, abrir ? 'not_announcement' : 'announcement');
      await ctx.reply({ text: abrir ? '🔓 Grupo abierto para todos.' : '🔒 Grupo cerrado: solo admins escriben.' });
      return;
    }
    const metadata = await ctx.sock.groupMetadata(ctx.jid);
    await ctx.reply({ text: `👥 *${metadata.subject}*\n🧑 Miembros: ${metadata.participants.length}\n📝 ${metadata.desc || 'Sin descripción'}\n\nAbrir/cerrar: *${p}grupo* abrir · *${p}grupo* cerrar` });
  },
  link: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    const code = await ctx.sock.groupInviteCode(ctx.jid);
    await ctx.reply({ text: `🔗 https://chat.whatsapp.com/${code}` });
  },
  restablecer: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    const code = await ctx.sock.groupRevokeInvite(ctx.jid);
    await ctx.reply({ text: `🔗 Link restablecido. Nuevo enlace:\nhttps://chat.whatsapp.com/${code}` });
  },
  add: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    const digitos = ctx.input.replace(/\D/g, '');
    if (digitos.length < 8 || digitos.length > 15) throw new Error(`Ejemplo: *${p}add* 5493511234567`);
    await ctx.sock.groupParticipantsUpdate(ctx.jid, [`${digitos}@s.whatsapp.net`], 'add');
    await ctx.reply({ text: `✅ Invitación enviada a +${digitos}.` });
  },
  linea: async (ctx) => {
    const metadata = await ctx.sock.groupMetadata(ctx.jid).catch(() => null);
    if (!metadata) throw new Error('Este comando es solo para grupos.');
    const admins = metadata.participants.filter((x) => x.admin).length;
    await ctx.reply({ text: `👥 *${metadata.subject}*\n🧑 Miembros: ${metadata.participants.length} · 👑 Admins: ${admins}\n(WhatsApp no muestra quién está en línea a los bots.)` });
  },
  fantasmas: async (ctx) => {
    const metadata = await ctx.sock.groupMetadata(ctx.jid).catch(() => null);
    if (!metadata) throw new Error('Este comando es solo para grupos.');
    const actividad = cargar().actividad[ctx.jid] || {};
    const fantasmas = metadata.participants
      .filter((x) => !actividad[x.id] && !x.admin)
      .map((x) => x.id);
    if (!fantasmas.length) {
      await ctx.reply({ text: '👻 No hay fantasmas registrados desde que el bot está activo en este grupo.' });
      return;
    }
    await responderMenciones(ctx,
      `👻 *Fantasmas* (sin actividad registrada por el bot): ${fantasmas.length}\n${fantasmas.slice(0, 30).map(mencionDe).join('\n')}`,
      fantasmas.slice(0, 30));
  },
  kickfantasmas: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    if (ctx.input.trim().toLowerCase() !== 'confirmar') {
      throw new Error(`⚠️ Esto saca del grupo a los fantasmas (máx 10, sin admins). Confirma con *${p}kickfantasmas* confirmar`);
    }
    const metadata = await ctx.sock.groupMetadata(ctx.jid);
    const actividad = cargar().actividad[ctx.jid] || {};
    const botJid = ctx.sock.user?.id?.split(':')[0];
    const fantasmas = metadata.participants
      .filter((x) => !actividad[x.id] && !x.admin && !x.id.startsWith(botJid || '∅'))
      .slice(0, 10).map((x) => x.id);
    if (!fantasmas.length) throw new Error('👻 No hay fantasmas para sacar.');
    await ctx.sock.groupParticipantsUpdate(ctx.jid, fantasmas, 'remove');
    await ctx.reply({ text: `👻 ${fantasmas.length} fantasma(s) fuera del grupo.` });
  },
  gpbanner: async (ctx) => {
    if (!ctx.isGroup) throw new Error('Este comando es solo para grupos.');
    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
    if (!media || media.kind !== 'image') throw new Error(`Cita una imagen y escribe *${p}gpbanner*.`);
    await ctx.sock.groupUpdateProfilePicture(ctx.jid, media.buffer);
    await ctx.reply({ text: '🖼️ Foto del grupo actualizada.' });
  },
  unbanchat: async (ctx) => {
    setBotOn(ctx.jid, true);
    await ctx.reply({ text: `✅ *${config.botName}* encendido en este chat.` });
  },

  // Juegos sociales
  amistad: async (ctx) => {
    const miembros = await miembrosGrupo(ctx);
    const elegido = pick(miembros.filter((m) => m !== ctx.senderJid)) || pick(miembros);
    await responderMenciones(ctx,
      `🤝 ${mencionDe(ctx.senderJid)}, tu nuevo amigo random es ${mencionDe(elegido)}. ¡Salúdalo!`,
      [ctx.senderJid, elegido]);
  },
  facto: async (ctx) => ctx.reply({ text: `📌 *Facto:* ${pick(FACTOS)}` }),
  piropo: async (ctx) => ctx.reply({ text: `💌 ${pick(PIROPOS)}` }),
  pregunta: async (ctx) => {
    const q = need(ctx.input, 'pregunta ¿hoy es mi día?');
    await ctx.reply({ text: `🔮 *${q}*\n${pick(['Sí, sin dudarlo.', 'Probablemente sí.', 'Todo apunta a que sí.', 'No lo creo.', 'Definitivamente no.', 'Pregunta de nuevo más tarde.', 'Las señales dicen que sí.', 'Mmm, dudoso.'])}` });
  },
  formarpareja: async (ctx) => {
    const miembros = await miembrosGrupo(ctx);
    if (miembros.length < 2) throw new Error('Hacen falta al menos 2 miembros.');
    const copia = [...miembros].sort(() => Math.random() - 0.5);
    await responderMenciones(ctx,
      `💘 Pareja formada: ${mencionDe(copia[0])} ❤️ ${mencionDe(copia[1])} · Compatibilidad ${50 + Math.floor(Math.random() * 51)}%`,
      copia.slice(0, 2));
  },
  formarpareja5: async (ctx) => {
    const miembros = await miembrosGrupo(ctx);
    const copia = [...miembros].sort(() => Math.random() - 0.5);
    const parejas = [];
    for (let i = 0; i + 1 < copia.length && parejas.length < 5; i += 2) parejas.push([copia[i], copia[i + 1]]);
    if (!parejas.length) throw new Error('Hacen falta al menos 2 miembros.');
    await responderMenciones(ctx,
      `💘 *Parejas del grupo*\n${parejas.map(([a, b], i) => `${i + 1}. ${mencionDe(a)} ❤️ ${mencionDe(b)}`).join('\n')}`,
      parejas.flat());
  },
  formartrio: async (ctx) => {
    const miembros = await miembrosGrupo(ctx);
    if (miembros.length < 3) throw new Error('Hacen falta al menos 3 miembros.');
    const copia = [...miembros].sort(() => Math.random() - 0.5).slice(0, 3);
    await responderMenciones(ctx,
      `👥 Trío formado: ${copia.map(mencionDe).join(' · ')}`, copia);
  },
  pvp: async (ctx) => {
    const rival = ctx.mentions?.[0] || ctx.quotedParticipant;
    const opciones = ['piedra', 'papel', 'tijera'];
    const mia = opciones.find((o) => ctx.input.toLowerCase().includes(o)) || pick(opciones);
    const suya = pick(opciones);
    const gana = (a, b) => (a === 'piedra' && b === 'tijera')
      || (a === 'papel' && b === 'piedra') || (a === 'tijera' && b === 'papel');
    const emoji = { piedra: '🪨', papel: '📄', tijera: '✂️' };
    const resultado = mia === suya ? '🤝 Empate'
      : gana(mia, suya) ? `🏆 ¡Ganaste, ${mencionDe(ctx.senderJid)}!`
        : `🏆 Ganó ${rival ? mencionDe(rival) : 'el bot'}`;
    await responderMenciones(ctx,
      `⚔️ *PvP piedra, papel o tijera*\n${mencionDe(ctx.senderJid)}: ${emoji[mia]} ${mia}\n${rival ? mencionDe(rival) : '🤖 Cocardo'}: ${emoji[suya]} ${suya}\n${resultado}`,
      [ctx.senderJid, ...(rival ? [rival] : [])]);
  },
  ttt: async (ctx) => {
    const arg = ctx.input.trim().toLowerCase();
    let partida = partidasTtt.get(ctx.jid);
    if (arg === 'nuevo' || !partida) {
      partida = { tablero: Array(9).fill(''), turno: 'X' };
      partidasTtt.set(ctx.jid, partida);
      await ctx.reply({ text: `❌⭕ *Tres en raya vs Cocardo*\n${tableroTexto(partida.tablero)}\n\nEres ❌. Juega con *${p}ttt* <1-9>` });
      return;
    }
    const pos = Number(arg) - 1;
    if (!Number.isInteger(pos) || pos < 0 || pos > 8 || partida.tablero[pos]) {
      throw new Error(`Elige una casilla libre del 1 al 9: *${p}ttt* 5 (nueva partida: *${p}ttt* nuevo)`);
    }
    partida.tablero[pos] = 'X';
    let fin = ganadorTtt(partida.tablero);
    if (!fin) {
      partida.tablero[jugadaBotTtt(partida.tablero)] = 'O';
      fin = ganadorTtt(partida.tablero);
    }
    if (fin) partidasTtt.delete(ctx.jid);
    await ctx.reply({ text: `❌⭕ *Tres en raya*\n${tableroTexto(partida.tablero)}\n\n${fin === 'X' ? '🏆 ¡Ganaste!' : fin === 'O' ? '🤖 Ganó Cocardo.' : fin === 'empate' ? '🤝 Empate.' : `Tu turno: *${p}ttt* <1-9>`}` });
  },
  delttt: async (ctx) => {
    partidasTtt.delete(ctx.jid);
    await ctx.reply({ text: '❌⭕ Partida de tres en raya borrada.' });
  },
  genio: async (ctx) => {
    const activo = genioActivo.get(ctx.jid);
    const arg = ctx.input.trim().toLowerCase();
    if (activo && arg) {
      const acerto = arg.includes(activo.respuesta.replace('un ', '').replace('una ', ''));
      genioActivo.delete(ctx.jid);
      await ctx.reply({ text: acerto
        ? `🧞 ¡Correcto! Era *${activo.respuesta}*. El genio te concede un deseo (de mentira).`
        : `🧞 No era. La respuesta era *${activo.respuesta}*.` });
      return;
    }
    const [pregunta, respuesta] = pick(GENIOS);
    genioActivo.set(ctx.jid, { respuesta });
    await ctx.reply({ text: `🧞 *El genio pregunta:*\n${pregunta}\n\nResponde con *${p}genio* <tu respuesta>` });
  },

  // Colección / anime (SFW)
  charimage: async (ctx) => {
    const res = await fetch('https://nekos.best/api/v2/waifu',
      { signal: AbortSignal.timeout(15_000) }).catch(() => null);
    const datos = res?.ok ? await res.json().catch(() => null) : null;
    const url = datos?.results?.[0]?.url;
    if (!url) throw new Error('No pude traer una imagen ahora. Prueba de nuevo.');
    await ctx.reply({ image: { url }, caption: '🎭 Personaje anime random' });
  },
  slist: async (ctx) => {
    await ctx.reply({ text: `🎭 *Series de la colección*\n${['Jujutsu Kaisen', 'One Piece', 'Naruto', 'Dragon Ball', 'Demon Slayer', 'Attack on Titan', 'Chainsaw Man', 'Spy x Family', 'Frieren', 'Solo Leveling'].map((s, i) => `${i + 1}. ${s}`).join('\n')}\n\nColecciona con *${p}roll* y guarda con *${p}claim*.` });
  },
  setclaimmsg: async (ctx) => {
    const e = cargar();
    e.perfil[ctx.senderJid] = { ...e.perfil[ctx.senderJid], claimMsg: need(ctx.input, 'setclaimmsg ¡Es mío!').slice(0, 100) };
    guardar();
    await ctx.reply({ text: '🎭 Mensaje de claim guardado.' });
  },
  setfav: async (ctx) => {
    const e = cargar();
    e.perfil[ctx.senderJid] = { ...e.perfil[ctx.senderJid], favorito: need(ctx.input, 'setfav Gojo').slice(0, 40) };
    guardar();
    await ctx.reply({ text: '⭐ Favorito guardado.' });
  },
  delfav: async (ctx) => {
    const e = cargar();
    if (e.perfil[ctx.senderJid]) delete e.perfil[ctx.senderJid].favorito;
    guardar();
    await ctx.reply({ text: '⭐ Favorito borrado.' });
  },
};

// Alias internos del módulo (mismo handler, otro nombre).
TETO_COMMANDS.ttaudio = TETO_COMMANDS.tikaudio;
TETO_COMMANDS.ttrandom = TETO_COMMANDS.tiktokrandom;
TETO_COMMANDS.fakereply = TETO_COMMANDS.fake;
TETO_COMMANDS.sendptt = TETO_COMMANDS.sendvoice;
TETO_COMMANDS.lyric = TETO_COMMANDS.lyrics;
TETO_COMMANDS.lboard = TETO_COMMANDS.lb;
TETO_COMMANDS.lvl = TETO_COMMANDS.level;
TETO_COMMANDS.amigorandom = TETO_COMMANDS.amistad;
TETO_COMMANDS.suit = TETO_COMMANDS.pvp;
TETO_COMMANDS.newcommand = TETO_COMMANDS.sug;
TETO_COMMANDS.reportar = TETO_COMMANDS.reporte;
TETO_COMMANDS.revoke = TETO_COMMANDS.restablecer;
TETO_COMMANDS['añadir'] = TETO_COMMANDS.add;
TETO_COMMANDS.agregar = TETO_COMMANDS.add;
TETO_COMMANDS.listonline = TETO_COMMANDS.linea;
TETO_COMMANDS.groupimg = TETO_COMMANDS.gpbanner;
TETO_COMMANDS.wimage = TETO_COMMANDS.charimage;
TETO_COMMANDS.waifuimage = TETO_COMMANDS.charimage;
TETO_COMMANDS.serielist = TETO_COMMANDS.slist;
TETO_COMMANDS.setclaim = TETO_COMMANDS.setclaimmsg;
TETO_COMMANDS.wfav = TETO_COMMANDS.setfav;
TETO_COMMANDS['tamaño'] = TETO_COMMANDS.length;
TETO_COMMANDS.setgenero = TETO_COMMANDS.setgenre;
TETO_COMMANDS.delgenero = TETO_COMMANDS.delgenre;
TETO_COMMANDS.setnacimiento = TETO_COMMANDS.setbirth;
TETO_COMMANDS.delnacimiento = TETO_COMMANDS.delbirth;

// Perfil seguro para contexto IA: XP/nivel y datos que el usuario
// cargó en su perfil Cocardo. Sin números ni fecha de nacimiento.
export function perfilXpUsuario(senderJids = []) {
  const e = cargar();
  const candidatos = (Array.isArray(senderJids) ? senderJids : [senderJids]).filter(Boolean);
  const clave = candidatos.find((j) => e.xp[j] || e.perfil[j]) || candidatos[0] || '';
  const xp = e.xp[clave] || 0;
  const perfil = e.perfil[clave] || {};
  return { xp, nivel: nivelDe(xp), descripcion: perfil.descripcion || '', favorito: perfil.favorito || '' };
}
