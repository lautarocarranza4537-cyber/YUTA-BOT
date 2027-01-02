// Cadena de descarga EN PARALELO para /play, /mp4 y demás media.
//
// Todas las fuentes arrancan a la vez (yt-dlp, Cobalt, TODOS los
// proveedores públicos configurados, Invidious, AlyaCore, ES-DEATH,
// scraper propio y la ruta rápida de TikTok si aplica) y gana la
// primera que entregue un archivo VÁLIDO: primer chunk con magic de
// media real (ID3/MP3, ftyp, OggS, EBML…), nunca HTML/JSON, y
// content-length dentro del límite. Al ganar una se cancelan las
// demás con su propio AbortController (y se mata el yt-dlp perdedor).
// Deadline global ~90 s: si ninguna entrega, se aborta todo y el
// caller decide (en commands, fallback a SoundCloud por nombre).
//
// Evidencia 2026-12-30 (video sgjA4O76lSc): Cobalt y PrinceTech
// entregaron MP3 de 1.030.477 B con ID3 (64,39 s); Invidious
// (yt.chocolatemoo53.com) entregó 1.044.065 B ftyp. La metadata de
// PrinceTech viene mal: de ese host nunca se usa el título.

import { Readable } from 'node:stream';
import { spawn } from 'node:child_process';
import { config } from './config.js';
import { registrarProcesoDescarga } from './descargas.js';
import {
  assertPublicUrl, fetchPublico, openStream, openTikTokFast,
  esTikTok, YOUTUBE_CLIENT_SETS,
} from './downloader.js';

const DOWNLOAD_KEYS = [
  'dl', 'download', 'downloadUrl', 'download_url', 'url', 'link',
  'audio', 'mp3', 'video', 'mp4', 'result', 'data',
];

// Timeouts cortos por etapa: una fuente colgada no frena a las demás
// ni se queda con sockets abiertos hasta el deadline global.
const API_JSON_MS = 6_000; // JSON de proveedor público
const COBALT_API_MS = 12_000; // POST a Cobalt (crea el túnel)
const PROCESO_API_MS = 15_000; // AlyaCore / ES-DEATH (procesan)
const INVIDIOUS_META_MS = 5_000;
const MEDIA_HEADERS_MS = 6_000; // hasta que llegan los headers
const PRIMER_BYTE_MS = 6_000; // desde headers hasta el primer chunk
const YTDLP_PRIMER_BYTE_MS = 45_000; // yt-dlp extrae antes de emitir
const DEADLINE_MS = 90_000;
// Vigilancia del stream GANADOR: ganar la carrera no alcanza, tiene que
// entregar. Sin bytes por IDLE_MS o demasiado lento tras la gracia, se
// aborta con error 'stream estancado' y el caller reintenta con otra
// fuente (evidencia 2026-12-31: Invidious ganó en 14 s y colgó >110 s).
const STREAM_IDLE_MS = 12_000;
const STREAM_GRACIA_MS = 8_000;
const STREAM_MIN_BPS = 24 * 1024; // 24 KB/s: bajo eso, ETA inaceptable
const STREAM_TOTAL_MS = 150_000;

// Circuit breaker por fuente: 3 fallos seguidos -> 10 min sin lanzarla.
// Evita gastar sockets/CPU en proveedores muertos en cada /play.
// Agresivo (pedido velocidad 2027-01-02): 2 fallos seguidos -> 5 min
// fuera. Antes 3 fallos/10 min dejaba fuentes muertas en cada play.
const CB_FALLOS = 2;
const CB_COOLDOWN_MS = 5 * 60_000;
const cbEstado = new Map(); // nombre -> { fallos, hasta }
export function fuenteEnCooldown(nombre, ahora = Date.now()) {
  const e = cbEstado.get(nombre);
  return Boolean(e && e.hasta > ahora);
}
export function registrarResultadoFuente(nombre, ok, ahora = Date.now()) {
  if (ok) { cbEstado.delete(nombre); return; }
  const e = cbEstado.get(nombre) || { fallos: 0, hasta: 0 };
  e.fallos += 1;
  if (e.fallos >= CB_FALLOS) { e.hasta = ahora + CB_COOLDOWN_MS; e.fallos = 0; }
  cbEstado.set(nombre, e);
  if (cbEstado.size > 200) cbEstado.delete(cbEstado.keys().next().value);
}
export function _resetCircuitBreaker() { cbEstado.clear(); }

const combinar = (signal, ms) => signal
  ? AbortSignal.any([signal, AbortSignal.timeout(ms)])
  : AbortSignal.timeout(ms);
const cancelarBody = (res) => { try { res?.body?.cancel().catch(() => {}); } catch {} };

// Los errores se loguean: nunca deben filtrar claves en query strings.
function mensajeError(error) {
  return String(error?.message || error || 'error desconocido')
    .replace(/([?&](?:apikey|api_key|key|token|exp|id)=)[^&\s]+/gi, '$1…')
    .slice(0, 180);
}

function isYouTube(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com';
  } catch {
    return false;
  }
}

// ------------------------------------------------------ validación media

/** Magic real del primer chunk. Devuelve { ext, contentType, audio, video } o null. */
export function magicMedia(buffer) {
  if (!buffer || buffer.length < 4) return null;
  const b = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
  const head = b.subarray(0, 16).toString('latin1');
  const texto = b.subarray(0, 64).toString('utf8').trimStart();
  if (texto.startsWith('<') || texto.startsWith('{') || texto.startsWith('[')) return null;
  if (head.startsWith('ID3') || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) {
    return { ext: 'mp3', contentType: 'audio/mpeg', audio: true, video: false };
  }
  if (head.startsWith('OggS')) {
    return { ext: 'ogg', contentType: 'audio/ogg; codecs=opus', audio: true, video: false };
  }
  if (head.startsWith('fLaC')) {
    return { ext: 'flac', contentType: 'audio/flac', audio: true, video: false };
  }
  if (b.subarray(4, 8).toString('latin1') === 'ftyp') {
    return { ext: 'mp4', contentType: 'video/mp4', audio: true, video: true };
  }
  if (b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) {
    return { ext: 'webm', contentType: 'video/webm', audio: true, video: true };
  }
  if (head.startsWith('RIFF') && b.length >= 12) {
    const forma = b.subarray(8, 12).toString('latin1');
    if (forma === 'WAVE') return { ext: 'wav', contentType: 'audio/wav', audio: true, video: false };
    if (forma === 'AVI ') return { ext: 'avi', contentType: 'video/x-msvideo', audio: false, video: true };
  }
  return null;
}

/** ¿El primer chunk es media válida para el tipo pedido? (HTML/JSON: no.) */
export function esChunkMediaValido(buffer, type = 'audio') {
  const magic = magicMedia(buffer);
  if (!magic) return false;
  // Un proveedor solo-audio no debe ganar una carrera de video con un MP3.
  return type === 'video' ? magic.video : magic.audio;
}

function errorChunkInvalido(buffer, type) {
  const texto = buffer?.subarray(0, 64).toString('utf8').trimStart() || '';
  if (texto.startsWith('<')) return new Error('devolvió HTML en vez de media');
  if (texto.startsWith('{') || texto.startsWith('[')) return new Error('devolvió JSON en vez de media');
  if (magicMedia(buffer)) return new Error(`entregó ${type === 'video' ? 'audio' : 'video'} en vez de ${type}`);
  return new Error('primer chunk sin magic de media');
}

