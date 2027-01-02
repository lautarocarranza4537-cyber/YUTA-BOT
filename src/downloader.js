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
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PassThrough } from 'node:stream';
import { Readable } from 'node:stream';
import { config } from './config.js';
import { registrarProcesoDescarga } from './descargas.js';

// YouTube ya no entrega formatos progresivos (audio+video juntos) en
// los clientes que pasan el anti-bot: solo pistas DASH separadas
// (verificado 2027-01-01: formatStreams vacío en Invidious y
// "Requested format is not available" con el selector progresivo,
// mientras bestaudio sí funciona; por eso *play andaba y *mp4 no).
// Se piden video avc1 ≤480p + audio m4a y se unen con ffmpeg en
// streaming (remux copy a MP4 fragmentado, sin recodificar video).
const VIDEO_FORMAT =
  'bv*[height<=480][ext=mp4][vcodec^=avc1]+ba[ext=m4a]/' +
  'bv*[height<=480][ext=mp4]+ba[ext=m4a]/' +
  'bv*[height<=480]+ba/' +
  'best[ext=mp4][vcodec!=none][acodec!=none][height<=720]/' +
  'best[vcodec!=none][acodec!=none][height<=720]/best';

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
  'tv_embedded',
  'mediaconnect',
  'tv_samsung,visionos',
  'mweb',
  'tv',
  'android_vr,tv',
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
      const crudo = readFileSync(config.ytdlpCookiesFile, 'utf8');
      const lineas = crudo.split('\n').filter((l) => l && !l.startsWith('#'));
      const conTabs = lineas.filter((l) => l.split('\t').length >= 7).length;
      console.log(`🍪 Cookies: ${lineas.length} líneas, ${conTabs} válidas (tabs)`);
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
    '--buffer-size', '16K',
    '--http-chunk-size', '5M',
    '--geo-bypass', '--no-check-certificates', '--impersonate', 'chrome', '--socket-timeout', '15', '--extractor-retries', '1',
  ];
  if (config.ytdlpJsRuntime) args.push('--js-runtimes', config.ytdlpJsRuntime);
  if (clients) {
    args.push('--extractor-args', `youtube:player_client=${clients};fetch_pot=always`);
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
    registrarProcesoDescarga(child);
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


// ------------------------------------------------- ruta rápida YouTube
// yt-dlp tarda ~30 s solo en extraer (arranque Python + desafíos JS).
// La API interna de YouTube (Innertube) con las cookies del owner da la
// URL directa de audio en <1 s; después se baja por rangos en paralelo
// (googlevideo limita cada conexión, con rangos va mucho más rápido).
// Si algo falla, se cae a yt-dlp como antes.
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

let cookieHeaderCache = null;
function youtubeCookies() {
  if (cookieHeaderCache !== null) return cookieHeaderCache;
  cookieHeaderCache = '';
  try {
    const file = writableCookies();
    if (!file) return cookieHeaderCache;
    const pares = [];
    for (const linea of readFileSync(file, 'utf8').split('\n')) {
      const limpia = linea.replace(/^#HttpOnly_/, '');
      if (!limpia || limpia.startsWith('#')) continue;
      const partes = limpia.split('\t');
      if (partes.length >= 7 && /youtube\.com$/.test(partes[0].replace(/^\./, ''))) {
        pares.push(`${partes[5]}=${partes[6].trim()}`);
      }
    }
    cookieHeaderCache = pares.join('; ');
  } catch {}
  return cookieHeaderCache;
}

function sapisidHash(cookie) {
  const sapisid = cookie.match(/(?:^|;\s*)SAPISID=([^;]+)/)?.[1]
    || cookie.match(/(?:^|;\s*)__Secure-3PAPISID=([^;]+)/)?.[1];
  if (!sapisid) return '';
  const ts = Math.floor(Date.now() / 1000);
  const hash = createHash('sha1').update(`${ts} ${sapisid} https://www.youtube.com`).digest('hex');
  return `SAPISIDHASH ${ts}_${hash}`;
}

const INNERTUBE_CLIENTS = [
  { clientName: 'ANDROID_VR', clientVersion: '1.65.10', deviceMake: 'Oculus', deviceModel: 'Quest 3', androidSdkVersion: 32, osName: 'Android', osVersion: '12L', userAgent: 'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip' },
  { clientName: 'ANDROID', clientVersion: '20.10.38', androidSdkVersion: 30, osName: 'Android', osVersion: '11', userAgent: 'com.google.android.youtube/20.10.38 (Linux; U; Android 11) gzip' },
  { clientName: 'IOS', clientVersion: '20.10.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iOS', osVersion: '18.3.2.22D82', userAgent: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)' },
  { clientName: 'TVHTML5', clientVersion: '7.20250101.00.00' },
  { clientName: 'MWEB', clientVersion: '2.20250101.00.00' },
  { clientName: 'WEB', clientVersion: '2.20250101.00.00' },
];

async function innertube(endpoint, body, client, { usarCookies = true } = {}) {
  const cookie = usarCookies ? youtubeCookies() : '';
  const headers = {
    'content-type': 'application/json',
    'user-agent': client.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    'x-youtube-client-name': { WEB: '1', MWEB: '2', ANDROID: '3', IOS: '5', TVHTML5: '7', ANDROID_VR: '28', TVHTML5_SIMPLY_EMBEDDED_PLAYER: '85', WEB_EMBEDDED_PLAYER: '56', ANDROID_MUSIC: '21' }[client.clientName] || '1',
    'x-youtube-client-version': client.clientVersion,
    origin: 'https://www.youtube.com',
  };
  const esWeb = ['WEB', 'MWEB', 'TVHTML5'].includes(client.clientName);
  if (cookie) {
    headers.cookie = cookie;
    if (esWeb) {
      const auth = sapisidHash(cookie);
      if (auth) headers.authorization = auth;
    }
  }
  if (!esWeb) delete headers.origin;
  const res = await fetch(`https://www.youtube.com/youtubei/v1/${endpoint}?prettyPrint=false`, {
    method: 'POST', headers, signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({
      context: { client: { ...client, hl: 'es', gl: 'AR' } },
      ...body,
    }),
  });
  if (!res.ok) { console.log(`⚡ Innertube ${endpoint} ${client.clientName}: HTTP ${res.status}`); throw new Error(`Innertube ${res.status}`); }
  return res.json();
}

export function youtubeId(url) {
  try {
    const u = new URL(url);
    if (u.hostname === 'youtu.be') return u.pathname.slice(1) || null;
    if (/(^|\.)youtube\.com$/.test(u.hostname)) {
      return u.searchParams.get('v')
        || u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]+)/)?.[1]
        || null;
    }
  } catch {}
  return null;
}

