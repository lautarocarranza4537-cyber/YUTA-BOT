// Scraper propio de Cocardo Bot: microservicio Node sin dependencias.
// Fuentes en orden, cada una con timeout corto y streaming:
//  1) yt-dlp local (PO token / impersonate si están disponibles)
//  2) Instancias Invidious descubiertas dinámicamente (cache TTL)
//  3) SoundCloud (solo audio, búsqueda por título si es YouTube)
// API key opcional: SCRAPER_KEY (header x-scraper-key o ?key=).
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';

const PORT = process.env.PORT || 8080;
const KEY = process.env.SCRAPER_KEY || '';
const UA = 'Mozilla/5.0 (compatible; CocardoScraper/1.0)';
const tieneYtDlp = spawnSync('yt-dlp', ['--version'], { timeout: 5000 }).status === 0;

// --- cache de instancias Invidious vivas (TTL 10 min) ---
let invCache = { at: 0, lista: [] };
async function instanciasInvidious() {
  if (Date.now() - invCache.at < 600_000 && invCache.lista.length) return invCache.lista;
  const base = (process.env.INVIDIOUS_INSTANCES || 'https://yt.chocolatemoo53.com')
    .split(',').map((s) => s.trim()).filter(Boolean);
  let vivas = [];
  try {
    const lista = await fetch('https://api.invidious.io/instances.json?sort_by=type,users',
      { signal: AbortSignal.timeout(10_000) }).then((r) => r.json());
    vivas = (Array.isArray(lista) ? lista : [])
      .filter(([, d]) => d?.api && d?.type === 'https' && d?.uri)
      .map(([, d]) => d.uri.replace(/\/$/, ''));
  } catch {}
  invCache = { at: Date.now(), lista: [...new Set([...base, ...vivas])].slice(0, 8) };
  return invCache.lista;
}

function videoId(url) {
  try {
    const u = new URL(url);
    const id = u.searchParams.get('v') || u.pathname.split('/').filter(Boolean).pop() || '';
    return /^[\w-]{6,20}$/.test(id) ? id : '';
  } catch { return ''; }
}
const esYouTube = (url) => /youtube\.com|youtu\.be|music\.youtube\.com/.test(url || '');