// Lee hasta juntar el prefijo para oler el magic (≥64 B o fin de stream;
// con 12 B el chunk validado podía llegar partido aguas abajo y un
// chequeo de tamaño mínimo rechazaba video válido según el TCP),
// con timeout de primer byte. Devuelve el prefijo o lanza.
async function leerPrefijo(leerSiguiente, { primerByteMs, alTimeout }) {
  const partes = [];
  let total = 0;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('sin primer byte a tiempo')), primerByteMs);
    timer.unref?.();
  });
  try {
    while (total < 64) {
      const { done, value } = await Promise.race([leerSiguiente(), timeout]);
      if (done) break;
      if (value?.length) {
        partes.push(Buffer.from(value));
        total += value.length;
      }
    }
  } catch (error) {
    alTimeout?.();
    throw error;
  } finally {
    clearTimeout(timer);
  }
  return Buffer.concat(partes);
}

/**
 * Envuelve un stream ya validado con vigilancia anti-estancamiento:
 * error si no llegan bytes por idleMs, si tras la gracia el ritmo es
 * menor a minBps (y no está por terminar) o si supera totalMs.
 */
export function vigilarStream(stream, {
  idleMs = STREAM_IDLE_MS, graciaMs = STREAM_GRACIA_MS,
  minBps = STREAM_MIN_BPS, totalMs = STREAM_TOTAL_MS,
  contentLength = null, kill, provider = '?',
} = {}) {
  const iterador = stream[Symbol.asyncIterator]();
  return Readable.from((async function* () {
    const inicio = Date.now();
    let bytes = 0;
    for (;;) {
      let timer;
      const paso = await Promise.race([
        iterador.next(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error(
            `stream estancado de ${provider}: sin bytes por ${Math.round(idleMs / 1000)}s`,
          )), idleMs);
          timer.unref?.();
        }),
      ]).finally(() => clearTimeout(timer));
      if (paso.done) break;
      const chunk = Buffer.from(paso.value);
      bytes += chunk.length;
      const transcurrido = Date.now() - inicio;
      if (transcurrido > totalMs) {
        kill?.();
        throw new Error(`stream estancado de ${provider}: superó ${Math.round(totalMs / 1000)}s descargando`);
      }
      const porTerminar = contentLength && bytes >= contentLength * 0.9;
      if (!porTerminar && transcurrido > graciaMs
        && bytes / (transcurrido / 1000) < minBps) {
        kill?.();
        throw new Error(`stream estancado de ${provider}: demasiado lento (${Math.round(bytes / transcurrido)} KB/s)`);
      }
      yield chunk;
    }
  })());
}

/**
 * Valida una Response de media: status, content-length ≤ límite y
 * magic del primer chunk. Devuelve { stream (Node), firstChunk,
 * contentLength, ext, contentType, provider, title, kill } o lanza.
 * El stream ya incluye el prefijo validado.
 */
export async function validarRespuestaMedia(res, {
  type = 'audio', maxBytes = 0, provider = '?', title = '',
  signal, controller, primerByteMs = PRIMER_BYTE_MS,
} = {}) {
  if (!res?.ok || !res.body) {
    cancelarBody(res);
    throw new Error(`HTTP ${res?.status || 'sin respuesta'}`);
  }
  const contentLength = Number(res.headers.get('content-length')) || null;
  if (maxBytes && contentLength && contentLength > maxBytes) {
    cancelarBody(res);
    throw new Error(`content-length ${contentLength} supera el límite ${maxBytes}`);
  }
  const reader = res.body.getReader();
  const alAbortar = () => { reader.cancel().catch(() => {}); };
  if (signal?.aborted) alAbortar();
  else signal?.addEventListener('abort', alAbortar, { once: true });
  let prefijo;
  try {
    prefijo = await leerPrefijo(() => reader.read(), {
      primerByteMs,
      alTimeout: () => reader.cancel().catch(() => {}),
    });
  } catch (error) {
    signal?.removeEventListener('abort', alAbortar);
    throw error;
  }
  if (!esChunkMediaValido(prefijo, type)) {
    signal?.removeEventListener('abort', alAbortar);
    reader.cancel().catch(() => {});
    throw errorChunkInvalido(prefijo, type);
  }
  const magic = magicMedia(prefijo);
  const streamCrudo = Readable.from((async function* () {
    yield prefijo;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value?.length) yield Buffer.from(value);
      }
    } finally {
      reader.cancel().catch(() => {});
    }
  })());
  const matar = () => {
    try { controller?.abort(); } catch {}
    reader.cancel().catch(() => {});
    streamCrudo.destroy();
  };
  const stream = vigilarStream(streamCrudo, { contentLength, kill: matar, provider });
  stream.once('close', () => signal?.removeEventListener('abort', alAbortar));
  return {
    stream,
    firstChunk: prefijo,
    contentLength,
    provider,
    title,
    ext: type === 'audio' && magic.ext === 'mp4' ? 'm4a' : magic.ext,
    contentType: type === 'audio' && magic.ext === 'mp4' ? 'audio/mp4'
      : type === 'audio' && magic.ext === 'webm' ? 'audio/webm'
        : magic.contentType,
    kill: () => { matar(); stream.destroy(); },
  };
}

// Fetch de media con timeout SOLO de headers: el AbortController sigue
// vivo para poder cancelar al perdedor, pero el timer se apaga cuando
// llegan los headers para no cortar la descarga del ganador.
async function abrirMediaValidada(downloadUrl, {
  type, maxBytes, provider, title, signal, headers = {}, publico = true,
  headersMs = MEDIA_HEADERS_MS, primerByteMs = PRIMER_BYTE_MS,
} = {}) {
  if (publico) assertPublicUrl(downloadUrl);
  const controller = new AbortController();
  const alAbortar = () => controller.abort(signal?.reason);
  if (signal?.aborted) throw new Error('cancelado');
  signal?.addEventListener('abort', alAbortar, { once: true });
  let vencioHeaders = false;
  const timer = setTimeout(() => {
    vencioHeaders = true;
    controller.abort(new Error('sin headers a tiempo'));
  }, headersMs);
  timer.unref?.();
  let res;
  try {
    const opciones = {
      headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', ...headers },
      signal: controller.signal,
    };
    res = publico ? await fetchPublico(downloadUrl, opciones) : await fetch(downloadUrl, opciones);
  } catch (error) {
    signal?.removeEventListener('abort', alAbortar);
    if (vencioHeaders) throw new Error('sin headers a tiempo');
    throw error;
  } finally {
    clearTimeout(timer);
  }
  try {
    const resultado = await validarRespuestaMedia(res, {
      type, maxBytes, provider, title, signal, controller, primerByteMs,
    });
    resultado.stream.once('close', () => signal?.removeEventListener('abort', alAbortar));
    return resultado;
  } catch (error) {
    signal?.removeEventListener('abort', alAbortar);
    throw error;
  }
}

