// Descargas en streaming directo con yt-dlp.
//
// Idea clave para Render: NUNCA se guarda el archivo en disco ni se carga
// entero en RAM. yt-dlp escribe en su stdout (`-o -`) y ese stream se
// conecta tal cual a la respuesta HTTP de la API o al envío de WhatsApp.
//
// Por eso el formato de video es un formato "progresivo" (audio+video en
// un solo archivo, normalmente hasta 720p): unir pistas separadas exige
// un archivo temporal con capacidad de seek, que es justo lo que
// queremos evitar en Render.

import { spawn } from 'node:child_process';
import { copyFileSync, existsSync } from 'node:fs';
import { Readable } from 'node:stream';
import { config } from './config.js';

const VIDEO_FORMAT =
  'best[ext=mp4][vcodec!=none][acodec!=none][height<=720]/' +
  'best[vcodec!=none][acodec!=none][height<=720]/' +
  'best[ext=mp4][vcodec!=none][acodec!=none]/' +
  'best[vcodec!=none][acodec!=none]/best';

const AUDIO_FORMAT = 'bestaudio[ext=webm][abr<=160]/bestaudio[abr<=160]/bestaudio/best';

let activeStreams = 0;
export const getActiveStreams = () => activeStreams;

export function assertPublicUrl(raw) {
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('El enlace no es válido.');
  }
  if (!['http:', 'https:'].includes(url.protocol)) {
    throw new Error('Solo se aceptan enlaces http/https.');
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const privateHost =
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^127\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
    /^169\.254\./.test(host) ||
    host === '::1' || host === '0.0.0.0' || host === '[::]' ||
    /^0x[0-9a-f]+$/i.test(host) || /^\d+$/.test(host) ||
    /^0\d+\./.test(host) ||
    // IPv6 privadas (fc00::/7, fe80::/10): solo si es IPv6 de verdad,
    // porque startsWith('fc') bloqueaba dominios como fcbarcelona.com.
    (host.includes(':') && /^(fc|fd|fe[89ab])/.test(host));
  if (privateHost) throw new Error('Ese enlace apunta a una red privada.');
  return url.toString();
}

export const isUrl = (text) => /^https?:\/\/\S+$/i.test((text || '').trim());

// Conjuntos de clientes de YouTube que se prueban en orden: cada uno
// tiene distinta reputación frente al anti-bot desde IPs de datacenter.
export const YOUTUBE_CLIENT_SETS = [
  'android_vr,tv',
  'mweb',
  'tv_samsung,visionos,web',
  'web_safari',
  'ios',
];

// yt-dlp reescribe el archivo de cookies al terminar; el Secret File de
// Render es de solo lectura, así que se trabaja sobre una copia en /tmp.
let cookiesCopy = null;
function writableCookies() {
  if (!config.ytdlpCookiesFile || !existsSync(config.ytdlpCookiesFile)) return null;
  if (!cookiesCopy) {
    cookiesCopy = '/tmp/yuta-cookies.txt';
    try {
      copyFileSync(config.ytdlpCookiesFile, cookiesCopy);
    } catch {
      cookiesCopy = config.ytdlpCookiesFile;
    }
  }
  return cookiesCopy;
}

