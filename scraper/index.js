// Scraper propio de Cocardo Bot: microservicio Node sin dependencias.
// Fuentes en orden, cada una con timeout corto y streaming:
//  1) yt-dlp local (PO token / impersonate si están disponibles)
//  2) Instancias Invidious descubiertas dinámicamente (cache TTL)
//  3) SoundCloud (solo audio, búsqueda por título si es YouTube)
// API key opcional: SCRAPER_KEY (header x-scraper-key o ?key=).
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { Readable } from 'node:stream';
import fs from 'node:fs';
import crypto from 'node:crypto';

const PORT = process.env.PORT || 8080;
const KEY = process.env.SCRAPER_KEY || '';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
if (process.env.YT_COOKIES) { try { fs.writeFileSync('/tmp/cookies.txt', process.env.YT_COOKIES); process.env.YTDLP_COOKIES_FILE = '/tmp/cookies.txt'; } catch {} }
// Cookies en base64: sobreviven campos de una sola línea que truncan el
// archivo multilínea (así se perdieron en Reverhost).
if (process.env.YT_COOKIES_B64) { try { fs.writeFileSync('/tmp/cookies.txt', Buffer.from(process.env.YT_COOKIES_B64, 'base64')); process.env.YTDLP_COOKIES_FILE = '/tmp/cookies.txt'; } catch {} }
if (!process.env.YTDLP_COOKIES_FILE && fs.existsSync(new URL('./cookies.txt', import.meta.url))) {
  process.env.YTDLP_COOKIES_FILE = new URL('./cookies.txt', import.meta.url).pathname;
}
const tieneYtDlp = spawnSync('yt-dlp', ['--version'], { timeout: 30000 }).status === 0;

// PO Token provider local (bgutil) si la imagen lo trae: se levanta solo
// y yt-dlp lo usa por defecto, sin cargar variables en el host.
let tienePot = false;
if (fs.existsSync('/opt/bgutil/server/build/main.js')) {
  try {
    const pot = spawn('node', ['--max-old-space-size=64', '--optimize-for-size', '/opt/bgutil/server/build/main.js', '--port', '4416'], { stdio: 'ignore' });
    pot.on('error', () => {});
    tienePot = true;
    if (!process.env.POT_PROVIDER_URL) process.env.POT_PROVIDER_URL = 'http://127.0.0.1:4416';
  } catch {}
}

// --- cache de instancias Invidious vivas (TTL 10 min) ---
let invCache = { at: 0, lista: [] };
async function instanciasInvidious() {
  if (Date.now() - invCache.at < 600_000 && invCache.lista.length) return invCache.lista;
  const base = (process.env.INVIDIOUS_INSTANCES || 'https://yt.chocolatemoo53.com')
    .split(',').map((s) => s.trim()).filter(Boolean);
  let vivas = [];
  try {
    const lista = await fetch('https://api.invidious.io/instances.json?sort_by=type,users',
      { signal: AbortSignal.timeout(6_000) }).then((r) => r.json());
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
      '--impersonate', 'chrome', '--socket-timeout', '15', '--js-runtimes', 'node', '--extractor-args', 'youtube:player_client=tv_embedded,mediaconnect,mweb,tv',
      '-f', type === 'audio' ? 'bestaudio[ext=m4a]/bestaudio' : 'best[height<=720][ext=mp4]/best[height<=720]',
      '-o', '-', url];
    const cookies = process.env.YTDLP_COOKIES_FILE || '/etc/secrets/cookies.txt';
    try { if (fs.existsSync(cookies)) args.push('--cookies', cookies); } catch {}
    if (process.env.YT_PROXY) args.push('--proxy', process.env.YT_PROXY);
    if (process.env.POT_PROVIDER_URL) {
      args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${process.env.POT_PROVIDER_URL}`,
        '--extractor-args', 'youtube:player_client=tv_embedded,mediaconnect,mweb,tv;fetch_pot=always');
    }
    const child = spawn('yt-dlp', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    child.stderr.resume(); // sin consumir, >64KB de stderr bloquea al hijo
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
        { headers: { 'user-agent': UA, accept: 'application/json' }, signal: AbortSignal.timeout(8_000) });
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
      const html = await fetch('https://soundcloud.com/', { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8_000) }).then((r) => r.text());
      const scripts = [...html.matchAll(/https:\/\/a-v2\.sndcdn\.com\/assets\/[^"]+\.js/g)].map((m) => m[0]).slice(-6);
      for (const s of scripts) {
        const js = await fetch(s, { signal: AbortSignal.timeout(8_000) }).then((r) => r.text()).catch(() => '');
        const m = js.match(/client_id:"([a-zA-Z0-9]{20,})"/) || js.match(/client_id=([a-zA-Z0-9]{20,})/);
        if (m) { scClientId = m[1]; break; }
      }
    }
    if (!scClientId) return null;
    const data = await fetch(`https://api-v2.soundcloud.com/search/tracks?q=${encodeURIComponent(titulo)}&client_id=${scClientId}&limit=5`,
      { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(8_000) }).then((r) => r.json());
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
      ? await soundcloudStream((await invidiousInfo(videoId(url)))?.datos?.title
        || await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, { signal: AbortSignal.timeout(8_000) }).then((r) => r.json()).then((d) => d.title || '').catch(() => ''))
      : null);
}