// Igual que validarRespuestaMedia pero sobre un stream Node ya abierto
// (yt-dlp / TikTok): { stream, kill, done?, contentLength?, ext? }.
async function validarStreamNode(opened, {
  type, maxBytes, provider, title = '', signal, primerByteMs,
} = {}) {
  if (maxBytes && opened.contentLength && opened.contentLength > maxBytes) {
    opened.kill();
    throw new Error(`content-length ${opened.contentLength} supera el límite ${maxBytes}`);
  }
  const iterador = opened.stream[Symbol.asyncIterator]();
  const alAbortar = () => { try { opened.kill(); } catch {} };
  if (signal?.aborted) alAbortar();
  else signal?.addEventListener('abort', alAbortar, { once: true });
  let prefijo;
  try {
    prefijo = await leerPrefijo(
      async () => {
        const paso = await iterador.next();
        return { done: Boolean(paso.done), value: paso.value };
      },
      { primerByteMs, alTimeout: alAbortar },
    );
  } catch (error) {
    signal?.removeEventListener('abort', alAbortar);
    opened.kill();
    throw error;
  }
  if (!esChunkMediaValido(prefijo, type)) {
    signal?.removeEventListener('abort', alAbortar);
    opened.kill();
    throw errorChunkInvalido(prefijo, type);
  }
  const magic = magicMedia(prefijo);
  let completo = false;
  const streamCrudo = Readable.from((async function* () {
    yield prefijo;
    try {
      for (;;) {
        const paso = await iterador.next();
        if (paso.done) break;
        if (paso.value?.length) yield Buffer.from(paso.value);
      }
      completo = true;
    } finally {
      if (!completo) { try { opened.kill(); } catch {} }
    }
  })());
  const stream = vigilarStream(streamCrudo, {
    contentLength: opened.contentLength || null,
    kill: () => { try { opened.kill(); } catch {} },
    provider,
  });
  stream.once('close', () => signal?.removeEventListener('abort', alAbortar));
  return {
    stream,
    firstChunk: prefijo,
    contentLength: opened.contentLength || null,
    provider,
    title: title || opened.title || '',
    ext: type === 'audio' && magic.ext === 'mp4' ? 'm4a' : (opened.ext || magic.ext),
    contentType: opened.contentType
      || (type === 'audio' && magic.ext === 'mp4' ? 'audio/mp4' : magic.contentType),
    kill: () => { try { opened.kill(); } catch {} stream.destroy(); },
  };
}

// ------------------------------------------------------------ la carrera

/**
 * Carrera de fuentes: todas a la vez, gana el primer resultado no nulo
 * (cada fuente ya devuelve su archivo validado), perdedores cancelados
 * vía AbortController. `expand(add)` puede sumar fuentes en caliente
 * (descubrimiento Invidious) sin frenar el arranque de las demás.
 * Devuelve { winner, failures: [{name,error,ms}], cancelled, ms }.
 */
export function raceMediaSources(fuentes, {
  deadlineMs = DEADLINE_MS, signal, expand, etiqueta = 'media', silencioso = false,
} = {}) {
  return new Promise((resolve) => {
    const inicio = Date.now();
    const fallos = [];
    const controles = new Map(); // nombre -> AbortController
    const enCurso = new Set(); // fuentes que todavía no terminaron
    let pendientes = 0;
    let expansionLista = !expand;
    let ganador = null;
    let canceladas = 0;
    let resuelto = false;

    const log = (linea) => { if (!silencioso) console.log(linea); };
    const resumenFallos = () => fallos.length
      ? fallos.map((f) => `${f.name}: ${f.error}`).join(' · ')
      : 'ninguno';

    const terminar = () => {
      if (resuelto) return;
      resuelto = true;
      clearTimeout(timerDeadline);
      signal?.removeEventListener('abort', alAbortarExterno);
      const ms = Date.now() - inicio;
      // Diagnóstico para /health: última descarga, ganador y tiempo.
      // Las carreras internas silenciosas (Invidious/proveedores) NO lo
      // pisan: antes una interna sin fallos dejaba fallos:[] segundos:0.
      if (!silencioso) globalThis.__cocardoDescargaDiag = {
        etiqueta, ganador: ganador?.provider || null,
        segundos: Math.round(ms / 100) / 10,
        fallos: fallos.map((f) => f.name),
        fallosDetalle: fallos.map((f) => `${f.name}: ${f.error}`.slice(0, 160)),
        at: new Date().toISOString(),
      };
      if (ganador) {
        log(`🏁 Descarga ${etiqueta} ganador: ${ganador.provider} en ${(ms / 1000).toFixed(1)}s`
          + ` · fallos previos: ${resumenFallos()} · canceladas: ${canceladas}`);
      } else {
        log(`❌ Descarga ${etiqueta} sin ganador en ${(ms / 1000).toFixed(1)}s · fallos: ${resumenFallos()}`);
      }
      resolve({ winner: ganador, failures: fallos, cancelled: canceladas, ms });
    };

    const abortarPerdedores = (excepto) => {
      for (const nombre of enCurso) {
        const control = controles.get(nombre);
        if (nombre !== excepto && control && !control.signal.aborted) {
          canceladas += 1;
          control.abort(new Error('otra fuente ganó'));
        }
      }
    };

    const revisarFin = () => {
      if (!ganador && pendientes === 0 && expansionLista) terminar();
    };

    const timerDeadline = setTimeout(() => {
      if (ganador || resuelto) return;
      for (const nombre of enCurso) {
        const control = controles.get(nombre);
        if (control && !control.signal.aborted) {
          fallos.push({ name: nombre, error: `deadline ${Math.round(deadlineMs / 1000)}s`, ms: Date.now() - inicio });
          control.abort(new Error('deadline global'));
        }
      }
      terminar();
    }, deadlineMs);

    const alAbortarExterno = () => {
      if (ganador || resuelto) return;
      abortarPerdedores(null);
      fallos.push({ name: 'cliente', error: 'cancelado por el cliente', ms: Date.now() - inicio });
      terminar();
    };
    if (signal?.aborted) { alAbortarExterno(); return; }
    signal?.addEventListener('abort', alAbortarExterno, { once: true });

    const agregar = (nombre, correr) => {
      if (resuelto || ganador) return;
      const control = new AbortController();
      controles.set(nombre, control);
      enCurso.add(nombre);
      pendientes += 1;
      const t0 = Date.now();
      Promise.resolve()
        .then(() => correr(control.signal))
        .then((resultado) => {
          pendientes -= 1;
          enCurso.delete(nombre);
          if (resuelto || ganador) {
            // Terminó en el mismo tick que el ganador/deadline: no filtrar.
            resultado?.kill?.();
            resultado?.stream?.destroy?.();
            return;
          }
          if (!resultado) {
            fallos.push({ name: nombre, error: 'sin resultado', ms: Date.now() - t0 });
            revisarFin();
            return;
          }
          ganador = { ...resultado, provider: resultado.provider || nombre };
          abortarPerdedores(nombre);
          terminar();
        })
        .catch((error) => {
          pendientes -= 1;
          enCurso.delete(nombre);
          if (resuelto || ganador) return;
          // Si la abortamos nosotros (deadline/cliente) no es un fallo suyo.
          if (!control.signal.aborted) {
            fallos.push({ name: nombre, error: mensajeError(error), ms: Date.now() - t0 });
          }
          revisarFin();
        });
    };

    for (const fuente of fuentes) agregar(fuente.name, fuente.run);
    if (!fuentes.length && !expand) {
      fallos.push({ name: 'carrera', error: 'sin fuentes disponibles (excluidas o en cooldown)', ms: 0 });
    }

    if (expand) {
      Promise.resolve()
        .then(() => expand(agregar))
        .catch((error) => {
          if (!resuelto && !ganador) {
            fallos.push({ name: 'descubrimiento', error: mensajeError(error), ms: Date.now() - inicio });
          }
        })
        .finally(() => {
          expansionLista = true;
          revisarFin();
        });
    }
    revisarFin();
  });
}

