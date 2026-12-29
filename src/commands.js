// Comandos de YUTA BOT. Todos empiezan con el prefijo (¢ por defecto)
// y solo se ejecutan si los escribe el número vinculado (ver whatsapp.js).

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { downloadMediaMessage } from '@whiskeysockets/baileys';
import { config } from './config.js';
import { menuText, botInfoText } from './menu.js';
import { getBanner, setBanner, clearBanner } from './banner.js';
import { EXTRA_COMMANDS } from './commands-extra.js';
import { V3_COMMANDS, addXp } from './commands-v3.js';
import { V4_COMMANDS, preguntarIA, recordarCancion } from './commands-v4.js';
import {
  isUrl, searchYouTube, formatDuration, formatBytes, safeFilename,
} from './downloader.js';

const p = config.prefix;

// ---------------------------------------------------------------- helpers

function getText(message) {
  const m = message.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ''
  ).trim();
}

function getContext(message) {
  const m = message.message || {};
  return (
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.documentMessage?.contextInfo ||
    m.audioMessage?.contextInfo ||
    m.stickerMessage?.contextInfo ||
    {}
  );
}

function quotedMessage(message) {
  const context = getContext(message);
  if (!context.quotedMessage) return null;
  return {
    key: {
      remoteJid: message.key.remoteJid,
      id: context.stanzaId,
      participant: context.participant,
      fromMe: false,
    },
    message: context.quotedMessage,
  };
}

function mediaOf(message) {
  const m = message?.message || {};
  if (m.imageMessage) return { kind: 'image', data: m.imageMessage };
  if (m.videoMessage) return { kind: 'video', data: m.videoMessage };
  if (m.audioMessage) return { kind: 'audio', data: m.audioMessage };
  if (m.stickerMessage) return { kind: 'sticker', data: m.stickerMessage };
  if (m.documentMessage) return { kind: 'document', data: m.documentMessage };
  return null;
}

async function downloadQuotedMedia(sock, message) {
  const quoted = quotedMessage(message);
  const source = quoted && mediaOf(quoted) ? quoted : mediaOf(message) ? message : null;
  if (!source) return null;
  const buffer = await downloadMediaMessage(
    source,
    'buffer',
    {},
    { logger: undefined, reuploadRequest: sock.updateMediaMessage },
  );
  return { buffer, ...mediaOf(source) };
}

function ffmpegPipe(inputBuffer, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(config.ffmpegPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const chunks = [];
    let err = '';
    child.stdout.on('data', (d) => chunks.push(d));
    child.stderr.on('data', (d) => { err = (err + d).slice(-1000); });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg falló: ${err.slice(-200)}`));
      return resolve(Buffer.concat(chunks));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(inputBuffer || undefined);
  });
}

// ffmpeg sobre archivo temporal: los MP4 de WhatsApp traen el índice
// (moov) al final y por pipe no se puede buscar, lo que producía
// stickers en blanco. Con archivo real ffmpeg lee todos los frames.
// Metadata de pack/autor que WhatsApp espera en los stickers.
async function conMetadataSticker(webp) {
  try {
    const { Sticker, StickerTypes } = await import('wa-sticker-formatter');
    const sticker = new Sticker(webp, {
      pack: config.botName, author: config.ownerName,
      type: StickerTypes.FULL, quality: 70,
    });
    return await sticker.toBuffer();
  } catch {
    return webp;
  }
}

async function ffmpegFromBuffer(buffer, ext, buildArgs) {
  const dir = mkdtempSync(join(tmpdir(), 'yuta-'));
  const input = join(dir, `input.${ext}`);
  try {
    writeFileSync(input, buffer);
    return await ffmpegPipe(null, buildArgs(input));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Pide el archivo a la API propia (localhost) y devuelve el stream listo
// para que Baileys lo suba a WhatsApp sin guardarlo en disco.
async function fetchStreamFromApi({ url, type, document = false, fast = false }) {
  const params = new URLSearchParams({ url, type });
  if (fast) params.set('fast', '1');
  if (document) params.set('document', '1');
  const response = await fetch(`http://127.0.0.1:${config.port}/api/stream?${params}`, {
    headers: config.apiKey ? { 'x-api-key': config.apiKey } : {},
    signal: AbortSignal.timeout(config.streamTimeoutMs),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'La API de descargas no pudo con ese enlace.');
  }
  const disposition = response.headers.get('content-disposition') || '';
  const nameMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  return {
    stream: Readable.fromWeb(response.body),
    filename: nameMatch ? decodeURIComponent(nameMatch[1]) : 'descarga',
    title: decodeURIComponent(response.headers.get('x-title') || ''),
  };
}