// --- trabajos asincronos (el proxy de Reverhost corta respuestas lentas) ---
const trabajos = new Map();
async function crearTrabajo(url, type) {
  const activos = [...trabajos.values()].filter((j) => j.estado === 'procesando').length;
  if (activos >= 3) return { id: '', estado: 'error', error: 'scraper ocupado, prueba en un minuto' };
  const id = crypto.randomBytes(8).toString('hex');
  const job = { id, estado: 'procesando', type, creado: Date.now() };
  trabajos.set(id, job);
  (async () => {
    try {
      const r = await resolver(url, type);
      if (!r) { job.estado = 'error'; job.error = 'ninguna fuente entregó el archivo'; return; }
      const ruta = `/tmp/job-${id}.bin`;
      await new Promise((res2, rej) => {
        const ws = fs.createWriteStream(ruta);
        let bytes = 0;
        const limite = setTimeout(() => { r.child?.kill('SIGKILL'); r.stream.destroy(new Error('timeout total')); }, 300_000);
        limite.unref?.();
        r.stream.on('data', (c) => { bytes += c.length; if (bytes > 100 * 1024 * 1024) { r.child?.kill('SIGKILL'); r.stream.destroy(new Error('archivo demasiado grande')); } });
        r.stream.pipe(ws); r.stream.on('error', (e) => { clearTimeout(limite); rej(e); });
        ws.on('finish', () => { clearTimeout(limite); res2(); }); ws.on('error', rej);
      });
      job.ruta = ruta; job.source = r.source; job.title = r.title || '';
      job.contentType = r.contentType || (type === 'audio' ? 'audio/mp4' : 'video/mp4');
      job.size = fs.statSync(ruta).size;
      job.estado = job.size > 1000 ? 'listo' : 'error';
      if (job.estado === 'error') job.error = 'archivo vacío';
    } catch (e) { job.estado = 'error'; job.error = String(e.message || e); }
    setTimeout(() => { trabajos.delete(id); if (job.ruta) fs.rm(job.ruta, { force: true }, () => {}); }, 600_000).unref();
  })();
  return job;
}

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://localhost');
  const json = (code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
  if (u.pathname === '/health') {
    return json(200, { ok: true, service: 'cocardo-scraper', ytDlp: tieneYtDlp, pot: tienePot, instancias: (await instanciasInvidious()).length, cookies: (() => { try { const c = process.env.YTDLP_COOKIES_FILE || '/etc/secrets/cookies.txt'; return fs.existsSync(c) ? fs.readFileSync(c, 'utf8').split('\n').filter((l) => l.includes('\t')).length : 0; } catch { return -1; } })(), uptimeSec: Math.floor(process.uptime()) });
  }
  if (KEY && req.headers['x-scraper-key'] !== KEY && u.searchParams.get('key') !== KEY) {
    return json(401, { ok: false, error: 'API key inválida' });
  }
  const url = u.searchParams.get('url') || '';
  try {

    if ((u.pathname === '/job' || u.pathname === '/info' || u.pathname === '/audio' || u.pathname === '/video') && (!/^https?:\/\//.test(url) || url.length > 2048)) return json(400, { ok: false, error: 'url inválida' });
    if (u.pathname === '/job') {
      const type = u.searchParams.get('type') === 'video' ? 'video' : 'audio';
      const job = await crearTrabajo(url, type);
      return json(202, { ok: true, id: job.id, estado: job.estado });
    }
    if (u.pathname.startsWith('/job/')) {
      const job = trabajos.get(u.pathname.slice(5));
      if (!job) return json(404, { ok: false, error: 'trabajo no encontrado' });
      return json(200, { ok: true, id: job.id, estado: job.estado, error: job.error || null, source: job.source || null, title: job.title || null, size: job.size || null });
    }
    if (u.pathname.startsWith('/file/')) {
      const job = trabajos.get(u.pathname.slice(6));
      if (!job || job.estado !== 'listo') return json(404, { ok: false, error: 'archivo no listo' });
      res.writeHead(200, { 'content-type': job.contentType, 'content-length': job.size, 'x-scraper-source': job.source || '', ...(job.title ? { 'x-title': encodeURIComponent(job.title) } : {}) });
      fs.createReadStream(job.ruta).pipe(res);
      return;
    }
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