// ------------------------------------------------------------- Cobalt

/** Cobalt público: POST {url, downloadMode} -> {status:'tunnel', url}. */
export async function openCobaltStream(url, { type, signal, maxBytes } = {}) {
  const base = (process.env.COBALT_API_URL || 'https://api.cobalt.liubquanti.click').replace(/\/$/, '');
  const res = await fetch(`${base}/`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json', accept: 'application/json',
      'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    },
    // Cobalt v11: downloadMode válido es auto/audio/mute. Con 'video'
    // el relay respondía invalid_body en TODAS las sub-instancias y
    // IG/FB/X caían siempre (verificado 2027-01-02); auto+720 entrega.
    body: JSON.stringify({
      url,
      downloadMode: type === 'audio' ? 'audio' : 'auto',
      ...(type === 'audio' ? { audioFormat: 'mp3' } : { videoQuality: '720' }),
    }),
    signal: combinar(signal, COBALT_API_MS),
  });
  const datos = await res.json().catch(() => null);
  if (!res.ok || !datos) throw new Error(`cobalt HTTP ${res.status}${datos?.error?.code ? ` (${datos.error.code})` : ''}`);
  const downloadUrl = (datos.status === 'tunnel' || datos.status === 'redirect')
    ? datos.url
    : datos.status === 'picker' ? datos.picker?.[0]?.url : null;
  if (!downloadUrl) {
    throw new Error(`cobalt status ${datos.status || '?'}${datos.error?.code ? ` (${datos.error.code})` : ''}`);
  }
  const title = String(datos.filename || '').replace(/\.[a-z0-9]{2,5}$/i, '');
  return abrirMediaValidada(downloadUrl, {
    type, maxBytes, provider: 'cobalt', title, signal,
    // La CDN de Instagram tardó >6 s en headers (medido 2027-01-02):
    // con el tope genérico Cobalt entregaba y lo rechazábamos igual.
    headersMs: 15_000, primerByteMs: 15_000,
  });
}

// ------------------------------------------- proveedores públicos (todos)