// URL directa cacheada (las de googlevideo duran ~6 h).
const directCache = new Map();
async function youtubeDirectAudio(videoId) {
  const cached = directCache.get(videoId);
  if (cached && Date.now() - cached.at < 4 * 3600_000) return cached;
  let ultimoError = null;
  // En Render los clientes nativos con cookies devolvían
  // LOGIN_REQUIRED; sin cookies a veces pasan (probado en local:
  // ANDROID_VR entrega audio directo en <1 s). Se prueban ambas.
  // Solo ANDROID_VR (con y sin cookies): probar los 6 clientes
  // sumaba ~2 s muertos a cada play antes de caer a yt-dlp, y el
  // resto ya se sabe que no entrega formatos desde Render. Ojo:
  // googlevideo corta en 1 MB sin PO token (probado 2026-12-29),
  // así que esta ruta solo sirve si eso cambia; yt-dlp manda.
  const intentos = [
    { client: INNERTUBE_CLIENTS[0], usarCookies: false },
    { client: INNERTUBE_CLIENTS[0], usarCookies: true },
  ];
  for (const { client, usarCookies } of intentos) {
    try {
      const data = await innertube('player', {
        videoId,
        playbackContext: { contentPlaybackContext: { html5Preference: 'HTML5_PREF_WANTS' } },
      }, client, { usarCookies });
      const status = data?.playabilityStatus?.status;
      const formats = (data?.streamingData?.adaptiveFormats || [])
        .filter((f) => f.url && /^audio\//.test(f.mimeType || ''));
      if (status !== 'OK' || !formats.length) {
        console.log(`⚡ Innertube ${client.clientName}: status=${status} formatos=${formats.length} claves=${Object.keys(data?.streamingData || {}).join(',')}`);
        ultimoError = new Error(data?.playabilityStatus?.reason || 'Sin formatos de audio');
        continue;
      }
      console.log(`⚡ Innertube ${client.clientName}: OK, audio directo`);
      // m4a (itag 140) se envía tal cual a WhatsApp, sin ffmpeg.
      const elegido = formats.find((f) => f.itag === 140)
        || formats.filter((f) => /mp4a/.test(f.mimeType)).sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0]
        || formats.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0))[0];
      const info = {
        at: Date.now(),
        url: elegido.url,
        mimeType: (elegido.mimeType || 'audio/mp4').split(';')[0],
        ext: /mp4a|audio\/mp4/.test(elegido.mimeType) ? 'm4a' : 'webm',
        size: Number(elegido.contentLength) || 0,
        title: data.videoDetails?.title || '',
        duration: Number(data.videoDetails?.lengthSeconds) || 0,
        uploader: data.videoDetails?.author || '',
        views: Number(data.videoDetails?.viewCount) || 0,
      };
      while (directCache.size > 100) directCache.delete(directCache.keys().next().value);
      directCache.set(videoId, info);
      return info;
    } catch (error) {
      ultimoError = error;
    }
  }
  throw ultimoError || new Error('Innertube no entregó el audio.');
}

