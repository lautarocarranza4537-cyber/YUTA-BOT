// Comandos de Cocardo Bot. Todos empiezan con el prefijo (¢ por defecto)
// y solo se ejecutan si los escribe el número vinculado (ver whatsapp.js).

import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync } from 'node:fs';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PassThrough, Readable, Transform } from 'node:stream';
import { config } from './config.js';
import { menuText, botInfoText } from './menu.js';
import { menuInteractivoHtml, menuInteractivoThumbnail } from './menu-interactivo.js';
import { getBanner, getBannerAudio, getBannerThumbnail, setBanner, clearBanner } from './banner.js';
import { EXTRA_COMMANDS } from './commands-extra.js';
import { V3_COMMANDS, recargarEstadoV3, iniciarRecordatorios } from './commands-v3.js';
import { V4_COMMANDS, preguntarIA, recordarCancion, ultimasCanciones, recargarEstadoV4 } from './commands-v4.js';
import { resolverJidTelefono, textoMencion, remitenteDe } from './jid.js';
import { V5_COMMANDS } from './commands-v5.js';
import { V6_COMMANDS } from './commands-v6.js';
import { V7_COMMANDS } from './commands-v7.js';
import { V8_COMMANDS } from './commands-v8.js';
import { V9_COMMANDS } from './commands-v9.js';
import { V10_COMMANDS } from './commands-v10.js';
import { V11_COMMANDS } from './commands-v11.js';
import { V12_COMMANDS } from './commands-v12.js';
import { V13_COMMANDS } from './commands-v13.js';
import { crearBackup, restaurarBackup, listarBackups } from './backup.js';
import {
  resolverVideoTikTok, buscarStickersTikTok, descargarStickerTikTok, MAX_STICKERS_TT,
} from './tiktok-stickers.js';
import {
  isUrl, searchYouTube, formatDuration, formatBytes, safeFilename,
} from './downloader.js';
import {
  tiktokPublicacion, tiktokBuscar, pinterestBuscar, pinterestBuscarVideos, pinterestPin, descargarArchivo,
  spotifyTrack, soundcloudBuscar, soundcloudInfo, facebookBuscar, imagenesBuscar, aptoideBuscar, mcpedlBuscar, mcpedlArchivos,
} from './social.js';
import { enviarCarousel, enviarBotones, enviarLista, enviarAlbum } from './carousel.js';
import { descargarMega } from './mega.js';
import { isBotOn, setBotOn } from './chat-state.js';
import {
  registrarDescarga as registrarDescargaActiva, cancelarTodasDescargas, generacionDescargas,
  descargasActivas, esCancelacionReload, conCancelacionReload, esperarConCancelacion,
  registrarProcesoDescarga, errorCancelacionReload,
} from './descargas.js';
import { TETO_COMMANDS, ALIAS_TETO, registrarActividadXp, perfilXpUsuario } from './commands-teto.js';
import { BAILEYS_COMMANDS } from './commands-baileys.js';
import { CANAL_COMMANDS, contextoDescargaCanal } from './commands-canal.js';
import { camposNotaVoz } from './ondas.js';
import { esMensajeBot } from './mensajes-bot.js';
import {
  registrarContactoConNombre, registrarNombreContacto, resolverNombreVisible,
} from './nombres.js';
import { esChunkMediaValido } from './providers.js';
import {
  registrarMensajeChat, extraerCitado, detectarAccion, esAccionSegura,
  preguntarIAv2, recordarDato, olvidarDato, memoriaUsuario, resetIaChat,
  iaVozActiva, setIaVoz, textoParaVoz, transcribirAudio, resumenUsuario,
} from './ia.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
import { existsSync as _ex, readFileSync as _rf2, mkdirSync as _mk, writeFileSync as _wf } from 'node:fs';
try {
  const _pf = `${config.dataDir}/prefix.txt`;
  if (_ex(_pf)) { const v = _rf2(_pf, 'utf8').trim(); if (v) { config.prefixes = v.split(',').map((x) => x.trim()).filter((x) => x && !/\s/.test(x) && x.length <= 16); if (config.prefixes.length) config.prefix = config.prefixes[0]; } }
  const _nf = `${config.dataDir}/botname.txt`;
  if (_ex(_nf)) { const n = _rf2(_nf, 'utf8').trim(); if (n) config.botName = n.slice(0, 40); }
} catch {}

// ---------------------------------------------------------------- helpers

function desenvolver(m) {
  return m?.ephemeralMessage?.message
    || m?.viewOnceMessage?.message
    || m?.viewOnceMessageV2?.message
    || m?.documentWithCaptionMessage?.message
    || m || {};
}
function getText(message) {
  const m = desenvolver(message.message);
  // Respuesta a la lista/botones del menú: rowId = nombre de comando.
  const rowId = m.listResponseMessage?.singleSelectReply?.selectedRowId
    || m.buttonsResponseMessage?.selectedButtonId
    || m.templateButtonReplyMessage?.selectedId;
  if (rowId) return `${p}${rowId}`;
  // Botón de tarjeta carousel: paramsJson trae el id = comando.
  const paramsJson = m.interactiveResponseMessage?.nativeFlowResponseMessage?.paramsJson;
  if (paramsJson) {
    try {
      const id = JSON.parse(paramsJson)?.id;
      if (id) return `${p}${id}`;
    } catch {}
  }
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ''
  ).trim();
}

const _contextoCache = new WeakMap();
function getContext(message) {
  // Se pedía decenas de veces por comando; mismo mensaje, mismo contexto.
  const cacheado = _contextoCache.get(message);
  if (cacheado) return cacheado;
  const m = desenvolver(message.message);
  const contexto = (
    m.extendedTextMessage?.contextInfo ||
    m.imageMessage?.contextInfo ||
    m.videoMessage?.contextInfo ||
    m.documentMessage?.contextInfo ||
    m.audioMessage?.contextInfo ||
    m.stickerMessage?.contextInfo ||
    m.buttonsMessage?.contextInfo ||
    m.templateMessage?.contextInfo ||
    m.interactiveMessage?.contextInfo ||
    m.listMessage?.contextInfo ||
    m.contactMessage?.contextInfo ||
    m.locationMessage?.contextInfo ||
    {}
  );
  _contextoCache.set(message, contexto);
  return contexto;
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
  const m = desenvolver(message?.message);
  if (m.imageMessage) return { kind: 'image', data: m.imageMessage };
  if (m.videoMessage) return { kind: 'video', data: m.videoMessage };
  if (m.audioMessage) return { kind: 'audio', data: m.audioMessage };
  if (m.stickerMessage) return { kind: 'sticker', data: m.stickerMessage };
  if (m.documentMessage) return { kind: 'document', data: m.documentMessage };
  return null;
}

const MB = 1024 * 1024;
function numeroMedia(v) {
  const n = Number(v?.toString?.() ?? v);
  return Number.isFinite(n) && n > 0 ? n : 0;
}
// Media citada SIEMPRE con tope: un video/documento de 100 MB en RAM
// saturaba el bot. Se frena por metadata antes de bajar y se verifica
// el buffer real después (la metadata puede mentir o faltar).
export async function downloadQuotedMedia(sock, message, opts = {}) {
  const quoted = quotedMessage(message);
  const source = quoted && mediaOf(quoted) ? quoted : mediaOf(message) ? message : null;
  if (!source) return null;
  const media = mediaOf(source);
  const maxBytes = opts.maxBytesByKind?.[media.kind] || opts.maxBytes || 32 * MB;
  const maxSeconds = opts.maxSecondsByKind?.[media.kind] ?? opts.maxSeconds ?? 180;
  const declarado = numeroMedia(media.data.fileLength);
  const segundos = numeroMedia(media.data.seconds);
  if (declarado > maxBytes) {
    throw new Error(`Ese archivo pesa ${(declarado / MB).toFixed(1)} MB y el tope es ${Math.round(maxBytes / MB)} MB. Prueba con uno más liviano.`);
  }
  if (maxSeconds > 0 && segundos > maxSeconds) {
    const fmt = (s) => (s >= 300 ? `${Math.round(s / 60)} min` : `${Math.round(s)} s`);
    throw new Error(`Ese archivo dura ${fmt(segundos)} y el tope es ${fmt(maxSeconds)}. Prueba con uno más corto.`);
  }
  const { downloadMediaMessage } = await import('@whiskeysockets/baileys');
  const buffer = await downloadMediaMessage(
    source,
    'buffer',
    {},
    { logger: undefined, reuploadRequest: sock.updateMediaMessage },
  );
  if (!buffer?.length) throw new Error('No pude bajar ese archivo de WhatsApp.');
  if (buffer.length > maxBytes) {
    throw new Error(`Ese archivo supera el tope de ${Math.round(maxBytes / MB)} MB. Prueba con uno más liviano.`);
  }
  return { buffer, ...media };
}

function ffmpegPipe(inputBuffer, args, timeoutMs = 120_000, maxOutputBytes = 64 * 1024 * 1024, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(errorCancelacionReload());
    const child = spawn(config.ffmpegPath, args, { stdio: ['pipe', 'pipe', 'pipe'] });
    registrarProcesoDescarga(child);
    const alAbortar = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { child.kill('SIGKILL'); } catch {}
      reject(errorCancelacionReload());
    };
    signal?.addEventListener('abort', alAbortar, { once: true });
    const chunks = [];
    let total = 0;
    let err = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      reject(new Error('El procesamiento tardó demasiado. Prueba con un archivo más corto.'));
    }, timeoutMs);
    timer.unref?.();
    child.stdout.on('data', (d) => {
      if (settled) return;
      total += d.length;
      if (total > maxOutputBytes) {
        settled = true;
        clearTimeout(timer);
        child.kill('SIGKILL');
        reject(new Error(`El resultado supera el tope de ${Math.round(maxOutputBytes / 1024 / 1024)} MB. Prueba con un archivo más corto.`));
        return;
      }
      chunks.push(d);
    });
    child.stderr.on('data', (d) => { err = (err + d).slice(-1000); });
    child.on('error', (e) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(e);
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) { console.log('[ffmpeg]', err.slice(-400)); return reject(new Error('No se pudo procesar ese archivo.')); }
      return resolve(Buffer.concat(chunks));
    });
    child.stdin.on('error', () => {});
    child.stdin.end(inputBuffer || undefined);
  });
}

// Detecta el formato real del audio (los proveedores de respaldo
// entregan MP3 aunque la ruta principal entrega Ogg/Opus).
// Formato real por magic bytes; null = no es audio conocido (HTML/JSON
// de un proveedor caído, etc.). WhatsApp acepta MP3 y Ogg/Opus; el
// M4A (audio/mp4) y el WebM que entregan Invidious/scrapers a veces
// llegan como "este archivo no está disponible", así que ¢play los
// normaliza a Ogg/Opus antes de enviar (ver normalizarAudio).
function formatoAudio(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer.subarray(4, 8).toString() === 'ftyp') return 'm4a';
  if (buffer.subarray(0, 4).toString() === 'OggS') return 'ogg';
  if (buffer.subarray(0, 3).toString() === 'ID3'
    || (buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)) return 'mp3';
  // EBML = WebM/Opus (algún proveedor/Invidious puede entregarlo).
  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) return 'webm';
  return null;
}

function mimetypeAudio(buffer) {
  const formato = formatoAudio(buffer);
  if (formato === 'm4a') return 'audio/mp4';
  if (formato === 'mp3') return 'audio/mpeg';
  if (formato === 'webm') return 'audio/webm';
  return 'audio/ogg; codecs=opus';
}

// Deja el audio en un formato que WhatsApp seguro acepta, completo y
// validado, o lanza error claro (nunca se manda un archivo roto):
// - MP3/Ogg ya completos: pasan tal cual (vía rápida, sin recodificar),
//   salvo nota de voz, que exige Ogg/Opus mono real.
// - M4A/WebM/voz: se convierte a Ogg/Opus con metadatos título/artista.
// Ojo: ffmpeg NO rechaza un MP3 truncado (sale con código 0), así que
// la completitud se verifica ANTES contra Content-Length (ver
// bufferizarStream); acá se valida formato y que la salida sea Ogg real.
async function normalizarAudio(buffer, { voz = false, titulo = '', artista = '', signal } = {}) {
  const formato = formatoAudio(buffer);
  if (!formato) {
    throw new Error('La fuente entregó algo que no es audio válido. Prueba de nuevo o con otra canción.');
  }
  if (!voz && (formato === 'mp3' || formato === 'ogg')) {
    return { buffer, mimetype: mimetypeAudio(buffer), ext: formato === 'mp3' ? 'mp3' : 'ogg' };
  }
  // Archivo temporal, no pipe: el M4A trae el índice (moov) al final
  // y por pipe ffmpeg no puede buscarlo ("partial file"), lo que
  // dejaba la conversión en nada. Con archivo real lee todo.
  const ogg = await ffmpegFromBuffer(buffer, formato, (input) => [
    '-hide_banner', '-loglevel', 'error', '-xerror', '-i', input, '-vn',
    ...(voz ? ['-ac', '1', '-ar', '48000'] : []),
    '-codec:a', 'libopus', '-b:a', '96k', '-compression_level', '0',
    ...(titulo ? ['-metadata', `title=${titulo.slice(0, 200)}`] : []),
    ...(artista ? ['-metadata', `artist=${artista.slice(0, 200)}`] : []),
    '-f', 'ogg', 'pipe:1',
  ], { timeoutMs: 90_000, signal }).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
  if (!ogg || ogg.length < 10_000 || formatoAudio(ogg) !== 'ogg') {
    throw new Error('No pude convertir esa canción a un formato que WhatsApp acepte. Prueba de nuevo.');
  }
  return { buffer: ogg, mimetype: 'audio/ogg; codecs=opus', ext: 'ogg' };
}

// Bufferiza el stream completo con tope y verifica que llegaron TODOS
// los bytes que anunció /api/stream. Si la descarga se corta a mitad
// de camino, se falla con error claro en vez de subir a WhatsApp un
// archivo que después figura "no disponible".
async function bufferizarStream(stream, limiteBytes, bytesEsperados = 0, signal) {
  const chunks = [];
  let total = 0;
  const alAbortar = () => { try { stream.destroy?.(errorCancelacionReload()); } catch {} };
  if (signal?.aborted) alAbortar();
  else signal?.addEventListener('abort', alAbortar, { once: true });
  try {
  for await (const chunk of stream) {
    if (signal?.aborted) throw errorCancelacionReload();
    total += chunk.length;
    if (total > limiteBytes) {
      stream.destroy?.();
      throw new Error('Esa canción supera los 20 MB de límite de play.');
    }
    chunks.push(chunk);
  }
  if (bytesEsperados > 0 && total !== bytesEsperados) {
    throw new Error('La descarga se cortó a mitad de camino. Prueba de nuevo.');
  }
  if (total < 10_000) {
    throw new Error('La fuente entregó un archivo demasiado chico o vacío. Prueba de nuevo.');
  }
  if (chunks.length === 1) return chunks[0];
  return Buffer.concat(chunks, total);
  } finally {
    signal?.removeEventListener('abort', alAbortar);
  }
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

// --- Stickers animados -------------------------------------------------
// WhatsApp exige: 512x512, WebP animado (VP8X con bit de animación),
// <= ~500 KB y metadata EXIF de pack/autor. Sin EXIF el sticker llega
// en blanco y WhatsApp dice "No se puede ver la información sobre el
// sticker" (reporte de Jonathan 2027-01-01, video de 16 s). Antes se
// evitaba wa-sticker-formatter porque su sharp mata la animación, pero
// eso dejaba el sticker sin metadata: acá el EXIF se inyecta a mano
// sobre el WebP ya animado, sin re-codificar.
function exifSticker() {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': 'cocardo-bot',
    'sticker-pack-name': config.botName,
    'sticker-pack-publisher': config.ownerName,
    emojis: ['🌴'],
  }), 'utf8');
  // TIFF little-endian mínimo con el tag 0x5741 que usa WhatsApp.
  const exif = Buffer.alloc(22 + json.length);
  exif.write('II*\0', 0, 'latin1');
  exif.writeUInt32LE(8, 4);
  exif.writeUInt16LE(1, 8);
  exif.writeUInt16LE(0x5741, 10);
  exif.writeUInt16LE(7, 12);
  exif.writeUInt32LE(json.length, 14);
  exif.writeUInt32LE(22, 18);
  json.copy(exif, 22);
  return exif;
}

function conExifSticker(webp) {
  if (!Buffer.isBuffer(webp) || webp.length < 21
    || webp.toString('latin1', 0, 4) !== 'RIFF'
    || webp.toString('latin1', 8, 12) !== 'WEBP'
    || webp.toString('latin1', 12, 16) !== 'VP8X') return webp;
  // ¿Ya trae EXIF? No duplicar.
  let offset = 12;
  while (offset + 8 <= webp.length) {
    const tag = webp.toString('latin1', offset, offset + 4);
    const size = webp.readUInt32LE(offset + 4);
    if (tag === 'EXIF') return webp;
    offset += 8 + size + (size % 2);
  }
  const exif = exifSticker();
  const chunk = Buffer.alloc(8 + exif.length + (exif.length % 2));
  chunk.write('EXIF', 0, 'latin1');
  chunk.writeUInt32LE(exif.length, 4);
  exif.copy(chunk, 8);
  const salida = Buffer.concat([webp, chunk]);
  salida[20] |= 0x08; // bit EXIF en VP8X
  salida.writeUInt32LE(salida.length - 8, 4); // tamaño RIFF
  return salida;
}

// Valida el WebP animado contra lo que WhatsApp acepta. Devuelve
// { frames, duracionMs } o null si no sirve (nunca mandar en blanco).
function validarStickerAnimado(webp, { maxBytes = 500_000, maxMs = 10_000 } = {}) {
  if (!Buffer.isBuffer(webp) || webp.length < 21 || webp.length > maxBytes) return null;
  if (webp.toString('latin1', 0, 4) !== 'RIFF'
    || webp.toString('latin1', 8, 12) !== 'WEBP'
    || webp.toString('latin1', 12, 16) !== 'VP8X'
    || (webp[20] & 0x02) === 0) return null;
  const ancho = webp.readUIntLE(24, 3) + 1;
  const alto = webp.readUIntLE(27, 3) + 1;
  if (ancho !== 512 || alto !== 512) return null;
  let offset = 12;
  let frames = 0;
  let duracionMs = 0;
  let tieneExif = false;
  while (offset + 8 <= webp.length) {
    const tag = webp.toString('latin1', offset, offset + 4);
    const size = webp.readUInt32LE(offset + 4);
    if (tag === 'ANMF' && size >= 16) {
      frames += 1;
      duracionMs += webp.readUIntLE(offset + 8 + 12, 3);
    }
    if (tag === 'EXIF') tieneExif = true;
    offset += 8 + size + (size % 2);
  }
  if (frames < 2 || duracionMs <= 0 || duracionMs > maxMs || !tieneExif) return null;
  return { frames, duracionMs };
}