async function resolveYouTubeInput(input) {
  if (isUrl(input)) return { url: input, title: '' };
  const [first] = await searchYouTube(input, 1);
  if (!first) throw new Error('No encontré resultados para esa búsqueda.');
  return first;
}

// --------------------------------------------------------------- comandos

// Caché de descargas: repetir una canción sale al instante.
const cacheDir = join(config.dataDir, 'cache');
function cachePath(url, type) {
  const hash = createHash('sha1').update(`${type}:${url}`).digest('hex');
  return join(cacheDir, `${hash}.${type === 'audio' ? 'ogg' : 'mp4'}`);
}
function leerCache(url, type) {
  try {
    const file = cachePath(url, type);
    if (existsSync(file) && statSync(file).size > 10_000) return readFileSync(file);
  } catch {}
  return null;
}
function guardarCache(url, type, buffer) {
  try {
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cachePath(url, type), buffer);
    // Limpieza: máximo ~30 archivos en caché.
    const files = readdirSync(cacheDir)
      .map((f) => ({ f, t: statSync(join(cacheDir, f)).mtimeMs }))
      .sort((a, b) => a.t - b.t);
    while (files.length > 30) unlinkSync(join(cacheDir, files.shift().f));
  } catch {}
}

// Cola de descargas: una a la vez, con aviso si hay espera.
let colaDescargas = Promise.resolve();
let enCola = 0;
function encolarDescarga(sock, jid, message, fn) {
  enCola += 1;
  const posicion = enCola;
  if (posicion > 1) {
    sock.sendMessage(jid, {
      text: `⏳ En cola (posición ${posicion - 1}). Te lo mando apenas termine la anterior.`,
    }, { quoted: message }).catch(() => {});
  }
  const tarea = colaDescargas.then(fn, fn);
  colaDescargas = tarea.catch(() => {});
  return tarea.finally(() => { enCola -= 1; });
}