function baseArgs(clients = config.ytdlpPlayerClients) {
  const args = [
    '--no-playlist', '--no-warnings', '--no-progress',
    '--retries', '3', '--fragment-retries', '3',
    '--concurrent-fragments', '8',
    '--buffer-size', '64K',
    '--http-chunk-size', '10M',
    '--geo-bypass',
    // Imita el TLS de Chrome (curl-cffi) para parecer un navegador real.
    '--impersonate', 'chrome',
  ];
  if (config.ytdlpJsRuntime) args.push('--js-runtimes', config.ytdlpJsRuntime);
  if (clients) {
    args.push('--extractor-args', `youtube:player_client=${clients}`);
  }
  // PO Token provider local (bgutil) dentro del mismo contenedor.
  if (config.potProviderUrl) {
    args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${config.potProviderUrl}`);
  }
  const cookies = writableCookies();
  if (cookies) args.push('--cookies', cookies);
  return args;
}

function runYtdlpJson(args, timeoutMs = 45_000) {
  return new Promise((resolve, reject) => {
    const child = spawn(config.ytdlpPath, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill('SIGKILL');
      reject(new Error('La búsqueda tardó demasiado. Prueba de nuevo.'));
    }, timeoutMs);
    child.stdout.on('data', (d) => {
      if (settled) return;
      out += d;
      if (out.length > 8 * 1024 * 1024) {
        settled = true;
        clearTimeout(timer);
        child.kill('SIGKILL');
        reject(new Error('La respuesta de la plataforma es demasiado grande.'));
      }
    });
    child.stderr.on('data', (d) => { err = (err + d).slice(-2000); });
    child.on('error', (e) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new Error(`No se pudo ejecutar yt-dlp: ${e.message}`));
    });
    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (code !== 0) {
        return reject(new Error(cleanYtdlpError(err) || 'No se pudo obtener la información.'));
      }
      try {
        resolve(JSON.parse(out));
      } catch {
        reject(new Error('La respuesta de la plataforma no se pudo leer.'));
      }
    });
  });
}

function cleanYtdlpError(err) {
  const line = (err || '')
    .split('\n')
    .map((l) => l.replace(/^ERROR:\s*/i, '').trim())
    .filter(Boolean)
    .pop();
  if (!line) return '';
  if (/sign in to confirm|not a bot/i.test(line)) {
    return 'La plataforma bloqueó la descarga desde Render (confirmación anti-bot). Prueba con otro enlace; si sigue, hay que configurar cookies en el servidor.';
  }
  if (/private|login|sign in|cookies/i.test(line)) {
    return 'Ese contenido es privado o pide iniciar sesión en la plataforma.';
  }
  if (/unavailable|not available|removed/i.test(line)) {
    return 'Ese contenido ya no está disponible.';
  }
  if (/unsupported url/i.test(line)) {
    return 'Esa plataforma no está soportada para descargar.';
  }
  return line.slice(0, 300);
}

function normalizeInfo(info, fallbackUrl) {
  return {
    id: info.id || '',
    title: info.title || 'Sin título',
    url: info.webpage_url || info.original_url || fallbackUrl,
    duration: info.duration || 0,
    uploader: info.uploader || info.channel || '',
    thumbnail: info.thumbnail || '',
    ext: info.ext || '',
    filesize: info.filesize || info.filesize_approx || 0,
    extractor: info.extractor_key || info.extractor || '',
    views: info.view_count || 0,
  };
}

/** Información de un enlace sin descargar nada. */
const infoCache = new Map();
export async function getInfo(rawUrl) {
  const url = assertPublicUrl(rawUrl);
  const cached = infoCache.get(url);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.info;
  let lastError = null;
  for (const clients of YOUTUBE_CLIENT_SETS.slice(0, 2)) {
    try {
      const info = await runYtdlpJson([
        ...baseArgs(clients), '--skip-download', '--dump-single-json', url,
      ]);
      const normalizada = normalizeInfo(info, url);
      if (infoCache.size > 200) infoCache.clear();
      infoCache.set(url, { at: Date.now(), info: normalizada });
      return normalizada;
    } catch (error) {
      lastError = error;
      // Solo vale reintentar con otro cliente si es el bloqueo anti-bot.
      if (!/bloqueó|iniciar sesión/i.test(error.message)) break;
    }
  }
  throw lastError;
}

/** Busca en YouTube y devuelve resultados livianos. */
const searchCache = new Map();
export async function searchYouTube(query, limit = 10) {
  const key = `${limit}:${query.toLowerCase()}`;
  const cached = searchCache.get(key);
  if (cached && Date.now() - cached.at < 10 * 60 * 1000) return cached.results;
  const info = await runYtdlpJson([
    ...baseArgs(), '--flat-playlist', '--dump-single-json',
    `ytsearch${limit}:${query}`,
  ]);
  const results = (info.entries || [])
    .filter(Boolean)
    .map((entry) => ({
      id: entry.id || '',
      title: entry.title || 'Sin título',
      url: entry.url?.startsWith('http')
        ? entry.url
        : `https://www.youtube.com/watch?v=${entry.id}`,
      duration: entry.duration || 0,
      uploader: entry.uploader || entry.channel || '',
      thumbnail: entry.thumbnails?.[entry.thumbnails.length - 1]?.url || '',
      views: entry.view_count || 0,
    }));
  if (searchCache.size > 100) searchCache.clear();
  searchCache.set(key, { at: Date.now(), results });
  return results;
}

/**
 * Abre el stream directo de descarga.
 * Devuelve { stream, kill, onError } — el stream es el stdout de yt-dlp
 * (para audio pasa por ffmpeg y sale en MP3, también en streaming).
 */
