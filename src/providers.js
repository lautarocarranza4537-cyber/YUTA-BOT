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
import { assertPublicUrl, fetchPublico } from './downloader.js';

const DOWNLOAD_KEYS = [
  'dl', 'download', 'downloadUrl', 'download_url', 'url', 'link',
  'audio', 'mp3', 'video', 'mp4', 'result', 'data',
];

const combinar = (signal, ms) => signal
  ? AbortSignal.any([signal, AbortSignal.timeout(ms)])
  : AbortSignal.timeout(ms);
const cancelarBody = (res) => { try { res?.body?.cancel().catch(() => {}); } catch {} };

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
// Todos los proveedores se prueban EN PARALELO y gana el primero que
// responda con un enlace válido: mucho más rápido que en cadena.
export async function openProviderStream(url, { type, signal: externo } = {}) {
  if (!config.providersEnabled || !isYouTube(url)) return null;
  const kind = type === 'audio' ? 'mp3' : 'mp4';

  const intentar = async (template, signal) => {
    const endpoint = template
      .replace('{type}', kind)
      .replace('{url}', encodeURIComponent(url));
    const host = new URL(endpoint).hostname;
    const response = await fetch(endpoint, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)', accept: 'application/json' },
      signal: combinar(AbortSignal.any([signal, ...(externo ? [externo] : [])]), 12_000),
    });
    if (!response.ok) throw new Error(`${host}: HTTP ${response.status}`);
    const data = await response.json().catch(() => null);
    const downloadUrl = data && findDownloadUrl(data);
    if (!downloadUrl) throw new Error(`${host}: sin enlace`);
    // Un proveedor comprometido no debe poder apuntar a la red interna.
    assertPublicUrl(downloadUrl);
    const media = await fetchPublico(downloadUrl, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
      signal: combinar(AbortSignal.any([signal, ...(externo ? [externo] : [])]), config.streamTimeoutMs),
    });
    if (signal.aborted) { // otro proveedor ya ganó
      media.body?.cancel().catch(() => {});
      throw new Error(`${host}: cancelado`);
    }
    const contentType = media.headers.get('content-type') || '';
    if (!media.ok || !media.body || /text\/html|application\/json/.test(contentType)) {
      cancelarBody(media);
      throw new Error(`${host}: media inválida`);
    }
    // Algunos proveedores devuelven HTML con content-type de media:
    // se lee el primer chunk y se descarta si huele a página/error.
    const reader = media.body.getReader();
    const primero = await Promise.race([
      reader.read().catch(() => ({ done: true })),
      new Promise((r) => setTimeout(() => r({ done: true, timeout: true }), 15_000).unref?.()),
    ]);
    if (primero.timeout) { reader.cancel().catch(() => {}); throw new Error(`${host}: sin primer byte`); }
    const head = primero.value
      ? Buffer.from(primero.value.subarray(0, 64)).toString('utf8').trimStart() : '';
    if (!primero.value || head.startsWith('<') || head.startsWith('{')) {
      reader.cancel().catch(() => {});
      throw new Error(`${host}: devolvió HTML en vez de media`);
    }
    const streamVerificado = new ReadableStream({
      start(controller) { controller.enqueue(primero.value); },
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel() { return reader.cancel().catch(() => {}); },
    });
    console.log(`⬇️ Descarga vía proveedor de respaldo: ${host}`);
    return {
      stream: streamVerificado,
      title: findTitle(data),
      contentLength: media.headers.get('content-length'),
      provider: host,
    };
  };

  for (let intento = 0; intento < 1; intento++) {
    // Un AbortController por proveedor: al ganar uno se cancelan solo
    // los perdedores (con uno compartido, abortar mataba también al
    // ganador y por eso antes no se pasaba la señal a la descarga).
    const urls = config.providerUrls.slice(0, 6); // menos sockets/TLS en Render free
    const controles = urls.map(() => new AbortController());
    const terminados = [];
    try {
      const ganador = await Promise.any(
        urls.map((t, i) => intentar(t, controles[i].signal)
          .then((r) => { const v = { ...r, indice: i }; terminados.push(v); return v; })),
      );
      controles.forEach((c, i) => { if (i !== ganador.indice) c.abort(); });
      // Un perdedor que terminó en el mismo tick no debe filtrar su stream.
      setTimeout(() => {
        for (const r of terminados) if (r !== ganador) r.stream?.cancel?.().catch(() => {});
      }, 50).unref?.();
      return ganador;
    } catch {
      controles.forEach((c) => c.abort());
      console.log('⬇️ Proveedores sin respuesta.');
    }
  }
  return null;
}