function findDownloadUrl(node, depth = 0) {
  if (!node || depth > 5) return null;
  if (typeof node === 'string') {
    if (/^https:\/\//.test(node)
      && !/(youtube\.com\/watch|youtu\.be\/|ytimg\.com|googleusercontent)/.test(node)) {
      return node;
    }
    return null;
  }
  if (Array.isArray(node)) {
    for (const item of node) {
      const found = findDownloadUrl(item, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === 'object') {
    for (const key of DOWNLOAD_KEYS) {
      if (key in node) {
        const found = findDownloadUrl(node[key], depth + 1);
        if (found) return found;
      }
    }
    for (const value of Object.values(node)) {
      const found = findDownloadUrl(value, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function findTitle(node, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 4) return '';
  if (typeof node.title === 'string' && node.title.trim()) return node.title.trim();
  for (const value of Object.values(node)) {
    const title = findTitle(value, depth + 1);
    if (title) return title;
  }
  return '';
}

async function openSingleProviderStream(template, url, { type, signal, maxBytes } = {}) {
  const kind = type === 'audio' ? 'mp3' : 'mp4';
  const endpoint = template.replace('{type}', kind).replace('{url}', encodeURIComponent(url));
  const host = new URL(endpoint).hostname;
  const response = await fetch(endpoint, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json' },
    signal: combinar(signal, API_JSON_MS),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json().catch(() => null);
  const downloadUrl = data && findDownloadUrl(data);
  if (!downloadUrl) throw new Error('sin enlace de descarga');
  // PrinceTech entrega el MP3 pero su metadata viene mal: título jamás.
  const title = /princetechn/i.test(host) ? '' : findTitle(data);
  return abrirMediaValidada(downloadUrl, {
    type, maxBytes, provider: host, title, signal,
  });
}

/** Todos los proveedores públicos en paralelo (sin recortar la lista). */
export async function openProviderStream(url, { type, signal, maxBytes } = {}) {
  if (!config.providersEnabled || !isYouTube(url)) return null;
  const { winner } = await raceMediaSources(
    config.providerUrls.map((template) => ({
      name: new URL(template.replace('{type}', 'mp3').replace('{url}', 'x')).hostname,
      run: (s) => openSingleProviderStream(template, url, { type, signal: s, maxBytes }),
    })),
    { signal, etiqueta: `${type} proveedores`, silencioso: true },
  );
  return winner;
}

// ------------------------------------------------- ES-DEATH / AlyaCore

/** ES-DEATH.API (de Jinn): respaldo con otra IP para YouTube y más. */
export async function openEsdeathStream(url, { type, signal, maxBytes } = {}) {
  const key = process.env.ESDEATH_API_KEY;
  if (!key) throw new Error('sin ESDEATH_API_KEY');
  const base = process.env.ESDEATH_API_URL || 'http://nl-ams01.altare.global:25315';
  const res = await fetch(`${base}/api/v1/fetch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key },
    body: JSON.stringify({ url, type: type === 'audio' ? 'audio' : 'video', upload: false }),
    signal: combinar(signal, PROCESO_API_MS),
  });
  const datos = await res.json().catch(() => null);
  const downloadUrl = datos?.download_url || datos?.downloadUrl || datos?.url;
  if (!res.ok || !downloadUrl) throw new Error(`HTTP ${res.status} sin enlace`);
  return abrirMediaValidada(downloadUrl, {
    type, maxBytes, provider: 'es-death', title: datos.title || '', signal,
  });
}

async function openAlyacoreRoute(ruta, url, { type, signal, maxBytes } = {}) {
  const key = process.env.ALYACORE_API_KEY;
  if (!key) throw new Error('sin ALYACORE_API_KEY');
  const endpoint = `https://api.alyacore.xyz/dl/${ruta}?url=${encodeURIComponent(url)}&apikey=${encodeURIComponent(key)}&key=${encodeURIComponent(key)}`;
  const res = await fetch(endpoint, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json' },
    signal: combinar(signal, PROCESO_API_MS),
  });
  const datos = await res.json().catch(() => null);
  const downloadUrl = datos && findDownloadUrl(datos);
  if (!res.ok || !downloadUrl) {
    throw new Error(`HTTP ${res.status}${datos?.message ? ` ${String(datos.message).slice(0, 80)}` : ' sin enlace'}`);
  }
  return abrirMediaValidada(downloadUrl, {
    type, maxBytes, provider: `alyacore:${ruta}`, title: findTitle(datos), signal,
  });
}

/** AlyaCore: las rutas (fastytmp3/ytmp3 o ytmp4) también en paralelo. */
export async function openAlyacoreStream(url, { type, signal, maxBytes } = {}) {
  if (!process.env.ALYACORE_API_KEY || !isYouTube(url)) return null;
  const rutas = type === 'audio' ? ['fastytmp3', 'ytmp3'] : ['ytmp4'];
  const { winner } = await raceMediaSources(
    rutas.map((ruta) => ({
      name: `alyacore:${ruta}`,
      run: (s) => openAlyacoreRoute(ruta, url, { type, signal: s, maxBytes }),
    })),
    { signal, etiqueta: `${type} alyacore`, silencioso: true },
  );
  return winner;
}

// ------------------------------------------------------------ Invidious

function instanciasInvidiousConfiguradas() {
  return (process.env.INVIDIOUS_INSTANCES || 'https://yt.chocolatemoo53.com')
    .split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);
}

// Puntaje por instancia (EWMA de latencia hasta primer byte válido):
// la que viene entregando rápido arranca primera; fallos la castigan.
// Medido 2027-01-02: solo 1 instancia pública con API abierta
// (yt.chocolatemoo53.com); nerdvpn/tiekoetter devuelven 403.
const invPuntaje = new Map(); // host -> { ms, fallos }
export function registrarInvidious(host, ok, ms) {
  const e = invPuntaje.get(host) || { ms: 3000, fallos: 0 };
  if (ok) { e.ms = e.ms * 0.6 + Math.min(ms, 30_000) * 0.4; e.fallos = 0; }
  else { e.fallos += 1; e.ms = Math.min(e.ms * 1.8 + 1000, 60_000); }
  invPuntaje.set(host, e);
}
export function ordenarInvidious(bases) {
  return [...bases].sort((a, b) => {
    const pa = invPuntaje.get(new URL(a).hostname)?.ms ?? 3000;
    const pb = invPuntaje.get(new URL(b).hostname)?.ms ?? 3000;
    return pa - pb;
  });
}
export function _puntajeInvidious() { return Object.fromEntries(invPuntaje); }

// Metadata cacheada 10 min por video+instancia: reintentos y repeticiones
// no vuelven a pagar el fetch (0,4-1,5 s medidos). Las URLs de formato
// viven horas; 10 min es seguro.
const invMetaCache = new Map();
async function invMetadata(base, videoId, signal) {
  const clave = `${base}|${videoId}`;
  const hit = invMetaCache.get(clave);
  if (hit && Date.now() - hit.at < 600_000) return hit.datos;
  const res = await fetch(`${base}/api/v1/videos/${videoId}`, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json' },
    signal: combinar(signal, INVIDIOUS_META_MS),
  });
  if (!res.ok) throw new Error(`metadata HTTP ${res.status}`);
  const datos = await res.json().catch(() => null);
  if (datos) {
    if (invMetaCache.size > 100) invMetaCache.delete(invMetaCache.keys().next().value);
    invMetaCache.set(clave, { at: Date.now(), datos });
  }
  return datos;
}

// Hedge: arranca tras `ms` si la carrera sigue viva; si la señal ya
// abortó (otra variante ganó) ni siquiera dispara el fetch.
const conRetraso = (ms, fn) => async (signal) => {
  await new Promise((resolve, reject) => {
    if (signal?.aborted) { reject(new Error('cancelado')); return; }
    const timer = setTimeout(resolve, ms);
    timer.unref?.();
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new Error('cancelado')); }, { once: true });
  });
  return fn(signal);
};

let invDescubiertasCache = { at: 0, lista: [] };
async function instanciasInvidiousDescubiertas(signal) {
  // Antes se pedía la lista en CADA descarga: un fetch extra y decenas
  // de instancias lanzadas por /play. TTL 10 min y tope de 6 extras.
  if (Date.now() - invDescubiertasCache.at < 600_000 && invDescubiertasCache.lista.length) {
    return invDescubiertasCache.lista;
  }
  const lista = await fetch('https://api.invidious.io/instances.json?sort_by=type,users', {
    signal: combinar(signal, 10_000),
  }).then((r) => r.json()).catch(() => []);
  const vivas = (Array.isArray(lista) ? lista : [])
    .filter(([, d]) => d?.api && d?.type === 'https' && d?.uri)
    .map(([, d]) => d.uri.replace(/\/$/, ''))
    .slice(0, 6);
  if (vivas.length) invDescubiertasCache = { at: Date.now(), lista: vivas };
  return vivas;
}

async function openInvidiousInstanceStream(base, url, { type, signal, maxBytes } = {}) {
  let videoId = '';
  try {
    const u = new URL(url);
    videoId = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop() || '';
  } catch { throw new Error('URL inválida'); }
  if (!/^[\w-]{6,20}$/.test(videoId)) throw new Error('sin videoId');
  const host = new URL(base).hostname;
  const urlProxy = (itag) => `${base}/latest_version?id=${videoId}&itag=${itag}&local=true`;
  const t0 = Date.now();
  try {
    let winner = null;
    let failures = [];
    if (type === 'audio') {
      // Atajo sin metadata: itag 140 (m4a 128k) existe en casi todo
      // video musical y el proxy lo entrega sin pedir /api/v1/videos
      // (0,4-1,5 s en serie ahorrados, medido 2027-01-02: proxy solo
      // 1,9 s total vs metadata+proxy 2,3-3,8 s). La ruta con metadata
      // entra en hedge a los 700 ms por si no hay 140 o el proxy cae.
      ({ winner, failures } = await raceMediaSources([
        {
          name: `invidious-proxy:${host}`,
          run: (s2) => abrirMediaValidada(urlProxy(140), {
            type, maxBytes, provider: `invidious-proxy:${host}`, title: '', signal: s2,
          }),
        },
        {
          name: `invidious-meta:${host}`,
          run: conRetraso(700, (s2) => invidiousConMetadata(base, videoId, { type, signal: s2, maxBytes })),
        },
      ], { signal, etiqueta: 'audio invidious', silencioso: true }));
    } else {
      winner = await invidiousConMetadata(base, videoId, { type, signal, maxBytes });
    }
    if (!winner) {
      throw new Error(failures.map((f) => `${f.name}: ${f.error}`).join(' · ') || 'sin media');
    }
    registrarInvidious(host, true, Date.now() - t0);
    return winner;
  } catch (error) {
    if (!signal?.aborted) registrarInvidious(host, false, Date.now() - t0);
    throw error;
  }
}

async function invidiousConMetadata(base, videoId, { type, signal, maxBytes } = {}) {
  const datos = await invMetadata(base, videoId, signal);
  let elegido = null;
  let pistaAudio = null;
  if (type === 'audio') {
    const candidatos = (datos?.adaptiveFormats || [])
      .filter((f) => f.url && /^audio\//.test(f.type || ''));
    candidatos.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
    elegido = candidatos.find((f) => String(f.itag) === '140')
      || candidatos.find((f) => /mp4/.test(f.type || ''))
      || candidatos[0];
  } else {
    const progresivos = (datos?.formatStreams || [])
      .filter((f) => f.url && /mp4/.test(f.type || ''))
      .sort((a, b) => (parseInt(b.resolution) || 0) - (parseInt(a.resolution) || 0));
    elegido = progresivos.find((f) => (parseInt(f.resolution) || 0) <= 720)
      || progresivos[0]
      || null;
    if (!elegido) {
      const videos = (datos?.adaptiveFormats || [])
        .filter((f) => f.url && /^video\/mp4/.test(f.type || '')
          && /avc1/.test(f.type || '')
          && (parseInt(f.resolution) || 0) <= 480)
        .sort((a, b) => (parseInt(b.resolution) || 0) - (parseInt(a.resolution) || 0));
      elegido = videos[0] || null;
      const audios = (datos?.adaptiveFormats || [])
        .filter((f) => f.url && /^audio\/mp4/.test(f.type || ''));
      pistaAudio = audios.find((f) => String(f.itag) === '140') || audios[0] || null;
      if (!pistaAudio) elegido = null;
    }
  }
  if (!elegido?.url) throw new Error('sin formato usable');
  const host = new URL(base).hostname;
  const urlProxy = (itag) => `${base}/latest_version?id=${videoId}&itag=${itag}&local=true`;
  // Proxy primero, directo en hedge a 1,2 s: directo a googlevideo
  // desde datacenter cuelga/403 (medido: timeout 15 s) y si ganaba el
  // primer byte podía estancarse; el proxy entrega completo en ~2 s.
  const variantes = pistaAudio
    ? [
      ...(elegido.itag && pistaAudio.itag ? [{
        name: `invidious-proxy:${host}`, retraso: 0,
        video: urlProxy(elegido.itag), audio: urlProxy(pistaAudio.itag),
      }] : []),
      { name: `invidious:${host}`, retraso: 1200, video: elegido.url, audio: pistaAudio.url },
    ]
    : [
      ...(elegido.itag ? [{ name: `invidious-proxy:${host}`, retraso: 0, url: urlProxy(elegido.itag) }] : []),
      { name: `invidious:${host}`, retraso: elegido.itag ? 1200 : 0, url: elegido.url },
    ];
  const { winner, failures } = await raceMediaSources(
    variantes.map((v) => ({
      name: v.name,
      run: conRetraso(v.retraso, (s2) => (v.video
        ? abrirMergeInvidious(v, { maxBytes, title: datos.title || '', signal: s2 })
        : abrirMediaValidada(v.url, {
          type, maxBytes, provider: v.name, title: datos.title || '', signal: s2,
        }))),
    })),
    { signal, etiqueta: `${type} invidious`, silencioso: true },
  );
  if (!winner) {
    throw new Error(failures.map((f) => `${f.name}: ${f.error}`).join(' · ') || 'sin media');
  }
  return winner;
}

// Une pista de video + pista de audio de Invidious con ffmpeg en
// streaming: remux copy a MP4 fragmentado (sin recodificar, CPU mínima
// para Cloady 0.5 vCPU). Validado igual que el resto de fuentes.
async function abrirMergeInvidious({ name, video, audio }, { maxBytes, title, signal }) {
  assertPublicUrl(video);
  assertPublicUrl(audio);
  const ffmpeg = spawn(config.ffmpegPath, [
    '-hide_banner', '-loglevel', 'error',
    '-user_agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    '-i', video,
    '-user_agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    '-i', audio,
    '-map', '0:v:0', '-map', '1:a:0',
    '-c:v', 'copy', '-c:a', 'copy', '-bsf:a', 'aac_adtstoasc',
    '-movflags', 'frag_keyframe+empty_moov+default_base_moof',
    '-f', 'mp4', 'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  registrarProcesoDescarga(ffmpeg);
  ffmpeg.stderr.on('data', () => {});
  ffmpeg.stdout.on('error', () => {});
  const opened = {
    stream: ffmpeg.stdout,
    ext: 'mp4',
    contentType: 'video/mp4',
    kill: () => { try { ffmpeg.kill('SIGKILL'); } catch {} },
  };
  try {
    return await validarStreamNode(opened, {
      type: 'video', maxBytes, provider: name, title, signal,
      primerByteMs: 20_000,
    });
  } catch (error) {
    opened.kill();
    throw error;
  }
}

/** Invidious: instancias configuradas + descubiertas, todas en paralelo. */
export async function openInvidiousStream(url, { type, signal, maxBytes } = {}) {
  if (!isYouTube(url)) return null;
  const configuradas = ordenarInvidious(instanciasInvidiousConfiguradas());
  const { winner } = await raceMediaSources(
    configuradas.map((base) => ({
      name: `invidious:${new URL(base).hostname}`,
      run: (s) => openInvidiousInstanceStream(base, url, { type, signal: s, maxBytes }),
    })),
    {
      signal,
      etiqueta: `${type} invidious`,
      silencioso: true,
      expand: async (agregar) => {
        for (const base of ordenarInvidious(await instanciasInvidiousDescubiertas(signal))) {
          if (!configuradas.includes(base)) {
            agregar(`invidious:${new URL(base).hostname}`,
              (s) => openInvidiousInstanceStream(base, url, { type, signal: s, maxBytes }));
          }
        }
      },
    },
  );
  return winner;
}

// -------------------------------------------------------- scraper propio

/**
 * Scrapers propios conectados (microservicios en otros hosts, IPs distintas).
 * SCRAPER_URLS admite varias URLs separadas por coma o espacio; SCRAPER_URL
 * sigue valiendo como la primera. Los dos hosts ya desplegados van por
 * defecto para que la cadena los use sin tocar variables del host principal.
 */
export function scraperUrls() {
  const crudas = [
    ...(process.env.SCRAPER_URLS || '').split(/[\s,]+/),
    process.env.SCRAPER_URL || '',
    'https://yuta-bot-9d1c546b.reverhost.com',
    'https://cocardo-scraper.onrender.com',
    // HOKAS gratis (cupo liberado 2026-12-31): uptime 12 h renovable
    // desde el panel con verificación; si vence, la carrera lo saltea.
    'https://cocardo-scraper-2b6a55.subp.tr',
    'https://jonathan-scraper.bot-keep.xyz',
    'https://cocardo-bot.enzonic.dev',
  ];
  const vistas = new Set();
  const urls = [];
  for (const cruda of crudas) {
    const base = cruda.trim().replace(/\/$/, '');
    if (!base || vistas.has(base)) continue;
    try { new URL(base); } catch { continue; }
    vistas.add(base);
    urls.push(base);
  }
  return urls;
}

export async function openScraperStream(url, { type, signal, maxBytes, base: basePedida } = {}) {
  const base = (basePedida || scraperUrls()[0] || '').replace(/\/$/, '');
  if (!base) throw new Error('sin SCRAPER_URL');
  const headers = {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    ...(process.env.SCRAPER_KEY ? { 'x-scraper-key': process.env.SCRAPER_KEY } : {}),
  };
  const creado = await fetch(
    `${base}/job?type=${type === 'audio' ? 'audio' : 'video'}&url=${encodeURIComponent(url)}`,
    { headers, signal: combinar(signal, 15_000) },
  ).then((r) => r.json()).catch(() => null);
  if (!creado?.id) throw new Error('no creó el job');
  for (;;) {
    if (signal?.aborted) throw new Error('cancelado');
    await new Promise((resolve, reject) => {
      const alAbortar = () => { clearTimeout(timer); reject(new Error('cancelado')); };
      const timer = setTimeout(() => {
        signal?.removeEventListener('abort', alAbortar);
        resolve();
      }, 1_500);
      timer.unref?.();
      signal?.addEventListener('abort', alAbortar, { once: true });
    });
    const est = await fetch(`${base}/job/${creado.id}`, {
      headers, signal: combinar(signal, 10_000),
    }).then((r) => r.json()).catch(() => null);
    if (est?.estado === 'error') throw new Error(est.error || 'el scraper falló');
    if (est?.estado === 'listo') {
      // El scraper es propio: su URL puede ser privada, no va por fetchPublico.
      return abrirMediaValidada(`${base}/file/${creado.id}`, {
        type,
        maxBytes,
        provider: `scraper:${new URL(base).hostname}${est.source ? `:${est.source}` : ''}`,
        title: est.title || '',
        signal,
        headers,
        publico: false,
      });
    }
  }
}

// ------------------------------------------------------------- yt-dlp

async function openYtdlpStream(url, { type, signal, maxBytes } = {}) {
  let ultimoError = null;
  // Un solo yt-dlp a la vez (CPU/RAM), pero si un conjunto de clientes
  // cae rápido por anti-bot se prueba el siguiente mientras el resto
  // de las fuentes sigue corriendo en paralelo.
  for (const clients of YOUTUBE_CLIENT_SETS.slice(0, 3)) {
    if (signal?.aborted) throw new Error('cancelado');
    const opened = openStream(url, { type, clients });
    try {
      return await validarStreamNode(opened, {
        type, maxBytes, provider: 'yt-dlp', signal, primerByteMs: YTDLP_PRIMER_BYTE_MS,
      });
    } catch (error) {
      opened.kill();
      const { stderr } = await Promise.race([
        opened.done,
        new Promise((r) => setTimeout(() => r({ stderr: '' }), 3_000).unref?.()),
      ]);
      ultimoError = new Error(stderr || mensajeError(error));
      if (signal?.aborted) throw ultimoError;
      if (!/bloqueó|anti-bot|privado|iniciar sesión|sin primer byte/i.test(ultimoError.message)) break;
    }
  }
  throw ultimoError || new Error('yt-dlp no entregó');
}

async function openTiktokStream(url, { type, signal, maxBytes } = {}) {
  const opened = await openTikTokFast(url, { type, signal, bypassLimit: true });
  if (!opened) throw new Error('no es TikTok');
  return validarStreamNode(opened, {
    type, maxBytes, provider: 'tiktok-tikwm', signal, primerByteMs: 15_000,
  });
}

// ------------------------------------------- redes directas (FB/X)

// Facebook público vía embed oficial: la página del plugin trae
// sd_src/hd_src firmados sin login. Se prefiere sd (h264; hd suele
// venir AV1 y WhatsApp lo rechaza). Verificado 2027-01-02 con reel.
export async function openFacebookStream(url, { type, signal, maxBytes } = {}) {
  if (type !== 'video') throw new Error('facebook solo video');
  const embed = `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}`;
  const res = await fetch(embed, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' },
    signal: combinar(signal, 12_000),
  });
  if (!res.ok) throw new Error(`facebook embed HTTP ${res.status}`);
  const html = (await res.text()).slice(0, 3 * 1024 * 1024);
  const buscar = (clave) => {
    const m = html.match(new RegExp(`"${clave}":"([^"]+)"`));
    if (!m) return '';
    try { return JSON.parse(`"${m[1]}"`); } catch { return m[1].replace(/\\\//g, '/'); }
  };
  const media = buscar('sd_src') || buscar('hd_src') || buscar('playable_url');
  if (!media) throw new Error('facebook embed sin video (¿privado o login?)');
  return abrirMediaValidada(media, {
    type, maxBytes, provider: 'facebook-embed', title: '', signal,
    headers: { referer: 'https://www.facebook.com/' },
  });
}

// X público vía FxTwitter: devuelve variantes MP4 directas de
// video.twimg.com. Se elige la mayor ≤720p (tope WhatsApp/RAM).
export async function openXStream(url, { type, signal, maxBytes } = {}) {
  if (type !== 'video') throw new Error('x solo video');
  const id = String(url).match(/status\/(\d+)/)?.[1];
  if (!id) throw new Error('x sin id de post');
  const res = await fetch(`https://api.fxtwitter.com/status/${id}`, {
    headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36', accept: 'application/json' },
    signal: combinar(signal, 12_000),
  });
  const datos = await res.json().catch(() => null);
  if (!res.ok || !datos?.tweet) throw new Error(`fxtwitter HTTP ${res.status}`);
  const videos = (datos.tweet.media?.all || []).filter((m) => m.type === 'video' || m.type === 'gif');
  const variantes = videos.flatMap((v) => (v.formats || [])
    .filter((f) => f.container === 'mp4' && f.url)
    .map((f) => ({ url: f.url, bitrate: f.bitrate || 0 })));
  if (!variantes.length && videos[0]?.url) variantes.push({ url: videos[0].url, bitrate: 0 });
  if (!variantes.length) throw new Error('x sin video en el post');
  variantes.sort((a, b) => a.bitrate - b.bitrate);
  const elegida = variantes.filter((v) => v.bitrate <= 2_500_000).pop() || variantes[0];
  return abrirMediaValidada(elegida.url, {
    type, maxBytes, provider: 'x-fxtwitter',
    title: String(datos.tweet.text || '').slice(0, 120), signal,
  });
}

const esFacebook = (url) => /(^|\.)(facebook\.com|fb\.watch)$/.test(safeHost(url));
const esX = (url) => /(^|\.)(x\.com|twitter\.com)$/.test(safeHost(url));
function safeHost(url) { try { return new URL(url).hostname; } catch { return ''; } }

// ------------------------------------------------------ cadena completa

/**
 * La cadena /play en paralelo: TODAS las fuentes a la vez.
 * Devuelve { winner, failures, cancelled, ms } de raceMediaSources;
 * winner.stream ya viene validado (magic + content-length).
 */
export function openParallelStream(url, { type = 'audio', signal, maxBytes, deadlineMs, excluir = new Set() } = {}) {
  const limite = maxBytes || (type === 'audio' ? 20 * 1024 * 1024 : config.maxDownloadMb * 1024 * 1024);
  const opts = { type, maxBytes: limite };
  const youtube = isYouTube(url);
  const fuentes = [];

  if (process.env.COBALT !== '0') {
    fuentes.push({ name: 'cobalt', run: (s) => openCobaltStream(url, { ...opts, signal: s }) });
  }
  if (youtube && config.providersEnabled) {
    // TODOS los proveedores configurados, sin recorte.
    for (const template of config.providerUrls) {
      const host = new URL(template.replace('{type}', 'mp3').replace('{url}', 'x')).hostname;
      fuentes.push({
        name: host,
        run: (s) => openSingleProviderStream(template, url, { ...opts, signal: s }),
      });
    }
  }
  const invidiousConfiguradas = youtube ? ordenarInvidious(instanciasInvidiousConfiguradas()) : [];
  for (const base of invidiousConfiguradas) {
    fuentes.push({
      name: `invidious:${new URL(base).hostname}`,
      run: (s) => openInvidiousInstanceStream(base, url, { ...opts, signal: s }),
    });
  }
  if (youtube && process.env.ALYACORE_API_KEY) {
    for (const ruta of (type === 'audio' ? ['fastytmp3', 'ytmp3'] : ['ytmp4'])) {
      fuentes.push({
        name: `alyacore:${ruta}`,
        run: (s) => openAlyacoreRoute(ruta, url, { ...opts, signal: s }),
      });
    }
  }
  if (process.env.ESDEATH_API_KEY) {
    fuentes.push({ name: 'es-death', run: (s) => openEsdeathStream(url, { ...opts, signal: s }) });
  }
  // Todos los scrapers propios conectados corren a la vez: el primero que
  // entrega un archivo válido gana y los demás se cancelan.
  for (const base of scraperUrls()) {
    fuentes.push({
      name: `scraper:${new URL(base).hostname}`,
      run: (s) => openScraperStream(url, { ...opts, signal: s, base }),
    });
  }
  if (esTikTok(url)) {
    fuentes.push({ name: 'tiktok-tikwm', run: (s) => openTiktokStream(url, { ...opts, signal: s }) });
  }
  if (type === 'video' && esFacebook(url)) {
    fuentes.push({ name: 'facebook-embed', run: (s) => openFacebookStream(url, { ...opts, signal: s }) });
  }
  if (type === 'video' && esX(url)) {
    fuentes.push({ name: 'x-fxtwitter', run: (s) => openXStream(url, { ...opts, signal: s }) });
  }
  fuentes.push({ name: 'yt-dlp', run: (s) => openYtdlpStream(url, { ...opts, signal: s }) });

  // Fuera las excluidas (reintento tras estancamiento) y las que están
  // en cooldown del circuit breaker. Cada resultado alimenta el breaker.
  // Nombre base de una fuente: invidious-proxy:host e invidious:host
  // son la misma; scraper:host:source es scraper:host. Antes se
  // comparaba el último segmento y excluir scraper:host:invidious
  // podía tumbar fuentes ajenas.
  const baseDe = (n) => {
    const p = String(n).split(':');
    if (p[0] === 'invidious' || p[0] === 'invidious-proxy' || p[0] === 'invidious-meta') return `invidious:${p[1] || ''}`;
    if (p[0] === 'scraper') return `scraper:${p[1] || ''}`;
    return String(n);
  };
  const basesExcluidas = new Set([...excluir].map(baseDe));
  const noExcluidas = fuentes.filter((f) => !basesExcluidas.has(baseDe(f.name)));
  // El circuit breaker nunca deja la carrera vacía: si TODAS están en
  // cooldown (2 fallos previos por red), se corre igual en half-open.
  // Antes: utiles=[] -> error instantáneo con fallos:[] segundos:0.
  // Breaker por red destino: que Cobalt falle en YouTube no lo deja
  // fuera para Instagram (antes el cooldown era global por fuente).
  const red = safeHost(url).replace(/^www\./, '') || 'media';
  const claveCb = (n) => `${red}|${n}`;
  const sinCooldown = noExcluidas.filter((f) => !fuenteEnCooldown(claveCb(f.name)));
  const utiles = (sinCooldown.length ? sinCooldown : noExcluidas)
    .map((f) => ({
      name: f.name,
      run: async (s2) => {
        try {
          const r = await f.run(s2);
          if (r) registrarResultadoFuente(claveCb(f.name), true);
          else registrarResultadoFuente(claveCb(f.name), false);
          return r;
        } catch (error) {
          if (!s2.aborted) registrarResultadoFuente(claveCb(f.name), false);
          throw error;
        }
      },
    }));

  return raceMediaSources(utiles, {
    signal,
    deadlineMs: deadlineMs || Number(process.env.PLAY_DEADLINE_MS) || DEADLINE_MS,
    etiqueta: type,
    // Invidious dinámico: se suma en caliente, sin frenar el arranque.
    expand: youtube ? async (agregar) => {
      for (const base of ordenarInvidious(await instanciasInvidiousDescubiertas(signal))) {
        if (!invidiousConfiguradas.includes(base)) {
          agregar(`invidious:${new URL(base).hostname}`,
            (s) => openInvidiousInstanceStream(base, url, { ...opts, signal: s }));
        }
      }
    } : undefined,
  });
}

/**
 * Descarga completa a buffer con reintento: si el ganador se estanca
 * o cae a mitad de camino, se repite la carrera excluyendo esa fuente.
 * Para audio (≤20 MB) esto es mucho más confiable que streamear a
 * ciegas: el error llega antes de responder y se puede reintentar.
 * Devuelve { buffer, winner, intentos } o { buffer: null, failures }.
 */
export async function descargarBufferConReintento(url, {
  type = 'audio', signal, maxBytes, intentos = 2, deadlineMs, excluir: excluirInicial,
} = {}) {
  const excluir = new Set(excluirInicial || []);
  let ultimoFallo = null;
  for (let intento = 1; intento <= intentos; intento += 1) {
    const { winner, failures } = await openParallelStream(url, {
      type, signal, maxBytes, deadlineMs, excluir,
    });
    if (!winner) return { buffer: null, winner: null, failures, intentos: intento };
    const alAbortarBuffer = () => { try { winner.kill?.(); } catch {} try { winner.stream.destroy?.(); } catch {} };
    if (signal?.aborted) alAbortarBuffer();
    else signal?.addEventListener('abort', alAbortarBuffer, { once: true });
    try {
      const partes = [];
      let total = 0;
      for await (const chunk of winner.stream) {
        if (signal?.aborted) throw new Error('cancelado');
        total += chunk.length;
        if (maxBytes && total > maxBytes) {
          winner.kill?.();
          throw new Error(`supera el límite de ${Math.round(maxBytes / 1024 / 1024)} MB`);
        }
        partes.push(chunk);
      }
      if (total < 10_000) throw new Error('archivo demasiado chico, probablemente incompleto');
      if (winner.contentLength && total < winner.contentLength * 0.98) {
        throw new Error(`descarga incompleta: ${total}/${winner.contentLength} bytes`);
      }
      const buffer = Buffer.concat(partes, total);
      if (!esChunkMediaValido(buffer, type)) throw errorChunkInvalido(buffer, type);
      globalThis.__cocardoDescargaDiag = {
        ...(globalThis.__cocardoDescargaDiag || {}),
        etiqueta: type, ganador: winner.provider, intentos: intento,
        bytes: total, at: new Date().toISOString(),
      };
      return { buffer, winner, failures, intentos: intento };
    } catch (error) {
      signal?.removeEventListener('abort', alAbortarBuffer);
      winner.kill?.();
      ultimoFallo = error;
      if (signal?.aborted || /supera el límite/.test(error.message)) throw error;
      // Excluir la fuente que se estancó (nombre base sin sufijo :source).
      const base = String(winner.provider || '').split(':').slice(0, 2).join(':');
      excluir.add(winner.provider);
      if (base) excluir.add(base);
      console.log(`↻ Descarga ${type}: ${winner.provider} falló a mitad (${mensajeError(error)}), reintento ${intento + 1} sin esa fuente`);
    }
  }
  return { buffer: null, winner: null, failures: [{ name: 'reintentos', error: mensajeError(ultimoFallo) }], intentos };
}