async function downloadCommand(sock, jid, message, { input, type, asDocument = false, label, sinTarjeta = false }) {
  if (!input) {
    return sock.sendMessage(jid, {
      text: `✿ Escribe un enlace o una búsqueda.\nEjemplo: *${p}${label}* lofi hip hop`,
    }, { quoted: message });
  }

  let target = input;
  let knownTitle = '';
  let found = null;
  if (['play', 'mp4', 'mp4doc', 'yt', 'ytaudio', 'ytmp4', 'ytmp3', 'audio', 'video', 'musica'].includes(label) && !isUrl(input)) {
    found = await resolveYouTubeInput(input);
    target = found.url;
    knownTitle = found.title;
    recordarCancion(knownTitle);
  } else if (!isUrl(input)) {
    throw new Error('Eso no parece un enlace. Pega el link completo (https://…).');
  }

  const cacheado = (type === 'audio' || type === 'video') && !asDocument
    ? leerCache(target, type) : null;
  if (cacheado) {
    const caption = sinTarjeta ? '✅ ¡Listo! 🌸' : `🎬 *${knownTitle || 'Descarga'}*\n🤖 ${config.botName} · ⚡ caché`;
    if (type === 'audio') {
      return sock.sendMessage(jid, {
        audio: cacheado, mimetype: 'audio/ogg; codecs=opus',
        fileName: safeFilename(knownTitle || 'audio', 'ogg'),
      }, { quoted: message });
    }
    return sock.sendMessage(jid, {
      video: cacheado, mimetype: 'video/mp4', caption,
    }, { quoted: message });
  }

  // La descarga arranca ya, en paralelo con la tarjeta.
  const descargaPromise = fetchStreamFromApi({
    url: target, type, document: asDocument, fast: Boolean(knownTitle),
  });
  descargaPromise.catch(() => {});

  // Tarjeta estilo bots grandes: banner de la canción + información.
  if (!sinTarjeta && (type === 'audio' || type === 'video')) {
    let info = found;
    if (!info?.thumbnail) {
      info = await fetch(`http://127.0.0.1:${config.port}/api/info?url=${encodeURIComponent(target)}`, {
        headers: config.apiKey ? { 'x-api-key': config.apiKey } : {},
      }).then((r) => r.json()).catch(() => null);
      if (info && !info.ok) info = null;
    }
    const titulo = info?.title || knownTitle || 'Descargando';
    const vistas = info?.views
      ? info.views >= 1e6 ? `${(info.views / 1e6).toFixed(1)}M views`
        : info.views >= 1e3 ? `${(info.views / 1e3).toFixed(1)}K views`
        : `${info.views} views`
      : '—';
    const peso = info?.filesize
      ? `≈ ${(info.filesize / 1024 / 1024).toFixed(1)} MB`
      : info?.duration ? `≈ ${(info.duration * (type === 'audio' ? 16 : 120) / 1024).toFixed(1)} MB` : '—';
    const tarjeta =
`「✦」 Descargando *${titulo}*

┊✦ Canal: *${info?.uploader || '—'}*
┊✰ Vistas: *${vistas}*
┊⏳ Duración: *${formatDuration(info?.duration || 0)}*
┊🎞️ Calidad: *${type === 'audio' ? 'Audio 128 kbps' : 'Video 720p'}*
┊⚖️ Peso: *${peso}*
┊🔗 Link: ${target}`;
    let enviada = false;
    if (info?.thumbnail) {
      try {
        const thumbRes = await fetch(info.thumbnail, { signal: AbortSignal.timeout(10_000) });
        if (thumbRes.ok) {
          const raw = Buffer.from(await thumbRes.arrayBuffer());
          const thumb = await ffmpegPipe(raw, [
            '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
            '-frames:v', '1', '-vf', 'scale=800:-2', '-q:v', '4',
            '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1',
          ]).catch(() => raw);
          await sock.sendMessage(jid, { image: thumb, caption: tarjeta }, { quoted: message });
          enviada = true;
        }
      } catch {}
    }
    if (!enviada) {
      await sock.sendMessage(jid, { text: tarjeta }, { quoted: message });
    }
  } else {
    await sock.sendMessage(jid, {
      text: `⏳ Descargando en stream directo${knownTitle ? `:\n*${knownTitle}*` : '…'}`,
    }, { quoted: message });
  }

  const { stream, filename, title } = await descargaPromise;
  const caption = sinTarjeta ? '✅ ¡Listo! 🌸' : `🎬 *${title || knownTitle || filename}*\n🤖 ${config.botName}`;

  if ((type === 'audio' || type === 'video') && !asDocument) {
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const buffer = Buffer.concat(chunks);
    guardarCache(target, type, buffer);
    if (type === 'audio') {
      return sock.sendMessage(jid, {
        audio: buffer, mimetype: 'audio/ogg; codecs=opus', fileName: filename,
      }, { quoted: message });
    }
    return sock.sendMessage(jid, {
      video: buffer, mimetype: 'video/mp4', caption,
    }, { quoted: message });
  }

  if (asDocument) {
    return sock.sendMessage(jid, {
      document: { stream },
      mimetype: type === 'audio' ? 'audio/ogg; codecs=opus' : 'video/mp4',
      fileName: filename,
      caption,
    }, { quoted: message });
  }
  if (type === 'audio') {
    return sock.sendMessage(jid, {
      audio: { stream },
      mimetype: 'audio/ogg; codecs=opus',
      fileName: filename,
    }, { quoted: message });
  }
  if (type === 'file') {
    return sock.sendMessage(jid, {
      document: { stream },
      mimetype: 'application/octet-stream',
      fileName: filename,
      caption,
    }, { quoted: message });
  }
  return sock.sendMessage(jid, {
    video: { stream },
    mimetype: 'video/mp4',
    caption,
  }, { quoted: message });
}