/** ES-DEATH.API (de Jinn): respaldo con otra IP para YouTube y más. */
export async function openEsdeathStream(url, { type, signal } = {}) {
  const key = process.env.ESDEATH_API_KEY;
  if (!key) return null;
  const base = process.env.ESDEATH_API_URL || 'http://nl-ams01.altare.global:25315';
  const res = await fetch(`${base}/api/v1/fetch`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key },
    body: JSON.stringify({ url, type: type === 'audio' ? 'audio' : 'video', upload: false }),
    signal: combinar(signal, 60_000),
  });
  const datos = await res.json().catch(() => null);
  const downloadUrl = datos?.download_url || datos?.downloadUrl || datos?.url;
  if (!res.ok || !downloadUrl) return null;
  assertPublicUrl(downloadUrl);
  const media = await fetchPublico(downloadUrl, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
    signal: combinar(signal, config.streamTimeoutMs),
  });
  if (!media.ok || !media.body) { cancelarBody(media); return null; }
  console.log('⬇️ Descarga vía ES-DEATH.API');
  return {
    stream: media.body,
    title: datos.title || '',
    contentLength: media.headers.get('content-length'),
    provider: 'es-death',
  };
}

/** AlyaCore: respaldo YouTube MP3/MP4 con otra IP. */
export async function openAlyacoreStream(url, { type, signal } = {}) {
  const key = process.env.ALYACORE_API_KEY;
  if (!key || !isYouTube(url)) return null;
  const rutas = type === 'audio' ? ['fastytmp3', 'ytmp3'] : ['ytmp4'];
  let datos = null; let downloadUrl = null;
  for (const ruta of rutas) {
    const endpoint = `https://api.alyacore.xyz/dl/${ruta}?url=${encodeURIComponent(url)}&apikey=${encodeURIComponent(key)}&key=${encodeURIComponent(key)}`;
    const res = await fetch(endpoint, {
      headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)', accept: 'application/json' },
      signal: combinar(signal, 60_000),
    }).catch(() => null);
    datos = res && await res.json().catch(() => null);
    console.log('[alyacore]', ruta, res?.status, datos?.status, datos?.message || '');
    downloadUrl = datos && findDownloadUrl(datos);
    if (res?.ok && downloadUrl) break;
    downloadUrl = null;
  }
  if (!downloadUrl) return null;
  assertPublicUrl(downloadUrl);
  const media = await fetchPublico(downloadUrl, {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
    signal: combinar(signal, config.streamTimeoutMs),
  });
  if (!media.ok || !media.body) { cancelarBody(media); return null; }
  console.log('⬇️ Descarga vía AlyaCore');
  return {
    stream: media.body,
    title: findTitle(datos),
    contentLength: media.headers.get('content-length'),
    provider: 'alyacore',
  };
}

/** Invidious público con API viva (verificado 2026-12-29 con
 * sgjA4O76lSc: metadata + audio googlevideo 206 ftyp). Sin key.
 * Instancias configurables con INVIDIOUS_INSTANCES (coma). */
