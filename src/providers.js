// Proveedores públicos de descarga (los que usan muchos bots) como
// respaldo cuando yt-dlp no puede desde la IP de Render, típicamente
// el bloqueo anti-bot de YouTube. Se prueban en orden hasta que uno
// entregue un enlace de descarga; el archivo se sigue transmitiendo
// en stream, sin guardarlo en disco.
//
// Son servicios de terceros: pueden caerse o cambiar sin aviso, por
// eso son respaldo y no el método principal. Se pueden desactivar
// con PROVIDERS=0 o reemplazar con PROVIDER_URLS (separadas por coma,
// usando {url} y {type} como marcadores).

import { config } from './config.js';

const DOWNLOAD_KEYS = [
  'dl', 'download', 'downloadUrl', 'download_url', 'url', 'link',
  'audio', 'mp3', 'video', 'mp4', 'result', 'data',
];

function isYouTube(url) {
  try {
    const host = new URL(url).hostname.replace(/^www\.|^m\./, '');
    return host === 'youtube.com' || host === 'youtu.be' || host === 'music.youtube.com';
  } catch {
    return false;
  }
}

// Busca en el JSON del proveedor un enlace https que parezca la descarga
// (y no la página del video ni una miniatura).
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

// Devuelve { stream (web ReadableStream), title, provider } o null.
export async function openProviderStream(url, { type }) {
  if (!config.providersEnabled || !isYouTube(url)) return null;
  const kind = type === 'audio' ? 'mp3' : 'mp4';

  for (const template of config.providerUrls) {
    const endpoint = template
      .replace('{type}', kind)
      .replace('{url}', encodeURIComponent(url));
    try {
      const response = await fetch(endpoint, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)', accept: 'application/json' },
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) {
        console.log(`⬇️ Proveedor ${new URL(endpoint).hostname}: HTTP ${response.status}`);
        continue;
      }
      const data = await response.json().catch(() => null);
      const downloadUrl = data && findDownloadUrl(data);
      if (!downloadUrl) {
        console.log(`⬇️ Proveedor ${new URL(endpoint).hostname}: sin enlace en la respuesta`);
        continue;
      }

      const media = await fetch(downloadUrl, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
        signal: AbortSignal.timeout(config.streamTimeoutMs),
      });
      const contentType = media.headers.get('content-type') || '';
      if (!media.ok || !media.body || /text\/html|application\/json/.test(contentType)) {
        continue;
      }
      console.log(`⬇️ Descarga vía proveedor de respaldo: ${new URL(endpoint).hostname}`);
      return {
        stream: media.body,
        title: findTitle(data),
        contentLength: media.headers.get('content-length'),
        provider: new URL(endpoint).hostname,
      };
    } catch (error) {
      // Proveedor caído o lento: probar el siguiente.
      console.log(`⬇️ Proveedor ${new URL(endpoint).hostname}: ${error.message}`);
    }
  }
  return null;
}