const DOWNLOAD_COMMANDS = {
  play: { type: 'audio' },
  yt: { type: 'audio' },
  ytaudio: { type: 'audio' },
  mp4: { type: 'video' },
  ytmp4: { type: 'video' },
  mp4doc: { type: 'video', asDocument: true },
  tiktok: { type: 'video' },
  tt: { type: 'video' },
  instagram: { type: 'video' },
  ig: { type: 'video' },
  reel: { type: 'video' },
  facebook: { type: 'video' },
  fb: { type: 'video' },
  twitter: { type: 'video' },
  x: { type: 'video' },
  pinterest: { type: 'video' },
  pin: { type: 'video' },
  mediafire: { type: 'file' },
  mf: { type: 'file' },
  dl: { type: 'video' },
  descargar: { type: 'video' },
  ytmp3: { type: 'audio' },
  audio: { type: 'audio' },
  video: { type: 'video' },
  musica: { type: 'audio' },
};

const ALL_COMMANDS = () => [
  ...Object.keys(DOWNLOAD_COMMANDS),
  ...Object.keys(EXTRA_COMMANDS),
  ...Object.keys(V3_COMMANDS),
  ...Object.keys(V4_COMMANDS),
  'menu', 'setbanner', 'ping', 'status', 'botinfo', 'owner', 'ytsearch',
  'info', 'sticker', 'saud', 'toaudio', 'toimage', 'tagall', 'close',
  'open', 'kick', 'promote', 'demote', 'dado', 'moneda', '8ball', 'ship',
  'del', 'ayuda',
];
function distancia(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1, dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
  }
  return dp[a.length][b.length];
}
function sugerencia(command) {
  const ordenados = ALL_COMMANDS()
    .map((c) => [distancia(command, c), c])
    .sort((a, b) => a[0] - b[0]);
  return ordenados[0][0] <= 3 ? ordenados[0][1] : null;
}

