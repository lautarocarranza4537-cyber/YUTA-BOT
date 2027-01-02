// Búsquedas y publicaciones de TikTok/Pinterest sin yt-dlp:
// - TikTok foto (carrusel): se lee la página y el JSON universal
//   trae imagePost.images + music.playUrl.
// - TikTok buscar: API pública de tikwm (feed/search).
// - Pinterest buscar: resource interno de la web (BaseSearchResource),
//   el mismo que usa pinterest.com; devuelve imágenes orig y videos.
import { assertPublicUrl, fetchPublico } from './downloader.js';

const UA_MOVIL = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/131 Mobile Safari/537.36';
const UA_PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';

/** Resuelve enlaces cortos de TikTok siguiendo redirects a mano. */
export async function resolverTikTok(url) {
  let actual = assertPublicUrl(url);
  for (let i = 0; i < 5; i++) {
    const res = await fetch(actual, {
      headers: { 'user-agent': UA_MOVIL },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    res.body?.cancel().catch(() => {});
    const destino = res.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(res.status) || !destino) return actual;
    actual = assertPublicUrl(new URL(destino, actual).toString());
  }
  return actual;
}

function buscarItemStruct(nodo) {
  if (!nodo || typeof nodo !== 'object') return null;
  if (nodo.imagePost || (nodo.video && nodo.author && nodo.desc !== undefined)) return nodo;
  for (const valor of Object.values(nodo)) {
    const encontrado = buscarItemStruct(valor);
    if (encontrado) return encontrado;
  }
  return null;
}

/**
 * Publicación de TikTok (foto o video) desde la página.
 * Devuelve { esFoto, imagenes[], audioUrl, titulo, autor, cover }.
 */
export async function tiktokPublicacion(urlOriginal) {
  const url = await resolverTikTok(urlOriginal);
  const res = await fetch(url, {
    headers: { 'user-agent': UA_MOVIL },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`TikTok respondió ${res.status}`);
  const html = (await res.text()).slice(0, 3 * 1024 * 1024);
  const match = html.match(
    /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application\/json">(.*?)<\/script>/s,
  );
  if (!match) throw new Error('TikTok no entregó los datos de la publicación.');
  const item = buscarItemStruct(JSON.parse(match[1])?.__DEFAULT_SCOPE__);
  if (!item) throw new Error('No se encontró la publicación de TikTok.');
  const imagenes = (item.imagePost?.images || [])
    .map((img) => img.imageURL?.urlList?.[0])
    .filter(Boolean);
  return {
    url,
    esFoto: imagenes.length > 0,
    imagenes,
    audioUrl: item.music?.playUrl || '',
    audioTitulo: item.music?.title || '',
    titulo: item.desc || item.imagePost?.title || 'TikTok',
    autor: item.author?.uniqueId || '',
    cover: item.video?.cover || item.imagePost?.cover?.imageURL?.urlList?.[0] || imagenes[0] || '',
    duracion: item.video?.duration || item.music?.duration || 0,
    vistas: item.stats?.playCount || 0,
  };
}

/** Busca videos de TikTok: tikwm y, si da límite, Bing Videos. */
export async function tiktokBuscar(query, limite = 10) {
  try {
    const url = 'https://www.tikwm.com/api/feed/search?keywords='
      + `${encodeURIComponent(query)}&count=${limite}&cursor=0&web=1&hd=1`;
    const res = await fetch(url, {
      headers: { 'user-agent': UA_PC, referer: 'https://www.tikwm.com/' },
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) {
      const json = await res.json().catch(() => null);
      const videos = (json?.data?.videos || []).slice(0, limite).map((v) => ({
        id: v.video_id || v.id || '',
        titulo: v.title || 'TikTok',
        autor: v.author?.unique_id || '',
        cover: v.cover || v.origin_cover || '',
        duracion: v.duration || 0,
        vistas: v.play_count || 0,
        url: v.author?.unique_id && (v.video_id || v.id)
          ? `https://www.tiktok.com/@${v.author.unique_id}/video/${v.video_id || v.id}` : '',
      })).filter((v) => v.url && v.cover);
      if (videos.length) return videos;
    }
  } catch { /* cae a Bing */ }
  // Fallback: Bing Videos indexa TikTok; se enriquecen las portadas
  // leyendo cada publicación (en paralelo, con tope).
  const buscarBing = async (q) => {
    const res = await fetch(
      `https://www.bing.com/videos/search?q=${encodeURIComponent(q)}&count=30`,
      { headers: { 'user-agent': UA_PC }, signal: AbortSignal.timeout(20_000) },
    ).catch(() => null);
    if (!res?.ok) return [];
    const html = (await res.text()).replace(/&amp;/g, '&').replace(/%2f/gi, '/').replace(/%3a/gi, ':');
    return html.match(/https:\/\/(?:www\.)?tiktok\.com\/@[\w.\-]+\/video\/\d+/g) || [];
  };
  // Varias consultas y puntuación por coincidencia con el nombre
  // buscado, para que "goku edit" dé edits de Goku y no cualquier cosa.
  const consultas = [
    `"${query}" tiktok`, `tiktok ${query}`, `${query} tiktok video`,
    `site:tiktok.com ${query}`,
  ];
  const encontrados = [];
  for (const q of consultas) {
    encontrados.push(...await buscarBing(q));
    if (new Set(encontrados).size >= 24) break;
  }
  const links = [...new Set(encontrados)].slice(0, 24);
  if (!links.length) throw new Error('TikTok no devolvió videos para esa búsqueda.');
  const palabras = query.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const enriquecidos = await Promise.all(links.map(async (link) => {
    const pub = await tiktokPublicacion(link).catch(() => null);
    const titulo = pub?.titulo || '';
    const texto = titulo.toLowerCase();
    const puntos = palabras.reduce((acc, w) => acc + (texto.includes(w) ? 2 : 0), 0)
      + (texto.includes(query.toLowerCase()) ? 3 : 0)
      + (texto.includes('#' + palabras.join('')) ? 3 : 0);
    return {
      id: link.split('/video/')[1] || '',
      titulo: titulo || query,
      autor: pub?.autor || link.match(/@([\w.\-]+)/)?.[1] || '',
      cover: pub?.cover || '',
      duracion: pub?.duracion || 0,
      vistas: pub?.vistas || 0,
      url: link,
      puntos,
    };
  }));
  const conPortada = enriquecidos.filter((v) => v.cover);
  const relevantes = conPortada.filter((v) => v.puntos > 0)
    .sort((a, b) => b.puntos - a.puntos || b.vistas - a.vistas);
  const resto = conPortada.filter((v) => v.puntos === 0)
    .sort((a, b) => b.vistas - a.vistas);
  return [...relevantes, ...resto].slice(0, limite);
}

async function pinterestResource(query, scope, bookmarks = ['']) {
  const data = JSON.stringify({
    options: { query, scope, bookmarks, page_size: 25 },
    context: {},
  });
  const url = 'https://www.pinterest.com/resource/BaseSearchResource/get/?source_url='
    + `${encodeURIComponent(`/search/pins/?q=${query}`)}&data=${encodeURIComponent(data)}`;
  const res = await fetch(url, {
    headers: {
      'user-agent': UA_PC,
      'x-pinterest-pws-handler': 'www/search/[scope].js',
      accept: 'application/json',
    },
    signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error(`Pinterest respondió ${res.status}`);
  const json = await res.json().catch(() => null);
  return {
    results: json?.resource_response?.data?.results || [],
    bookmark: json?.resource_response?.bookmark || null,
  };
}

// Extrae el video de un pin. Pinterest casi nunca lista MP4 directo en
// búsqueda: la mayoría trae solo HLS (V_HLSV4/V_HLSV3_MOBILE, .m3u8) y
// unos pocos V_EXP*/720p en MP4. Por eso antes *pinvideo juntaba 0-2
// videos. Ahora se devuelve también el HLS (commands.js lo pasa a MP4
// con ffmpeg) y, si existe, la URL MP4 derivada del HLS
// (.../hls/.../hash.m3u8 -> .../720p/.../hash.mp4), que a veces existe
// y ahorra la conversión; si da 403 se cae al HLS.
const pinUrlDe = (pin) => (pin?.id ? `https://www.pinterest.com/pin/${pin.id}/` : null);

function videoDePin(pin, query) {
  const lista = pin.videos?.video_list || {};
  const entradas = Object.entries(lista);
  const mp4Nativo = entradas.find(([k, v]) => k === 'V_EXP7' && /\.mp4($|\?)/.test(v.url || ''))?.[1]
    || entradas.map(([, v]) => v).find((v) => /\.mp4($|\?)/.test(v.url || ''));
  const hls = entradas.map(([, v]) => v).find((v) => /\.m3u8($|\?)/.test(v.url || ''));
  if (!mp4Nativo && !hls) return null;
  const mp4Derivado = !mp4Nativo && hls
    ? hls.url.replace('/hls/', '/720p/').replace(/\.m3u8($|\?)/, '.mp4$1')
    : null;
  return {
    tipo: 'video',
    mediaUrl: mp4Nativo?.url || hls.url,
    mp4Url: mp4Nativo?.url || mp4Derivado,
    hlsUrl: hls?.url || null,
    duracionSeg: Math.round(((mp4Nativo || hls)?.duration || 0) / 1000),
    cover: pin.images?.['474x']?.url || pin.images?.orig?.url || '',
    titulo: pin.grid_title || pin.title || query,
    pinUrl: pinUrlDe(pin),
  };
}

/**
 * Busca en Pinterest: 10 imágenes (scope pins) y, si hay, videos.
 * Devuelve [{ tipo:'imagen'|'video', mediaUrl, cover, titulo }]
 */
export async function pinterestBuscar(query, limite = 10) {
  const [pinsRes, videosRes] = await Promise.all([
    pinterestResource(query, 'pins').catch(() => ({ results: [] })),
    pinterestResource(query, 'videos').catch(() => ({ results: [] })),
  ]);
  const pins = pinsRes.results;
  const videos = videosRes.results;
  const resultados = [];
  for (const pin of pins) {
    const orig = pin.images?.orig?.url || pin.images?.['736x']?.url;
    if (!orig) continue;
    resultados.push({
      tipo: 'imagen',
      mediaUrl: orig,
      cover: pin.images?.['474x']?.url || orig,
      titulo: pin.grid_title || pin.title || pin.description?.trim() || query,
      pinUrl: pinUrlDe(pin),
    });
    if (resultados.length >= limite) break;
  }
  for (const pin of videos) {
    const video = videoDePin(pin, query);
    if (!video) continue;
    resultados.push(video);
    if (resultados.length >= limite + 5) break;
  }
  if (!resultados.length) throw new Error('Pinterest no devolvió resultados para eso.');
  return resultados;
}

/**
 * Solo videos de Pinterest, con paginación por bookmark (hasta 3
 * páginas): devuelve hasta `limite` candidatos descargables (MP4
 * nativo/derivado o HLS para convertir). Pensado para *pinvideo, que
 * prueba candidatos hasta juntar 4 que sí bajen. Se prefieren los de
 * hasta 90 s (los largos tardan y pesan); dentro de cada grupo se
 * mantiene el orden de relevancia de Pinterest.
 */
export async function pinterestBuscarVideos(query, limite = 12) {
  const vistos = new Set();
  const candidatos = [];
  let bookmarks = [''];
  for (let pagina = 0; pagina < 3 && candidatos.length < limite; pagina++) {
    const { results, bookmark } = await pinterestResource(query, 'videos', bookmarks)
      .catch(() => ({ results: [], bookmark: null }));
    for (const pin of results) {
      if (pin.id && vistos.has(pin.id)) continue;
      if (pin.id) vistos.add(pin.id);
      const video = videoDePin(pin, query);
      if (video) candidatos.push(video);
    }
    if (!bookmark) break;
    bookmarks = [bookmark];
  }
  if (!candidatos.length) throw new Error('Pinterest no devolvió videos para eso.');
  const cortos = candidatos.filter((v) => !v.duracionSeg || v.duracionSeg <= 90);
  const largos = candidatos.filter((v) => v.duracionSeg > 90);
  return [...cortos, ...largos].slice(0, limite);
}

/** Un pin por enlace: PinResource (imagen orig/video), no og:image. */
export async function pinterestPin(urlOriginal) {
  let url = assertPublicUrl(urlOriginal);
  for (let i = 0; i < 5; i++) {
    const idPin = url.match(/\/pin\/(?:[^/]*--)?(\d{6,})/)?.[1];
    if (idPin) {
      const data = JSON.stringify({ options: { id: idPin, field_set_key: 'detailed' }, context: {} });
      const api = 'https://www.pinterest.com/resource/PinResource/get/?source_url='
        + `${encodeURIComponent(`/pin/${idPin}/`)}&data=${encodeURIComponent(data)}`;
      const res = await fetch(api, {
        headers: { 'user-agent': UA_PC, 'x-pinterest-pws-handler': 'www/pin/[id].js', accept: 'application/json' },
        signal: AbortSignal.timeout(25_000),
      });
      if (res.ok) {
        const json = await res.json().catch(() => null);
        const pin = json?.resource_response?.data;
        const titulo = pin?.grid_title || pin?.title || 'Pinterest';
        const video = pin ? videoDePin(pin, titulo) : null;
        if (video) return { ...video, cover: pin.images?.orig?.url || video.cover, titulo, url, pinUrl: pinUrlDe(pin) || url };
        const orig = pin?.images?.orig?.url || pin?.images?.['736x']?.url;
        if (orig) return { tipo: 'imagen', mediaUrl: orig, cover: orig, titulo, url, pinUrl: pinUrlDe(pin) || url };
      }
      throw new Error('Pinterest no entregó ese pin (puede ser privado o borrado).');
    }
    const res = await fetch(url, {
      headers: { 'user-agent': UA_PC },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    const destino = res.headers.get('location');
    res.body?.cancel().catch(() => {});
    if (![301, 302, 303, 307, 308].includes(res.status) || !destino) {
      throw new Error('Ese enlace no parece un pin de Pinterest.');
    }
    url = assertPublicUrl(new URL(destino, url).toString());
  }
  throw new Error('Demasiados redirects en ese enlace de Pinterest.');
}

/** Descarga un archivo público con tope de tamaño (para enviarlo).
 *  Las CDN de TikTok/IG/Pinterest a veces devuelven una página HTML
 *  de login/bloqueo con HTTP 200 según el UA/IP del momento: se
 *  detecta por content-type + magic de texto y se reintenta con otro
 *  UA antes de fallarle al usuario. */
export async function descargarArchivo(url, maxBytes = 30 * 1024 * 1024, signal) {
  const agentes = [
    UA_MOVIL,
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  ];
  let ultimoError = null;
  for (const ua of agentes) {
    try {
      const res = await fetchPublico(url, {
        headers: { 'user-agent': ua, referer: 'https://www.tiktok.com/' },
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(60_000)]) : AbortSignal.timeout(60_000),
      });
      if (!res.ok || !res.body) throw new Error(`No se pudo descargar (${res.status}).`);
      const chunks = [];
      let total = 0;
      for await (const chunk of res.body) {
        total += chunk.length;
        if (total > maxBytes) throw new Error('El archivo es demasiado grande para WhatsApp.');
        chunks.push(Buffer.from(chunk));
      }
      const buffer = Buffer.concat(chunks, total);
      const tipo = res.headers.get('content-type') || '';
      const inicio = buffer.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
      const esPagina = /text\/html/.test(tipo)
        || inicio.startsWith('<!doctype') || inicio.startsWith('<html');
      if (esPagina) throw new Error('La plataforma devolvió una página en vez del archivo.');
      const disposicion = res.headers.get('content-disposition') || '';
      const nombre = disposicion.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)/i)?.[1];
      return {
        buffer,
        contentType: tipo,
        nombre: nombre ? decodeURIComponent(nombre) : '',
      };
    } catch (error) {
      if (signal?.aborted) throw error;
      ultimoError = error;
      if (/demasiado grande/.test(error.message)) throw error;
    }
  }
  throw ultimoError || new Error('No se pudo descargar el archivo.');
}

/** Metadata de Spotify: link (embed) o nombre (Deezer). */
export async function spotifyTrack(input) {
  const id = input.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]+)/)?.[1]
    || input.match(/spotify:track:([A-Za-z0-9]+)/)?.[1];
  if (id) {
    const res = await fetch(`https://open.spotify.com/embed/track/${id}`, {
      headers: { 'user-agent': UA_PC },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error('Spotify no entregó esa canción.');
    const html = await res.text();
    const titulo = html.match(/"name":"([^"]+)"/)?.[1];
    const artista = html.match(/"artists":\[\{"name":"([^"]+)"/)?.[1] || '';
    const cover = html.match(/https:\/\/image-cdn[^\"\\]+\/image\/[a-z0-9]+/)?.[0] || html.match(/https:\/\/i\.scdn\.co\/image\/[a-z0-9]+/)?.[0] || '';
    const duracion = Number(html.match(/"duration":(\d+)/)?.[1] || 0) / 1000;
    if (!titulo) throw new Error('No se pudo leer esa canción de Spotify.');
    return { title: titulo, uploader: artista, thumbnail: cover, duration: Math.round(duracion) };
  }
  // Por nombre: Deezer da título/artista/portada sin clave.
  const res = await fetch(`https://api.deezer.com/search?q=${encodeURIComponent(input)}&limit=1`, {
    signal: AbortSignal.timeout(15_000),
  });
  const json = await res.json().catch(() => null);
  const track = json?.data?.[0];
  if (!track) throw new Error('No encontré esa canción.');
  return {
    title: track.title,
    uploader: track.artist?.name || '',
    thumbnail: track.album?.cover_big || track.album?.cover_medium || '',
    duration: track.duration || 0,
  };
}

let scClientId = null;
async function soundcloudClientId() {
  if (scClientId) return scClientId;
  const res = await fetch('https://soundcloud.com/', {
    headers: { 'user-agent': UA_PC },
    signal: AbortSignal.timeout(15_000),
  });
  const html = await res.text();
  const scripts = [...html.matchAll(/src="(https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js)"/g)]
    .map((m) => m[1]).slice(-6);
  for (const src of scripts) {
    const js = await fetch(src, { signal: AbortSignal.timeout(15_000) })
      .then((r) => r.text()).catch(() => '');
    const encontrado = js.match(/client_id:"([a-zA-Z0-9]{20,})"/)?.[1]
      || js.match(/client_id=([a-zA-Z0-9]{20,})/)?.[1];
    if (encontrado) { scClientId = encontrado; return scClientId; }
  }
  throw new Error('SoundCloud no entregó acceso de búsqueda.');
}

/** Busca en SoundCloud (rápido, ~1 s) y devuelve la mejor pista. */
export async function soundcloudBuscar(query) {
  const clientId = await soundcloudClientId();
  const url = 'https://api-v2.soundcloud.com/search/tracks?q='
    + `${encodeURIComponent(query)}&client_id=${clientId}&limit=10`;
  const res = await fetch(url, {
    headers: { 'user-agent': UA_PC },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) { scClientId = null; throw new Error('La búsqueda de SoundCloud falló, prueba de nuevo.'); }
  const json = await res.json().catch(() => null);
  const pistas = (json?.collection || []).filter((t) => t.permalink_url && t.duration && t.policy !== 'BLOCK' && t.streamable !== false);
  if (!pistas.length) throw new Error('SoundCloud no encontró esa canción.');
  // Preferir duración de canción (no mixes de horas).
  const pista = pistas.find((t) => t.duration <= 600_000) || pistas[0];
  return {
    url: pista.permalink_url,
    title: pista.title,
    uploader: pista.user?.username || '',
    thumbnail: (pista.artwork_url || pista.user?.avatar_url || '').replace('-large', '-t500x500'),
    duration: Math.round(pista.duration / 1000),
  };
}

/** Metadata de un link de SoundCloud vía oEmbed. */
export async function soundcloudInfo(url) {
  const res = await fetch(
    `https://soundcloud.com/oembed?format=json&url=${encodeURIComponent(url)}`,
    { signal: AbortSignal.timeout(15_000) },
  );
  if (!res.ok) return null;
  const json = await res.json().catch(() => null);
  if (!json?.title) return null;
  const [titulo, artista] = json.title.split(' by ');
  return {
    title: titulo || json.title,
    uploader: artista || '',
    thumbnail: json.thumbnail_url || '',
    duration: 0,
  };
}

/** Busca videos de Facebook por nombre (DuckDuckGo Lite). */
export async function facebookBuscar(query, limite = 10) {
  const q = encodeURIComponent(`site:facebook.com/watch ${query}`);
  const res = await fetch(`https://lite.duckduckgo.com/lite/?q=${q}`, {
    headers: { 'user-agent': UA_MOVIL },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error('La búsqueda de Facebook no está disponible ahora.');
  const html = (await res.text()).replace(/&amp;/g, '&');
  const links = [];
  for (const match of html.matchAll(/uddg=([^&"']+)/g)) {
    try {
      const real = decodeURIComponent(match[1]);
      if (/facebook\.com\/(watch|reel|.*\/videos\/)/.test(real) && !real.includes('/hashtag/')) {
        links.push(real.split('&rut=')[0]);
      }
    } catch {}
  }
  const unicos = [...new Set(links)].slice(0, limite);
  if (!unicos.length) throw new Error('Facebook no devolvió videos para esa búsqueda. Prueba con otro nombre o pega el link.');
  return unicos.map((url, i) => ({ url, titulo: `${query} · Video ${i + 1}` }));
}

const cacheBusquedas = new Map();
export function cacheBuscar(clave, valor) {
  if (valor !== undefined) {
    if (cacheBusquedas.size > 50) cacheBusquedas.delete(cacheBusquedas.keys().next().value);
    cacheBusquedas.set(clave, { valor, vence: Date.now() + 10 * 60_000 });
    return valor;
  }
  const hit = cacheBusquedas.get(clave);
  return hit && Date.now() < hit.vence ? hit.valor : null;
}

/** Busca imágenes por nombre (Bing Images). */
export async function imagenesBuscar(query, limite = 5) {
  const cache = cacheBuscar(`img:${query.toLowerCase()}`);
  if (cache) return cache;
  const res = await fetch(
    `https://www.bing.com/images/search?q=${encodeURIComponent(query)}&count=20`,
    { headers: { 'user-agent': UA_PC }, signal: AbortSignal.timeout(20_000) },
  );
  if (!res.ok) throw new Error('La búsqueda de imágenes no está disponible ahora.');
  const html = (await res.text()).replace(/&amp;/g, '&').replace(/&quot;/g, '"');
  const urls = [];
  for (const m of html.matchAll(/"murl":"(https?:[^"]+)"/g)) {
    const url = m[1].replace(/\\\//g, '/');
    if (!urls.includes(url)) urls.push(url);
    if (urls.length >= limite * 2) break;
  }
  if (!urls.length) throw new Error('No encontré imágenes para eso.');
  return cacheBuscar(`img:${query.toLowerCase()}`, urls.slice(0, limite));
}

/** Busca APKs en Aptoide. */
export async function aptoideBuscar(query) {
  const res = await fetch(
    `https://ws75.aptoide.com/api/7/apps/search/query=${encodeURIComponent(query)}/limit=5`,
    { headers: { 'user-agent': UA_PC }, signal: AbortSignal.timeout(20_000) },
  );
  const json = await res.json().catch(() => null);
  const apps = (json?.datalist?.list || []).filter((a) => a.file?.path);
  if (!apps.length) throw new Error('Aptoide no encontró esa app.');
  return apps.map((a) => ({
    nombre: a.name, paquete: a.package, version: a.file.vername,
    tamano: a.file.filesize, url: a.file.path, icono: a.icon,
  }));
}

/** Busca mods en MCPEDL (vía buscador) y extrae archivos de una página. */
export async function mcpedlBuscar(query, limite = 5) {
  const q = encodeURIComponent(`site:mcpedl.com ${query}`);
  const res = await fetch(`https://lite.duckduckgo.com/lite/?q=${q}`, {
    headers: { 'user-agent': UA_MOVIL }, signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error('La búsqueda de MCPEDL no está disponible ahora.');
  const html = (await res.text()).replace(/&amp;/g, '&');
  const links = [];
  for (const m of html.matchAll(/uddg=([^&"']+)/g)) {
    try {
      const real = decodeURIComponent(m[1]);
      if (/mcpedl\.com\/[a-z0-9-]+\/?$/.test(real) && !real.includes('/category/')) links.push(real);
    } catch {}
  }
  const unicos = [...new Set(links)].slice(0, limite);
  if (!unicos.length) throw new Error('MCPEDL no devolvió mods para esa búsqueda.');
  return unicos;
}

export async function mcpedlArchivos(url) {
  const res = await fetch(url, {
    headers: { 'user-agent': UA_PC }, signal: AbortSignal.timeout(25_000),
  });
  if (!res.ok) throw new Error('No pude abrir esa página de MCPEDL.');
  const html = (await res.text()).replace(/&amp;/g, '&').replace(/\\\//g, '/');
  const archivos = [...new Set(
    [...html.matchAll(/https?:\/\/[^"'\s<>]+\.(?:mcpack|mcaddon|mcworld|zip)(?:\?[^"'\s<>]*)?/gi)]
      .map((m) => m[0]),
  )].slice(0, 3);
  const titulo = html.match(/<title>([^<|]+)/)?.[1]?.trim() || 'Mod de Minecraft';
  return { titulo, archivos };
}
