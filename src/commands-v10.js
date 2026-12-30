// Cocardo Bot v10: APIs pesadas externas sin saturar (timeouts, topes,
// caché corta y cola pesada en commands.js para OCR/transcribir/fondos).
// Verificado 2026-12-30 con curl real sin clave propia:
// - OCR.space: upload PNG -> 200 "COCARDO OCR 123" con clave demo
//   compartida 'helloworld' (limitada; OCR_SPACE_API_KEY la reemplaza).
// - Kitsu anime/manga: 200 JSON. Jikan/AniList dieron timeout en la
//   red de prueba, por eso Kitsu es la fuente principal.
// - TheSportsDB clave test pública "123": equipo, próximo y último
//   partido 200. La vieja clave "3" está deshabilitada (403).
// - Wallhaven SFW sin clave: 200, se filtra file_size <= 8 MB.
// - BBC Mundo RSS: 200 XML. ESPN RSS: 200 XML.
// - Transcribir sin clave NO funcionó: Pollinations 401 y el endpoint
//   público probado no respondió en 60 s. Queda listo para clave
//   gratuita GROQ_API_KEY o POLLINATIONS_API_KEY, con aviso honesto.
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const need = (input, ej) => { if (!input) throw new Error(`Ejemplo: *${p}${ej}*`); return input; };
const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
const MB = 1024 * 1024;

export const V10_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V10_COMMANDS[n] = fn; };

// Caché corta y acotada: las APIs pesadas no se pegan dos veces seguidas.
const cache = new Map();
async function conCache(clave, ms, fn) {
  const hit = cache.get(clave);
  if (hit && Date.now() - hit.at < ms) return hit.valor;
  const valor = await fn();
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  cache.set(clave, { at: Date.now(), valor });
  return valor;
}

async function fetchJson(url, { timeout = 15_000, headers = {}, method, body } = {}) {
  const r = await fetch(url, {
    method, body,
    signal: AbortSignal.timeout(timeout),
    headers: { 'user-agent': UA, accept: 'application/json', ...headers },
  }).catch(() => null);
  if (!r?.ok) return null;
  return r.json().catch(() => null);
}

// Descarga imagen con tope duro (content-length + buffer real).
async function bajarImagen(url, maxBytes = 8 * MB, timeout = 30_000) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(timeout),
    headers: { 'user-agent': UA },
  }).catch(() => null);
  const tipo = r?.headers.get('content-type') || '';
  const declarado = Number(r?.headers.get('content-length') || 0);
  if (!r?.ok || !r.body || !tipo.startsWith('image/') || declarado > maxBytes) {
    try { r?.body?.cancel().catch(() => {}); } catch {}
    return null;
  }
  const reader = r.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({ done: true }));
    if (done) break;
    total += value.length;
    if (total > maxBytes) { reader.cancel().catch(() => {}); return null; }
    chunks.push(Buffer.from(value));
  }
  const img = Buffer.concat(chunks);
  return img.length > 1000 ? img : null;
}

