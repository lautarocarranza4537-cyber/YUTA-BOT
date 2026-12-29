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

/** Busca videos de TikTok por texto (tikwm feed/search). */
export async function tiktokBuscar(query, limite = 10) {
  const url = 'https://www.tikwm.com/api/feed/search?keywords='
    + `${encodeURIComponent(query)}&count=${limite}&cursor=0&web=1&hd=1`;
  const res = await fetch(url, {
    headers: { 'user-agent': UA_PC },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`La búsqueda de TikTok respondió ${res.status} (límite del servicio, prueba en un rato).`);
  const json = await res.json().catch(() => null);
  const videos = json?.data?.videos || [];
  if (!videos.length) throw new Error('TikTok no devolvió videos para esa búsqueda.');
  return videos.slice(0, limite).map((v) => ({
    id: v.video_id || v.id || '',
    titulo: v.title || 'TikTok',
    autor: v.author?.unique_id || '',
    cover: v.cover || v.origin_cover || '',
    duracion: v.duration || 0,
    vistas: v.play_count || 0,
    url: v.author?.unique_id && (v.video_id || v.id)
      ? `https://www.tiktok.com/@${v.author.unique_id}/video/${v.video_id || v.id}`
      : '',
  })).filter((v) => v.url && v.cover);
}

async function pinterestResource(query, scope) {
  const data = JSON.stringify({
    options: { query, scope, bookmarks: [''], page_size: 25 },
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
  return json?.resource_response?.data?.results || [];
}

/**
 * Busca en Pinterest: 10 imágenes (scope pins) y, si hay, videos.
 * Devuelve [{ tipo:'imagen'|'video', mediaUrl, cover, titulo }]
 */
export async function pinterestBuscar(query, limite = 10) {
  const [pins, videos] = await Promise.all([
    pinterestResource(query, 'pins').catch(() => []),
    pinterestResource(query, 'videos').catch(() => []),
  ]);
  const resultados = [];
  for (const pin of pins) {
    const orig = pin.images?.orig?.url || pin.images?.['736x']?.url;
    if (!orig) continue;
    resultados.push({
      tipo: 'imagen',
      mediaUrl: orig,
      cover: pin.images?.['474x']?.url || orig,
      titulo: pin.grid_title || pin.title || pin.description?.trim() || query,
    });
    if (resultados.length >= limite) break;
  }
  for (const pin of videos) {
    const lista = pin.videos?.video_list || {};
    const mp4 = Object.values(lista).find((v) => /\.mp4($|\?)/.test(v.url || ''));
    if (!mp4) continue;
    resultados.push({
      tipo: 'video',
      mediaUrl: mp4.url,
      cover: pin.images?.['474x']?.url || pin.images?.orig?.url || '',
      titulo: pin.grid_title || pin.title || query,
    });
    if (resultados.length >= limite + 5) break;
  }
  if (!resultados.length) throw new Error('Pinterest no devolvió resultados para eso.');
  return resultados;
}

/** Un pin por enlace: imagen orig o video mp4 desde la página. */
export async function pinterestPin(urlOriginal) {
  let url = assertPublicUrl(urlOriginal);
  // pin.it corto -> resolver
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, {
      headers: { 'user-agent': UA_PC },
      redirect: 'manual',
      signal: AbortSignal.timeout(15_000),
    });
    const destino = res.headers.get('location');
    if (![301, 302, 303, 307, 308].includes(res.status) || !destino) {
      const html = (await res.text()).slice(0, 3 * 1024 * 1024);
      const video = html.match(/https:\/\/v1\.pinimg\.com\/videos\/[^"\\ ]+\.mp4/)?.[0];
      const imagen = html.match(/https:\/\/i\.pinimg\.com\/originals\/[^"\\ ]+\.(?:jpg|png|webp)/)?.[0]
        || html.match(/property="og:image" content="([^"]+)"/)?.[1];
      const titulo = html.match(/property="og:title" content="([^"]+)"/)?.[1] || 'Pinterest';
      if (video) return { tipo: 'video', mediaUrl: video, cover: imagen || '', titulo, url };
      if (imagen) return { tipo: 'imagen', mediaUrl: imagen, cover: imagen, titulo, url };
      throw new Error('No se encontró la imagen/video de ese pin.');
    }
    res.body?.cancel().catch(() => {});
    url = assertPublicUrl(new URL(destino, url).toString());
  }
  throw new Error('Demasiados redirects en ese enlace de Pinterest.');
}

/** Descarga un archivo público con tope de tamaño (para enviarlo). */
export async function descargarArchivo(url, maxBytes = 30 * 1024 * 1024) {
  const res = await fetchPublico(url, {
    headers: { 'user-agent': UA_MOVIL, referer: 'https://www.tiktok.com/' },
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok || !res.body) throw new Error(`No se pudo descargar (${res.status}).`);
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.length;
    if (total > maxBytes) throw new Error('El archivo es demasiado grande para WhatsApp.');
    chunks.push(Buffer.from(chunk));
  }
  return {
    buffer: Buffer.concat(chunks),
    contentType: res.headers.get('content-type') || '',
  };
}