// "IA local" por reglas: entiende órdenes naturales sin prefijo.
// Ej: "yuta descarga montagem melodia" / "yuta descarga esto <link tt>"
function interpretarYuta(text) {
  const limpio = text.trim().replace(/^[¡!¿?\s]+/, '');
  const match = limpio.match(/^yuta\b[\s,:-]*(.*)$/i);
  if (!match) return null;
  const orden = match[1].trim();
  if (!orden) return { command: 'hola', input: '' };
  const url = orden.match(/https?:\/\/\S+/)?.[0];
  const sinUrl = orden.replace(/https?:\/\/\S+/, '').trim();
  const quiereVideo = /\b(video|vídeo|mp4)\b/i.test(orden);
  const quiereAudio = /\b(audio|musica|música|cancion|canción|mp3)\b/i.test(orden);
  if (/^(descarga|descargar|baja|bajar|pon|pone|reproduce|quiero|dame|pasame|pásame)\b/i.test(orden)) {
    const resto = orden.replace(/^(descarga|descargar|baja|bajar|pon|pone|reproduce|quiero|dame|pasame|pásame)\s*/i, '')
      .replace(/^(esto|eso|esta|este|la|el|una|un)\s+/i, '').trim();
    if (url) {
      const esTikTokIg = /tiktok|instagram|facebook|twitter|x\.com|pinterest/i.test(url);
      return { command: esTikTokIg || quiereVideo ? 'dl' : 'play', input: url, sinTarjeta: true };
    }
    const busqueda = resto.replace(/^(musica|música|cancion|canción|audio|video|vídeo)\s+/i, '').trim();
    if (busqueda) return { command: quiereVideo && !quiereAudio ? 'mp4' : 'play', input: busqueda };
    return { command: 'ayuda', input: 'play' };
  }
  if (url) return { command: 'dl', input: url, sinTarjeta: true };
  // Búsquedas de información en lenguaje natural.
  if (/\b(dolar|dólar)\b/i.test(sinUrl)) return { command: 'dolar', input: '' };
  if (/\b(noticias|titulares)\b/i.test(sinUrl)) return { command: 'noticias', input: '' };
  const infoMatch = sinUrl.match(/^(?:busca|buscar|quiero saber|informacion de|información de|info de|que es|qué es|quien es|quién es|que sabes de|qué sabes de)\s+(.+)$/i);
  if (infoMatch) return { command: 'wiki', input: infoMatch[1].trim() };
  const climaMatch = sinUrl.match(/^(?:clima|tiempo|temperatura)(?:\s+en|\s+de)?\s+(.+)$/i);
  if (climaMatch) return { command: 'clima', input: climaMatch[1].trim() };
  if (/^(clima|tiempo|temperatura)\b/i.test(sinUrl)) return { command: 'clima', input: 'Córdoba' };
  if (/\b(dolar|dólar|precio del dolar)\b/i.test(sinUrl)) return { command: 'dolar', input: '' };
  if (/\b(noticias|titulares)\b/i.test(sinUrl)) return { command: 'noticias', input: '' };
  if (/\b(hora|fecha|que dia|qué día)\b/i.test(sinUrl)) return { command: 'hora', input: '' };
  const tradMatch = sinUrl.match(/^traduce\s+(.+)$/i);
  if (tradMatch) return { command: 'traducir', input: tradMatch[1].trim() };
  const defMatch = sinUrl.match(/^(?:definicion de|definición de|significado de)\s+(.+)$/i);
  if (defMatch) return { command: 'definicion', input: defMatch[1].trim() };
  const criptoMatch = sinUrl.match(/^(?:precio de|cripto)\s+(\w+)$/i);
  if (criptoMatch) return { command: 'cripto', input: criptoMatch[1].toLowerCase() };
  const primera = sinUrl.split(/\s+/)[0].toLowerCase();
  const mapa = {
    menu: 'menu', menú: 'menu', ayuda: 'menu', comandos: 'menu2',
    hola: 'hola', chau: 'chau', gracias: 'gracias', ping: 'ping',
    sticker: 'sticker', saud: 'saud', owner: 'owner', creador: 'owner',
    perfil: 'perfil', clima: 'clima', dolar: 'dolar', dólar: 'dolar',
    noticias: 'noticias', chiste: 'chiste', abrazo: 'hug', beso: 'kiss',
  };
  if (mapa[primera]) {
    return { command: mapa[primera], input: sinUrl.slice(primera.length).trim() };
  }
  if (ALL_COMMANDS().includes(primera)) {
    return { command: primera, input: sinUrl.slice(primera.length).trim() };
  }
  return { command: 'ia', input: orden };
}