export async function openInvidiousStream(url, { type, signal } = {}) {
  if (!isYouTube(url)) return null;
  let videoId = '';
  try {
    const u = new URL(url);
    videoId = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop() || '';
  } catch { return null; }
  if (!/^[\w-]{6,20}$/.test(videoId)) return null;
  let instancias = (process.env.INVIDIOUS_INSTANCES
    || 'https://yt.chocolatemoo53.com').split(',').map((s) => s.trim()).filter(Boolean);
  // Descubrimiento dinámico: instancias públicas con API viva.
  try {
    const lista = await fetch('https://api.invidious.io/instances.json?sort_by=type,users', { signal: combinar(signal, 10_000) })
      .then((r) => r.json()).catch(() => []);
    const vivas = (Array.isArray(lista) ? lista : [])
      .filter(([, d]) => d?.api && d?.type === 'https' && d?.uri)
      .map(([, d]) => d.uri.replace(/\/$/, ''));
    instancias = [...new Set([...instancias, ...vivas])].slice(0, 6);
  } catch {}
  for (const base of instancias) {
    try {
      const res = await fetch(`${base}/api/v1/videos/${videoId}`, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)', accept: 'application/json' },
        signal: combinar(signal, 20_000),
      });
      if (!res.ok) continue;
      const datos = await res.json().catch(() => null);
      const formatos = datos?.adaptiveFormats || [];
      const candidatos = formatos.filter((f) => f.url
        && (type === 'audio' ? /^audio\//.test(f.type || '') : /^video\//.test(f.type || '')));
      candidatos.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
      // Audio: preferir m4a (itag 140) si existe; si no, el de mayor bitrate.
      const elegido = type === 'audio'
        ? (candidatos.find((f) => String(f.itag) === '140') || candidatos[0])
        : candidatos.find((f) => /mp4/.test(f.type || '')) || candidatos[0];
      if (!elegido?.url) continue;
      assertPublicUrl(elegido.url);
      const media = await fetchPublico(elegido.url, {
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
        signal: combinar(signal, config.streamTimeoutMs),
      });
      if (!media.ok || !media.body) { cancelarBody(media); continue; }
      console.log(`⬇️ Descarga vía Invidious: ${new URL(base).hostname}`);
      return {
        stream: media.body,
        title: datos.title || '',
        contentLength: media.headers.get('content-length'),
        provider: 'invidious',
      };
    } catch { /* siguiente instancia */ }
  }
  return null;
}

/** Scraper propio (microservicio en otro host, IP distinta).
 * Activo solo si SCRAPER_URL está definida; primero en la cadena. */
export async function openScraperStream(url, { type, signal } = {}) {
  const base = (process.env.SCRAPER_URL || '').replace(/\/$/, '');
  if (!base) return null;
  const headers = {
    'user-agent': 'Mozilla/5.0 (compatible; CocardoBot/1.0)',
    ...(process.env.SCRAPER_KEY ? { 'x-scraper-key': process.env.SCRAPER_KEY } : {}),
  };
  try {
    const creado = await fetch(`${base}/job?type=${type === 'audio' ? 'audio' : 'video'}&url=${encodeURIComponent(url)}`, { headers, signal: combinar(signal, 20_000) }).then((r) => r.json()).catch(() => null);
    if (!creado?.id) return null;
    const limite = Date.now() + 240_000;
    while (Date.now() < limite && !signal?.aborted) {
      await new Promise((r) => setTimeout(r, 3000));
      if (signal?.aborted) return null;
      const est = await fetch(`${base}/job/${creado.id}`, { headers, signal: combinar(signal, 20_000) }).then((r) => r.json()).catch(() => null);
      if (est?.estado === 'error') return null;
      if (est?.estado === 'listo') {
        const res = await fetch(`${base}/file/${creado.id}`, { headers, signal: combinar(signal, config.streamTimeoutMs) }).catch(() => null);
        if (!res?.ok || !res.body) { cancelarBody(res); return null; }
        console.log(`⬇️ Descarga vía scraper propio (${est.source || '?'})`);
        return { stream: res.body, title: est.title || '', contentLength: res.headers.get('content-length'), provider: 'scraper' };
      }
    }
  } catch {}
  return null;
}
