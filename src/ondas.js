// Ondas (waveform) estilo nota de voz de WhatsApp.
//
// WhatsApp dibuja las barritas solo en audios con ptt:true y un
// waveform de 64 valores 0-100 (audioMessage.waveform). Baileys lo
// genera solo si ptt:true y no viene waveform, decodificando con
// audio-decode en memoria; acá se genera con ffmpeg (ya presente)
// decodificando a PCM mono 8 kHz: una canción de 3 min son ~2,9 MB
// de PCM, barato incluso en 0,5 vCPU. Se cachea por hash del audio
// para que la repetición desde caché no vuelva a decodificar.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { config } from './config.js';

const cacheOndas = new Map();
const MAX_CACHE = 32;

// PCM s16le mono -> { waveform: Uint8Array(64) 0-100, seconds }.
// RMS por bloque, normalizado al pico; silencio = todo ceros.
export function ondasDesdePcm(pcm, sampleRate = 8000) {
  const muestras = Math.floor(pcm.length / 2);
  if (!muestras) return null;
  const seconds = Math.max(1, Math.round(muestras / sampleRate));
  const bloques = 64;
  const porBloque = Math.max(1, Math.floor(muestras / bloques));
  const rms = new Array(bloques).fill(0);
  for (let b = 0; b < bloques; b += 1) {
    const inicio = b * porBloque;
    const fin = b === bloques - 1 ? muestras : Math.min(muestras, inicio + porBloque);
    let suma = 0;
    for (let i = inicio; i < fin; i += 1) {
      const v = pcm.readInt16LE(i * 2) / 32768;
      suma += v * v;
    }
    rms[b] = fin > inicio ? Math.sqrt(suma / (fin - inicio)) : 0;
  }
  const pico = Math.max(...rms);
  const waveform = new Uint8Array(bloques);
  if (pico > 0) {
    for (let b = 0; b < bloques; b += 1) {
      waveform[b] = Math.min(100, Math.round((rms[b] / pico) * 100));
    }
  }
  return { waveform, seconds };
}

// Genera ondas + duración real de un buffer de audio (cualquier
// formato que ffmpeg lea). Devuelve null si no se pudo: el envío
// sigue igual, Baileys genera su waveform por ptt:true como respaldo.
export function generarOndas(buffer, { timeoutMs = 30_000 } = {}) {
  if (!buffer?.length) return Promise.resolve(null);
  const clave = createHash('sha1').update(buffer).digest('hex');
  if (cacheOndas.has(clave)) return cacheOndas.get(clave);
  const promesa = new Promise((resolve) => {
    let child;
    try {
      child = spawn(config.ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0', '-vn',
        '-ac', '1', '-ar', '8000', '-f', 's16le', 'pipe:1',
      ], { stdio: ['pipe', 'pipe', 'ignore'] });
    } catch { return resolve(null); }
    const chunks = [];
    let total = 0;
    let settled = false;
    const terminar = (valor) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(valor);
    };
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL'); } catch {}
      terminar(null);
    }, timeoutMs);
    timer.unref?.();
    child.stdout.on('data', (d) => {
      total += d.length;
      // 64 MB de PCM 8 kHz = ~66 min: más que cualquier descarga.
      if (total > 64 * 1024 * 1024) {
        try { child.kill('SIGKILL'); } catch {}
        return terminar(null);
      }
      chunks.push(d);
    });
    child.on('error', () => terminar(null));
    child.on('close', (code) => {
      if (code !== 0 || !total) return terminar(null);
      try { terminar(ondasDesdePcm(Buffer.concat(chunks, total))); }
      catch { terminar(null); }
    });
    child.stdin.on('error', () => {});
    child.stdin.end(buffer);
  });
  while (cacheOndas.size >= MAX_CACHE) cacheOndas.delete(cacheOndas.keys().next().value);
  cacheOndas.set(clave, promesa);
  return promesa;
}

// Campos de nota de voz con ondas para mezclar en el envío:
// { ptt:true, waveform, seconds }. Sin ondas igual va ptt:true
// (Baileys genera el waveform al subir si falta).
export async function camposNotaVoz(buffer, segundosConocidos = 0) {
  const ondas = await generarOndas(buffer).catch(() => null);
  return {
    ptt: true,
    ...(ondas?.waveform?.length ? { waveform: ondas.waveform } : {}),
    ...((ondas?.seconds || segundosConocidos)
      ? { seconds: ondas?.seconds || Math.round(segundosConocidos) } : {}),
    _ondas: ondas,
  };
}