// Descarga por rangos en paralelo y emite en orden (streaming real).
function parallelRangeStream(url, size, { chunkSize = 512 * 1024, parallel = 2, maxBytes = MAX_AUDIO_BYTES } = {}) {
  const out = new PassThrough({ highWaterMark: 256 * 1024 });
  let cancelled = false;
  (async () => {
    try {
      if (!size) {
        const res = await fetch(url, {
          headers: { 'user-agent': 'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L) gzip' },
          signal: AbortSignal.timeout(config.streamTimeoutMs),
        });
        if (!res.ok || !res.body) throw new Error(`googlevideo ${res.status}`);
        let total = 0;
        for await (const chunk of Readable.fromWeb(res.body)) {
          if (cancelled) return;
          total += chunk.length;
          if (total > maxBytes) throw new Error(`Pesa más de ${Math.round(maxBytes / 1024 / 1024)} MB, el límite de play.`);
          if (!out.write(chunk)) await new Promise((r) => out.once('drain', r));
        }
        out.end();
        return;
      }
      const totalChunks = Math.ceil(size / chunkSize);
      const pending = new Map();
      let nextFetch = 0;
      let nextEmit = 0;
      const fetchChunk = async (i) => {
        const start = i * chunkSize;
        const end = Math.min(size - 1, start + chunkSize - 1);
        const res = await fetch(url, {
          headers: {
            range: `bytes=${start}-${end}`,
            'user-agent': 'com.google.android.apps.youtube.vr.oculus/1.65.10 (Linux; U; Android 12L) gzip',
          },
          signal: AbortSignal.timeout(60_000),
        });
        if (!res.ok) { console.log(`⚡ googlevideo respondió ${res.status} al rango`); throw new Error(`googlevideo ${res.status}`); }
        return Buffer.from(await res.arrayBuffer());
      };
      const workers = Array.from({ length: Math.min(parallel, totalChunks) }, async () => {
        while (!cancelled && nextFetch < totalChunks) {
          const i = nextFetch++;
          pending.set(i, await fetchChunk(i));
          while (pending.has(nextEmit)) {
            const buf = pending.get(nextEmit);
            pending.delete(nextEmit);
            nextEmit += 1;
            if (!out.write(buf)) await new Promise((r) => out.once('drain', r));
          }
        }
      });
      await Promise.all(workers);
      if (!cancelled) out.end();
    } catch (error) {
      if (!cancelled) out.destroy(error);
    }
  })();
  return { stream: out, cancel: () => { cancelled = true; out.destroy(); } };
}