export async function handleCommand(sock, message, getState) {
  const jid = message.key.remoteJid;
  const text = getText(message);
  let interpretado = null;
  if (!text.startsWith(p)) {
    interpretado = interpretarYuta(text);
    if (!interpretado) return false;
  }

  const body = interpretado
    ? `${interpretado.command} ${interpretado.input}`.trim()
    : text.slice(p.length).trim();
  const [rawCommand, ...rest] = body.split(/\s+/);
  const command = (rawCommand || '').toLowerCase();
  const input = rest.join(' ').trim();
  const reply = (content) => sock.sendMessage(jid, content, { quoted: message });
  const isGroup = jid.endsWith('@g.us');

  try {
    addXp(5);
    // Reacción ⚔️ al mensaje que invocó al bot.
    sock.sendMessage(jid, { react: { text: '⚔️', key: message.key } }).catch(() => {});
    if (V4_COMMANDS[command]) {
      await V4_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        quotedParticipant: getContext(message).participant || '',
      });
      return true;
    }
    if (V3_COMMANDS[command]) {
      await V3_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
      });
      return true;
    }

    if (EXTRA_COMMANDS[command]) {
      await EXTRA_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
      });
      return true;
    }

    if (DOWNLOAD_COMMANDS[command]) {
      const spec = DOWNLOAD_COMMANDS[command];
      await encolarDescarga(sock, jid, message, () => downloadCommand(sock, jid, message, { input, label: command, sinTarjeta: Boolean(interpretado?.sinTarjeta), ...spec }));
      return true;
    }

    switch (command) {
      case 'ayuda': {
        const buscado = input.toLowerCase().replace(/^¢/, '').trim();
        if (!buscado) {
          await reply({ text: `📋 Escribe *${p}menu* para el menú principal y *${p}menu2* para los +150 comandos extra.\nEjemplo: *${p}ayuda* play` });
          break;
        }
        const existe = ALL_COMMANDS().includes(buscado);
        await reply({ text: existe
          ? `✅ *${p}${buscado}* existe. Pruébalo; si necesita datos, el bot te muestra un ejemplo.`
          : `❌ *${p}${buscado}* no existe.${sugerencia(buscado) ? ` ¿Quisiste decir *${p}${sugerencia(buscado)}*?` : ''}` });
        break;
      }

      case 'menu':
      case 'help':
      case 'comandos': {
        const banner = getBanner();
        if (banner) {
          await reply({ ...banner, caption: menuText(getState()) });
        } else {
          await reply({ text: menuText(getState()) });
        }
        // Lista interactiva de WhatsApp (si el cliente la soporta).
        await sock.sendMessage(jid, {
          text: '🌸 ¿Qué quieres hacer?',
          footer: config.botName,
          title: 'Menú rápido',
          buttonText: 'Ver opciones',
          sections: [{
            title: 'Descargas',
            rows: [
              { title: '🎵 Descargar música', description: 'Escribe: yuta descarga <canción>', rowId: 'play' },
              { title: '🎬 Descargar video', description: 'Escribe: yuta descarga <link>', rowId: 'dl' },
            ],
          }, {
            title: 'Bot',
            rows: [
              { title: '📋 Todos los comandos', description: '¢menu2', rowId: 'menu2' },
              { title: '📊 Servidor en vivo', description: '¢botinfo', rowId: 'botinfo' },
              { title: '👑 Owner', description: '¢owner', rowId: 'owner' },
            ],
          }],
        }, { quoted: message }).catch(() => {});
        break;
      }

      case 'setbanner': {
        if (input.toLowerCase() === 'reset') {
          clearBanner();
          await reply({ text: '🖼️ Banner restablecido a las fotos originales.' });
          break;
        }
        const media = await downloadQuotedMedia(sock, message);
        if (!media || !['image', 'video'].includes(media.kind)) {
          throw new Error(`Cita una imagen o un GIF y escribe *${p}setbanner*.`);
        }
        setBanner(media.buffer, media.kind);
        await reply({
          text: `✅ Banner actualizado${media.kind === 'video' ? ' (GIF/video)' : ''}. Escribe *${p}menu* para verlo.`,
        });
        break;
      }

      case 'ping': {
        const start = Date.now();
        await reply({ text: '🏓 Pong…' });
        await sock.sendMessage(jid, { text: `⚡ ${Date.now() - start} ms` });
        break;
      }

      case 'status':
      case 'botinfo':
      case 'infobot':
        await reply({ text: botInfoText(getState()) });
        break;

      case 'owner':
      case 'creador': {
        const vcard =
          'BEGIN:VCARD\n' +
          'VERSION:3.0\n' +
          `FN:${config.ownerName}\n` +
          'ORG:YUTA BOT;\n' +
          `TEL;type=CELL;type=VOICE;waid=${config.phoneNumber}:+54 9 351 315-7041\n` +
          'END:VCARD';
        await reply({
          contacts: {
            displayName: config.ownerName,
            contacts: [{ vcard }],
          },
        });
        break;
      }

      case 'ytsearch':
      case 'search': {
        if (!input) throw new Error(`Ejemplo: *${p}ytsearch* lofi hip hop`);
        const results = await searchYouTube(input, 8);
        if (!results.length) throw new Error('Sin resultados.');
        const lines = results.map((r, i) =>
          `${i + 1}. *${r.title}*\n   ⏱️ ${formatDuration(r.duration)} · ${r.uploader}\n   ${r.url}`);
        await reply({ text: `🔎 *Resultados en YouTube*\n\n${lines.join('\n\n')}` });
        break;
      }

      case 'info': {
        if (!isUrl(input)) throw new Error(`Ejemplo: *${p}info* https://…`);
        const response = await fetch(
          `http://127.0.0.1:${config.port}/api/info?url=${encodeURIComponent(input)}`,
          { headers: config.apiKey ? { 'x-api-key': config.apiKey } : {} },
        );
        const data = await response.json();
        if (!data.ok) throw new Error(data.error || 'No se pudo leer ese enlace.');
        await reply({
          text: `🎬 *${data.title}*\n👤 ${data.uploader || '—'}\n⏱️ ${formatDuration(data.duration)}\n💾 ${formatBytes(data.filesize)}\n🔗 ${data.url}`,
        });
        break;
      }

      case 'sticker':
      case 's': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media || !['image', 'video'].includes(media.kind)) {
          throw new Error(`Cita una imagen o un video corto y escribe *${p}sticker*.`);
        }
        const ext = media.kind === 'video' ? 'mp4' : 'jpg';
        const webp = await ffmpegFromBuffer(media.buffer, ext, (input) => media.kind === 'video'
          ? [
            '-hide_banner', '-loglevel', 'error', '-i', input,
            '-t', '6',
            '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,' +
                   'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,fps=15,format=rgba',
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '70',
            '-loop', '0', '-preset', 'default', '-an',
            '-f', 'webp', 'pipe:1',
          ]
          : [
            '-hide_banner', '-loglevel', 'error', '-i', input,
            '-frames:v', '1',
            '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,' +
                   'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba',
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '80',
            '-preset', 'picture', '-an',
            '-f', 'webp', 'pipe:1',
          ]);
        if (!webp.length) throw new Error('No se pudo crear el sticker de ese archivo.');
        await reply({ sticker: await conMetadataSticker(webp) });
        break;
      }

      case 'saud':
      case 'stickeraudio':
      case 'sa': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media || media.kind !== 'video') {
          throw new Error(`Cita un video con sonido y escribe *${p}saud*.`);
        }
        // Sticker animado de hasta 30 segundos, desde archivo temporal
        // (por pipe el MP4 salía en blanco). Si queda pesado se
        // reintenta con menos fps/calidad hasta entrar en 1 MB.
        let webp = null;
        for (const [fps, quality] of [[12, 55], [10, 40], [8, 28], [6, 20]]) {
          webp = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
            '-hide_banner', '-loglevel', 'error', '-i', input,
            '-t', '30',
            '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,' +
                   `pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,fps=${fps},format=rgba`,
            '-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(quality),
            '-loop', '0', '-preset', 'default', '-an',
            '-f', 'webp', 'pipe:1',
          ]);
          if (webp.length && webp.length <= 1_000_000) break;
        }
        if (!webp?.length) {
          throw new Error('No se pudo crear el sticker de ese video. Prueba con otro.');
        }
        // Audio en Ogg/Opus (formato que WhatsApp acepta como sonido
        // de sticker: máximo 30 segundos y 1 MB).
        const sound = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
          '-hide_banner', '-loglevel', 'error', '-i', input,
          '-t', '29.9', '-vn', '-ac', '1', '-ar', '48000',
          '-codec:a', 'libopus', '-b:a', '48k',
          '-f', 'ogg', 'pipe:1',
        ]).catch(() => null);
        if (!sound?.length) {
          // Sin pista de audio: sticker normal + aviso, en vez de fallar.
          await reply({ sticker: await conMetadataSticker(webp) });
          await reply({ text: '⚠️ Ese video no tiene audio, te lo dejé como sticker normal.' });
          break;
        }
        await reply({ sticker: await conMetadataSticker(webp), sound });
        break;
      }

      case 'toaudio':
      case 'tomp3': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media) throw new Error(`Cita un video y escribe *${p}toaudio*.`);
        const mp3 = await ffmpegPipe(media.buffer, [
          '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
          '-vn', '-codec:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1',
        ]);
        await reply({ audio: mp3, mimetype: 'audio/mpeg', fileName: safeFilename('audio', 'mp3') });
        break;
      }

      case 'toimage':
      case 'toimg': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media) throw new Error(`Cita un sticker y escribe *${p}toimage*.`);
        const png = await ffmpegPipe(media.buffer, [
          '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
          '-frames:v', '1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1',
        ]);
        await reply({ image: png });
        break;
      }

      case 'tagall':
      case 'tag':
      case 'hidetag': {
        if (!isGroup) throw new Error('Este comando es solo para grupos.');
        const metadata = await sock.groupMetadata(jid);
        const mentions = metadata.participants.map((part) => part.id);
        await sock.sendMessage(jid, {
          text: input || '📣 ¡Atención a todos!',
          mentions,
        }, { quoted: message });
        break;
      }

      case 'close':
      case 'open': {
        if (!isGroup) throw new Error('Este comando es solo para grupos.');
        await sock.groupSettingUpdate(jid, command === 'close' ? 'announcement' : 'not_announcement');
        await reply({ text: command === 'close' ? '🔒 Grupo cerrado: solo admins escriben.' : '🔓 Grupo abierto para todos.' });
        break;
      }

      case 'kick':
      case 'promote':
      case 'demote': {
        if (!isGroup) throw new Error('Este comando es solo para grupos.');
        const context = getContext(message);
        const target = context.mentionedJid?.[0] || context.participant;
        if (!target) throw new Error(`Menciona o cita al usuario. Ejemplo: *${p}${command}* @usuario`);
        const action = { kick: 'remove', promote: 'promote', demote: 'demote' }[command];
        await sock.groupParticipantsUpdate(jid, [target], action);
        await reply({ text: `✅ Listo: *${command}* aplicado a @${target.split('@')[0]}`, mentions: [target] });
        break;
      }

      case 'del':
      case 'delete': {
        const quoted = quotedMessage(message);
        if (!quoted) throw new Error(`Cita el mensaje a borrar y escribe *${p}del*.`);
        await sock.sendMessage(jid, {
          delete: {
            remoteJid: jid,
            id: quoted.key.id,
            participant: quoted.key.participant,
            fromMe: true,
          },
        });
        break;
      }

      case 'dado':
        await reply({ text: `🎲 Salió el *${1 + Math.floor(Math.random() * 6)}*` });
        break;

      case 'moneda':
      case 'coinflip':
        await reply({ text: Math.random() < 0.5 ? '🪙 *Cara*' : '🪙 *Cruz*' });
        break;

      case '8ball': {
        if (!input) throw new Error(`Ejemplo: *${p}8ball* ¿hoy es mi día?`);
        const answers = [
          'Sí, sin dudarlo.', 'Probablemente sí.', 'Todo apunta a que sí.',
          'No lo creo.', 'Definitivamente no.', 'Pregunta de nuevo más tarde.',
          'Mejor no te lo digo ahora.', 'Las señales dicen que sí.',
        ];
        await reply({ text: `🎱 ${answers[Math.floor(Math.random() * answers.length)]}` });
        break;
      }

      case 'ship': {
        const percent = Math.floor(Math.random() * 101);
        await reply({
          text: `💘 Compatibilidad${input ? ` con *${input}*` : ''}: *${percent}%* ${'❤️'.repeat(Math.max(1, Math.round(percent / 20)))}`,
        });
        break;
      }

      default:
        await reply({
          text: `✿ Comando no reconocido: *${p}${command}*${sugerencia(command) ? `\n¿Quisiste decir *${p}${sugerencia(command)}*?` : ''}\nEscribe *${p}menu* para ver la lista.`,
        });
    }
  } catch (error) {
    console.error(`[${command}]`, error);
    await reply({ text: `⚠️ ${error.message || 'Algo salió mal, prueba de nuevo.'}` })
      .catch(() => {});
  }
  return true;
}