// --- fuente 1: yt-dlp local en stream ---
function ytDlpStream(url, type) {
  return new Promise((resolve) => {
    if (!tieneYtDlp) return resolve(null);
    const args = ['--no-playlist', '--no-warnings', '--no-progress',
      '--impersonate', 'chrome', '--socket-timeout', '15',
      '-f', type === 'audio' ? 'bestaudio[ext=m4a]/bestaudio' : 'best[height<=720][ext=mp4]/best[height<=720]',
      '-o', '-', url];
    if (process.env.POT_PROVIDER_URL) {
      args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${process.env.POT_PROVIDER_URL}`,
        '--extractor-args', 'youtube:player_client=web_safari,mweb,tv;fetch_pot=always');
    }
    const child = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let listo = false;
    const timer = setTimeout(() => { if (!listo) { child.kill('SIGKILL'); resolve(null); } }, 45_000);
    child.stdout.once('data', (chunk) => {
      listo = true; clearTimeout(timer);
      child.stdout.unshift(chunk);
      resolve({ stream: child.stdout, source: 'yt-dlp', child });
    });
    child.on('error', () => { clearTimeout(timer); if (!listo) resolve(null); });
    child.on('close', () => { clearTimeout(timer); if (!listo) resolve(null); });
  });
}

// --- fuente 2: Invidious ---
async function invidiousInfo(id) {
  for (const base of await instanciasInvidious()) {
    try {
      const res = await fetch(`${base}/api/v1/videos/${id}`,
        { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(15_000) });
      if (!res.ok) continue;
      const datos = await res.json().catch(() => null);
      if (datos?.adaptiveFormats?.length) return { base, datos };
    } catch {}
  }
  return null;
}
async function invidiousStream(url, type) {
  const id = videoId(url);
  if (!id) return null;
  const info = await invidiousInfo(id);
  if (!info) return null;
  const cands = info.datos.adaptiveFormats.filter((f) => f.url
    && (type === 'audio' ? /^audio\//.test(f.type || '') : /^video\//.test(f.type || '')));
  cands.sort((a, b) => (b.bitrate || 0) - (a.bitrate || 0));
  const elegido = type === 'audio'
    ? (cands.find((f) => String(f.itag) === '140') || cands[0])
    : (cands.find((f) => /mp4/.test(f.type || '')) || cands[0]);
  if (!elegido?.url) return null;
  const media = await fetch(elegido.url,
    { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(120_000) }).catch(() => null);
  if (!media?.ok || !media.body) return null;
  return {
    stream: Readable.fromWeb(media.body), source: `invidious:${new URL(info.base).hostname}`,
    title: info.datos.title || '', contentLength: media.headers.get('content-length'),
    contentType: media.headers.get('content-type'),
  };
}

// --- fuente 3: SoundCloud por búsqueda (solo audio) ---
let scClientId = null;
async function soundcloudStream(titulo) {
  if (!titulo) return null;
  try {
    if (!scClientId) {
      const html = await fetch('https://soundcloud.com/', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15_000) }).then((r) => r.text());
      const scripts = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map((m) => m[0]).slice(-6);
      for (const s of scripts) {
        const js = await fetch(s, { signal: AbortSignal.timeout(15_000) }).then((r) => r.text()).catch(() => '');
        const m = js.match(/client_id:"([a-zA-Z0-9]{20,})"/) || js.match(/client_id=([a-zA-Z0-9]{20,})/);
        if (m) { scClientId = m[1]; break; }
      }
    }
    if (!scClientId) return null;
    const data = await fetch(`https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(titulo)}&client_id=${scClientId}&limit=5`,
      { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(15_000) }).then((r) => r.json());
    const pista = (data?.collection || []).find((t) => t.permalink_url && t.policy !== 'BLOCK' && t.duration <= 600_000);
    if (!pista || !tieneYtDlp) return null;
    const r = await ytDlpStream(pista.permalink_url, 'audio');
    return r && { ...r, source: 'soundcloud', title: pista.title };
  } catch { scClientId = null; return null; }
}

async function resolver(url, type) {
  return await ytDlpStream(url, type)
    || (esYouTube(url) ? await invidiousStream(url, type) : null)
    || (type === 'audio' && esYouTube(url)
      ? await soundcloudStream((await invidiousInfo(videoId(url)))?.datos?.title || '')
      : null);
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (u.pathname === '/health') {
    return json(200, { ok: true, service: 'cocardo-scraper', ytDlp: tieneYtDlp, instancias: (await instanciasInvidious()).length, uptimeSec: Math.floor(process.uptime()) });
  }
  if (KEY && req.headers['x-scraper-key'] !== KEY && u.searchParams.get('key') !== KEY) {
    return json(401, { ok: false, error: 'API key inválida' });
  }
  const url = u.searchParams.get('url') || '';
  if (!/^https?:\/\//.test(url) || url.length > 2048) return json(400, { ok: false, error: 'url inválida' });
  try {
    if (u.pathname === '/info') {
      const info = esYouTube(url) ? await invidiousInfo(videoId(url)) : null;
      if (!info) return json(502, { ok: false, error: 'sin info' });
      const d = info.datos;
      return json(200, { ok: true, title: d.title, author: d.author, duration: d.lengthSeconds, thumbnail: d.videoThumbnails?.[0]?.url || '' });
    }
    if (u.pathname === '/audio' || u.pathname === '/video') {
      const type = u.pathname === '/audio' ? 'audio' : 'video';
      const r = await resolver(url, type);
      if (!r) return json(502, { ok: false, error: 'ninguna fuente entregó el archivo' });
      res.writeHead(200, {
        'content-type': r.contentType || (type === 'audio' ? 'audio/mp4' : 'video/mp4'),
        'x-scraper-source': r.source,
        ...(r.title ? { 'x-title': encodeURIComponent(r.title) } : {}),
        ...(r.contentLength ? { 'content-length': r.contentLength } : {}),
      });
      req.on('close', () => r.child?.kill('SIGKILL'));
      r.stream.pipe(res);
      return;
    }
    return json(404, { ok: false, error: 'ruta no encontrada' });
  } catch (e) {
    if (!res.headersSent) return json(502, { ok: false, error: String(e.message || e) });
    res.destroy();
  }
});
server.listen(PORT, () => console.log(`🕷️ Cocardo scraper en :${PORT} (yt-dlp: ${tieneYtDlp})`));