// Duración real del video en segundos, leyendo el encabezado con
// ffmpeg -i (sin ffprobe: en Cloady solo está garantizado ffmpeg).
// Devuelve null si no se puede leer; el llamador asume el tope.
function duracionVideo(bufferVideo) {
  return new Promise((resolve) => {
    const dir = mkdtempSync(join(tmpdir(), 'yuta-'));
    const input = join(dir, 'input.mp4');
    let listo = false;
    const terminar = (valor) => {
      if (listo) return;
      listo = true;
      clearTimeout(timer);
      rmSync(dir, { recursive: true, force: true });
      resolve(valor);
    };
    const timer = setTimeout(() => terminar(null), 15_000);
    timer.unref?.();
    try {
      writeFileSync(input, bufferVideo);
      const child = spawn(config.ffmpegPath, ['-hide_banner', '-i', input],
        { stdio: ['ignore', 'ignore', 'pipe'] });
      let err = '';
      child.stderr.on('data', (d) => { err = (err + d).slice(-4000); });
      child.on('error', () => terminar(null));
      child.on('close', () => {
        const m = err.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
        terminar(m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null);
      });
    } catch {
      terminar(null);
    }
  });
}

// Escalera [fps, calidad, segundos] según la duración efectiva: corto
// = buena calidad y fluidez usando todo el presupuesto de tamaño;
// largo = se preserva la duración bajando fps/calidad (pedido de
// Jonathan 2027-01-01). Cada escalón baja solo si el anterior supera
// el techo; recortar duración es el último recurso.
function escaleraSticker(efectiva, largo) {
  // Bordes con tolerancia: un video de 6,07 s es "de 6 s", no del
  // tier siguiente. En .s el techo es 450 KB (saud: 950 KB), así que
  // su tier de 6 s arranca más abajo para no quemar encodes imposibles.
  let pasos;
  if (efectiva <= 3.5) pasos = [[24, 85], [20, 75], [15, 65], [12, 55], [10, 45], [8, 35]];
  else if (efectiva <= 6.5) pasos = largo
    ? [[18, 70], [15, 60], [12, 55], [10, 45], [8, 35], [6, 25]]
    : [[15, 60], [12, 55], [10, 45], [10, 35], [8, 35], [6, 25]];
  else if (efectiva <= 10.5) pasos = [[12, 50], [10, 42], [8, 35], [8, 28], [6, 22], [5, 16]];
  else pasos = [[8, 20], [8, 14], [6, 18], [6, 12], [5, 10]];
  const escalera = pasos.map(([fps, quality]) => [fps, quality, efectiva]);
  const recortes = largo
    ? [[8, 20, 15], [6, 15, 15], [8, 28, 10], [6, 22, 10], [10, 35, 6]]
    : [[8, 30, 5], [8, 22, 4], [6, 18, 4], [5, 12, 3]];
  for (const paso of recortes) if (paso[2] < efectiva) escalera.push(paso);
  escalera.push([5, 12, Math.min(3, efectiva)]);
  return escalera;
}

// Video -> sticker animado válido o error claro, validado antes de devolver.
// Normal (.s): spec oficial WhatsApp, 6 s y <=450 KB.
// Largo (saud): hasta 20 s. La spec oficial de packs dice 10 s/500 KB,
// pero stickers enviados por chat se reproducen hasta ~1 MB (medido por
// la comunidad Baileys; >=1,4 MB muestra botón de descarga) y el audio
// de saud admite 30 s/1 MB en Baileys. Calidad según duración (ver
// escaleraSticker), techo 950 KB, y si nada valida, error claro.
async function crearStickerAnimado(bufferVideo, { largo = false } = {}) {
  const maxBytes = largo ? 950_000 : 450_000;
  const maxMs = largo ? 20_500 : 10_000;
  const tope = largo ? 20 : 6;
  const real = await duracionVideo(bufferVideo);
  const efectiva = Math.min(real > 0 ? real : tope, tope);
  const escalera = escaleraSticker(efectiva, largo);
  for (const [fps, quality, dur] of escalera) {
    for (const codec of ['libwebp_anim', 'libwebp']) {
      const webp = await ffmpegFromBuffer(bufferVideo, 'mp4', (input) => [
        '-hide_banner', '-loglevel', 'error', '-i', input,
        '-t', String(dur),
        '-vf', `crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,fps=${fps},format=yuv420p`,
        '-vcodec', codec, '-lossless', '0', '-q:v', String(quality),
        '-loop', '0', '-an', '-f', 'webp', 'pipe:1',
      ]).catch(() => null);
      if (!webp?.length) continue; // encoder ausente: probar el otro
      if (webp.length > maxBytes) break; // bajar un escalón
      const conExif = conExifSticker(webp);
      const valido = validarStickerAnimado(conExif, { maxBytes: maxBytes + 50_000, maxMs });
      if (valido) return { webp: conExif, duracion: Math.min(dur, efectiva), fps, quality, ...valido };
      break;
    }
  }
  throw new Error('No pude crear un sticker animado válido de ese video (quedaba demasiado pesado). Prueba con un video más corto o con menos movimiento.');
}

async function ffmpegFromBuffer(buffer, ext, buildArgs, opts = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'yuta-'));
  const input = join(dir, `input.${ext}`);
  try {
    writeFileSync(input, buffer);
    return await ffmpegPipe(null, buildArgs(input), opts.timeoutMs || 120_000, opts.maxOutputBytes, opts.signal);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

// Video de Pinterest listo para WhatsApp: MP4 nativo/derivado se baja y
// se re-codifica como antes; si solo hay HLS (.m3u8, lo común en la
// búsqueda), ffmpeg lo lee directo de la URL eligiendo la variante de
// hasta 540 de ancho + su audio (alcanza para WhatsApp y pesa menos), y lo pasa a MP4 (copy si se puede,
// re-codificando si no). Devuelve Buffer MP4 o null.
async function convertirVideoPin(r, signal) {
  const reencode = (input) => [
    '-hide_banner', '-loglevel', 'error', '-i', input,
    '-vf', "scale='min(720,iw)':-2",
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k',
    '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ];
  if (r.mp4Url) {
    try {
      const archivo = await descargarArchivo(r.mp4Url, undefined, signal);
      const mp4 = await ffmpegFromBuffer(archivo.buffer, 'mp4', reencode, { signal }).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
      if (mp4?.length) return mp4;
    } catch {}
  }
  if (!r.hlsUrl) return null;
  // Elegir variante <=720w del playlist maestro para no bajar el 1440p.
  let videoUrl = r.hlsUrl;
  let audioUrl = null;
  try {
    const res = await fetch(r.hlsUrl, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000) });
    if (res.ok) {
      const texto = await res.text();
      const base = new URL(r.hlsUrl);
      const audio = texto.match(/TYPE=AUDIO[^\n]*URI="([^"]+)"/)?.[1];
      if (audio) audioUrl = new URL(audio, base).toString();
      const variantes = [...texto.matchAll(/RESOLUTION=(\d+)x(\d+)[^\n]*\n([^\n]+)/g)]
        .map((m) => ({ ancho: Number(m[1]), url: new URL(m[3].trim(), base).toString() }))
        .sort((a, b) => a.ancho - b.ancho);
      const elegida = variantes.filter((v) => v.ancho <= 540).pop() || variantes[0];
      if (elegida) videoUrl = elegida.url;
    }
  } catch {}
  const entradas = audioUrl && videoUrl !== r.hlsUrl
    ? ['-i', videoUrl, '-i', audioUrl, '-map', '0:v', '-map', '1:a?']
    : ['-i', videoUrl];
  const copy = await ffmpegPipe(null, [
    '-hide_banner', '-loglevel', 'error', ...entradas,
    '-c', 'copy', '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ], 120_000, 32 * 1024 * 1024, signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
  if (copy?.length > 10_000) return copy;
  const recodificado = await ffmpegPipe(null, [
    '-hide_banner', '-loglevel', 'error', ...entradas,
    '-vf', "scale='min(720,iw)':-2",
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '26',
    '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '96k',
    '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1',
  ], 180_000, 32 * 1024 * 1024, signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
  return recodificado?.length > 10_000 ? recodificado : null;
}

// Pide el archivo a la API propia (localhost) y devuelve el stream listo
// para que Baileys lo suba a WhatsApp sin guardarlo en disco.
async function fetchStreamFromApi({ url, type, document = false, fast = false, signal, descargaId, excluir }) {
  const params = new URLSearchParams({ url, type });
  if (excluir?.size) params.set('excluir', [...excluir].join(','));
  if (fast) params.set('fast', '1');
  if (document) params.set('document', '1');
  const response = await fetch(`http://127.0.0.1:${config.port}/api/stream?${params}`, {
    headers: { ...(config.apiKey ? { 'x-api-key': config.apiKey } : {}), ...(descargaId ? { 'x-descarga-id': descargaId } : {}) },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(config.streamTimeoutMs)])
      : AbortSignal.timeout(config.streamTimeoutMs),
  });
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || 'La API de descargas no pudo con ese enlace.');
  }
  const disposition = response.headers.get('content-disposition') || '';
  const nameMatch = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  return {
    stream: Readable.fromWeb(response.body),
    // Para verificar que el archivo llegó completo antes de enviarlo.
    bytesEsperados: Number(response.headers.get('content-length')) || 0,
    filename: nameMatch ? decodeURIComponent(nameMatch[1]) : 'descarga',
    title: (() => { try { return decodeURIComponent(response.headers.get('x-title') || ''); } catch { return ''; } })(),
    provider: response.headers.get('x-provider') || '',
  };
}

async function resolveYouTubeInput(input, signal) {
  if (isUrl(input)) return { url: input, title: '' };
  const [first] = await conCancelacionReload(searchYouTube(input, 1), signal);
  if (!first) throw new Error('No encontré resultados para esa búsqueda.');
  return first;
}

// --------------------------------------------------------------- comandos