/**
 * Audio de YouTube por la ruta rápida. Devuelve null si no aplica
 * (no es YouTube) y lanza si Innertube falla (el caller cae a yt-dlp).
 */
export async function openYouTubeAudioFast(rawUrl) {
  const videoId = youtubeId(rawUrl);
  if (!videoId) return null;
  if (activeStreams >= config.maxConcurrentStreams) {
    const error = new Error('Ya hay descargas en curso, espera a que termine una.');
    error.status = 429;
    throw error;
  }
  const direct = await youtubeDirectAudio(videoId);
  if (direct.size > MAX_AUDIO_BYTES) {
    const error = new Error(`Esa canción pesa ${(direct.size / 1024 / 1024).toFixed(1)} MB y el límite de play es 20 MB.`);
    error.status = 413;
    error.definitivo = true;
    throw error;
  }
  activeStreams += 1;
  let stream;
  let cancel = () => {};
  if (direct.ext === 'm4a') {
    ({ stream, cancel } = parallelRangeStream(direct.url, direct.size));
  } else {
    // Opus/webm: remux copy a Ogg/Opus (sin recodificar).
    const ranged = parallelRangeStream(direct.url, direct.size);
    cancel = ranged.cancel;
    const ffmpeg = spawn(config.ffmpegPath, [
      '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
      '-vn', '-codec:a', 'copy', '-f', 'ogg', 'pipe:1',
    ], { stdio: ['pipe', 'pipe', 'pipe'] });
    registrarProcesoDescarga(ffmpeg);
    ranged.stream.pipe(ffmpeg.stdin);
    ffmpeg.stdin.on('error', () => {});
    ffmpeg.stderr.on('data', () => {});
    stream = ffmpeg.stdout;
    const killFfmpeg = cancel;
    cancel = () => { killFfmpeg(); try { ffmpeg.kill('SIGKILL'); } catch {} };
  }
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    activeStreams = Math.max(0, activeStreams - 1);
  };
  stream.on('close', finish);
  stream.on('error', finish);
  return {
    stream,
    kill: () => { cancel(); finish(); },
    done: Promise.resolve({ stderr: '' }),
    contentType: direct.ext === 'm4a' ? 'audio/mp4' : 'audio/ogg; codecs=opus',
    ext: direct.ext === 'm4a' ? 'm4a' : 'ogg',
    title: direct.title,
    contentLength: direct.ext === 'm4a' ? direct.size : 0,
    duration: direct.duration,
  };
}

/** Búsqueda rápida por Innertube; null si falla (fallback yt-dlp). */
async function searchInnertube(query, limit) {
  const data = await innertube('search', { query }, { clientName: 'WEB', clientVersion: '2.20250101.00.00' });
  const results = [];
  const walk = (node) => {
    if (!node || typeof node !== 'object' || results.length >= limit) return;
    const v = node.videoRenderer;
    if (v?.videoId) {
      const titulo = v.title?.runs?.map((r) => r.text).join('') || v.title?.simpleText || '';
      const durTexto = v.lengthText?.simpleText || '';
      const partes = durTexto.split(':').map(Number);
      const duration = partes.length ? partes.reduce((a, n) => a * 60 + (n || 0), 0) : 0;
      results.push({
        id: v.videoId,
        title: titulo,
        url: `https://www.youtube.com/watch?v=${v.videoId}`,
        duration,
        uploader: v.ownerText?.runs?.[0]?.text || v.longBylineText?.runs?.[0]?.text || '',
        thumbnail: v.thumbnail?.thumbnails?.at(-1)?.url || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
        views: Number((v.viewCountText?.simpleText || '').replace(/[^\d]/g, '')) || 0,
      });
      return;
    }
    for (const valor of Object.values(node)) walk(valor);
  };
  walk(data);
  return results.length ? results : null;
}