export function openStream(rawUrl, { type = 'video', clients } = {}) {
  const url = assertPublicUrl(rawUrl);
  if (activeStreams >= config.maxConcurrentStreams) {
    const error = new Error('Ya hay descargas en curso, espera a que termine una.');
    error.status = 429;
    throw error;
  }
  activeStreams += 1;

  const format = type === 'audio' ? AUDIO_FORMAT : VIDEO_FORMAT;
  const ytdlp = spawn(
    config.ytdlpPath,
    [...baseArgs(clients), '-f', format, '-o', '-', url],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  let stderr = '';
  ytdlp.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
  ytdlp.stdout.on('error', () => {});

  let stream = ytdlp.stdout;
  let ffmpeg = null;
  if (type === 'audio') {
    ffmpeg = spawn(
      config.ffmpegPath,
      // Opus rápido (sin recodificar a MP3, que era lo lento).
      ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
       '-vn', '-codec:a', 'libopus', '-b:a', '96k', '-application', 'audio',
       '-f', 'ogg', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    ytdlp.stdout.pipe(ffmpeg.stdin);
    ffmpeg.stdin.on('error', () => {});
    ffmpeg.stderr.on('data', () => {});
    ffmpeg.stdout.on('error', () => {});
    stream = ffmpeg.stdout;
  }

  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    activeStreams = Math.max(0, activeStreams - 1);
    clearTimeout(timer);
  };

  const kill = () => {
    try { ytdlp.kill('SIGKILL'); } catch {}
    try { ffmpeg?.kill('SIGKILL'); } catch {}
    finish();
  };

  const timer = setTimeout(kill, config.streamTimeoutMs);
  timer.unref?.();

  const done = new Promise((resolve) => {
    // Un proceso que falla emite 'error' Y 'close': contar una sola vez
    // por proceso, si no done resolvía antes de que ffmpeg terminara.
    const restantes = new Set(ffmpeg ? ['ytdlp', 'ffmpeg'] : ['ytdlp']);
    const onClose = (quien) => () => {
      restantes.delete(quien);
      if (restantes.size === 0) {
        finish();
        resolve({ stderr: cleanYtdlpError(stderr) });
      }
    };
    ytdlp.on('close', onClose('ytdlp'));
    ytdlp.on('error', onClose('ytdlp'));
    if (ffmpeg) {
      ffmpeg.on('close', onClose('ffmpeg'));
      ffmpeg.on('error', onClose('ffmpeg'));
    }
  });

  stream.on('close', finish);
  return { stream, kill, done };
}

/**
 * MediaFire no siempre entra por yt-dlp: se lee la página, se busca el
 * enlace directo del botón de descarga y se streamea con fetch.
 */
// fetch siguiendo redirects a mano, validando cada salto: un redirect
// a la red interna no debe saltarse el bloqueo SSRF.
export async function fetchPublico(urlInicial, opciones = {}, saltos = 5) {
  let url = assertPublicUrl(urlInicial);
  for (let i = 0; i <= saltos; i++) {
    const res = await fetch(url, { ...opciones, redirect: 'manual' });
    if (![301, 302, 303, 307, 308].includes(res.status)) return res;
    const destino = res.headers.get('location');
    res.body?.cancel().catch(() => {});
    if (!destino) return res;
    url = assertPublicUrl(new URL(destino, url).toString());
  }
  throw new Error('Demasiados redirects.');
}

export async function openMediaFireStream(rawUrl) {
  const url = assertPublicUrl(rawUrl);
  const page = await fetchPublico(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!page.ok) throw new Error('MediaFire no respondió. Revisa el enlace.');
  const html = (await page.text()).slice(0, 2 * 1024 * 1024);
  const match =
    html.match(/id="downloadButton"[^>]*href="([^"]+)"/i) ||
    html.match(/href="([^"]+)"[^>]*id="downloadButton"/i) ||
    html.match(/https:\/\/download[^"'\s]+/i);
  if (!match) throw new Error('No se encontró el botón de descarga de MediaFire.');
  const direct = assertPublicUrl(match[1] || match[0]);

  if (activeStreams >= config.maxConcurrentStreams) {
    const error = new Error('Ya hay descargas en curso, espera a que termine una.');
    error.status = 429;
    throw error;
  }
  const file = await fetchPublico(direct, { signal: AbortSignal.timeout(config.streamTimeoutMs) });
  if (!file.ok || !file.body) throw new Error('No se pudo descargar el archivo de MediaFire.');

  activeStreams += 1;
  const stream = Readable.fromWeb(file.body);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    activeStreams = Math.max(0, activeStreams - 1);
  };
  stream.on('close', finish);
  stream.on('error', finish);

  const disposition = file.headers.get('content-disposition') || '';
  const nameMatch = disposition.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
  return {
    stream,
    kill: () => { stream.destroy(); finish(); },
    done: Promise.resolve({ stderr: '' }),
    filename: nameMatch ? decodeURIComponent(nameMatch[1]) : 'archivo-mediafire',
    contentType: file.headers.get('content-type') || 'application/octet-stream',
    contentLength: Number(file.headers.get('content-length')) || 0,
  };
}

export function safeFilename(title, ext) {
  const clean = (title || 'descarga')
    .replace(/[\\/:*?"<>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80) || 'descarga';
  return ext ? `${clean}.${ext}` : clean;
}

export function formatDuration(seconds) {
  if (!seconds) return '—';
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${m}:${String(sec).padStart(2, '0')}`;
}

export function formatBytes(bytes) {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`;
}