const limpiarHtml = (t) => String(t || '')
  .replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
  .replace(/&#39;|&apos;/g, "'").replace(/\s+/g, ' ').trim();

// 1) OCR citando imagen (cola pesada + owner en commands.js)
cmd(['ocr', 'textoimagen', 'leertexto'], async ({ reply, sock, message, downloadQuotedMedia }) => {
  const media = await downloadQuotedMedia(sock, message, {
    maxBytesByKind: { image: 8 * MB, document: 8 * MB }, maxSeconds: 0,
  });
  if (!media || !['image', 'document'].includes(media.kind)) {
    throw new Error(`Cita una imagen con texto y escribe *${p}ocr* para leerlo.`);
  }
  await reply({ text: '🔎 Leyendo el texto de la imagen…' });
  const key = process.env.OCR_SPACE_API_KEY || 'helloworld';
  const form = new FormData();
  form.append('apikey', key);
  form.append('language', 'spa');
  form.append('scale', 'true');
  form.append('OCREngine', '2');
  form.append('file', new Blob([media.buffer], { type: 'image/jpeg' }), 'imagen.jpg');
  const r = await fetch('https://api.ocr.space/parse/image', {
    method: 'POST', body: form, signal: AbortSignal.timeout(45_000),
    headers: { 'user-agent': UA },
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  const texto = data?.ParsedResults?.[0]?.ParsedText?.trim();
  if (!texto) {
    throw new Error('No pude leer texto en esa imagen (o se llegó al límite gratis de OCR). Prueba con una foto más nítida.');
  }
  const aviso = process.env.OCR_SPACE_API_KEY ? '' : '\nℹ️ OCR con clave demo compartida: tiene límite; una clave gratis propia lo deja estable.';
  await reply({ text: `🔎 *Texto leído:*\n${texto.slice(0, 3500)}${aviso}` });
});

// 2) Transcribir audio citado: listo para clave gratis, honesto sin ella.
cmd(['transcribir', 'stt', 'audiotexto'], async ({ reply, sock, message, downloadQuotedMedia }) => {
  const groq = process.env.GROQ_API_KEY;
  const polli = process.env.POLLINATIONS_API_KEY;
  if (!groq && !polli) {
    await reply({
      text: '🎙️ La transcripción sin clave no funcionó en las pruebas (Pollinations pide clave y el endpoint público no respondió).\n'
        + 'Carga una clave gratuita *GROQ_API_KEY* o *POLLINATIONS_API_KEY* en Cloady (no en el chat) y este comando transcribe notas de voz de hasta 2 minutos.',
    });
    return;
  }
  const media = await downloadQuotedMedia(sock, message, {
    maxBytesByKind: { audio: 10 * MB, video: 16 * MB }, maxSeconds: 120,
  });
  if (!media || !['audio', 'video'].includes(media.kind)) {
    throw new Error(`Cita una nota de voz o audio y escribe *${p}transcribir*.`);
  }
  await reply({ text: '🎙️ Transcribiendo el audio…' });
  const form = new FormData();
  form.append('file', new Blob([media.buffer], { type: media.kind === 'audio' ? 'audio/ogg' : 'video/mp4' }),
    media.kind === 'audio' ? 'audio.ogg' : 'video.mp4');
  form.append('model', groq ? 'whisper-large-v3-turbo' : 'whisper-large-v3');
  form.append('language', 'es');
  const url = groq
    ? 'https://api.groq.com/openai/v1/audio/transcriptions'
    : 'https://gen.pollinations.ai/v1/audio/transcriptions';
  const r = await fetch(url, {
    method: 'POST', body: form, signal: AbortSignal.timeout(90_000),
    headers: { authorization: `Bearer ${groq || polli}`, 'user-agent': UA },
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  const texto = data?.text?.trim();
  if (!texto) throw new Error('No pude transcribir ese audio. Prueba con una nota de voz más corta y clara.');
  await reply({ text: `🎙️ *Transcripción:*\n${texto.slice(0, 3500)}` });
});

// 3) Anime / manga vía Kitsu (sin clave, caché 10 min)
async function kitsu(tipo, q) {
  return conCache(`kitsu:${tipo}:${q.toLowerCase()}`, 10 * 60_000, async () => {
    const data = await fetchJson(
      `https://kitsu.io/api/edge/${tipo}?filter%5Btext%5D=${encodeURIComponent(q)}&page%5Blimit%5D=1`,
      { headers: { accept: 'application/vnd.api+json' } },
    );
    return data?.data?.[0] || null;
  });
}
cmd(['anime', 'animeinfo'], async ({ input, reply }) => {
  const q = need(input, 'anime naruto');
  const item = await kitsu('anime', q);
  const a = item?.attributes;
  if (!a) throw new Error('Anime no encontrado. Prueba con el nombre en inglés o japonés.');
  const titulo = a.canonicalTitle || a.titles?.en || q;
  const nota = a.averageRating ? (Number(a.averageRating) / 10).toFixed(1) : '—';
  const caption = `📺 *${titulo}*\n⭐ ${nota}/10 · 🎬 ${a.episodeCount || '—'} episodios · ${a.status || ''}\n`
    + `📅 ${(a.startDate || '').slice(0, 4)} · ${a.ageRatingGuide || a.ageRating || ''}\n`
    + `📝 ${limpiarHtml(a.synopsis).slice(0, 450)}\n🔗 https://kitsu.io/anime/${a.slug || item.id}`;
  const img = a.posterImage?.large || a.posterImage?.medium;
  const buffer = img ? await bajarImagen(img, 4 * MB) : null;
  if (buffer) await reply({ image: buffer, caption });
  else await reply({ text: caption });
});
cmd(['manga', 'mangainfo'], async ({ input, reply }) => {
  const q = need(input, 'manga berserk');
  const item = await kitsu('manga', q);
  const a = item?.attributes;
  if (!a) throw new Error('Manga no encontrado. Prueba con el nombre en inglés o japonés.');
  const titulo = a.canonicalTitle || a.titles?.en || q;
  const nota = a.averageRating ? (Number(a.averageRating) / 10).toFixed(1) : '—';
  const caption = `📖 *${titulo}*\n⭐ ${nota}/10 · 📚 ${a.volumeCount || '—'} tomos · ${a.status || ''}\n`
    + `📝 ${limpiarHtml(a.synopsis).slice(0, 450)}\n🔗 https://kitsu.io/manga/${a.slug || item.id}`;
  const img = a.posterImage?.large || a.posterImage?.medium;
  const buffer = img ? await bajarImagen(img, 4 * MB) : null;
  if (buffer) await reply({ image: buffer, caption });
  else await reply({ text: caption });
});

// 4) Fútbol vía TheSportsDB (clave test pública, caché 5 min)
cmd(['futbol', 'equipo', 'partidos'], async ({ input, reply }) => {
  const q = need(input, 'futbol boca juniors');
  const texto = await conCache(`futbol:${q.toLowerCase()}`, 5 * 60_000, async () => {
    const base = 'https://www.thesportsdb.com/api/v1/json/123';
    const datos = await fetchJson(`${base}/searchteams.php?t=${encodeURIComponent(q)}`);
    const equipo = datos?.teams?.find((t) => /soccer/i.test(t.strSport || '')) || datos?.teams?.[0];
    if (!equipo) return null;
    const [proximo, ultimo] = await Promise.all([
      fetchJson(`${base}/eventsnext.php?id=${equipo.idTeam}`),
      fetchJson(`${base}/eventslast.php?id=${equipo.idTeam}`),
    ]);
    const prox = proximo?.events?.[0];
    const ult = ultimo?.results?.[0];
    const fecha = (e) => e ? `${e.dateEvent || ''} ${String(e.strTime || '').slice(0, 5)}`.trim() : '';
    return `⚽ *${equipo.strTeam}* (${equipo.intFormedYear || '—'})\n🏆 ${equipo.strLeague || ''}`
      + (ult ? `\n🕐 Último: ${ult.strEvent} *${ult.intHomeScore ?? '-'}-${ult.intAwayScore ?? '-'}* (${fecha(ult)})` : '')
      + (prox ? `\n📅 Próximo: ${prox.strEvent} · ${prox.strLeague || ''} (${fecha(prox)})` : '\n📅 Sin próximo partido cargado.');
  });
  if (!texto) throw new Error('Equipo no encontrado. Prueba con el nombre completo, ej: boca juniors, real madrid.');
  await reply({ text: texto });
});

// 5) Titulares BBC Mundo / ESPN (RSS, caché 10 min, XML acotado)
async function titularesRss(url, maxItems = 6) {
  const r = await fetch(url, {
    signal: AbortSignal.timeout(15_000),
    headers: { 'user-agent': UA },
  }).catch(() => null);
  if (!r?.ok || !r.body) { try { r?.body?.cancel().catch(() => {}); } catch {} return []; }
  const reader = r.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read().catch(() => ({ done: true }));
    if (done) break;
    total += value.length;
    if (total > 512 * 1024) { reader.cancel().catch(() => {}); break; }
    chunks.push(Buffer.from(value));
  }
  const xml = Buffer.concat(chunks).toString('utf8');
  return [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g)]
    .map((m) => limpiarHtml(m[1])).filter(Boolean).slice(0, maxItems);
}
cmd(['titulares', 'bbc'], async ({ reply }) => {
  const lista = await conCache('titulares:bbc', 10 * 60_000,
    () => titularesRss('https://feeds.bbci.co.uk/mundo/rss.xml'));
  if (!lista.length) throw new Error('Sin titulares por ahora, prueba en un minuto.');
  await reply({ text: `📰 *Titulares BBC Mundo*\n${lista.map((t, i) => `${i + 1}. ${t}`).join('\n')}` });
});
cmd(['deportes', 'espn'], async ({ reply }) => {
  const lista = await conCache('titulares:espn', 10 * 60_000,
    () => titularesRss('https://www.espn.com/espn/rss/news'));
  if (!lista.length) throw new Error('Sin noticias deportivas por ahora, prueba en un minuto.');
  await reply({ text: `🏟️ *Deportes ESPN*\n${lista.map((t, i) => `${i + 1}. ${t}`).join('\n')}` });
});

// 6) Wallpapers Wallhaven SFW (cola pesada, imagen <= 8 MB)
cmd(['wallpaper', 'fondo', 'wallhaven', 'fondoanime'], async ({ input, reply }) => {
  const esAnime = !input || /anime/i.test(input);
  const q = (input || 'anime').replace(/anime/i, '').trim() || 'anime';
  const categorias = esAnime ? '010' : '111';
  const data = await fetchJson(
    `https://wallhaven.cc/api/v1/search?q=${encodeURIComponent(q)}&categories=${categorias}&purity=100&sorting=random&atleast=1080x720`,
    { timeout: 20_000 },
  );
  const candidatos = (data?.data || [])
    .filter((w) => w.path && w.purity === 'sfw' && (w.file_size || 0) <= 8 * MB)
    .sort(() => Math.random() - 0.5);
  for (const w of candidatos.slice(0, 4)) {
    const img = await bajarImagen(w.path, 8 * MB, 30_000);
    if (img) {
      await reply({
        image: img,
        caption: `🖼️ Wallpaper *${q}* · ${w.resolution || ''}\n🔗 ${w.url}\n🤖 ${config.botName}`,
      });
      return;
    }
  }
  throw new Error('No encontré un wallpaper liviano de eso. Prueba otra búsqueda.');
});

// 7) Estado honesto de las APIs pesadas
cmd(['apis', 'apispesadas'], async ({ reply }) => {
  await reply({
    text: `🧪 *APIs de ${config.botName}*\n`
      + `🔎 *${p}ocr* (cita imagen) > texto · ${process.env.OCR_SPACE_API_KEY ? 'clave propia' : 'demo limitada'}\n`
      + `🎙️ *${p}transcribir* (cita audio) > ${process.env.GROQ_API_KEY || process.env.POLLINATIONS_API_KEY ? 'activa' : 'falta clave gratis'}\n`
      + `📺 *${p}anime* · 📖 *${p}manga* · ⚽ *${p}futbol* <equipo>\n`
      + `📰 *${p}titulares* · 🏟️ *${p}deportes* · 🖼️ *${p}wallpaper* <tema>\n`
      + `🎨 *${p}imagina* · 👁️ *${p}reconocer* · ✂️ *${p}sinfondo* (10/día)`,
  });
});