// Info de YouTube en <1 s vía Innertube: videoDetails viene aunque
// el cliente no pueda reproducir (MWEB/WEB en Render). Evita lanzar
// un yt-dlp de info compitiendo por la 0.1 CPU con la descarga.
async function youtubeInfoRapida(videoId, url) {
  for (const client of [
    { clientName: 'MWEB', clientVersion: '2.20250101.00.00' },
    { clientName: 'WEB', clientVersion: '2.20250101.00.00' },
  ]) {
    try {
      const data = await innertube('player', { videoId }, client);
      const d = data?.videoDetails;
      if (d?.title) {
        return {
          id: videoId, title: d.title, url,
          duration: Number(d.lengthSeconds) || 0,
          uploader: d.author || '',
          thumbnail: d.thumbnail?.thumbnails?.at(-1)?.url
            || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          ext: 'm4a', filesize: 0, extractor: 'Youtube',
          views: Number(d.viewCount) || 0,
        };
      }
    } catch {}
  }
  return null;
}


// ------------------------------------------------- ruta rápida TikTok
// yt-dlp tarda ~8 s al primer byte en Render (arranque + extracción
// en 0.1 CPU). La API pública de tikwm devuelve el CDN directo en
// ~2 s y el video baja de ahí; si falla, se cae a yt-dlp.
export function esTikTok(url) {
  try {
    return /(^|\.)tiktok\.com$/.test(new URL(url).hostname);
  } catch { return false; }
}
const tikwmCache = new Map();
async function tikwmDatos(url, signal) {
  const cached = tikwmCache.get(url);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.data;
  const res = await fetch(
    `https://www.tikwm.com/api/?url=${encodeURIComponent(url)}`,
    {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; CocardoBot/1.0)' },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(10_000)])
        : AbortSignal.timeout(10_000),
    },
  );
  if (!res.ok) throw new Error(`tikwm ${res.status}`);
  const json = await res.json().catch(() => null);
  const data = json?.code === 0 ? json.data : null;
  if (!data?.play && !data?.music) throw new Error('tikwm sin media');
  while (tikwmCache.size > 50) tikwmCache.delete(tikwmCache.keys().next().value);
  tikwmCache.set(url, { at: Date.now(), data });
  return data;
}
async function tiktokInfoRapida(url) {
  const d = await tikwmDatos(url);
  return {
    id: d.id || '', title: d.title || 'TikTok', url,
    duration: d.duration || 0,
    uploader: d.author?.unique_id || d.author?.nickname || '',
    thumbnail: d.cover || d.origin_cover || '',
    ext: 'mp4', filesize: d.size || 0, extractor: 'TikTok',
    views: d.play_count || 0,
  };
}
/**
 * Stream de TikTok vía tikwm (video sin marca de agua o música).
 * Devuelve null si no es TikTok; lanza si tikwm falla (fallback yt-dlp).
 */