// Caché de descargas: solo audio (play/sp) por 10 minutos. Los videos
// (mp4/tt/ig/fb/x) no se guardan, a pedido de Jonathan (2027-01-01).
const CACHE_AUDIO_MS = 10 * 60 * 1000;
const cacheDir = join(config.dataDir, 'cache');
function cachePath(url, type) {
  const hash = createHash('sha1').update(`${type}:${url}`).digest('hex');
  return join(cacheDir, `${hash}.${type === 'audio' ? 'ogg' : 'mp4'}`);
}
function leerCache(url, type) {
  if (type !== 'audio') return null;
  try {
    const file = cachePath(url, type);
    if (!existsSync(file)) return null;
    const st = statSync(file);
    if (st.size <= 10_000 || Date.now() - st.mtimeMs > CACHE_AUDIO_MS) {
      try { unlinkSync(file); unlinkSync(`${file}.json`); } catch {}
      return null;
    }
    const buffer = readFileSync(file);
    if (type === 'audio') {
      // Solo MP3/Ogg validados entran a la caché nueva. Una entrada
      // M4A/WebM/desconocida es legada o envenenada (descarga cortada
      // que el tee viejo guardaba igual): se borra y se descarga de
      // nuevo normalizada, en vez de repetir el archivo roto siempre.
      const formato = formatoAudio(buffer);
      if (formato !== 'mp3' && formato !== 'ogg') {
        try { unlinkSync(file); unlinkSync(`${file}.json`); } catch {}
        return null;
      }
    }
    return buffer;
  } catch {}
  return null;
}
// Portada del audio: jpegThumbnail chico para WhatsApp, preparado en
// paralelo a la descarga (no frena el play). Caché por URL de miniatura.
const portadaCache = new Map();
function prepararPortada(thumbUrl) {
  if (!thumbUrl) return Promise.resolve(null);
  if (portadaCache.has(thumbUrl)) return portadaCache.get(thumbUrl);
  const promesa = (async () => {
    try {
      const res = await fetch(thumbUrl, { signal: AbortSignal.timeout(10_000) });
      if (!res.ok) return null;
      const raw = Buffer.from(await res.arrayBuffer());
      if (!raw.length || raw.length > 5 * 1024 * 1024) return null;
      const jpg = await ffmpegPipe(raw, [
        '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
        '-frames:v', '1', '-vf', 'scale=320:-2', '-q:v', '6',
        '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1',
      ], 20_000).catch(() => null);
      return jpg?.length && jpg.length < 200_000 ? jpg : null;
    } catch { return null; }
  })();
  while (portadaCache.size > 20) portadaCache.delete(portadaCache.keys().next().value);
  portadaCache.set(thumbUrl, promesa);
  return promesa;
}
// Banner clicable de la tarjeta (externalAdReply): WhatsApp descarta
// la miniatura si viene en WebP o JPEG pesado (la cruda de YouTube
// puede ser WebP o un maxres de ~150 KB) y deja el banner en blanco,
// como se vio en la captura de Jonathan. El banner del menú funciona
// porque es un JPEG de 1280px y ~60 KB. Acá se convierte siempre
// a ese mismo perfil (JPEG ancho, <100 KB) con escalera de
// tamaño/calidad; si nada válido
// sale, se devuelve null y la tarjeta va sin banner, nunca en blanco.
const bannerTarjetaCache = new Map();
// Descarga momentánea de la miniatura DE LA CANCIÓN (nunca la imagen
// del menú: esa solo va en el menú). Prueba candidatos en orden
// (info.thumbnail, maxres, hqdefault) con UA de navegador; convierte
// a JPEG <100 KB perfil menú. Devuelve { buffer, url } o null.
// Diagnóstico en /health (bannerTarjeta) para saber qué rama se tomó.
function prepararBannerTarjeta(candidatos) {
  const urls = [...new Set((Array.isArray(candidatos) ? candidatos : [candidatos]).filter(Boolean))];
  if (!urls.length) {
    globalThis.__cocardoBannerDiag = { fuente: 'ninguna', ok: false, error: 'sin-url', at: new Date().toISOString() };
    return Promise.resolve(null);
  }
  const clave = urls.join('|');
  if (bannerTarjetaCache.has(clave)) return bannerTarjetaCache.get(clave);
  const promesa = (async () => {
    let ultimoError = '';
    for (const thumbUrl of urls) {
      try {
        const res = await fetch(thumbUrl, {
          signal: AbortSignal.timeout(8_000),
          headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', accept: 'image/*' },
        });
        if (!res.ok) { ultimoError = `http-${res.status}`; continue; }
        const raw = Buffer.from(await res.arrayBuffer());
        if (!raw.length || raw.length > 5 * 1024 * 1024) { ultimoError = 'tamano'; continue; }
        for (const [ancho, calidad] of [[1280, 7], [1024, 6], [854, 5], [640, 5], [480, 8]]) {
          const jpg = await ffmpegPipe(raw, [
            '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
            '-frames:v', '1', '-vf', `scale=${ancho}:-2`, '-q:v', String(calidad),
            '-f', 'image2pipe', '-vcodec', 'mjpeg', 'pipe:1',
          ], 15_000).catch((e) => { ultimoError = `ffmpeg:${e.message}`; return null; });
          if (jpg?.length > 1_000 && jpg.length < 100_000
            && jpg[0] === 0xff && jpg[1] === 0xd8) {
            globalThis.__cocardoBannerDiag = {
              fuente: 'cancion', ok: true, bytes: jpg.length,
              host: (() => { try { return new URL(thumbUrl).host; } catch { return ''; } })(),
              at: new Date().toISOString(),
            };
            console.log(`[banner-play] miniatura de la canción ok (${jpg.length} B, ${thumbUrl.slice(0, 80)})`);
            return { buffer: jpg, url: thumbUrl };
          }
          ultimoError = ultimoError || 'conversion';
        }
      } catch (e) { ultimoError = e.name === 'TimeoutError' ? 'timeout' : String(e.message || e).slice(0, 80); }
    }
    globalThis.__cocardoBannerDiag = { fuente: 'ninguna', ok: false, error: ultimoError || 'desconocido', at: new Date().toISOString() };
    console.log(`[banner-play] sin miniatura de canción (${ultimoError}); tarjeta sin banner`);
    return null;
  })();
  while (bannerTarjetaCache.size > 20) bannerTarjetaCache.delete(bannerTarjetaCache.keys().next().value);
  bannerTarjetaCache.set(clave, promesa);
  return promesa;
}
// Metadatos de la descarga cacheada (título/artista/miniatura) para
// que la repetición desde caché también lleve portada.
function leerMetaCache(url, type) {
  try { return JSON.parse(readFileSync(`${cachePath(url, type)}.json`, 'utf8')); }
  catch { return null; }
}
function guardarMetaCache(url, type, meta) {
  try { mkdirSync(cacheDir, { recursive: true }); writeFileSync(`${cachePath(url, type)}.json`, JSON.stringify(meta)); } catch {}
}
function podarCache() {
  try {
    // Limpieza: máximo 30 archivos y ~200 MB en total (disco de Render).
    const ahora = Date.now();
    const files = readdirSync(cacheDir)
      .filter((f) => /\.(ogg|mp4)$/.test(f))
      .map((f) => {
        const st = statSync(join(cacheDir, f));
        return { f, t: st.mtimeMs, size: st.size };
      })
      .filter((x) => {
        const vencido = x.f.endsWith('.mp4') || ahora - x.t > CACHE_AUDIO_MS;
        if (vencido) {
          try { unlinkSync(join(cacheDir, x.f)); unlinkSync(join(cacheDir, `${x.f}.json`)); } catch {}
        }
        return !vencido;
      })
      .sort((a, b) => a.t - b.t);
    let total = files.reduce((acc, x) => acc + x.size, 0);
    while (files.length > 30 || total > 200 * 1024 * 1024) {
      const viejo = files.shift();
      total -= viejo.size;
      unlinkSync(join(cacheDir, viejo.f));
      try { unlinkSync(join(cacheDir, `${viejo.f}.json`)); } catch {}
    }
  } catch {}
}
function guardarCache(url, type, buffer) {
  if (type !== 'audio') return;
  try {
    if (buffer.length > 25 * 1024 * 1024 || buffer.length <= 10_000) return;
    if (type === 'audio' && !['mp3', 'ogg'].includes(formatoAudio(buffer))) return;
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(cachePath(url, type), buffer);
    podarCache();
  } catch {}
}
function estadoCache() {
  try {
    const files = readdirSync(cacheDir).filter((f) => /\.(ogg|mp4)$/.test(f));
    const total = files.reduce((acc, f) => acc + statSync(join(cacheDir, f)).size, 0);
    return { archivos: files.length, mb: (total / 1024 / 1024).toFixed(1) };
  } catch {
    return { archivos: 0, mb: '0.0' };
  }
}
function limpiarCache() {
  let n = 0;
  try {
    for (const f of readdirSync(cacheDir)) { unlinkSync(join(cacheDir, f)); n += 1; }
  } catch {}
  return n;
}

// Historial de descargas (persistente) para ¢historial y "cocardo repite".
const historialFile = join(config.dataDir, 'historial.json');
let historial = [];
try {
  if (existsSync(historialFile)) historial = JSON.parse(readFileSync(historialFile, 'utf8'));
  if (!Array.isArray(historial)) historial = [];
  historial = historial.filter((h) => h && typeof h.url === 'string' && h.url).slice(0, 50);
} catch { historial = []; }
function recargarHistorial() {
  try {
    const leido = JSON.parse(readFileSync(historialFile, 'utf8'));
    historial = Array.isArray(leido)
      ? leido.filter((h) => h && typeof h.url === 'string' && h.url).slice(0, 50) : [];
  } catch {}
}
let _historialTimer = null;
function registrarDescarga(titulo, url, type) {
  historial = [{ titulo: titulo || url, url, type, cuando: Date.now() },
    ...historial.filter((h) => h.url !== url || h.type !== type)].slice(0, 50);
  // Write a disco con debounce: no bloquear el event loop en cada
  // descarga (antes writeFileSync sincrónico por descarga).
  if (_historialTimer) return;
  _historialTimer = setTimeout(() => {
    _historialTimer = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      writeFileSync(historialFile, JSON.stringify(historial));
    } catch {}
  }, 1500);
  _historialTimer.unref?.();
}

// Cola de descargas: una a la vez, con aviso si hay espera.
let colaDescargas = Promise.resolve();
// Una sola tarea pesada (ffmpeg/sharp) a la vez: Render free tiene
// 0.1 CPU y dos a la vez saturan y pueden tumbar el bot por RAM.
let colaPesada = Promise.resolve();
let esperandoPesado = 0;
async function turnoPesado() {
  if (esperandoPesado >= 4) throw new Error('⏳ Hay varias tareas pesadas en cola, prueba en un minuto.');
  esperandoPesado += 1;
  let liberar;
  const turno = new Promise((r) => { liberar = r; });
  const anterior = colaPesada;
  colaPesada = anterior.then(() => turno);
  await anterior;
  esperandoPesado -= 1;
  return liberar;
}
let enCola = 0;
function encolarDescarga(sock, jid, message, fn, { silencioso = false } = {}) {
  if (enCola >= 6) {
    sock.sendMessage(jid, { text: '⏳ Cola de descargas llena, prueba en un minuto.' }, { quoted: message }).catch(() => {});
    return Promise.resolve();
  }
  enCola += 1;
  const posicion = enCola;
  if (posicion > 1 && !silencioso) {
    sock.sendMessage(jid, {
      text: `⏳ En cola (posición ${posicion - 1}). Te lo mando apenas termine la anterior.`,
    }, { quoted: message }).catch(() => {});
  }
  const generacionAlEncolar = generacionDescargas();
  // Registrada desde que entra a la cola: reload la cancela igual
  // esté esperando o corriendo, y la cola avanza aunque la tarea
  // trabada ignore la señal (antes una activa colgada frenaba todo).
  const registro = registrarDescargaActiva();
  const ejecutar = () => {
    if (generacionAlEncolar !== generacionDescargas() || registro.signal.aborted) {
      throw errorCancelacionReload();
    }
    return conCancelacionReload(() => fn(registro.signal, registro.id), registro.signal);
  };
  const tarea = colaDescargas.then(ejecutar, ejecutar);
  colaDescargas = tarea.catch(() => {});
  return tarea.finally(() => { enCola -= 1; registro.liberar(); });
}

// Bloque de información de una descarga (canal, vistas, duración…).
// En audio va en la tarjeta con imagen; en video va como caption
// debajo del video, sin imagen previa (pedido de Lautaro).
function textoInfoDescarga(info, target, type, tituloFallback = '') {
  // Estilo pedido por Jonathan (2027-01-01): tarjeta con > y símbolos.
  const titulo = info?.title || tituloFallback || 'Descarga';
  const fmtVistas = (v) => {
    const corta = (n, sufijo) => `${n.toFixed(1).replace(/\.0$/, '')}${sufijo} views`;
    if (v >= 1e6) return corta(v / 1e6, 'M');
    if (v >= 1e3) return corta(v / 1e3, 'K');
    return `${v} views`;
  };
  // Link corto de YouTube cuando se puede; si no, el destino tal cual.
  const yt = String(target || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
  const link = yt ? `https://youtu.be/${yt[1]}` : target;
  const peso = info?.filesize
    ? `≈ ${(info.filesize / 1024 / 1024).toFixed(1)} MB`
    : info?.duration ? `≈ ${(info.duration * (type === 'audio' ? 16 : 120) / 1024).toFixed(1)} MB` : null;
  const lineas = [
    info?.uploader ? `> ✦ Canal: *${info.uploader}*` : null,
    // Sin vistas reales no se inventa: la línea se omite.
    info?.views ? `> ✰ Vistas: *${fmtVistas(info.views)}*` : null,
    info?.duration ? `> ⴵ Duración: *${formatDuration(info.duration)}*` : null,
    `> ❖ Calidad: *${type === 'audio' ? 'Audio 128 kbps' : 'Video 720p'}*`,
    peso ? `> ❒ Peso: *${peso}*` : null,
    link ? `> 🜸 Link: ${link}` : null,
  ].filter(Boolean);
  return `「✦」 *${titulo}*\n\n${lineas.join('\n')}`;
}

// Marca de canal en descargas (pedido Jonathan 2027-01-02): la media
// descargada se ve como reenviada de su canal ("Ver canal" debajo).
// Solo media (audio/video/imagen/documento/sticker), nunca textos,
// tarjetas ni mensajes comunes del bot. Sin canal resuelto sale
// normal; resolverlo jamás frena la descarga (ver commands-canal).
const CLAVES_MEDIA_DESCARGA = ['audio', 'video', 'image', 'document', 'sticker'];
function conMarcaCanal(sock, contenido) {
  if (!contenido || typeof contenido !== 'object') return contenido;
  if (!CLAVES_MEDIA_DESCARGA.some((k) => k in contenido)) return contenido;
  if (contenido.contextInfo?.forwardedNewsletterMessageInfo) return contenido;
  const contexto = contextoDescargaCanal(sock);
  if (!contexto) return contenido;
  return { ...contenido, contextInfo: { ...contenido.contextInfo, ...contexto } };
}
function marcaCanal(sock) {
  const contexto = contextoDescargaCanal(sock);
  return contexto ? { contextInfo: contexto } : {};
}

// Voz de Cocardo (misma TTS que el comando voz): Google Translate
// TTS en trozos -> Ogg/Opus mono 48 kHz, nota de voz con ondas y
// marca de canal. Texto largo: nota resumida + texto completo.
async function sintetizarNotaVoz(texto) {
  const hablable = textoParaVoz(texto);
  if (!hablable) return null;
  const trozos = hablable.match(/[^.!?\n]{1,180}[.!?]?/g)?.map((t) => t.trim()).filter(Boolean) || [hablable];
  const partes = [];
  for (const trozo of trozos.slice(0, 4)) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=es&q=${encodeURIComponent(trozo)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(30_000),
      headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36' } }).catch(() => null);
    if (!r?.ok) return null;
    partes.push(Buffer.from(await r.arrayBuffer()));
  }
  const mp3 = Buffer.concat(partes);
  if (mp3.length < 500) return null;
  const ogg = await ffmpegFromBuffer(mp3, 'mp3', (input) => [
    '-hide_banner', '-loglevel', 'error', '-i', input,
    '-ac', '1', '-ar', '48000', '-codec:a', 'libopus', '-b:a', '64k',
    '-compression_level', '0', '-f', 'ogg', 'pipe:1',
  ]).catch(() => null);
  const audio = ogg?.length ? ogg : mp3;
  const { _ondas, ...nota } = await camposNotaVoz(audio);
  return { audio, mimetype: ogg?.length ? 'audio/ogg; codecs=opus' : 'audio/mpeg', ...nota };
}
async function responderIaConVoz(sock, jid, message, respuesta) {
  const nota = await sintetizarNotaVoz(respuesta).catch(() => null);
  if (!nota) {
    await sock.sendMessage(jid, { text: respuesta }, { quoted: message });
    return false;
  }
  // iavoz on = SOLO audios: ni siquiera el texto completo en
  // respuestas largas (la nota va resumida por textoParaVoz).
  await sock.sendMessage(jid, conMarcaCanal(sock, nota), { quoted: message });
  return true;
}
// Anti-spam conversación IA por voz/natural: 8 por 5 min por
// persona y chat (la cuota gratis y el grupo se cuidan solos).
const iaNaturalUsos = new Map();
function iaNaturalPermitida(jid, sender) {
  const clave = `${jid}|${sender}`;
  const ahora = Date.now();
  const usos = (iaNaturalUsos.get(clave) || []).filter((t) => ahora - t < 5 * 60_000);
  if (usos.length >= 8) { iaNaturalUsos.set(clave, usos); return false; }
  usos.push(ahora);
  iaNaturalUsos.set(clave, usos);
  while (iaNaturalUsos.size > 500) iaNaturalUsos.delete(iaNaturalUsos.keys().next().value);
  return true;
}

async function downloadCommand(sock, jid, message, opts) {
  const registro = opts.signal ? null : registrarDescargaActiva();
  const signal = opts.signal || registro.signal;
  const descargaId = opts.descargaId || registro?.id;
  // Sock guardado: si reload canceló, ningún envío tardío sale
  // aunque el trabajo de fondo termine después en segundo plano.
  const sockGuardado = new Proxy(sock, {
    get(target, prop) {
      if (prop === 'sendMessage') {
        return (...args) => {
          if (signal.aborted) return Promise.reject(errorCancelacionReload());
          // Toda media de esta descarga sale como reenviada del canal.
          if (args[1]) args[1] = conMarcaCanal(target, args[1]);
          return target.sendMessage(...args);
        };
      }
      const valor = target[prop];
      return typeof valor === 'function' ? valor.bind(target) : valor;
    },
  });
  try {
    return await conCancelacionReload(
      () => downloadCommandInterno(sockGuardado, jid, message, { ...opts, signal, descargaId }),
      signal,
    );
  } catch (error) {
    if (signal.aborted || esCancelacionReload(error)) throw errorCancelacionReload();
    throw error;
  } finally {
    registro?.liberar();
  }
}

async function downloadCommandInterno(sock, jid, message, { input, type, asDocument = false, label, sinTarjeta = false, voz = false, soloAudio = false, signal, descargaId }) {
  // audio: como play pero SOLO el archivo (sin tarjeta, banner,
  // portada ni texto de descargando), pedido de Jonathan.
  if (soloAudio) sinTarjeta = true;
  if (!input) {
    return sock.sendMessage(jid, {
      text: `✿ Escribe un enlace o una búsqueda.\nEjemplo: *${p}${label}* lofi hip hop`,
    }, { quoted: message });
  }

  let target = input;
  let knownTitle = '';
  let found = null;
  if (label === 'sp' || label === 'spotify') {
    // Spotify no deja bajar directo: metadata + portada de Spotify
    // y el audio se trae de YouTube con título/artista exactos.
    found = await conCancelacionReload(spotifyTrack(input), signal);
    knownTitle = found.title;
    // Audio desde SoundCloud (rápido, sin bloqueo); YouTube de respaldo.
    const sc = await conCancelacionReload(soundcloudBuscar(`${found.uploader} ${found.title}`.trim()), signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
    if (sc?.url) {
      target = sc.url;
    } else {
      const yt = await resolveYouTubeInput(`${found.uploader} ${found.title}`.trim(), signal);
      target = yt.url;
    }
    recordarCancion(knownTitle);
  } else if (label === 'sc' || label === 'soundcloud') {
    if (isUrl(input)) {
      target = input;
      found = await conCancelacionReload(soundcloudInfo(input), signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
      knownTitle = found?.title || '';
    } else {
      found = await conCancelacionReload(soundcloudBuscar(input), signal);
      target = found.url;
      knownTitle = found.title;
    }
    recordarCancion(knownTitle);
  } else if (['play', 'mp4', 'mp4doc', 'yt', 'ytaudio', 'ytmp4', 'ytmp3', 'audio', 'video', 'musica'].includes(label) && !isUrl(input)) {
    found = await resolveYouTubeInput(input, signal);
    target = found.url;
    knownTitle = found.title;
    recordarCancion(knownTitle);
  } else if (!isUrl(input)) {
    throw new Error('Eso no parece un enlace. Pega el link completo (https://…).');
  }

  if (type === 'audio' && !asDocument && found?.duration
      && found.duration * 16 * 1024 > 20 * 1024 * 1024) {
    throw new Error('Esa canción es demasiado larga: supera los 20 MB de límite de play. Prueba con una más corta.');
  }

  // TikTok en modo foto: imágenes del carrusel + su audio, no video.
  if (type === 'video' && /tiktok\.com/.test(target)) {
    const pub = await conCancelacionReload(tiktokPublicacion(target), signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
    if (pub?.esFoto) {
      registrarDescarga(pub.titulo, target, 'video');
      await sock.sendMessage(jid, {
        text: `🖼️ *${pub.titulo.slice(0, 120)}*\n┊✦ Canal: *${pub.autor || '—'}*\n┊🖼️ ${pub.imagenes.length} imagen${pub.imagenes.length === 1 ? '' : 'es'} + audio 🎵`,
      }, { quoted: message });
      await enviarAlbum(sock, jid,
        pub.imagenes.slice(0, 35).map((img) => ({ tipo: 'image', url: img })),
        `🖼️ *${pub.titulo.slice(0, 100)}* · ${pub.imagenes.length} imágenes`,
        contextoDescargaCanal(sock));
      if (pub.audioUrl) {
        const audio = await descargarArchivo(pub.audioUrl, 20 * 1024 * 1024, signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
        if (audio) {
          // TikTok entrega el audio en contenedor mp4 y WhatsApp lo
          // rechazaba ("algo falló con el archivo"): se convierte a
          // ogg/opus, el formato nativo de WhatsApp.
          const ogg = await ffmpegPipe(audio.buffer, [
            '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn',
            '-c:a', 'libopus', '-b:a', '96k', '-compression_level', '0',
            '-f', 'ogg', 'pipe:1',
          ], 60_000, undefined, signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
          if (ogg?.length) {
            const { _ondas, ...notaVoz } = await camposNotaVoz(ogg);
            await sock.sendMessage(jid, {
              audio: ogg,
              mimetype: 'audio/ogg; codecs=opus',
              ...notaVoz,
              fileName: safeFilename(pub.audioTitulo || 'tiktok-audio', 'ogg'),
            });
          }
        }
      }
      return undefined;
    }
  }

  // Portada en paralelo: arranca ya si la búsqueda trajo miniatura.
  let tituloAudio = knownTitle;
  let artistaAudio = found?.uploader || '';
  let thumbUrl = found?.thumbnail || '';
  let portadaPromise = type === 'audio' && !soloAudio ? prepararPortada(thumbUrl) : null;

  const cacheado = type === 'audio' && !asDocument
    ? leerCache(target, type) : null;
  if (cacheado) {
    const meta = leerMetaCache(target, type);
    tituloAudio = tituloAudio || meta?.titulo || '';
    artistaAudio = artistaAudio || meta?.artista || '';
    if (!thumbUrl && meta?.thumbUrl) {
      thumbUrl = meta.thumbUrl;
      portadaPromise = type === 'audio' && !soloAudio ? prepararPortada(thumbUrl) : null;
    }
    registrarDescarga(tituloAudio || target, target, type);
    const caption = sinTarjeta ? '✅ ¡Listo! 🌴'
      : meta?.captionInfo ? `${meta.captionInfo}\n┊⚡ Desde caché`
      : `🎬 *${tituloAudio || 'Descarga'}*\n🤖 ${config.botName} · ⚡ caché`;
    if (type === 'audio') {
      if (!sinTarjeta) {
        let enviada = false;
        if (thumbUrl) {
          try {
            const thumbRes = await fetch(thumbUrl, { signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000) });
            if (thumbRes.ok) {
              await sock.sendMessage(jid, { image: Buffer.from(await thumbRes.arrayBuffer()), caption }, { quoted: message });
              enviada = true;
            }
          } catch {}
        }
        if (!enviada) await sock.sendMessage(jid, { text: caption }, { quoted: message });
      }
      const portada = await Promise.race([portadaPromise?.catch(() => null) ?? Promise.resolve(null), new Promise((r) => setTimeout(() => r(null), 1_500))]);
      const listo = await normalizarAudio(cacheado, { voz: true, titulo: tituloAudio, artista: artistaAudio, signal });
      const { _ondas, ...notaVoz } = await camposNotaVoz(listo.buffer, meta?.seconds || found?.duration || 0);
      if (meta?.waveform?.length === 64 && !notaVoz.waveform) notaVoz.waveform = Uint8Array.from(meta.waveform);
      return sock.sendMessage(jid, {
        audio: listo.buffer, mimetype: listo.mimetype,
        ...notaVoz,
        fileName: safeFilename(tituloAudio || 'audio', listo.ext),
        ...(portada ? { jpegThumbnail: portada } : {}),
      }, { quoted: message });
    }
    return sock.sendMessage(jid, {
      video: cacheado, mimetype: 'video/mp4', caption,
    }, { quoted: message });
  }

  // La descarga arranca ya, en paralelo con la tarjeta.
  const inicioDescarga = Date.now();
  // Reintento automático una vez si la descarga falla al arrancar.
  // Si la carrera en paralelo ya probó TODAS las fuentes y ninguna
  // entregó, no se repite entera (serían otros ~90 s): se cae al
  // fallback de SoundCloud o al error claro, según el caso.
  const descargaPromise = fetchStreamFromApi({
    url: target, type, document: asDocument, fast: Boolean(knownTitle), signal, descargaId,
  }).catch(async (error) => {
    if (signal?.aborted || esCancelacionReload(error)) throw errorCancelacionReload();
    if (/privado|no está disponible|no es válido|red privada|Dura más|Pesa más|Ninguna fuente|supera los 20 MB|demasiado larga/i.test(error.message)) throw error;
    await esperarConCancelacion(2000, signal);
    return fetchStreamFromApi({
      url: target, type, document: asDocument, fast: Boolean(knownTitle), signal, descargaId,
    });
  });
  descargaPromise.catch(() => {});

  // Información de la descarga, en paralelo con el stream.
  // Audio (play): tarjeta con imagen + info, como siempre.
  // Video (tt/ig/fb/mp4…): SIN imagen; la info va en el caption
  // debajo del video (pedido de Lautaro el 2026-12-29).
  let infoDescarga = null;
  const infoPromise = (!sinTarjeta && (type === 'audio' || type === 'video'))
    ? (async () => {
      let info = found;
      if (!info?.thumbnail) {
        info = await fetch(`http://127.0.0.1:${config.port}/api/info?url=${encodeURIComponent(target)}`, {
          headers: config.apiKey ? { 'x-api-key': config.apiKey } : {},
          // La descarga ya corre en paralelo; la info solo arma la
          // tarjeta, no vale esperarla 30 s (antes frenaba la tarjeta).
          signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(8_000)]) : AbortSignal.timeout(8_000),
        }).then((r) => r.json()).catch(() => null);
        if (info && !info.ok) info = null;
      }
      return info;
    })()
    : Promise.resolve(null);
  infoPromise.catch(() => {});

  if (!sinTarjeta && type === 'audio') {
    const info = await conCancelacionReload(infoPromise, signal);
    infoDescarga = info;
    tituloAudio = tituloAudio || info?.title || '';
    artistaAudio = artistaAudio || info?.uploader || '';
    if (!thumbUrl && info?.thumbnail) {
      thumbUrl = info.thumbnail;
      portadaPromise = prepararPortada(thumbUrl);
    }
    const tarjeta = textoInfoDescarga(info, target, type, knownTitle)
      .replace('「✦」 *', '「✦」 Descargando *');
    let enviada = false;
    const ytId = String(target || '').match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{6,})/);
    // Miniatura convertida a JPEG liviano; la cruda (WebP o maxres
    // pesado) WhatsApp la descarta y el banner queda en blanco.
    // Solo miniatura de la canción; jamás la imagen del menú.
    const bannerCancion = await conCancelacionReload(prepararBannerTarjeta([
      info?.thumbnail,
      ytId ? `https://i.ytimg.com/vi/${ytId[1]}/maxresdefault.jpg` : '',
      ytId ? `https://i.ytimg.com/vi/${ytId[1]}/hqdefault.jpg` : '',
    ]), signal).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
    const thumbBanner = bannerCancion?.buffer || null;
    if (thumbBanner) {
      try {
        {
          // Banner clicable (pedido de Jonathan): texto con
          // externalAdReply, miniatura grande y sourceUrl al video;
          // al tocar la foto abre el link. Mismo patrón que el menú.
          const thumb = thumbBanner;
          const yt = ytId;
          await sock.sendMessage(jid, {
            text: tarjeta,
            contextInfo: {
              externalAdReply: {
                title: (info?.title || knownTitle || 'Cocardo Bot').slice(0, 100),
                body: info?.uploader || config.botName,
                mediaType: 1,
                renderLargerThumbnail: true,
                showAdAttribution: false,
                thumbnail: thumb,
                // thumbnailUrl de la canción además del buffer: si el
                // cliente ignora/cachea el buffer, baja esta imagen.
                ...(bannerCancion?.url ? { thumbnailUrl: bannerCancion.url } : {}),
                sourceUrl: yt ? `https://youtu.be/${yt[1]}` : target,
              },
            },
          }, { quoted: message });
          enviada = true;
        }
      } catch {}
    }
    if (!enviada) {
      await sock.sendMessage(jid, { text: tarjeta }, { quoted: message });
    }
  } else if ((sinTarjeta && !soloAudio) || type === 'file') {
    await sock.sendMessage(jid, {
      text: `⏳ Descargando en stream directo${knownTitle ? `:\n*${knownTitle}*` : '…'}`,
    }, { quoted: message });
  }
  // Video sin tarjeta: no se manda nada antes; el video llega con
  // la información en su caption.

  const { stream, filename, title, bytesEsperados, provider: providerDescarga } = await descargaPromise;
  registrarDescarga(title || knownTitle || filename, target, type);
  const segundos = Math.max(1, Math.round((Date.now() - inicioDescarga) / 1000));
  let caption = sinTarjeta ? '✅ ¡Listo! 🌴' : `🎬 *${title || knownTitle || filename}*\n🤖 ${config.botName} · ⏱️ ${segundos}s`;
  if (!sinTarjeta && type === 'video') {
    // La info corre en paralelo desde el inicio; si a los 3 s de
    // tener el video no llegó, no frena el envío (antes esperaba 12 s).
    // envío si /api/info tarda (el stream ya viene descargando).
    infoDescarga = await Promise.race([
      infoPromise,
      new Promise((r) => setTimeout(() => r(null), 3_000)),
    ]).catch(() => null);
    tituloAudio = tituloAudio || infoDescarga?.title || '';
    caption = `${textoInfoDescarga(infoDescarga, target, type, title || knownTitle || filename)}\n> 🤖 ${config.botName} · ⏱️ ${segundos}s`;
  }

  if (type === 'audio' && !asDocument) {
    // Audio: se bufferiza completo (tope 20 MB), se verifica contra
    // Content-Length y se normaliza a MP3/Ogg-Opus ANTES de enviar.
    // Antes se subía en streaming tal cual venía: un M4A/WebM de
    // Invidious o una descarga cortada llegaban a WhatsApp como
    // "este archivo no está disponible". El costo es esperar a que
    // termine la descarga antes de subir (antes se solapaban) más
    // ~1-4 s de conversión solo cuando hace falta; a cambio nunca
    // sale un archivo roto y la caché guarda solo audio validado.
    const tituloFinal = tituloAudio || title || '';
    let intento = { stream, bytesEsperados };
    let listo = null;
    for (let vez = 0; vez < 2 && !listo; vez += 1) {
      try {
        const crudo = await bufferizarStream(intento.stream, 20 * 1024 * 1024, intento.bytesEsperados, signal);
        listo = await normalizarAudio(crudo, { voz: true, titulo: tituloFinal, artista: artistaAudio, signal });
      } catch (error) {
        // Un reintento si la descarga se cortó; si la fuente entrega
        // basura o supera el tope, repetir la carrera no ayuda.
        if (vez === 0 && /se cortó/.test(error.message)) {
          intento = await fetchStreamFromApi({ url: target, type, document: false, fast: Boolean(knownTitle), signal, descargaId });
          continue;
        }
        throw error;
      }
    }
    if (signal?.aborted) throw errorCancelacionReload();
    // Caché en segundo plano: escribir ~MB y podar el directorio era
    // sincrónico ANTES de enviar y frenaba el audio ya listo.
    const { _ondas, ...notaVoz } = await camposNotaVoz(listo.buffer, found?.duration || 0);
    const bufferCache = listo.buffer;
    setImmediate(() => {
      guardarCache(target, type, bufferCache);
      guardarMetaCache(target, type, {
        titulo: tituloFinal, artista: artistaAudio, thumbUrl,
        seconds: notaVoz.seconds || 0,
        waveform: notaVoz.waveform ? [...notaVoz.waveform] : [],
      });
    });
    const portada = await Promise.race([portadaPromise?.catch(() => null) ?? Promise.resolve(null), new Promise((r) => setTimeout(() => r(null), 1_500))]);
    return sock.sendMessage(jid, {
      audio: listo.buffer, mimetype: listo.mimetype,
      ...notaVoz,
      fileName: safeFilename(tituloFinal || filename.replace(/\.[^.]+$/, ''), listo.ext),
      ...(portada ? { jpegThumbnail: portada } : {}),
    }, { quoted: message });
  }

  if (type === 'video' && !asDocument) {
    // Video completo a buffer con reintento entre proveedores.
    // Antes: se miraba SOLO el primer chunk y si medía <64 B se
    // rechazaba como "página" — pero el prefijo validado en
    // providers podía ser de ~12 B y el pipe local lo partía según
    // el TCP: el mismo enlace a veces salía rápido, a veces lento
    // y a veces rebotaba con ese error. Ahora se acumula, se valida
    // el magic real (ftyp/EBML/AVI, nunca HTML/JSON), se verifica
    // que llegó completo y si la fuente entregó página o se cortó
    // se reintenta excluyéndola, sin que el usuario vea el fallo.
    let intentoVideo = { stream, bytesEsperados, provider: providerDescarga };
    const excluirVideo = new Set();
    for (let vez = 0; vez < 3; vez += 1) {
      try {
        const bufferVideo = await bufferizarStream(
          intentoVideo.stream, 50 * 1024 * 1024, intentoVideo.bytesEsperados, signal,
        );
        if (!esChunkMediaValido(bufferVideo, 'video')) {
          throw new Error('La plataforma devolvió una página en vez del archivo.');
        }
        return sock.sendMessage(jid, {
          video: bufferVideo, mimetype: 'video/mp4', caption,
        }, { quoted: message });
      } catch (error) {
        if (signal?.aborted || esCancelacionReload(error)) throw errorCancelacionReload();
        if (vez >= 2 || /supera los 20 MB|demasiado pesado/i.test(error.message)) throw error;
        if (intentoVideo.provider) excluirVideo.add(intentoVideo.provider);
        console.log(`↻ Video: ${intentoVideo.provider || 'fuente'} falló (${error.message}), reintento ${vez + 2} sin esa fuente`);
        intentoVideo = await fetchStreamFromApi({
          url: target, type, document: false, fast: Boolean(knownTitle),
          signal, descargaId, excluir: excluirVideo,
        });
      }
    }
    throw new Error('La plataforma devolvió una página en vez del archivo. Prueba de nuevo o con otro enlace.');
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
      ptt: true,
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
  sp: { type: 'audio' },
  spotify: { type: 'audio' },
  sc: { type: 'audio' },
  soundcloud: { type: 'audio' },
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
  audio: { type: 'audio', soloAudio: true },
  video: { type: 'video' },
  musica: { type: 'audio' },
};

let _allCommands = null;
let _allCommandsSet = null;
let _sinAcentosMap = null;
const ALL_SET = () => _allCommandsSet ??= new Set(ALL_COMMANDS());
const SIN_ACENTOS_MAP = () => _sinAcentosMap ??= new Map(
  ALL_COMMANDS().map((c) => [c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), c]));
export const ALL_COMMANDS = () => _allCommands ??= [...new Set([
  ...Object.keys(DOWNLOAD_COMMANDS),
  ...Object.keys(EXTRA_COMMANDS),
  ...Object.keys(V3_COMMANDS),
  ...Object.keys(V4_COMMANDS),
  ...Object.keys(V5_COMMANDS),
  ...Object.keys(V6_COMMANDS),
  ...Object.keys(V7_COMMANDS),
  ...Object.keys(V8_COMMANDS),
  ...Object.keys(V9_COMMANDS),
  ...Object.keys(V10_COMMANDS),
  ...Object.keys(V11_COMMANDS),
  ...Object.keys(V12_COMMANDS),
  ...Object.keys(V13_COMMANDS),
  ...Object.keys(TETO_COMMANDS),
  ...Object.keys(BAILEYS_COMMANDS),
  ...Object.keys(CANAL_COMMANDS),
  ...Object.keys(ALIAS_TETO),
  'menu', 'help', 'comandos', 'setbanner', 'ping', 'status', 'botinfo',
  'infobot', 'owner', 'creador', 'ytsearch', 'search', 'info', 'sticker',
  's', 'saud', 'stickeraudio', 'sa', 'toaudio', 'tomp3', 'toimage', 'ttsticker', 'ttstickers', 'pin', 'pinterest', 'pinvideo', 'pindl', 'hd', 'cat', 'ttsearch', 'fbsearch', 'pfp', 'fotoperfil', 'reload', 'reiniciar', 'imagen', 'img', 'image', 'p', 'mega', 'mg', 'gdrive', 'drive', 'apk', 'modapk', 'mcpedl', 'salud', 'letra', 'play5', 'shazam', 'setprefix', 'prefix', 'setname',
  'ver', 'bot', 'iamemoria', 'iavoz', 'toimg', 'tagall', 'tag', 'hidetag', 'close', 'open', 'kick',
  'promote', 'demote', 'dado', 'moneda', 'coinflip', '8ball', 'ship',
  'del', 'delete', 'ayuda', 'cache', 'limpiarcache', 'ultimas', 'historial', 'otravez', 'backup', 'restaurar',
])];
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
    .filter((c) => Math.abs(c.length - command.length) <= 3)
    .map((c) => [distancia(command, c), c])
    .sort((a, b) => a[0] - b[0]);
  return ordenados[0][0] <= 3 ? ordenados[0][1] : null;
}

// "IA local" por reglas: entiende órdenes naturales sin prefijo.
// Ej: "cocardo descarga montagem melodia" / "cocardo descarga esto <link tt>"
function interpretarCocardo(text) {
  const limpio = text.trim().replace(/^[¡!¿?\s]+/, '');
  const match = limpio.match(/^(?:cocardo|yuta)\b[\s,:-]*(.*)$/i);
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
  if (/^(repite|repeti|repetí|otra vez|de nuevo|lo mismo)\b/i.test(sinUrl)) {
    return { command: 'otravez', input: '' };
  }
  if (/^(historial|que descargue|qué descargué|ultimas|últimas)\b/i.test(sinUrl)) {
    return { command: 'historial', input: '' };
  }
  const recMatch = sinUrl.match(/^(?:recordame|recuerdame|recuérdame|recordar)\s+(?:en\s+)?(\d+\s*[smhd]\s+.+)$/i);
  if (recMatch) return { command: 'recordar', input: recMatch[1].trim() };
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
    menu: 'menu', menú: 'menu', ayuda: 'menu', comandos: 'menu',
    hola: 'hola', chau: 'chau', gracias: 'gracias', ping: 'ping',
    sticker: 'sticker', saud: 'saud', owner: 'owner', creador: 'owner',
    perfil: 'perfil', clima: 'clima', dolar: 'dolar', dólar: 'dolar',
    noticias: 'noticias', chiste: 'chiste', abrazo: 'hug', beso: 'kiss',
  };
  if (mapa[primera]) {
    return { command: mapa[primera], input: sinUrl.slice(primera.length).trim() };
  }
  if (ALL_SET().has(primera)) {
    return { command: primera, input: sinUrl.slice(primera.length).trim() };
  }
  return { command: 'ia', input: orden };
}

const ytPendientes = new Map(); // jid -> { results, vence }

// --- Subbot: bot on/off por chat + .ver + owner para pesados/admin ---
const OWNER_ONLY = new Set([
  'setprefix', 'prefix', 'setname', 'setbanner', 'reload', 'reiniciar',
  'backup', 'restaurar', 'limpiarcache', 'close', 'open', 'kick',
  'promote', 'demote', 'tagall', 'tag', 'hidetag', 'del', 'delete',
  'advertir', 'mute', 'unmute', 'setwelcome', 'add', 'añadir', 'agregar',
  'restablecer', 'revoke', 'kickfantasmas', 'gpbanner', 'groupimg',
  'imagina', 'imagine', 'iaimagen', 'sinfondo', 'removebg', 'quitarfondo',
  'musicaia', 'musicai', 'cancionia', 'upscale', 'mejorar', 'hdia',
  'editar', 'edit', 'editimg', 'reconocer', 'quees', 'describe',
  'ocr', 'textoimagen', 'leertexto', 'transcribir', 'stt', 'audiotexto',
  // Canal de WhatsApp: personal de Jonathan, solo su número/ID.
  'canal', 'enviar', 'subirvoz', 'subirviz', 'estadovoz',
]);
function senderJidDe(message) {
  // fromMe: el remitente es la cuenta vinculada, no el interlocutor
  // del chat privado (remoteJid). Sin esto, menú/XP/owner trataban
  // a la otra persona como remitente.
  if (message.key.fromMe) return `${config.pairingNumber}@s.whatsapp.net`;
  return message.key.participantAlt || message.key.participant
    || message.key.remoteJidAlt || message.key.remoteJid || '';
}
function esOwner(message) {
  const digitos = senderJidDe(message).split('@')[0].split(':')[0].replace(/\D/g, '');
  if (digitos && digitos === config.ownerNumber) return true;
  // Si el bot corre en el número del owner, fromMe es el owner.
  return Boolean(message.key.fromMe) && config.pairingNumber === config.ownerNumber;
}
// Owner estricto para comandos sensibles/personales: remitente
// resuelto a número telefónico (incluye LID vía *Alt y mapeo
// LID->PN, y fromMe en privado/grupo vía cuenta vinculada) comparado
// contra el owner configurado. Sin resolución, no es owner.
async function esOwnerEstricto(sock, message) {
  const { jid: remitente, alt } = remitenteDe(message, sock);
  const telefono = await resolverJidTelefono(remitente, {
    alt, sock, message, esRemitente: true,
  }).catch(() => null);
  const digitos = (telefono || '').split('@')[0].replace(/\D/g, '');
  if (digitos) return digitos === config.ownerNumber;
  // fromMe sin sock.user resoluble: solo si la cuenta vinculada
  // configurada es la del owner.
  return Boolean(message.key.fromMe) && config.pairingNumber === config.ownerNumber;
}

// Nombre visible del remitente para historial/IA. Se juntan todas
// las formas alineadas del mismo autor (participant LID/PN y, en
// privado, remoteJid LID/PN) para que la caché sirva después en un
// citado sin pushName. En grupo remoteJid es el grupo, nunca autor.
function idsRemitente(message) {
  const key = message?.key || {};
  const ids = [key.participant, key.participantAlt, key.participantPn];
  if (key.fromMe) ids.push(`${config.pairingNumber}@s.whatsapp.net`);
  if (!String(key.remoteJid || '').endsWith('@g.us')) {
    if (!key.fromMe) ids.push(key.remoteJid, key.remoteJidAlt, key.remoteJidPn);
  }
  ids.push(senderJidDe(message));
  return [...new Set(ids.filter(Boolean))];
}
function nombreRemitente(message, { participantes = [], esOwnerConfirmado = null } = {}) {
  const owner = esOwnerConfirmado ?? esOwner(message);
  return resolverNombreVisible({
    pushName: owner ? '' : (message?.pushName || ''),
    ids: idsRemitente(message),
    participantes,
    esOwner: owner,
  });
}
function nombreAutorCitado(citado, message, { participantes = [], nombreSender = '' } = {}) {
  if (!citado) return '';
  if (citado.esBot) return 'Cocardo';
  let ids = [citado.autor, citado.autorAlt].filter(Boolean);
  // En privado el citado puede venir sin participant: el autor es
  // el interlocutor del chat salvo que sea un envío del bot (ya
  // marcado esBot) o el propio mensaje manual de Jonathan.
  if (!ids.length && !String(message?.key?.remoteJid || '').endsWith('@g.us')) {
    ids = [message.key.remoteJid, message.key.remoteJidAlt, message.key.remoteJidPn].filter(Boolean);
  }
  const digitos = ids.map((id) => String(id).split('@')[0].split(':')[0].replace(/\D/g, ''));
  if (digitos.includes(config.ownerNumber)) {
    registrarNombreContacto(ids, 'Jonathan');
    return 'Jonathan';
  }
  const idsSender = new Set(idsRemitente(message));
  if (nombreSender && ids.some((id) => idsSender.has(id))) return nombreSender;
  return resolverNombreVisible({ ids, participantes });
}

// Descarga suelta (pin, mega, drive, apk, imagen, dl archivo…):
// registrada para que reload la cancele y no salga envío tardío.
async function conDescargaRegistrada(fn) {
  const registro = registrarDescargaActiva();
  try {
    return await conCancelacionReload(() => fn(registro.signal), registro.signal);
  } finally {
    registro.liberar();
  }
}

export async function handleCommand(sock, message, getState) {
  // Entradas gigantes se recortan antes de procesar (anti cuelgues).
  const jid = message.key.remoteJid;
  // Loop: el envío del propio bot vuelve como fromMe. Jonathan
  // escribiendo a mano también es fromMe, pero su ID no está en el
  // registro de mensajes del bot y sigue pudiendo usar comandos.
  if (esMensajeBot(jid, message.key.id)) return false;
  const text = getText(message).slice(0, 4000);
  let interpretado = null;
  // Acceso bot on/off (pedido de Jonathan): solo el owner prende/
  // apaga. En OFF el bot responde absolutamente solo al owner; en
  // ON responde a los demás (sensibles siguen owner-only). El
  // chequeo estricto (LID resuelto a número) se hace una sola vez
  // por mensaje y solo cuando hace falta.
  const chatOn = isBotOn(jid);
  // Historial IA: últimos mensajes reales del chat (autor/hora en
  // ia.js), solo chats ON o mensajes del owner; OFF ajeno no se guarda.
  if (!message.__iaNatural && !message.__iaAccion && (chatOn || message.key.fromMe)) {
    const mediaHist = mediaOf(message);
    const textoHist = text || (mediaHist ? `[${mediaHist.kind}]` : '');
    if (textoHist) {
      try {
        registrarMensajeChat(jid, nombreRemitente(message), textoHist, {
          propio: false, usuarioId: senderJidDe(message).split('@')[0].split(':')[0],
          cuando: Number(message.messageTimestamp?.toString?.() ?? message.messageTimestamp) * 1000 || Date.now(),
        });
      } catch {}
    }
  }
  let ownerPromise = null;
  const esOwnerUnaVez = () => (ownerPromise ??= esOwnerEstricto(sock, message));
  // Elección por número tras ¢ytsearch (sin prefijo).
  const pendiente = ytPendientes.get(jid);
  if (pendiente && /^\d{1,2}$/.test(text.trim())
    && (chatOn || await esOwnerUnaVez())) {
    const n = Number(text.trim());
    if (Date.now() < pendiente.vence && pendiente.results[n - 1]) {
      ytPendientes.delete(jid);
      const elegido = pendiente.results[n - 1];
      sock.sendMessage(jid, { react: { text: '🍨', key: message.key } }).catch(() => {});
      await encolarDescarga(sock, jid, message, (signal, descargaId) => downloadCommand(sock, jid, message, { signal, descargaId,
        input: elegido.url, label: pendiente.tipo === 'audio' ? 'play' : 'mp4',
        type: pendiente.tipo || 'video',
      }));
      return true;
    }
    ytPendientes.delete(jid);
  }
  // Especiales: .ver y bot on/off (con o sin prefijo). En OFF solo
  // el owner; el toggle es owner-only siempre.
  const especialCrudo = text.trim();
  const prefijosCfg = (config.prefixes?.length ? config.prefixes : [config.prefix])
    .filter(Boolean).sort((a, b) => b.length - a.length);
  const sinPrefijoEspecial = (() => {
    const usadoEsp = prefijosCfg.find((x) => especialCrudo.startsWith(x));
    return (usadoEsp ? especialCrudo.slice(usadoEsp.length) : especialCrudo).trim().toLowerCase();
  })();
  const especial = sinPrefijoEspecial;
  const replyEspecial = (content) => sock.sendMessage(jid, content, { quoted: message });
  if (/^[./¢!#*+\-_~$%&?€]?ver$/.test(especial) || especial === 'ver') {
    if (!chatOn && !(await esOwnerUnaVez())) return false;
    const sender = senderJidDe(message);
    const digitos = sender.split('@')[0].split(':')[0].replace(/\D/g, '');
    const esNumero = sender.endsWith('@s.whatsapp.net') && digitos;
    await replyEspecial({ text: esNumero
      ? `👤 Tu número de WhatsApp es:\n*+${digitos}*\nID: ${sender}\n\nPásaselo a Jonathan para configurarte como owner si hace falta.`
      : `👤 Tu ID de WhatsApp es:\n*${sender || 'desconocido'}*\n\nWhatsApp no mostró tu número en este chat (ID oculto). Prueba .ver en un chat privado.` });
    return true;
  }
  const botMatch = especial.match(/^[./¢!#*+\-_~$%&?€]?bot\s+(on|off)$/);
  if (botMatch) {
    // Solo Jonathan prende/apaga: a los demás, silencio y sin cambio.
    if (!(await esOwnerUnaVez())) return false;
    const on = botMatch[1] === 'on';
    setBotOn(jid, on);
    await replyEspecial({ text: on
      ? '`Pensé que habían mejores sabores para mí heladería, pero bueno que va`'
      : '`Como lo supuse, sabores inutiles`' });
    return true;
  }
  // Conversación natural sin comando (pedido de Jonathan): responder
  // a un mensaje de Cocardo alcanza, sin decir "Cocardo" ni usar
  // comando. La señal confiable es el stanzaId citado contra el
  // registro persistente de envíos del bot (en grupos el autor puede
  // venir @lid y en privado puede faltar participant). Fallback para
  // mensajes anteriores al registro: autor citado resuelto a número
  // del bot/owner + forma típica de salida del bot. Mencionar al bot
  // o mandar audio en modo voz también dirige la conversación.
  // En OFF, no-owner silencio absoluto como siempre.
  if (!message.__iaNatural) {
    const ctxNat = getContext(message);
    const citadoNat = extraerCitado(message);
    const digitosJid = (valor) => String(valor || '').split('@')[0].split(':')[0].replace(/\D/g, '');
    const autorTelefono = citadoNat
      ? await resolverJidTelefono(citadoNat.autor, {
        alt: citadoNat.autorAlt, sock, message,
      }).catch(() => null)
      : null;
    const autorCitado = digitosJid(autorTelefono || citadoNat?.autor);
    const formaBot = Boolean(citadoNat) && (
      /^🌴/.test(citadoNat.texto || '')
      || citadoNat.reenviadoCanal
      || /^Click aquí para abrir el menú$/i.test(citadoNat.nombreArchivo || '')
      || /^「✦」/.test(citadoNat.texto || '')
      || /^✰ ¡Pong!/.test(citadoNat.texto || '')
      || /^`Pensé que habían mejores sabores/.test(citadoNat.texto || '')
      || /^`Como lo supuse, sabores inutiles`/.test(citadoNat.texto || ''));
    const citaAlBot = Boolean(citadoNat) && (
      esMensajeBot(jid, citadoNat.id)
      || ((autorCitado === config.pairingNumber || autorCitado === config.ownerNumber) && formaBot));
    const mencionadosCrudos = [...(ctxNat.mentionedJid || []), ...(ctxNat.mentionedJidAlt || [])];
    const mencionados = [];
    for (const [i, mencionado] of mencionadosCrudos.entries()) {
      const alt = (ctxNat.mentionedJidAlt || [])[i] || '';
      const telefono = await resolverJidTelefono(mencionado, { alt, sock, message }).catch(() => null);
      mencionados.push(digitosJid(telefono || mencionado));
    }
    const mencionaBot = mencionados.includes(config.pairingNumber) || mencionados.includes(config.ownerNumber);
    const mediaNat = mediaOf(message);
    const esAudio = mediaNat?.kind === 'audio';
    const modoVoz = iaVozActiva(jid);
    const textoNat = text.replace(/@\d{5,}/g, '').trim();
    const pideHablar = /^(cocardo[\s,:-]*)?(habla|hablá|hablar|modo voz|ia voz)\b/i.test(textoNat);
    // Responder al bot con un comando sigue siendo comando, no IA:
    // ".s", ".play ...", "bot off", "cocardo descarga ..." etc.
    const prefijoUsadoNat = prefijosCfg.find((x) => textoNat.startsWith(x));
    const primeraNat = prefijoUsadoNat
      ? (textoNat.slice(prefijoUsadoNat.length).trimStart().split(/\s+/)[0] || '').toLowerCase()
      : '';
    const esComando = Boolean(primeraNat && (ALL_SET().has(primeraNat) || ALIAS_TETO[primeraNat]
      || ['ver', 'bot'].includes(primeraNat)))
      || /^(bot\s+(on|off)|ver)$/i.test(textoNat)
      || Boolean(/^cocardo\b/i.test(textoNat) && interpretarCocardo(textoNat)?.command !== 'ia');
    const dirigido = !esComando && (citaAlBot || mencionaBot || pideHablar
      || (esAudio && (modoVoz || citaAlBot || /cocardo/i.test(textoNat))));
    if (dirigido && (chatOn || await esOwnerUnaVez())) {
      if (!iaNaturalPermitida(jid, senderJidDe(message))) return true;
      let preguntaNat = textoNat.replace(/^cocardo[\s,:-]*/i, '').trim();
      if (esAudio) {
        const media = await downloadQuotedMedia(sock, message, {
          maxBytes: 16 * 1024 * 1024, maxSeconds: 300,
        }).catch(() => null);
        const transcripcion = media?.buffer
          ? await transcribirAudio(media.buffer, media.data?.mimetype || 'audio/ogg').catch(() => null)
          : null;
        if (!transcripcion) {
          await replyEspecial({ text: '🎙️ Te escuché, pero no pude transcribir ese audio ahora (cuota/clave de IA). Probá de nuevo en un rato o escribime.' });
          return true;
        }
        preguntaNat = transcripcion;
      } else if (!preguntaNat) {
        preguntaNat = mediaNat
          ? `Te respondí con un ${mediaNat.kind === 'image' ? 'imagen' : mediaNat.kind}. Reaccioná y seguí la conversación.`
          : 'Seguí la conversación respondiendo a tu mensaje anterior.';
      }
      const clonNat = {
        ...message, __iaNatural: true,
        // iavoz manda: on = solo audios, off = solo texto, también
        // cuando la respuesta al bot llega en audio.
        __iaVoz: modoVoz || pideHablar,
        message: { conversation: `${p}ia ${preguntaNat}`.trim() },
        __iaCitadoOriginal: citadoNat, __iaMensajeOriginal: message,
      };
      return handleCommand(sock, clonNat, getState);
    }
    if (dirigido) return false;
  }
  const prefijos = prefijosCfg;
  // Cualquier prefijo vale (símbolo €, emoji 🍨, letras, multi-char).
  // Se prueba el más largo primero. Si el prefijo es de letras, solo
  // cuenta si lo que sigue es un comando conocido: así "abrazo" no
  // se interpreta como prefijo "a" + comando "brazo".
  const usado = prefijos.find((x) => {
    if (!text.startsWith(x)) return false;
    if (!/[\p{L}\p{N}]/u.test(x)) return true;
    const resto = text.slice(x.length).trimStart();
    const primera = (resto.split(/\s+/)[0] || '').toLowerCase();
    return !primera || ALL_SET().has(primera) || Boolean(ALIAS_TETO[primera]);
  });
  if (!usado) {
    interpretado = interpretarCocardo(text);
    if (!interpretado) return false;
  }

  const body = interpretado
    ? `${interpretado.command} ${interpretado.input}`.trim()
    : text.slice(usado.length).trim();
  const [rawCommand, ...rest] = body.split(/\s+/);
  let command = (rawCommand || '').toLowerCase();
  const sinAcentos = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (command && !ALL_SET().has(command)) {
    const equivalente = SIN_ACENTOS_MAP().get(sinAcentos(command));
    if (equivalente) command = equivalente;
  }
  // Alias estilo teto -> comando Cocardo existente.
  if (ALIAS_TETO[command]) command = ALIAS_TETO[command];
  const input = rest.join(' ').trim();
  const reply = (content) => sock.sendMessage(jid, content, { quoted: message });
  const isGroup = jid.endsWith('@g.us');

  // Gate por chat: OFF (default) = responde absolutamente solo al
  // owner, sin excepciones (ni .ver, ni UNO, ni órdenes naturales).
  if (!chatOn && !(await esOwnerUnaVez())) return false;
  try { registrarActividadXp(jid, senderJidDe(message)); } catch {}
  if (OWNER_ONLY.has(command) && !(await esOwnerUnaVez())) {
    await reply({ text: '🔒 Ese comando es solo del owner.' });
    return true;
  }

  const liberarPesado = ['hd', 'saud', 'stickeraudio', 'sa', 'sticker', 's', 'ttsticker', 'ttstickers', 'imagina', 'imagine', 'iaimagen', 'sinfondo', 'removebg', 'quitarfondo', 'musicaia', 'musicai', 'cancionia', 'upscale', 'mejorar', 'hdia', 'editar', 'edit', 'editimg', 'reconocer', 'quees', 'describe', 'ocr', 'textoimagen', 'leertexto', 'transcribir', 'stt', 'audiotexto', 'wallpaper', 'fondo', 'wallhaven', 'fondoanime', 'qc', 'brat', 'ttp', 'attp', 'emojimix', 'tikaudio', 'ttaudio', 'gitclone', 'tiktokrandom', 'ttrandom', 'length', 'tamaño', 'sendvoice', 'sendptt'].includes(command)
    ? await turnoPesado() : null;
  try {
    if (!command) {
      await reply({ text: `🌴 Soy *${config.botName}*. Escribí *${p}menu* para ver los comandos o dime: *cocardo descarga* <canción>` });
      return true;
    }
    // Reacción ⚔️ al mensaje que invocó al bot.
    sock.sendMessage(jid, { react: { text: '🍨', key: message.key } }).catch(() => {});
    if (['ia', 'ai', 'gpt', 'iamemoria', 'iavoz'].includes(command)) {
      const usuarioId = senderJidDe(message).split('@')[0].split(':')[0];
      const sub = input.trim();
      if (command === 'iamemoria' || /^memoria$/i.test(sub)) {
        const datos = memoriaUsuario(usuarioId);
        const resumen = resumenUsuario(usuarioId);
        await reply({ text: datos.length
          ? `🧠 *Lo que recuerdo de vos:*\n${datos.map((d) => `• ${d}`).join('\n')}${resumen ? `\n\nResumen: ${resumen}` : ''}\n\nBorrar: *${p}ia olvida todo*`
          : `🧠 No tengo nada guardado de vos. Guardá con *${p}ia recuerda* <dato> o contame tus gustos y lo recuerdo.` });
        return true;
      }
      if (/^reset$/i.test(sub)) {
        resetIaChat(jid);
        await reply({ text: '🧠 Listo, borré el historial de la IA en este chat.' });
        return true;
      }
      if (command === 'iavoz' && !/^(on|off|activar|desactivar|estado)?$/i.test(sub)) {
        await reply({ text: `🎙️ Uso: *${p}iavoz on* = la IA responde solo con audios. *${p}iavoz off* = solo texto.` });
        return true;
      }
      const vozToggle = command === 'iavoz'
        ? [sub, sub || 'estado']
        : sub.match(/^(?:voz|habla|hablá)(?:\s+(on|off|activar|desactivar))?$/i)
        || sub.match(/^(deja|dejá)\s+de\s+hablar$/i);
      if (vozToggle) {
        if (!(await esOwnerUnaVez())) {
          await reply({ text: '🔒 El modo voz de la IA lo prende/apaga solo el owner.' });
          return true;
        }
        const apagar = /deja|dejá/i.test(sub) || /off|desactivar/i.test(vozToggle[1] || '');
        const encender = /on|activar/i.test(vozToggle[1] || '') || (!vozToggle[1] && !apagar);
        if (!/estado/i.test(vozToggle[1] || '')) setIaVoz(jid, encender && !apagar);
        await reply({ text: iaVozActiva(jid)
          ? '🎙️ *iavoz on*: la IA responde solo con audios en este chat. Apagar: *' + p + 'iavoz off*'
          : '🔇 *iavoz off*: la IA responde solo con texto en este chat. Prender: *' + p + 'iavoz on*' });
        return true;
      }
      const rec = sub.match(/^recuerda\s+(.+)$/i);
      if (rec) { await reply({ text: recordarDato(usuarioId, rec[1]) }); return true; }
      const olv = sub.match(/^olvida\s*(.*)$/i);
      if (olv) { await reply({ text: olvidarDato(usuarioId, olv[1]) }); return true; }
      // Acción segura en lenguaje natural por el mismo dispatch
      // (gates owner/bot on intactos); owner/admin nunca por IA.
      const accion = message.__iaAccion ? null : detectarAccion(sub);
      if (accion?.bloqueada) {
        await reply({ text: '🔒 Eso es solo del owner y no lo ejecuto por la IA.' });
        return true;
      }
      if (accion && esAccionSegura(accion.command)) {
        const clon = {
          ...message, __iaAccion: true,
          message: { conversation: `${p}${accion.command} ${accion.input}`.trim() },
        };
        return handleCommand(sock, clon, getState);
      }
      const citado = message.__iaCitadoOriginal || extraerCitado(message);
      if (!sub && !citado) {
        await reply({ text: `🌴 Preguntame algo: *${p}ia* ¿quién sos? También citá un mensaje y preguntame por él, o *${p}ia recuerda* <dato>.` });
        return true;
      }
      // Respuesta progresiva: placeholder y edición con la final.
      let placeholder = null;
      if (citado) citado.esBot = esMensajeBot(jid, citado.id);
      const mensajeOriginal = message.__iaMensajeOriginal || message;
      const mediaMsg = mediaOf(mensajeOriginal);
      const mediaDirecta = mediaMsg ? {
        tipo: { image: 'imagen', video: 'video', audio: 'audio', sticker: 'sticker', document: 'documento' }[mediaMsg.kind],
        texto: text, segundos: Number(mediaMsg.data.seconds?.toString?.() ?? mediaMsg.data.seconds) || 0,
        nombreArchivo: mediaMsg.data.fileName || '', miniatura: mediaMsg.data.jpegThumbnail || null,
        mimetype: mediaMsg.data.mimetype || '',
      } : null;
      let grupoCtx = null;
      let participantesGrupo = [];
      if (isGroup && sock.groupMetadata) {
        const meta = await Promise.race([
          sock.groupMetadata(jid).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 2500)),
        ]);
        if (meta) {
          participantesGrupo = meta.participants || [];
          // Nombres de participantes (name/notify) a la caché LID/PN:
          // sirven para nombrar autores citados sin pushName.
          for (const participante of participantesGrupo) {
            registrarContactoConNombre(participante);
          }
          const remitente = senderJidDe(message);
          const yo = (meta.participants || []).find((x) => [x.id, x.lid, x.phoneNumber].includes(remitente)
            || [x.id, x.lid, x.phoneNumber].includes(message.key.participant));
          grupoCtx = {
            nombre: meta.subject || '', descripcion: meta.desc || '',
            miembros: meta.participants?.length || 0,
            admins: (meta.participants || []).filter((x) => x.admin).length,
            rolRemitente: yo?.admin === 'superadmin' ? 'creador/admin' : yo?.admin ? 'admin' : 'miembro',
          };
        }
      }
      const esOwnerIa = await esOwnerUnaVez();
      const nombreIa = nombreRemitente(mensajeOriginal, {
        participantes: participantesGrupo,
        esOwnerConfirmado: esOwnerIa,
      });
      if (citado) {
        citado.autorNombre = nombreAutorCitado(citado, mensajeOriginal, {
          participantes: participantesGrupo, nombreSender: nombreIa,
        });
        for (const eslabon of citado.cadena || []) {
          eslabon.esBot = esMensajeBot(jid, eslabon.id);
          eslabon.autorNombre = nombreAutorCitado(eslabon, mensajeOriginal, {
            participantes: participantesGrupo, nombreSender: nombreIa,
          });
        }
      }
      const promesa = preguntarIAv2({
        pregunta: sub, jid, usuarioId, nombre: nombreIa,
        esGrupo: isGroup, prefijo: String(p), comandos: ALL_COMMANDS(),
        citado, mediaDirecta,
        contextoExtra: {
          grupo: grupoCtx,
          perfil: perfilXpUsuario([senderJidDe(message), message.key.participant, message.key.remoteJid]),
          canalNombre: contextoDescargaCanal(sock)?.forwardedNewsletterMessageInfo?.newsletterName || '',
          botOn: chatOn, iavoz: iaVozActiva(jid), esOwner: esOwnerIa,
        },
        sock, message: mensajeOriginal, downloadQuotedMedia,
      });
      const rapido = await Promise.race([
        promesa.then((t) => ({ t })), new Promise((r) => setTimeout(() => r(null), 2500)),
      ]);
      const quiereVoz = iaVozActiva(jid) || Boolean(message.__iaVoz);
      if (rapido) {
        if (quiereVoz) await responderIaConVoz(sock, jid, message, rapido.t);
        else await reply({ text: rapido.t });
        return true;
      }
      placeholder = quiereVoz ? null
        : await reply({ text: '🌴 Pensando…' }).catch(() => null);
      const respuesta = await promesa;
      if (quiereVoz) {
        await responderIaConVoz(sock, jid, message, respuesta);
      } else if (placeholder?.key) {
        await sock.sendMessage(jid, { text: respuesta, edit: placeholder.key }).catch(() => reply({ text: respuesta }));
      } else await reply({ text: respuesta });
      return true;
    }
    if (BAILEYS_COMMANDS[command]) {
      await BAILEYS_COMMANDS[command]({ sock, jid, message, input, reply, isGroup });
      return true;
    }
    if (CANAL_COMMANDS[command]) {
      await CANAL_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
      });
      return true;
    }
    if (V4_COMMANDS[command]) {
      await V4_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V5_COMMANDS[command]) {
      await V5_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V6_COMMANDS[command]) {
      await V6_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V8_COMMANDS[command]) {
      await V8_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V9_COMMANDS[command]) {
      await V9_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V11_COMMANDS[command]) {
      await V11_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V12_COMMANDS[command]) {
      await V12_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V13_COMMANDS[command]) {
      await V13_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V10_COMMANDS[command]) {
      await V10_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V7_COMMANDS[command]) {
      await V7_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
        quotedParticipant: getContext(message).participant || '',
        quotedParticipantAlt: getContext(message).participantAlt || '',
      });
      return true;
    }
    if (V3_COMMANDS[command]) {
      await V3_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
      });
      return true;
    }

    if (TETO_COMMANDS[command]) {
      const contextoTeto = getContext(message);
      await TETO_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: contextoTeto.mentionedJid || [],
        mentionedJidAlt: contextoTeto.mentionedJidAlt || [],
        quotedParticipant: contextoTeto.participant || '',
        quotedParticipantAlt: contextoTeto.participantAlt || '',
        senderJid: senderJidDe(message),
        esOwner: esOwner(message),
        quotedText: contextoTeto.quotedMessage?.conversation
          || contextoTeto.quotedMessage?.extendedTextMessage?.text || '',
      });
      return true;
    }

    if (EXTRA_COMMANDS[command]) {
      await EXTRA_COMMANDS[command]({
        sock, jid, message, input, reply, isGroup,
        downloadQuotedMedia, ffmpegFromBuffer,
        mentions: getContext(message).mentionedJid || [],
        mentionedJidAlt: getContext(message).mentionedJidAlt || [],
      });
      return true;
    }

    // ¢dl <link>: comando global, detecta el sitio y descarga lo que sea.
    if (command === 'dl') {
      const link = input.match(/https?:\/\/\S+/)?.[0] || '';
      if (!link) throw new Error(`Pega cualquier link: *${p}dl* https://…`);
      if (/mega\.(nz|co\.nz)/.test(link)) command = 'mega';
      else if (/drive\.google\.com/.test(link)) command = 'drive';
      else if (/open\.spotify\.com/.test(link)) command = 'sp';
      else if (/soundcloud\.com/.test(link)) command = 'sc';
      else if (/pinterest\.|pin\.it/.test(link)) command = 'pin';
      else if (/\.(jpe?g|png|webp|gif)(\?|$)/i.test(link)) command = 'imagen';
      else if (/\.(zip|rar|7z|pdf|apk|mcpack|mcaddon|exe|docx?|xlsx?)(\?|$)/i.test(link)) {
        await reply({ text: '⬇️ Descargando archivo…' });
        const archivo = await conDescargaRegistrada((signal) => descargarArchivo(link, 100 * 1024 * 1024, signal));
        const nombre = archivo.nombre || decodeURIComponent(link.split('/').pop().split('?')[0]) || 'archivo';
        await sock.sendMessage(jid, {
          document: archivo.buffer, mimetype: archivo.contentType || 'application/octet-stream',
          fileName: nombre, caption: `📦 *${nombre}*`, ...marcaCanal(sock),
        }, { quoted: message });
        return true;
      } else {
        // Cualquier otro sitio: extractor genérico (video/audio).
        await encolarDescarga(sock, jid, message, (signal, descargaId) => downloadCommand(sock, jid, message, { signal, descargaId,
          input: link, label: 'dl', type: 'video',
        }));
        return true;
      }
      // command reasignado: sigue a su manejador específico abajo.
    }

    // ¢ttsearch <nombre>: buscar 10 videos de TikTok, elegir y descargar.
    if (command === 'ttsearch' && input && !isUrl(input)) {
      await reply({ text: `🔎 Buscando en TikTok: *${input}*…` });
      const videos = await conDescargaRegistrada(() => tiktokBuscar(input, 10));
      if (!videos.length) throw new Error(`No encontré TikToks de *${input}*. Prueba con otras palabras.`);
      ytPendientes.set(jid, {
        results: videos.map((v) => ({ url: v.url })), tipo: 'video',
        vence: Date.now() + 5 * 60_000,
      });
      const lista = videos.map((v, i) =>
        `*${i + 1}.* ${(v.titulo || 'Sin título').slice(0, 80)}\n   @${v.autor} · ${formatDuration(v.duracion)}${v.vistas ? ` · ${Math.round(v.vistas / 1000)}K vistas` : ''}\n   ${v.url}`,
      ).join('\n\n');
      await reply({ text: `🎵 *TikTok: ${input}*\n\n${lista}\n\n👉 Responde solo el *número* (1-${videos.length}) y te lo descargo.` });
      return true;
    }

    // ¢pin <búsqueda|link>: 4 imágenes de Pinterest en carrusel.
    // ¢pinvideo <búsqueda|link>: 4 videos de Pinterest en carrusel.
    if (command === 'pin' || command === 'pinterest' || command === 'pinvideo') {
      const soloVideo = command === 'pinvideo';
      if (!input) throw new Error(`Escribe qué buscar o pega un link. Ejemplo: *${p}${command}* 67 hd`);
      if (isUrl(input)) {
        const pin = await conDescargaRegistrada(() => pinterestPin(input));
        if (soloVideo && pin.tipo !== 'video') {
          throw new Error(`Ese pin es una imagen, no un video. Prueba con *${p}pin* y el mismo link.`);
        }
        if (pin.tipo === 'video') {
          const mp4 = await conDescargaRegistrada((signal) => convertirVideoPin(pin, signal));
          if (!mp4) throw new Error('No pude descargar ese video de Pinterest. Prueba de nuevo.');
          await sock.sendMessage(jid, {
            video: mp4, mimetype: 'video/mp4',
            caption: `📌 *${pin.titulo.slice(0, 100)}*\n🤖 ${config.botName}`, ...marcaCanal(sock),
          }, { quoted: message });
        } else {
          const archivo = await conDescargaRegistrada((signal) => descargarArchivo(pin.mediaUrl, undefined, signal));
          await sock.sendMessage(jid, {
            image: archivo.buffer,
            caption: `📌 *${pin.titulo.slice(0, 100)}*\n🤖 ${config.botName}`, ...marcaCanal(sock),
          }, { quoted: message });
        }
        return true;
      }
      await reply({ text: `✧ Descargando ${soloVideo ? 'videos' : 'imágenes'}, espere un momento...` });
      // pin: 4 imágenes. pinvideo: se piden 12 candidatos y se prueban
      // hasta juntar 4 videos que sí bajen (algunos MP4 derivados dan
      // 403 y se cae al HLS; otros pueden fallar igual).
      const candidatos = soloVideo
        ? await conDescargaRegistrada(() => pinterestBuscarVideos(input, 12))
        : (await conDescargaRegistrada(() => pinterestBuscar(input, 8))).filter((r) => r.tipo === 'imagen');
      if (!candidatos.length) {
        throw new Error(`Pinterest no devolvió ${soloVideo ? 'videos' : 'imágenes'} para eso. Prueba con otra búsqueda.`);
      }
      // Carrusel estilo bots grandes: tarjetas deslizables con botón
      // "Ver en Pinterest" al pin real. Si el carrusel falla,
      // enviarCarousel cae a envío seguido: nunca se pierden resultados.
      const cardsPin = [];
      for (const r of candidatos) {
        if (cardsPin.length >= 4) break;
        const n = cardsPin.length + 1;
        const botones = r.pinUrl ? [{ texto: 'Ver en Pinterest', url: r.pinUrl }] : [];
        if (!soloVideo) {
          cardsPin.push({
            imageUrl: r.mediaUrl,
            titulo: `Imagen - ${n}`,
            descripcion: `Imagen - ${n}`,
            footer: config.botName,
            botones,
          });
          continue;
        }
        const mp4 = await conDescargaRegistrada((signal) => convertirVideoPin(r, signal)).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
        if (mp4) {
          cardsPin.push({
            videoBuffer: mp4,
            titulo: `Video - ${n}`,
            descripcion: `Video - ${n}`,
            footer: config.botName,
            botones,
          });
        }
      }
      if (!cardsPin.length) throw new Error('No pude descargar esos videos de Pinterest. Prueba de nuevo.');
      await enviarCarousel(sock, jid, {
        texto: `✦ Resultado de: ${input}\n☆ Pinterest HD - Búsquedas ☆`,
        cards: cardsPin, contexto: contextoDescargaCanal(sock),
      });
      return true;
    }

    // Botón Descargar de una tarjeta de Pinterest.
    if (command === 'pindl') {
      if (!input || !isUrl(input)) throw new Error('Ese botón ya no es válido, busca de nuevo con *' + p + 'pin*.');
      const archivo = await conDescargaRegistrada((signal) => descargarArchivo(input, undefined, signal));
      const esVideo = /\.mp4($|\?)/.test(input) || archivo.contentType.includes('video');
      await sock.sendMessage(jid, esVideo
        ? { video: archivo.buffer, mimetype: 'video/mp4', caption: `📌 🤖 ${config.botName}`, ...marcaCanal(sock) }
        : { image: archivo.buffer, caption: `📌 🤖 ${config.botName}`, ...marcaCanal(sock) }, { quoted: message });
      return true;
    }

    // ¢fb <nombre>: 10 videos de Facebook en álbum para elegir.
    if ((command === 'fb' || command === 'facebook' || command === 'fbsearch') && input && !isUrl(input)) {
      await reply({ text: `🔎 Buscando en Facebook: *${input}*…` });
      const videos = await conDescargaRegistrada(() => facebookBuscar(input, 10));
      await enviarCarousel(sock, jid, {
        texto: `📘 Resultado de: *${input}*\nDesliza y toca *Descargar* en el video que quieras.`,
        cards: videos.map((v, i) => ({
          imageUrl: 'https://www.facebook.com/images/fb_icon_325x325.png',
          titulo: `Video - ${i + 1}`,
          descripcion: v.titulo,
          footer: config.botName,
          botones: [
            { texto: '⬇️ Descargar', id: `dl ${v.url}` },
            { texto: 'Ver en Facebook', url: v.url },
          ],
        })),
      });
      return true;
    }

    // ¢imagen <nombre|link>: descarga imagen(es).
    if (command === 'imagen' || command === 'img' || command === 'image') {
      if (!input) throw new Error(`Ejemplo: *${p}imagen* goku ultra instinto`);
      if (isUrl(input)) {
        const archivo = await conDescargaRegistrada((signal) => descargarArchivo(input, 20 * 1024 * 1024, signal));
        await sock.sendMessage(jid, { image: archivo.buffer, caption: `🖼️ 🤖 ${config.botName}`, ...marcaCanal(sock) }, { quoted: message });
        return true;
      }
      await reply({ text: `🔎 Buscando imágenes: *${input}*…` });
      const urls = await conDescargaRegistrada(() => imagenesBuscar(input, 5));
      const medias = [];
      for (const url of urls) {
        const archivo = await conDescargaRegistrada((signal) => descargarArchivo(url, 15 * 1024 * 1024, signal)).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
        if (archivo?.buffer?.length) medias.push({ tipo: 'image', buffer: archivo.buffer });
      }
      if (!medias.length) throw new Error('Encontré imágenes pero no pude descargarlas.');
      await enviarAlbum(sock, jid, medias, `🖼️ *${input}* · ${medias.length} imágenes`, contextoDescargaCanal(sock));
      return true;
    }

    // ¢mega / ¢mg <link>: descargar archivo de MEGA.
    if (command === 'mega' || command === 'mg') {
      const link = input.match(/https?:\/\/\S+/)?.[0];
      if (!link) throw new Error(`Ejemplo: *${p}mg* https://mega.nz/file/…`);
      await reply({ text: '⬇️ Descargando de MEGA…' });
      const archivo = await conDescargaRegistrada(() => descargarMega(link));
      await sock.sendMessage(jid, {
        document: archivo.buffer,
        mimetype: 'application/octet-stream',
        fileName: archivo.nombre,
        caption: `📦 *${archivo.nombre}* · ${(archivo.tamano / 1024 / 1024).toFixed(1)} MB`, ...marcaCanal(sock),
      }, { quoted: message });
      return true;
    }

    // ¢gdrive / ¢drive <link>: Google Drive público.
    if (command === 'gdrive' || command === 'drive') {
      const link = input.match(/https?:\/\/\S+/)?.[0] || '';
      const id = link.match(/\/file\/d\/([\w-]+)/)?.[1]
        || link.match(/[?&]id=([\w-]+)/)?.[1];
      if (!id) throw new Error(`Ejemplo: *${p}drive* https://drive.google.com/file/d/…`);
      await reply({ text: '⬇️ Descargando de Google Drive…' });
      const archivo = await conDescargaRegistrada((signal) => descargarArchivo(
        `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`,
        100 * 1024 * 1024, signal));
      if (archivo.contentType.includes('text/html')) {
        throw new Error('Ese archivo de Drive no es público o pide confirmación. Compártelo como "cualquiera con el link".');
      }
      const nombre = archivo.nombre || `drive-${id.slice(0, 8)}`;
      await sock.sendMessage(jid, {
        document: archivo.buffer, mimetype: archivo.contentType || 'application/octet-stream',
        fileName: nombre, caption: `📁 *${nombre}*`, ...marcaCanal(sock),
      }, { quoted: message });
      return true;
    }

    // ¢apk / ¢modapk <nombre>: APK desde Aptoide.
    if (command === 'apk' || command === 'modapk') {
      if (!input) throw new Error(`Ejemplo: *${p}apk* whatsapp`);
      await reply({ text: `🔎 Buscando en Aptoide: *${input}*…` });
      const apps = await conDescargaRegistrada(() => aptoideBuscar(input));
      const app = apps[0];
      if (app.tamano > 100 * 1024 * 1024) {
        throw new Error(`*${app.nombre}* pesa ${(app.tamano / 1024 / 1024).toFixed(0)} MB, demasiado para enviarlo por WhatsApp desde el bot. Link directo: ${app.url}`);
      }
      await reply({ text: `⬇️ Descargando *${app.nombre}* v${app.version} (${(app.tamano / 1024 / 1024).toFixed(1)} MB)…` });
      const archivo = await conDescargaRegistrada((signal) => descargarArchivo(app.url, 100 * 1024 * 1024, signal));
      await sock.sendMessage(jid, {
        document: archivo.buffer,
        mimetype: 'application/vnd.android.package-archive',
        fileName: `${app.paquete}-${app.version}.apk`,
        caption: `📱 *${app.nombre}* v${app.version}`, ...marcaCanal(sock),
      }, { quoted: message });
      return true;
    }

    // ¢mcpedl <búsqueda|link>: mods de Minecraft Bedrock.
    if (command === 'mcpedl') {
      if (!input) throw new Error(`Ejemplo: *${p}mcpedl* shader`);
      let pagina = isUrl(input) ? input : null;
      if (!pagina) {
        await reply({ text: `🔎 Buscando en MCPEDL: *${input}*…` });
        const resultados = await conDescargaRegistrada(() => mcpedlBuscar(input, 5));
        pagina = resultados[0];
        await reply({ text: `🎮 Resultados:\n${resultados.map((r, i) => `${i + 1}. ${r}`).join('\n')}\n\nDescargando el primero…` });
      }
      const { titulo, archivos } = await conDescargaRegistrada(() => mcpedlArchivos(pagina));
      if (!archivos.length) {
        throw new Error(`No encontré archivo descargable directo en esa página. Ábrela aquí: ${pagina}`);
      }
      for (const urlArchivo of archivos) {
        const archivo = await conDescargaRegistrada((signal) => descargarArchivo(urlArchivo, 100 * 1024 * 1024, signal)).catch((e) => { if (esCancelacionReload(e)) throw e; return null; });
        if (!archivo) continue;
        const nombre = archivo.nombre || decodeURIComponent(urlArchivo.split('/').pop().split('?')[0]);
        await sock.sendMessage(jid, {
          document: archivo.buffer, mimetype: 'application/octet-stream',
          fileName: nombre, caption: `🎮 *${titulo}*`, ...marcaCanal(sock),
        }, { quoted: message });
      }
      return true;
    }

    // ¢salud: estado del bot de un vistazo.
    if (command === 'salud') {
      const mem = process.memoryUsage();
      const mb = (n) => `${(n / 1024 / 1024).toFixed(0)} MB`;
      const up = Math.floor(process.uptime());
      const cache = estadoCache();
      await reply({ text: `🩺 *Salud de ${config.botName}*\n┊✦ Conexión: *${getState()}*\n┊✦ RAM del bot: *${mb(mem.rss)}* (heap ${mb(mem.heapUsed)}/${mb(mem.heapTotal)})\n┊✦ Encendido hace: *${Math.floor(up / 3600)}h ${Math.floor(up % 3600 / 60)}m ${up % 60}s*\n┊✦ Caché: *${cache.archivos} archivo(s) · ${cache.mb} MB*\n┊✦ Node ${process.version}` });
      return true;
    }

    // ¢letra <canción>: letra completa (LRCLIB).
    if (command === 'letra') {
      if (!input) throw new Error(`Ejemplo: *${p}letra* never gonna give you up`);
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(input)}`, {
        headers: { 'user-agent': 'CocardoBot' }, signal: AbortSignal.timeout(20_000),
      });
      const datos = await res.json().catch(() => []);
      const tema = (Array.isArray(datos) ? datos : []).find((d) => d.plainLyrics);
      if (!tema) throw new Error('No encontré la letra de esa canción.');
      const letra = tema.plainLyrics.slice(0, 3500);
      await reply({ text: `🎤 *${tema.trackName}* — ${tema.artistName}\n\n${letra}${tema.plainLyrics.length > 3500 ? '\n\n…(letra recortada)' : ''}` });
      return true;
    }

    // ¢play5 <canción>: 5 opciones numeradas, eliges el audio.
    if (command === 'play5') {
      if (!input) throw new Error(`Ejemplo: *${p}play5* lofi hip hop`);
      await reply({ text: `🔎 Buscando: *${input}*…` });
      const results = await searchYouTube(input, 5);
      if (!results.length) throw new Error('Sin resultados.');
      ytPendientes.set(jid, { results, tipo: 'audio', vence: Date.now() + 5 * 60_000 });
      const lines = results.map((r, i) =>
        `*${i + 1}.* ${r.title}\n   ⏱️ ${formatDuration(r.duration)} · ${r.uploader}`);
      await reply({ text: `🎵 *Elige la versión:*\n\n${lines.join('\n\n')}\n\n👉 Responde solo el *número* (1-${results.length}) y te descargo ese audio.` });
      return true;
    }

    // *reload: cancela descargas en curso/en cola y reinicia la
    // conexión sin perder la sesión.
    if (command === 'reload' || command === 'reiniciar') {
      const activasAntes = descargasActivas();
      const canceladas = cancelarTodasDescargas();
      await reply({
        text: `↻ Reiniciando la conexión… la sesión vinculada se mantiene. En unos segundos vuelvo.${canceladas || activasAntes ? `\n🛑 Cancelé ${canceladas} descarga(s) en curso y descarté las en cola.` : ''}`,
      });
      setTimeout(() => { globalThis.__yutaReload?.().catch((e) => console.error('[reload]', e)); }, 500).unref?.();
      return true;
    }

    // ¢pfp citando o mencionando: foto de perfil del usuario.
    if (command === 'pfp' || command === 'fotoperfil') {
      const contexto = getContext(message);
      let objetivo = contexto.mentionedJid?.[0]
        || contexto.participant
        || (input.match(/(\d{8,15})/)?.[1] ? `${input.match(/(\d{8,15})/)[1]}@s.whatsapp.net` : null)
        || message.key.participant
        || jid;
      if (objetivo.endsWith('@lid')) {
        const alt = contexto.mentionedJid?.[0] === objetivo
          ? contexto.mentionedJidAlt?.[0]
          : contexto.participantAlt;
        objetivo = await resolverJidTelefono(objetivo, { alt, sock, message }) || objetivo;
      }
      const foto = await sock.profilePictureUrl(objetivo, 'image').catch(() => null);
      if (!foto) throw new Error('Ese usuario no tiene foto de perfil visible.');
      await sock.sendMessage(jid, {
        image: { url: foto },
        caption: `📸 Foto de perfil de ${textoMencion(objetivo)}`,
        mentions: [objetivo],
      }, { quoted: message });
      return true;
    }

    // ¢hd citando una imagen: mejora calidad (x2 + enfoque).
    if (command === 'hd') {
      const media = await downloadQuotedMedia(sock, message, {
        maxBytesByKind: { image: 15 * MB, video: 32 * MB }, maxSeconds: 60,
      });
      if (!media || !['image', 'video'].includes(media.kind)) {
        throw new Error(`Cita una imagen o un video y escribe *${p}hd* para mejorar su calidad.`);
      }
      if (media.kind === 'video') {
        await reply({ text: '✨ Mejorando el video a HD 60 fps… puede tardar un poco.' });
        const filtros = [
          "scale='min(1280,iw*2)':-2:flags=lanczos,unsharp=5:5:0.8:5:5:0.0,eq=contrast=1.05:saturation=1.1,minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1",
          "scale='min(1280,iw*2)':-2:flags=lanczos,unsharp=5:5:0.8:5:5:0.0,eq=contrast=1.05:saturation=1.1,fps=60",
        ];
        let videoHd = null;
        for (const vf of filtros) {
          videoHd = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
            '-hide_banner', '-loglevel', 'error', '-t', '60', '-i', input,
            '-vf', vf, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
            '-c:a', 'aac', '-b:a', '128k', '-movflags', 'frag_keyframe+empty_moov',
            '-f', 'mp4', 'pipe:1',
          ], { timeoutMs: 180_000, maxOutputBytes: 48 * MB }).catch(() => null);
          if (videoHd?.length) break;
        }
        if (!videoHd?.length) throw new Error('No pude mejorar ese video. Prueba con uno más corto.');
        await sock.sendMessage(jid, {
          video: videoHd, mimetype: 'video/mp4',
          caption: `✨ HD 60 fps · 🤖 ${config.botName}`,
        }, { quoted: message });
        return true;
      }
      await reply({ text: '✨ Mejorando la imagen…' });
      const { default: sharp } = await import('sharp');
      sharp.cache(false);
      sharp.concurrency(1);
      const meta = await sharp(media.buffer).metadata();
      const ancho = Math.min((meta.width || 512) * 2, 2560);
      const mejorada = await sharp(media.buffer)
        .resize({ width: ancho, kernel: 'lanczos3' })
        .sharpen({ sigma: 1.2 })
        .normalize()
        .jpeg({ quality: 94, mozjpeg: true })
        .toBuffer();
      await sock.sendMessage(jid, {
        image: mejorada,
        caption: `✨ HD: ${meta.width}×${meta.height} → ${ancho}×${Math.round(ancho * (meta.height / meta.width))} · 🤖 ${config.botName}`,
      }, { quoted: message });
      // También como documento para que WhatsApp no la comprima.
      return true;
    }

    // Botones por categoría + ¢cat <categoría> con sus comandos.
    const CATEGORIAS = {
      descargas: ['🎵 Descargas', `ᰔᩚ *${p}play* <canción> > Música YouTube\nᰔᩚ *${p}audio* <canción> > Solo el audio, sin info\nᰔᩚ *${p}mp4* <link|nombre> > Video YouTube\nᰔᩚ *${p}dl* <link> > TikTok/IG/FB/etc (fotos+audio si es carrusel)\nᰔᩚ *${p}sp* <link|nombre> > Spotify · *${p}sc* <link|nombre> > SoundCloud rápido\nᰔᩚ *${p}ttsearch* <nombre> > Buscar TikTok y descargar\nᰔᩚ *${p}fb* <link|nombre> > Facebook (álbum si es nombre)\nᰔᩚ *${p}pin* <nombre|link> > Pinterest álbum\nᰔᩚ *${p}ttsticker* <link> > Stickers de comentarios\nᰔᩚ *${p}historial* / *${p}otravez* > Repetir descargas`],
      stickers: ['🍨 Stickers', `ᰔᩚ *${p}sticker* (cita imagen/video) o *${p}s*\nᰔᩚ *${p}saud* (cita video) > Sticker con audio\nᰔᩚ *${p}hd* (cita imagen) > Mejorar calidad\nᰔᩚ *${p}toaudio* / *${p}toimage* (cita media)\nᰔᩚ *${p}setbanner* (cita imagen/GIF) > Foto del menú`],
      juegos: ['🎮 Juegos', `ᰔᩚ *${p}roll* / *${p}claim* / *${p}harem* > Colección\nᰔᩚ *${p}ppt* / *${p}ahorcado* / *${p}tateti* / *${p}slot*`],
      herramientas: ['🛠️ Herramientas', `ᰔᩚ *${p}clima* <ciudad> · *${p}dolar* · *${p}noticias*\nᰔᩚ *${p}wiki* <tema> · *${p}recordar* · *${p}notas*\nᰔᩚ *${p}ia* <pregunta> · *${p}ayuda* <comando>\nᰔᩚ *${p}backup* · *${p}botinfo* · *${p}ping*`],
      grupos: ['👥 Grupos', `ᰔᩚ *${p}tagall* · *${p}admins* · *${p}close* / *${p}open*\nᰔᩚ *${p}encuesta* · *${p}kick* · *${p}promote*`],
      ia: ['🤖 IA', `ᰔᩚ *${p}ia* <pregunta> > Habla con la IA\nᰔᩚ Sin prefijo: *cocardo, hola* / *cocardo descarga* <canción>\nᰔᩚ *${p}ultimas* > Canciones que pediste`],
    };
    const listaCategorias = (texto) => enviarLista(sock, jid, {
      texto,
      titulo: `❄️ Menú de ${config.botName}`,
      boton: '📋 Ver categorías',
      secciones: [{
        title: 'Categorías',
        rows: Object.entries(CATEGORIAS).map(([id, [titulo, cmds]]) => ({
          title: titulo.toUpperCase(),
          description: `${cmds.split('\\n').length} comandos`,
          rowId: `cat ${id}`,
        })),
      }],
    });
    if (command === 'cat') {
      const categoria = CATEGORIAS[input.toLowerCase()];
      if (!categoria) throw new Error(`Categoría no válida. Escribe *${p}menu* y elige una categoría.`);
      await reply({ text: `「✦」 *${categoria[0]}*\n\n${categoria[1]}` });
      await listaCategorias('🌴');
      return true;
    }

    if (DOWNLOAD_COMMANDS[command]) {
      const spec = DOWNLOAD_COMMANDS[command];
      try {
        await encolarDescarga(sock, jid, message, (signal, descargaId) => downloadCommand(sock, jid, message, { signal, descargaId, input, label: command, sinTarjeta: Boolean(interpretado?.sinTarjeta), ...spec }), { silencioso: Boolean(spec.soloAudio) });
      } catch (error) {
        // Cancelada por reload: silencio total, NO arrancar el
        // respaldo de SoundCloud (antes reload "no cancelaba" porque
        // esta rama lanzaba otra descarga enseguida).
        if (esCancelacionReload(error)) throw error;
        // Respaldo: si ninguna fuente entregó el audio, la misma
        // canción desde SoundCloud. Solo por NOMBRE (como antes): con
        // un link no hay qué buscar en SoundCloud, error claro.
        const esPlay = ['play', 'yt', 'ytaudio', 'sp', 'spotify', 'audio'].includes(command);
        if (!esPlay) throw error;
        if (isUrl(input)) {
          throw new Error(`No se pudo entregar el audio de ese link tras probar todas las fuentes en paralelo. Prueba buscándola por nombre: *${p}sc* <nombre de la canción>, o pega otro link.`);
        }
        if (!spec.soloAudio) await reply({ text: '⚠️ YouTube no entregó el audio, lo busco en SoundCloud…' });
        try {
          await encolarDescarga(sock, jid, message, (signal, descargaId) => downloadCommand(sock, jid, message, { signal, descargaId,
            input, label: 'sc', type: 'audio', voz: Boolean(spec.voz), soloAudio: Boolean(spec.soloAudio),
          }), { silencioso: Boolean(spec.soloAudio) });
        } catch (errorSc) {
          if (esCancelacionReload(errorSc)) throw errorSc;
          throw new Error(`YouTube no entregó el audio y SoundCloud tampoco encontró esa canción. Prueba con otro nombre o con *${p}sc* <nombre>.`);
        }
      }
      return true;
    }

    switch (command) {
      case 'ayuda': {
        let buscado = sinAcentos(prefijosCfg.reduce((t, x) => (t.startsWith(x) ? t.slice(x.length) : t), input.trim()).trim().toLowerCase().split(/\s+/)[0] || '');
        const ALIAS_AYUDA = { ...ALIAS_TETO, subirviz: 'subirvoz', estadovoz: 'subirvoz', s: 'sticker', ttstickers: 'ttsticker', pinterest: 'pin', creador: 'owner', status: 'botinfo', infobot: 'botinfo', tt: 'tiktok', ig: 'instagram', fb: 'facebook', mf: 'mediafire', ai: 'ia', gpt: 'ia', help: 'menu', comandos: 'menu', extras: 'menu', misrecordatorios: 'recordatorios' };
        if (ALIAS_AYUDA[buscado]) buscado = ALIAS_AYUDA[buscado];
        if (!buscado) {
          await reply({ text: `📋 Escribe *${p}menu* para ver el menú.\nEjemplo: *${p}ayuda* play` });
          break;
        }
        const DESCRIPCIONES = {
          play: 'Descarga música de YouTube. Ej: *' + p + 'play* lofi hip hop (o di: cocardo descarga lofi)',
          audio: 'Como play pero solo el audio, sin tarjeta ni info. Ej: *' + p + 'audio* lofi hip hop',
          mp4: 'Descarga video de YouTube. Ej: *' + p + 'mp4* <link o búsqueda>',
          mp4doc: 'Video de YouTube como documento. Ej: *' + p + 'mp4doc* <link>',
          dl: 'Comando global: descarga de cualquier sitio según el link (video, audio, imagen, archivo, MEGA, Drive, Spotify…). Ej: *' + p + 'dl* <link>',
          tiktok: 'Descarga un TikTok: *' + p + 'tt* <link>. Para buscar por nombre: *' + p + 'ttsearch* goku edit',
          sp: 'Spotify: *' + p + 'sp* <link o nombre> (portada e info de Spotify)',
          sc: 'SoundCloud: *' + p + 'sc* <link o nombre> (más rápido que play)',
          pin: 'Pinterest: *' + p + 'pin* <búsqueda> trae 20 imágenes en álbum deslizable; *' + p + 'pin* <link> descarga ese pin (imagen o video)',
          instagram: 'Descarga un reel/post de Instagram. Ej: *' + p + 'instagram* <link>',
          mediafire: 'Descarga un archivo de MediaFire. Ej: *' + p + 'mf* <link> (también *' + p + 'mediafire*)',
          ytsearch: 'Busca en YouTube por número y eliges cuál descargar. Ej: *' + p + 'ytsearch* goku edit',
          historial: 'Últimas 15 descargas. Repetir la última: *' + p + 'otravez*',
          otravez: 'Repite la última descarga (de caché si está). También: di *cocardo repite*',
          ultimas: 'Últimas canciones que pediste (memoria de la IA).',
          cache: 'Muestra cuánto ocupa la caché de descargas.',
          limpiarcache: 'Borra la caché de descargas.',
          ttsticker: 'Trae los stickers de los comentarios de un TikTok (animados y estáticos). Ej: *' + p + 'ttsticker* <link del video>',
          sticker: 'Cita una imagen/video y escribe *' + p + 'sticker* (atajo: *' + p + 's*)',
          saud: 'Cita un video con sonido y escribe *' + p + 'saud* (sticker con audio, hasta 20s)',
          toaudio: 'Cita un video y te devuelve el audio MP3.',
          toimage: 'Cita un sticker y te devuelve la imagen.',
          setbanner: 'Cita una imagen/GIF para cambiar la foto del menú. *' + p + 'setbanner* reset lo restaura.',
          menu: 'Menú principal con foto y lista tocable.',
          menu2: 'Todos los comandos extra por categoría.',
          ayuda: 'Ayuda de un comando. Ej: *' + p + 'ayuda* play',
          ia: 'IA de Cocardo: lee el mensaje citado, conoce los comandos y ejecuta acciones seguras. Ej: *' + p + 'ia* ¿qué comando descarga video? · *' + p + 'ia recuerda* <dato> · *' + p + 'ia reset*',
          clima: 'Ej: *' + p + 'clima* Córdoba (o: cocardo clima en Córdoba)',
          dolar: 'Cotización del dólar en Argentina.',
          noticias: 'Titulares del momento.',
          wiki: 'Resumen de Wikipedia. Ej: *' + p + 'wiki* Cocardo',
          recordar: 'Recordatorio que sobrevive reinicios. Ej: *' + p + 'recordar* 5m tomar agua (s/m/h/d, máx 7 días)',
          recordatorios: 'Lista tus recordatorios pendientes.',
          borrarrecordatorio: 'Borra uno por número. Ej: *' + p + 'borrarrecordatorio* 1',
          nota: 'Guarda una nota. Ej: *' + p + 'nota* comprar gafas · Verlas: *' + p + 'notas*',
          tateti: 'Ta-te-ti contra Cocardo. *' + p + 'tateti* nuevo y juega con *' + p + 'tateti* <1-9>.',
          perfil: 'Tu perfil: notas, recordatorios y estado AFK.',
          roll: 'Colección de personajes anime (sin monedas). Guardar: *' + p + 'claim* · Ver: *' + p + 'harem*',
          backup: 'Te manda un documento con el respaldo del estado (historial, notas, recordatorios, IA, banner). Guárdalo en el chat.',
          restaurar: 'Cita el documento de *' + p + 'backup* y escribe *' + p + 'restaurar* para recuperar el estado.',
          ping: 'Velocidad de respuesta del bot.',
          botinfo: 'Información del bot y del servidor en vivo.',
          owner: 'Tarjeta de contacto del owner.',
          tagall: 'Menciona a todos en el grupo (solo grupos).',
          encuesta: 'Encuesta en el grupo. Ej: *' + p + 'encuesta* ¿Pizza o empanadas? | Pizza | Empanadas',
          canal: 'Ver el canal de WhatsApp predeterminado (solo owner).',
          enviar: 'Publica en tu canal (solo owner): citá un audio/sticker/imagen/video y escribí *' + p + 'enviar*, o *' + p + 'enviar* <texto>. El audio va como nota de voz.',
          subirvoz: 'Sube el audio citado a tu estado de WhatsApp como nota de voz, con la música audible (solo owner). Ej: citá un audio y escribí *' + p + 'subirvoz*',
        };
        const existe = ALL_SET().has(buscado);
        await reply({ text: DESCRIPCIONES[buscado]
          ? `📖 *${p}${buscado}*: ${DESCRIPCIONES[buscado]}`
          : existe
            ? `✅ *${p}${buscado}* existe. Pruébalo; si necesita datos, el bot te muestra un ejemplo.`
            : `❌ *${p}${buscado}* no existe.${sugerencia(buscado) ? ` ¿Quisiste decir *${p}${sugerencia(buscado)}*?` : ''}` });
        break;
      }

      case 'menu':
      case 'help':
      case 'comandos': {
        // Forma exacta del video de Jonathan (2027-01-02): burbuja
        // documento "Reenviado" con aviso "WhatsApp no puede
        // verificar la seguridad de este archivo multimedia.
        // Descárgalo solo si confías en el remitente. Descargar";
        // al descargar muestra el título "Click aquí para abrir el
        // menú" y al tocarlo abre la hoja interna "Menú" con el
        // HTML. Esa forma sale con mimetype text/html y fileName
        // SIN extensión: con ".html" WhatsApp lo muestra como
        // documento común sin aviso, y con octet-stream sin
        // extensión lo mostró "BIN" y Android pidió elegir app
        // (probado en su teléfono). Sin caption, sin miniatura y
        // sin citar: cualquier extra cambia la burbuja. El menú
        // clásico sigue con "menu texto".
        if (!/^(texto|clasico|clásico)$/i.test(input.trim())) {
          const documento = Buffer.from(menuInteractivoHtml({
            total: ALL_COMMANDS().length,
            comandos: ALL_COMMANDS(),
            prefijo: usado || config.prefix,
          }));
          await sock.sendMessage(jid, {
            document: documento,
            mimetype: 'text/html',
            title: 'Click aquí para abrir el menú',
            fileName: 'Click aquí para abrir el menú',
            fileLength: documento.length,
            contextInfo: { forwardingScore: 1, isForwarded: true },
          });
          break;
        }
        // Banner + menú completo en UN solo mensaje: el menú (5514
        // caracteres) no cabe en el caption de un GIF (máx. 1024), así
        // que va como texto con el banner en vista previa grande.
        // El MP3 sigue aparte, como pidió Jonathan.
        const thumb = getBannerThumbnail();
        const senderMenu = senderJidDe(message);
        const digitosMenu = senderMenu.split('@')[0].split(':')[0].replace(/\D/g, '');
        await reply({
          text: menuText(getState(), {
            total: ALL_COMMANDS().length,
            usado: usado || config.prefix,
            mencion: digitosMenu ? `@${digitosMenu}` : '',
          }),
          ...(digitosMenu ? { mentions: [senderMenu] } : {}),
          ...(thumb ? {
            contextInfo: {
              externalAdReply: {
                title: `🌴 ${config.botName}`,
                body: 'Menú de comandos',
                mediaType: 1,
                renderLargerThumbnail: true,
                showAdAttribution: false,
                thumbnail: thumb,
                sourceUrl: 'https://yuta-bot-kndgcj7k-bold-otter-16.cloady.io',
              },
            },
          } : {}),
        });
        // Sin MP3 del banner: Jonathan pidió quitarlo (2027-01-01).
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

      case 'cache': {
        const estado = estadoCache();
        await reply({ text: `⚡ Caché de descargas: *${estado.archivos} archivo(s)* · *${estado.mb} MB*\nRepetir una canción sale al instante. Borrar: *${p}limpiarcache*` });
        break;
      }

      case 'limpiarcache': {
        const n = limpiarCache();
        await reply({ text: `🧹 Caché borrada (${n} archivo(s)).` });
        break;
      }

      case 'ultimas': {
        const canciones = ultimasCanciones();
        await reply({ text: canciones.length
          ? `🎵 *Últimas canciones que pediste*\n${canciones.slice(0, 10).map((c, i) => `${i + 1}. ${c}`).join('\n')}`
          : `🎵 Todavía no pediste canciones. Prueba: *cocardo descarga* lofi` });
        break;
      }

      case 'historial': {
        await reply({ text: historial.length
          ? `🕘 *Historial de descargas*\n${historial.slice(0, 15).map((h, i) => `${i + 1}. ${h.type === 'audio' ? '🎵' : '🎬'} ${h.titulo}`).join('\n')}\nRepetir la última: *${p}otravez* o di *cocardo repite*`
          : '🕘 Todavía no descargaste nada.' });
        break;
      }

      case 'otravez': {
        const ultima = historial[0];
        if (!ultima) throw new Error('Todavía no hay descargas para repetir.');
        await encolarDescarga(sock, jid, message, (signal, descargaId) => downloadCommand(sock, jid, message, { signal, descargaId,
          input: ultima.url, label: ultima.type === 'audio' ? 'play' : 'dl',
          type: ultima.type === 'audio' ? 'audio' : 'video', sinTarjeta: true,
        }));
        break;
      }

      case 'backup': {
        const { nombre, buffer, incluidos } = crearBackup();
        await reply({
          document: buffer,
          mimetype: 'application/gzip',
          fileName: nombre,
          caption: `💾 *Respaldo de ${config.botName}*\nIncluye: ${incluidos.join(', ') || 'sin datos todavía'}\nGuarda este documento: para recuperar todo, cítalo y escribe *${p}restaurar*.`,
        });
        break;
      }

      case 'restaurar': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media || media.kind !== 'document') {
          throw new Error(`Cita el documento que te mandó *${p}backup* y escribe *${p}restaurar*.`);
        }
        const { restaurados, creado } = restaurarBackup(media.buffer);
        recargarEstadoV3();
        recargarEstadoV4();
        recargarHistorial();
        iniciarRecordatorios(sock);
        await reply({ text: `✅ Estado restaurado${creado ? ` (backup del ${creado.slice(0, 10)})` : ''}: ${restaurados.join(', ')}` });
        break;
      }

      case 'ping':
      case 'p': {
        // Misma medición de siempre: cuánto tarda en salir la respuesta.
        // Se manda el Pong, se mide, y se edita ese mismo mensaje para
        // que quede en un solo mensaje con el tiempo real.
        const start = Date.now();
        const enviado = await reply({ text: '*✰ ¡Pong!*' });
        const ms = Date.now() - start;
        const texto = `*✰ ¡Pong!*\n> Tiempo ⴵ ${ms}ms`;
        try {
          await sock.sendMessage(jid, { text: texto, edit: enviado.key });
        } catch {
          await sock.sendMessage(jid, { text: texto });
        }
        break;
      }

      case 'status':
      case 'botinfo':
      case 'infobot':
        try {
          await sock.sendMessage(jid, {
            interactive: {
              body: botInfoText(getState(), usado),
              footer: 'Cocardo Bot🌴',
              nativeFlow: {
                buttons: [
                  { type: 'quick_reply', id: 'menu', text: '🎲 Menú' },
                  { type: 'quick_reply', id: 'ping', text: '✰ Ping' },
                  { type: 'quick_reply', id: 'owner', text: '👑 Owner' },
                  { type: 'quick_reply', id: 'lista', text: '📋 Lista' },
                ],
                messageVersion: 1,
              },
            },
          }, { quoted: message });
        } catch {
          await reply({ text: botInfoText(getState(), usado) });
        }
        break;

      case 'owner':
      case 'creador': {
        const vcard =
          'BEGIN:VCARD\n' +
          'VERSION:3.0\n' +
          `FN:${config.ownerName}\n` +
          'ORG:Cocardo Bot;\n' +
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
        if (!input) throw new Error(`Ejemplo: *${p}ytsearch* goku edit`);
        await reply({ text: `🔎 Buscando en YouTube: *${input}*…` });
        const results = await searchYouTube(input, 10);
        if (!results.length) throw new Error('Sin resultados.');
        ytPendientes.set(jid, { results, vence: Date.now() + 5 * 60_000 });
        const lines = results.map((r, i) =>
          `*${i + 1}.* ${r.title}\n   ⏱️ ${formatDuration(r.duration)} · ${r.uploader}`);
        await reply({ text: `🎬 *YouTube: ${input}*\n\n${lines.join('\n\n')}\n\n👉 Responde solo el *número* (1-${results.length}) y te descargo ese video.` });
        break;
      }

      case 'info': {
        if (!isUrl(input)) throw new Error(`Ejemplo: *${p}info* https://…`);
        const response = await fetch(
          `http://127.0.0.1:${config.port}/api/info?url=${encodeURIComponent(input)}`,
          {
            headers: config.apiKey ? { 'x-api-key': config.apiKey } : {},
            signal: AbortSignal.timeout(60_000),
          },
        );
        const data = await response.json();
        if (!data.ok) throw new Error(data.error || 'No se pudo leer ese enlace.');
        await reply({
          text: `🎬 *${data.title}*\n👤 ${data.uploader || '—'}\n⏱️ ${formatDuration(data.duration)}\n💾 ${formatBytes(data.filesize)}\n🔗 ${data.url}`,
        });
        break;
      }

      case 'ttsticker':
      case 'ttstickers': {
        const link = input.match(/https?:\/\/\S+/)?.[0];
        if (!link) {
          throw new Error(`Pega el link del TikTok. Ejemplo: *${p}ttsticker* https://vt.tiktok.com/…`);
        }
        await reply({ text: '🎭 Buscando stickers en los comentarios de ese TikTok…' });
        const { id } = await resolverVideoTikTok(link);
        const { stickers, totalComentarios, revisados } = await buscarStickersTikTok(id);
        if (!stickers.length) {
          await reply({
            text: `😕 No encontré stickers en los comentarios de ese video (revisé ${revisados} de ${totalComentarios || revisados}). Puede que nadie haya comentado con stickers o que TikTok no los exponga en ese video.`,
          });
          break;
        }
        const aEnviar = stickers.slice(0, MAX_STICKERS_TT);
        await reply({
          text: `🎭 Encontré *${stickers.length}* sticker${stickers.length === 1 ? '' : 's'} único${stickers.length === 1 ? '' : 's'} en los comentarios${stickers.length > aEnviar.length ? `; te mando los primeros ${aEnviar.length}` : ''}. Van como stickers de WhatsApp (animados si el original se mueve)…`,
        });
        let enviados = 0;
        for (const stickerTt of aEnviar) {
          try {
            const original = await descargarStickerTikTok(stickerTt.url);
            // 512x512 con transparencia, conservando la animación.
            // Primero sharp: el ffmpeg de Debian en Render NO
            // decodifica el WebP animado de TikTok (probado en
            // producción 2026-12-29, todos fallaban); sharp sí.
            let webp = null;
        let duracion = 15;
        const filtros = [
          (fps) => `crop=min(iw\\,ih):min(iw\\,ih),scale=512:512,fps=${fps},format=rgba`,
          (fps) => `scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2,fps=${fps},format=rgba`,
          (fps) => `scale=320:320:force_original_aspect_ratio=decrease,fps=${fps},format=rgba`,
        ];
        outer: for (const filtro of filtros) {
          for (const [fps, quality, dur] of [[12, 55, 15], [10, 40, 12], [8, 30, 10], [6, 20, 8], [5, 15, 6]]) {
            duracion = dur;
            try {
              webp = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
                '-hide_banner', '-loglevel', 'error', '-i', input,
                '-t', String(dur), '-vf', filtro(fps),
                '-vcodec', 'libwebp', '-lossless', '0', '-q:v', String(quality),
                '-loop', '0', '-preset', 'default', '-an',
                '-f', 'webp', 'pipe:1',
              ]);
            } catch { webp = null; continue; }
            if (webp.length && webp.length <= 480_000) break outer;
          }
        }
        if (!webp?.length) {
              // Respaldo: primer cuadro estático (ffmpeg viejo de
              // Debian a veces no decodifica WebP animado entero).
              webp = await ffmpegFromBuffer(original, 'webp', (inputFile) => [
                '-hide_banner', '-loglevel', 'error', '-i', inputFile,
                '-frames:v', '1',
                '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,'
                  + 'pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba',
                '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '70',
                '-f', 'webp', 'pipe:1',
              ]).catch(() => null);
            }
            if (!webp?.length) continue;
            // Sin wa-sticker-formatter (sharp mata la animación),
            // pero con EXIF inyectado a mano: sin metadata WhatsApp
            // muestra el sticker en blanco.
            const conExif = conExifSticker(webp);
            await sock.sendMessage(jid, {
              sticker: conExif,
              isAnimated: Boolean(validarStickerAnimado(conExif)),
            });
            enviados += 1;
            await new Promise((r) => setTimeout(r, 350));
          } catch (error) {
            console.log(`[ttsticker] sticker ${stickerTt.id} falló: ${error.message}`);
          }
        }
        if (!enviados) {
          throw new Error('Encontré stickers pero no pude descargarlos/convertirlos. Prueba de nuevo en un rato.');
        }
        break;
      }

      case 'sticker':
      case 's': {
        const albumCit = globalThis.__cocardoAlbumes?.get(getContext(message).stanzaId);
        if (albumCit?.medias?.length > 1) {
          await reply({ text: `🎨 Haciendo ${albumCit.medias.length} stickers del álbum…` });
          let hechos = 0;
          for (const m of albumCit.medias.slice(0, 30)) {
            try {
              const buffer = m.buffer || (await descargarArchivo(m.url)).buffer;
              const webp = await ffmpegFromBuffer(buffer, m.tipo === 'video' ? 'mp4' : 'jpg', (input) => [
                '-hide_banner', '-loglevel', 'error', '-i', input,
                '-frames:v', '1',
                '-vf', 'scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba',
                '-vcodec', 'libwebp', '-lossless', '0', '-q:v', '80', '-f', 'webp', 'pipe:1',
              ]);
              if (webp?.length) { await reply({ sticker: conExifSticker(webp) }); hechos++; }
            } catch {}
          }
          await reply({ text: `✅ ${hechos} stickers del álbum listos.` });
          return true;
        }
        const media = await downloadQuotedMedia(sock, message);
        if (!media || !['image', 'video'].includes(media.kind)) {
          throw new Error(`Cita una imagen o un video corto y escribe *${p}sticker*.`);
        }
        let webp;
        if (media.kind === 'video') {
          const stickerAnim = await crearStickerAnimado(media.buffer);
          await reply({ sticker: stickerAnim.webp, isAnimated: true });
        } else {
          webp = await ffmpegFromBuffer(media.buffer, 'jpg', (input) => [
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
        }
        break;
      }

      case 'saud':
      case 'stickeraudio':
      case 'sa': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media || media.kind !== 'video') {
          throw new Error(`Cita un video con sonido y escribe *${p}saud*.`);
        }
        const stickerAnim = await crearStickerAnimado(media.buffer, { largo: true });
        const webp = stickerAnim.webp;
        const duracion = 20; // audio acompaña hasta 20 s (Baileys: máx 30 s/1 MB)
        console.log('[saud] sticker', webp.length, 'bytes,', stickerAnim.frames, 'frames, video', media.buffer.length);
        // Audio en Ogg/Opus, misma duración que el sticker.
        const sound = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
          '-hide_banner', '-loglevel', 'error', '-i', input,
          '-t', String(duracion), '-vn', '-ac', '1', '-ar', '48000',
          '-codec:a', 'libopus', '-b:a', '48k',
          '-f', 'ogg', 'pipe:1',
        ]).catch(() => null);
        if (!sound?.length) {
          await reply({ sticker: webp, isAnimated: true });
          await reply({ text: '⚠️ Ese video no tiene audio, te lo dejé como sticker normal.' });
          break;
        }
        await reply({ sticker: webp, isAnimated: true, sound });
        break;
      }

      case 'setprefix':
      case 'prefix': {
        const lista = input.split(',').map((x) => x.trim()).filter(Boolean);
        if (!lista.length) {
          await reply({ text: `⌨️ Prefijos actuales: *${(config.prefixes || [config.prefix]).join(' , ')}*\nCámbialos con *${config.prefix}setprefix* € (cualquier símbolo, emoji o letras; varios separados por coma)` });
          break;
        }
        // Cualquier cosa: símbolos (€ ¢ #), emoji (🍨), letras o
        // multi-char (abc). Solo no vale vacío, espacios ni comas
        // (la coma separa varios) y tope sano de largo.
        if (lista.some((x) => x.length > 16 || /\s/.test(x))) {
          throw new Error('Elige prefijos sin espacios, separados por coma. Ej: € o 🍨 o abc o !,#,*');
        }
        config.prefixes = [...new Set(lista)];
        config.prefix = config.prefixes[0];
        try { _mk(config.dataDir, { recursive: true }); _wf(`${config.dataDir}/prefix.txt`, config.prefixes.join(',')); } catch {}
        await reply({ text: `✅ Prefijos activos: *${config.prefixes.join(' , ')}*\nFuncionan todos: ${config.prefixes.map((x) => `*${x}menu*`).join(' · ')}. Quedan guardados.` });
        break;
      }

      case 'setname': {
        const nombre = input.trim().slice(0, 40);
        if (!nombre) {
          await reply({ text: `🤖 Nombre actual: *${config.botName}*\nCámbialo con *${config.prefix}setname* <nombre>` });
          break;
        }
        config.botName = nombre;
        try { _mk(config.dataDir, { recursive: true }); _wf(`${config.dataDir}/botname.txt`, nombre); } catch {}
        await reply({ text: `✅ Listo. 🌴 Hola, soy *${config.botName}*.` });
        break;
      }

      case 'shazam': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media || !['video', 'audio'].includes(media.kind)) {
          throw new Error(`Cita un video o audio con música y escribe *${p}shazam*.`);
        }
        await reply({ text: '🎧 Escuchando… identificando la canción.' });
        const { writeFileSync, unlinkSync } = await import('node:fs');
        const { tmpdir } = await import('node:os');
        const { join } = await import('node:path');
        const wav = await ffmpegFromBuffer(media.buffer, media.kind === 'video' ? 'mp4' : 'ogg', (input) => [
          '-hide_banner', '-loglevel', 'error', '-i', input,
          '-t', '12', '-vn', '-ac', '1', '-ar', '44100', '-f', 'wav', 'pipe:1',
        ]).catch(() => null);
        if (!wav?.length) throw new Error('Ese archivo no tiene audio para identificar.');
        const tmp = join(tmpdir(), `yuta-shazam-${Date.now()}.wav`);
        writeFileSync(tmp, wav);
        try {
          const { Shazam } = await import('node-shazam');
          const res = await new Shazam().recognise(tmp, 'es-ES');
          const track = res?.track;
          if (!track) {
            await reply({ text: '😕 No pude identificar la canción. Prueba con un fragmento donde la música se escuche más clara.' });
            break;
          }
          const album = track.sections?.flatMap((sec) => sec.metadata || [])
            .find((m) => /album|álbum/i.test(m.title || ''))?.text;
          const genero = track.genres?.primary;
          await reply({ text:
            `🎵 *${track.title}*\n👤 ${track.subtitle}` +
            (album ? `\n💿 Álbum: ${album}` : '') +
            (genero ? `\n🎼 Género: ${genero}` : '') +
            (track.url ? `\n🔗 ${track.url}` : '') +
            `\n\n▶️ Escúchala: *${p}play* ${track.subtitle} ${track.title}`,
          });
        } finally { try { unlinkSync(tmp); } catch {} }
        break;
      }

      case 'toaudio':
      case 'tomp3': {
        const media = await downloadQuotedMedia(sock, message);
        if (!media) throw new Error(`Cita un video y escribe *${p}toaudio*.`);
        const ogg = await ffmpegFromBuffer(media.buffer, 'mp4', (input) => [
          '-hide_banner', '-loglevel', 'error', '-i', input,
          '-vn', '-ac', '1', '-ar', '48000',
          '-codec:a', 'libopus', '-b:a', '96k', '-compression_level', '0', '-f', 'ogg', 'pipe:1',
        ]);
        const { _ondas, ...notaVoz } = await camposNotaVoz(ogg);
        await reply({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ...notaVoz, fileName: safeFilename('audio', 'ogg') });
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
        const targetPn = await resolverJidTelefono(target, {
          alt: context.mentionedJid?.[0] === target ? context.mentionedJidAlt?.[0] : context.participantAlt,
          sock, message,
        });
        await reply({ text: `✅ Listo: *${command}* aplicado a ${textoMencion(targetPn)}`, mentions: targetPn ? [targetPn] : [] });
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
    // Cancelada por *reload: silencio, sin spam de error en el chat.
    if (esCancelacionReload(error)) return true;
    console.error(`[${command}]`, error);
    let mensaje = /DRM protected/i.test(error.message || '') ? 'Esa pista de SoundCloud está protegida (DRM) y no se puede descargar. Prueba con otro nombre.' : (error.message || 'Algo salió mal, prueba de nuevo.');
    // Errores internos no se muestran crudos al usuario.
    if (/spawn|ENOENT|EACCES|EPERM|ENOTDIR|EEXIST|EROFS|ENOSPC|is not a function|Cannot read|Cannot destructure|undefined|fetch failed|ECONNREFUSED|Invalid URL/i.test(mensaje)) {
      mensaje = 'Algo falló de mi lado. Prueba de nuevo en un momento.';
    } else if (/timeout|timed out|aborted/i.test(mensaje)) {
      mensaje = 'Tardó demasiado y lo cancelé. Prueba de nuevo.';
    }
    await reply({ text: `⚠️ ${mensaje}` }).catch(() => {});
  } finally {
    liberarPesado?.();
  }
  return true;
}
