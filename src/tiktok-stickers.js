// Stickers de los comentarios de un TikTok (¢ttsticker <link>).
//
// La API web de comentarios de TikTok solo expone el sticker
// (cmt_sticker_struct, con animated_url/static_url en .awebp) cuando
// se pide con un User-Agent móvil; con UA de escritorio el campo no
// viene. Verificado en vivo el 2026-12-29 con un video real:
// comentarios content_type 16 (solo sticker) y 17 (sticker+texto)
// traen el asset animado o estático.
//
// Se recorren comentarios principales y respuestas (las embebidas y,
// si el hilo es largo, el endpoint de respuestas), se deduplica por
// id de sticker y se devuelve la lista lista para convertir a
// sticker de WhatsApp. Sin login ni cookies.

import { assertPublicUrl, fetchPublico } from './downloader.js';

const UA_MOVIL = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 '
  + '(KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const MAX_PAGINAS = 6; // 6 x 50 = hasta 300 comentarios principales
const MAX_HILOS = 12; // hilos de respuestas a revisar a fondo
export const MAX_STICKERS_TT = 30;

function esHostTikTok(host) {
  return /(^|\.)tiktok\.com$/.test(host) || /(^|\.)tiktokv\.com$/.test(host);
}

// Resuelve enlaces cortos (vt.tiktok.com, vm.tiktok.com) y extrae el
// id del video. Solo se aceptan hosts de TikTok en cada salto.
export async function resolverVideoTikTok(input) {
  let url = assertPublicUrl(input);
  if (!esHostTikTok(new URL(url).hostname)) {
    throw new Error('Ese enlace no es de TikTok. Pega el link del video.');
  }
  for (let salto = 0; salto < 5; salto++) {
    const id = url.match(/\/(?:video|photo)\/(\d{10,})/)?.[1];
    if (id) return { id, url };
    const res = await fetch(url, {
      method: 'GET', redirect: 'manual',
      headers: { 'user-agent': UA_MOVIL },
      signal: AbortSignal.timeout(15_000),
    }).catch(() => null);
    const destino = res?.headers.get('location');
    if (!destino) break;
    url = assertPublicUrl(new URL(destino, url).toString());
    if (!esHostTikTok(new URL(url).hostname)) break;
  }
  const id = url.match(/(\d{15,})/)?.[1];
  if (id) return { id, url };
  throw new Error('No pude sacar el id de ese enlace de TikTok. Prueba con el link completo del video.');
}

async function pedirComentarios(params) {
  const qs = new URLSearchParams({ ...params, aid: '1988' });
  const res = await fetch(`https://www.tiktok.com/api/comment/list/?${qs}`, {
    headers: { 'user-agent': UA_MOVIL, referer: 'https://www.tiktok.com/' },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res?.ok) return null;
  const data = await res.json().catch(() => null);
  return data?.status_code === 0 ? data : null;
}

async function pedirRespuestas(videoId, commentId) {
  const qs = new URLSearchParams({
    item_id: videoId, comment_id: commentId, count: '50', cursor: '0', aid: '1988',
  });
  const res = await fetch(`https://www.tiktok.com/api/comment/list/reply/?${qs}`, {
    headers: { 'user-agent': UA_MOVIL, referer: 'https://www.tiktok.com/' },
    signal: AbortSignal.timeout(20_000),
  }).catch(() => null);
  if (!res?.ok) return [];
  const data = await res.json().catch(() => null);
  return data?.status_code === 0 ? (data.comments || []) : [];
}

function urlSticker(struct) {
  // animated_url trae el .awebp animado; si el sticker es estático,
  // el mismo archivo tiene un solo frame. Se prefiere alta resolución.
  for (const grupo of [struct?.animated_url, struct?.static_url]) {
    for (const nivel of ['high_resolution_url', 'mid_resolution_url', 'low_resolution_url']) {
      const url = grupo?.[nivel]?.url_list?.[0];
      if (url) return url;
    }
  }
  return null;
}

// Devuelve { stickers: [{id, url, autor, texto}], totalComentarios,
// revisados, hayMas } con stickers únicos en orden de aparición.
export async function buscarStickersTikTok(videoId) {
  const stickers = [];
  const vistos = new Set();
  const hilos = [];
  let revisados = 0;
  let totalComentarios = 0;
  let cursor = 0;
  let hayMas = false;

  const registrar = (comentario) => {
    const struct = comentario?.cmt_sticker_struct;
    if (!struct?.id || vistos.has(String(struct.id))) return;
    const url = urlSticker(struct);
    if (!url) return;
    vistos.add(String(struct.id));
    stickers.push({
      id: String(struct.id),
      url,
      autor: comentario.user?.unique_id || comentario.user?.nickname || '',
      texto: (comentario.text || '').trim(),
    });
  };

  for (let pagina = 0; pagina < MAX_PAGINAS; pagina++) {
    const data = await pedirComentarios({
      aweme_id: videoId, count: '50', cursor: String(cursor),
    });
    if (!data) {
      if (pagina === 0) {
        throw new Error('TikTok no dejó leer los comentarios de ese video (¿privado o comentarios cerrados?).');
      }
      break;
    }
    totalComentarios = data.total || totalComentarios;
    const comentarios = data.comments || [];
    for (const comentario of comentarios) {
      revisados += 1;
      registrar(comentario);
      for (const respuesta of comentario.reply_comment || []) registrar(respuesta);
      if ((comentario.reply_comment_total || 0) > (comentario.reply_comment?.length || 0)
        && hilos.length < MAX_HILOS) {
        hilos.push(comentario.cid);
      }
    }
    hayMas = Boolean(data.has_more);
    if (!hayMas || !comentarios.length) break;
    cursor = data.cursor ?? (cursor + comentarios.length);
    if (stickers.length >= MAX_STICKERS_TT) break;
  }

  // Respuestas que no venían embebidas (ahí también hay stickers).
  for (const cid of hilos) {
    if (stickers.length >= MAX_STICKERS_TT) break;
    const respuestas = await pedirRespuestas(videoId, cid);
    for (const respuesta of respuestas) registrar(respuesta);
  }

  return { stickers, totalComentarios, revisados, hayMas };
}

// Descarga el .awebp del sticker con validación anti-SSRF y tope de
// tamaño (los stickers reales pesan de ~10 KB a ~500 KB).
export async function descargarStickerTikTok(url) {
  const res = await fetchPublico(url, {
    headers: { 'user-agent': UA_MOVIL, referer: 'https://www.tiktok.com/' },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok || !res.body) throw new Error('No se pudo bajar ese sticker.');
  const chunks = [];
  let total = 0;
  for await (const chunk of res.body) {
    total += chunk.length;
    if (total > 5 * 1024 * 1024) throw new Error('Ese sticker pesa demasiado.');
    chunks.push(chunk);
  }
  const buffer = Buffer.concat(chunks);
  if (buffer.subarray(0, 4).toString() !== 'RIFF'
    || buffer.subarray(8, 12).toString() !== 'WEBP') {
    throw new Error('Ese sticker no vino en formato WebP.');
  }
  return buffer;
}