export async function openTikTokFast(rawUrl, { type = 'video', signal, bypassLimit = false } = {}) {
  const url = assertPublicUrl(rawUrl);
  if (!esTikTok(url)) return null;
  // bypassLimit: en la carrera en paralelo convive un instante con el
  // yt-dlp de la misma descarga; al ganar una fuente se cancela la otra.
  if (!bypassLimit && activeStreams >= config.maxConcurrentStreams) {
    const error = new Error('Ya hay descargas en curso, espera a que termine una.');
    error.status = 429;
    throw error;
  }
  const d = await tikwmDatos(url, signal);
  const mediaUrl = type === 'audio' ? d.music : (d.hdplay || d.play);
  if (!mediaUrl) throw new Error('tikwm sin ese tipo de media');
  assertPublicUrl(mediaUrl);
  const res = await fetchPublico(mediaUrl, {
    headers: {
      'user-agent': 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36',
      referer: 'https://www.tiktok.com/',
    },
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(config.streamTimeoutMs)])
      : AbortSignal.timeout(config.streamTimeoutMs),
  });
  if (!res.ok || !res.body) throw new Error(`CDN TikTok ${res.status}`);
  activeStreams += 1;
  const stream = Readable.fromWeb(res.body);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    activeStreams = Math.max(0, activeStreams - 1);
  };
  stream.on('close', finish);
  stream.on('error', finish);
  console.log('⚡ TikTok vía tikwm (ruta rápida)');
  return {
    stream,
    kill: () => { stream.destroy(); finish(); },
    done: Promise.resolve({ stderr: '' }),
    contentType: type === 'audio' ? 'audio/mpeg' : 'video/mp4',
    ext: type === 'audio' ? 'mp3' : 'mp4',
    title: d.title || 'TikTok',
    contentLength: Number(res.headers.get('content-length')) || (type === 'video' ? d.size || 0 : 0),
    duration: d.duration || 0,
  };
}

/** Información de un enlace sin descargar nada. */
const infoCache = new Map();
export async function getInfo(rawUrl) {
  const url = assertPublicUrl(rawUrl);
  const videoId = youtubeId(url);
  if (videoId) {
    const rapida = await youtubeInfoRapida(videoId, url).catch(() => null);
    if (rapida) return rapida;
  }
  if (esTikTok(url)) {
    const tt = await tiktokInfoRapida(url).catch(() => null);
    if (tt) return tt;
  }
  const cached = infoCache.get(url);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.info;
  let lastError = null;
  for (const clients of YOUTUBE_CLIENT_SETS.slice(0, 2)) {
    try {
      const info = await runYtdlpJson([
        ...baseArgs(clients), '--skip-download', '--dump-single-json', url,
      ]);
      const normalizada = normalizeInfo(info, url);
      while (infoCache.size > 200) infoCache.delete(infoCache.keys().next().value);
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
  const rapidos = await searchInnertube(query, limit).catch(() => null);
  if (rapidos) {
    while (searchCache.size > 100) searchCache.delete(searchCache.keys().next().value);
    searchCache.set(key, { at: Date.now(), results: rapidos });
    return rapidos;
  }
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
  while (searchCache.size > 100) searchCache.delete(searchCache.keys().next().value);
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
  registrarProcesoDescarga(ytdlp);

  let stderr = '';
  ytdlp.stderr.on('data', (d) => { stderr = (stderr + d).slice(-2000); });
  ytdlp.stdout.on('error', () => {});

  let stream = ytdlp.stdout;
  let ffmpeg = null;
  // ext/contentType se completan al oler el primer chunk (audio):
  // api.js los lee recién cuando llega el primer byte.
  const salida = { ext: type === 'audio' ? 'ogg' : 'mp4', contentType: null };
  if (type === 'audio') {
    // Recodificar a Opus en la 0.1 CPU de Render costaba ~27 s de
    // reloj para una canción de 3:30. Según el formato real:
    //  - WebM/Opus (lo normal en YouTube): remux copy a Ogg, sin
    //    recodificar (~12x menos CPU, probado en local).
    //  - M4A/MP3: pasa tal cual, WhatsApp los reproduce.
    //  - Otro: recodifica con compression_level 0 (mitad de CPU).
    const passthrough = new PassThrough({ highWaterMark: 256 * 1024 });
    stream = passthrough;
    let decidido = false;
    const decidir = (primerChunk) => {
      if (decidido) return;
      decidido = true;
      const head = primerChunk || Buffer.alloc(0);
      const esWebm = head.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
      const esM4a = head.subarray(4, 8).toString() === 'ftyp';
      const esMp3 = head.subarray(0, 3).toString() === 'ID3'
        || (head[0] === 0xff && (head[1] & 0xe0) === 0xe0);
      if (esM4a || esMp3) {
        salida.ext = esM4a ? 'm4a' : 'mp3';
        salida.contentType = esM4a ? 'audio/mp4' : 'audio/mpeg';
        if (head.length) passthrough.write(head);
        ytdlp.stdout.pipe(passthrough);
        return;
      }
      ffmpeg = spawn(
        config.ffmpegPath,
        esWebm
          ? ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
             '-vn', '-codec:a', 'copy', '-f', 'ogg', 'pipe:1']
          : ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
             '-vn', '-codec:a', 'libopus', '-b:a', '96k', '-application', 'audio',
             '-compression_level', '0', '-f', 'ogg', 'pipe:1'],
        { stdio: ['pipe', 'pipe', 'pipe'] },
      );
      ffmpeg.stdin.on('error', () => {});
      ffmpeg.stderr.on('data', () => {});
      ffmpeg.stdout.on('error', () => {});
      registrarProcesoDescarga(ffmpeg);
      ffmpeg.stdout.pipe(passthrough);
      if (head.length) ffmpeg.stdin.write(head);
      ytdlp.stdout.pipe(ffmpeg.stdin);
    };
    ytdlp.stdout.once('data', (chunk) => {
      ytdlp.stdout.pause();
      decidir(chunk);
      ytdlp.stdout.resume();
    });
    ytdlp.stdout.once('end', () => { decidir(null); passthrough.end(); });
    ytdlp.stdout.once('error', () => passthrough.destroy());
  } else if (type === 'video') {
    // yt-dlp uniendo pistas DASH a stdout entrega MPEG-TS, no MP4:
    // se remuxea en streaming a MP4 fragmentado (copy, sin recodificar
    // el video; aac_adtstoasc arregla el AAC que viene de TS).
    const passthrough = new PassThrough({ highWaterMark: 256 * 1024 });
    stream = passthrough;
    salida.ext = 'mp4';
    salida.contentType = 'video/mp4';
    ffmpeg = spawn(
      config.ffmpegPath,
      ['-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
       '-map', '0:v:0', '-map', '0:a:0?',
       '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k',
       '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
       '-f', 'mp4', 'pipe:1'],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    ffmpeg.stdin.on('error', () => {});
    ffmpeg.stderr.on('data', () => {});
    ffmpeg.stdout.on('error', () => {});
    registrarProcesoDescarga(ffmpeg);
    ffmpeg.stdout.pipe(passthrough);
    ytdlp.stdout.pipe(ffmpeg.stdin);
    ytdlp.stdout.once('error', () => passthrough.destroy());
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
    // yt-dlp cierra y, si hubo ffmpeg (puede nacer tras oler el
    // primer chunk), se espera también su cierre.
    let resuelto = false;
    const cerrar = () => {
      if (resuelto) return;
      resuelto = true;
      finish();
      resolve({ stderr: cleanYtdlpError(stderr) });
    };
    const alCerrarYtdlp = () => {
      if (ffmpeg && ffmpeg.exitCode === null && !ffmpeg.killed) {
        ffmpeg.once('close', cerrar);
        ffmpeg.once('error', cerrar);
        setTimeout(cerrar, 5_000).unref?.();
      } else cerrar();
    };
    ytdlp.once('close', alCerrarYtdlp);
    ytdlp.once('error', alCerrarYtdlp);
  });

  stream.on('close', finish);
  return {
    stream, kill, done,
    get ext() { return salida.ext; },
    get contentType() { return salida.contentType; },
  };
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
    const res = await fetch(url, { ...opciones, signal: opciones.signal ?? AbortSignal.timeout(30_000), redirect: 'manual' });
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
