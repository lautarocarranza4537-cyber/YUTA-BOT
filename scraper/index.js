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

const PORT = process.env.PORT || process.env.SERVER_PORT || 8080;
const KEY = process.env.SCRAPER_KEY || '';
const COOKIES_KEY = process.env.COOKIES_KEY || KEY;
const NOMBRE_HOST = process.env.SCRAPER_NAME || 'scraper';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
// Ruta de cookies: COOKIES_FILE explícita, o DATA_DIR si el host trae
// volumen persistente, o /tmp (efímero: re-pegar tras reinicios).
const RUTA_COOKIES = process.env.COOKIES_FILE
  || (process.env.DATA_DIR ? `${process.env.DATA_DIR.replace(/\/$/, '')}/cookies.txt` : '/tmp/cookies.txt');
const MARCA_PAGINA = `${RUTA_COOKIES}.pagina`;
// Las cookies guardadas desde la página privada ganan sobre las variables
// de entorno viejas al reiniciar (si el disco persiste).
const cookiesDePagina = (() => { try { return fs.existsSync(MARCA_PAGINA) && fs.existsSync(RUTA_COOKIES); } catch { return false; } })();
if (cookiesDePagina) process.env.YTDLP_COOKIES_FILE = RUTA_COOKIES;
if (!cookiesDePagina && process.env.YT_COOKIES) { try { fs.writeFileSync(RUTA_COOKIES, process.env.YT_COOKIES, { mode: 0o600 }); process.env.YTDLP_COOKIES_FILE = RUTA_COOKIES; } catch {} }
// Cookies en base64: sobreviven campos de una sola línea que truncan el
// archivo multilínea (así se perdieron en Reverhost).
if (!cookiesDePagina && process.env.YT_COOKIES_B64) { try { fs.writeFileSync(RUTA_COOKIES, Buffer.from(process.env.YT_COOKIES_B64, 'base64'), { mode: 0o600 }); process.env.YTDLP_COOKIES_FILE = RUTA_COOKIES; } catch {} }
if (!process.env.YTDLP_COOKIES_FILE && fs.existsSync(new URL('./cookies.txt', import.meta.url))) {
  process.env.YTDLP_COOKIES_FILE = new URL('./cookies.txt', import.meta.url).pathname;
}
// yt-dlp: binario del sistema, YTDLP_BIN, o uno subido junto al scraper /
// en /tmp (paneles Node sin Docker: HOKAS, Botkeep, Enzonic).
let YTDLP_BIN = process.env.YTDLP_BIN || 'yt-dlp';
for (const candidato of [process.env.YTDLP_BIN, './yt-dlp', '/tmp/yt-dlp'].filter(Boolean)) {
  try { if (fs.existsSync(candidato)) { YTDLP_BIN = candidato; break; } } catch {}
}
let tieneYtDlp = spawnSync(YTDLP_BIN, ['--version'], { timeout: 30000 }).status === 0;
// Bootstrap opcional (YTDLP_BOOTSTRAP=1): en paneles sin yt-dlp descarga
// el binario oficial standalone a /tmp verificando su SHA-256 contra el
// archivo de sumas de la misma release. Sin esto, las cookies guardadas
// no tienen efecto en esos hosts (Invidious/SoundCloud no las usan).
if (!tieneYtDlp && process.env.YTDLP_BOOTSTRAP === '1') {
  (async () => {
    try {
      const base = 'https://github.com/yt-dlp/yt-dlp/releases/latest/download';
      const sumas = await fetch(`${base}/SHA2-256SUMS`, { signal: AbortSignal.timeout(30_000) }).then((r) => r.text());
      const esperado = sumas.split('\n').find((l) => l.trim().endsWith('yt-dlp_linux'))?.trim().split(/\s+/)[0];
      if (!esperado) return;
      const binario = Buffer.from(await fetch(`${base}/yt-dlp_linux`, { signal: AbortSignal.timeout(180_000) }).then((r) => r.arrayBuffer()));
      if (crypto.createHash('sha256').update(binario).digest('hex') !== esperado) return;
      fs.writeFileSync('/tmp/yt-dlp', binario, { mode: 0o755 });
      if (spawnSync('/tmp/yt-dlp', ['--version'], { timeout: 60000 }).status === 0) {
        YTDLP_BIN = '/tmp/yt-dlp'; tieneYtDlp = true;
        console.log('[yt-dlp] binario oficial descargado y verificado en /tmp.');
      }
    } catch {}
  })();
}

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
      '-f', type === 'audio' ? 'bestaudio[ext=m4a]/bestaudio/best' : 'best[height<=720][ext=mp4]/best[height<=720]/best[ext=mp4]/best',
      '-o', '-', url];
    const cookies = process.env.YTDLP_COOKIES_FILE || '/etc/secrets/cookies.txt';
    try { if (fs.existsSync(cookies)) args.push('--cookies', cookies); } catch {}
    if (process.env.YT_PROXY) args.push('--proxy', process.env.YT_PROXY);
    if (process.env.POT_PROVIDER_URL) {
      args.push('--extractor-args', `youtubepot-bgutilhttp:base_url=${process.env.POT_PROVIDER_URL}`,
        '--extractor-args', 'youtube:player_client=tv_embedded,mediaconnect,mweb,tv;fetch_pot=always');
    }
    const child = spawn(YTDLP_BIN, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let errTail = '';
    child.stderr.on('data', (d) => { errTail = (errTail + d).slice(-600); });
    let listo = false;
    const timer = setTimeout(() => { if (!listo) { child.kill('SIGKILL'); resolve(null); } }, 45_000);
    child.stdout.once('data', (chunk) => {
      listo = true; clearTimeout(timer);
      child.stdout.unshift(chunk);
      resolve({ stream: child.stdout, source: 'yt-dlp', child });
    });
    child.on('error', () => { clearTimeout(timer); if (!listo) resolve(null); });
    child.on('close', () => { clearTimeout(timer); if (!listo) { if (errTail.trim()) console.log('[yt-dlp]', errTail.trim().split('\n').pop().slice(0, 200)); resolve(null); } });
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
  // Página privada de cookies (todos los hosts): pegar cookies.txt.
  // Protegida por COOKIES_KEY (o SCRAPER_KEY); sin clave configurada no
  // acepta nada. Nunca loguea valores, solo cantidades.
  if (u.pathname === '/cookies' && req.method === 'GET') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return res.end(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Cookies ${NOMBRE_HOST} · Cocardo</title>
<style>body{font-family:system-ui;background:#0b141a;color:#e9edef;margin:0;padding:18px}
input,textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #2a3942;background:#1f2c34;color:#e9edef;padding:12px;margin:8px 0;font-size:15px}
textarea{min-height:180px;font-family:monospace;font-size:12px}
button{width:100%;padding:15px;border:0;border-radius:10px;background:#00a884;color:#fff;font-size:17px;font-weight:700}
#estado{font-weight:700;min-height:24px}</style></head><body>
<h1>🍪 Cookies de ${NOMBRE_HOST}</h1>
<p>Página privada del scraper. Pegá tu <b>cookies.txt</b> completo y tocá actualizar.</p>
<input id="clave" type="password" placeholder="Tu clave de cookies" autocomplete="off">
<textarea id="cookies" placeholder="Pegá acá el contenido completo del cookies.txt"></textarea>
<button id="guardar" type="button">Actualizar cookies</button>
<p id="estado"></p>
<script>
const claveUrl = new URLSearchParams(window.location.search).get('clave');
if (claveUrl) {
  document.getElementById('clave').value = claveUrl;
  document.getElementById('cookies').focus();
}
document.getElementById('guardar').addEventListener('click', async () => {
  const estado = document.getElementById('estado');
  estado.textContent = 'Guardando…';
  try {
    const r = await fetch('/api/cookies', { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-cookies-key': document.getElementById('clave').value.trim() },
      body: JSON.stringify({ cookies: document.getElementById('cookies').value }) });
    const d = await r.json().catch(() => ({}));
    estado.textContent = r.ok ? ('✅ Listo: ' + d.total + ' cookies actualizadas (' + d.youtube + ' de YouTube/Google).')
      : ('⚠️ ' + (d.error || 'No se pudo guardar. Revisá la clave.'));
    if (r.ok) document.getElementById('cookies').value = '';
  } catch { estado.textContent = '⚠️ Error de red, probá de nuevo.'; }
});
</script></body></html>`);
  }
  if (u.pathname === '/api/cookies' && req.method === 'POST') {
    if (!COOKIES_KEY) return json(503, { ok: false, error: 'Falta configurar COOKIES_KEY en este host.' });
    const claveRecibida = Buffer.from(String(req.headers['x-cookies-key'] || ''));
    const claveEsperada = Buffer.from(COOKIES_KEY);
    if (claveRecibida.length !== claveEsperada.length || !crypto.timingSafeEqual(claveRecibida, claveEsperada)) return json(401, { ok: false, error: 'Clave inválida.' });
    let cuerpo = '';
    for await (const chunk of req) { cuerpo += chunk; if (cuerpo.length > 262144) return json(413, { ok: false, error: 'Demasiado grande.' }); }
    let texto = '';
    try { texto = String(JSON.parse(cuerpo)?.cookies || '').trim(); } catch {}
    if (texto && !/\t|# Netscape|#HttpOnly_/.test(texto)) {
      try {
        const decodificado = Buffer.from(texto.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
        if (/\t|# Netscape|#HttpOnly_/.test(decodificado)) texto = decodificado;
      } catch {}
    }
    texto = texto.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
    let total = 0; let youtube = 0;
    const normalizado = texto.split(/\r?\n/).map((linea) => {
      const limpia = linea.replace(/^#HttpOnly_/, '');
      if (!limpia || limpia.startsWith('#')) return linea;
      let campos = limpia.split('\t');
      if (campos.length < 7) campos = limpia.split(/\s+/);
      if (campos.length < 7) return linea;
      total += 1;
      if (/(^|\.)(youtube\.com|google\.com|googlevideo\.com|youtube-nocookie\.com)$/i.test(campos[0].trim())) youtube += 1;
      return campos.slice(0, 6).concat(campos.slice(6).join(' ')).join('\t');
    }).join('\n');
    if (!total || !youtube) return json(400, { ok: false, error: `Eso no parece un cookies.txt de YouTube (líneas: ${total}, YouTube/Google: ${youtube}).` });
    try { fs.mkdirSync(RUTA_COOKIES.replace(/\/[^/]*$/, ''), { recursive: true }); } catch {}
    fs.writeFileSync(RUTA_COOKIES, normalizado.endsWith('\n') ? normalizado : `${normalizado}\n`, { mode: 0o600 });
    try { fs.writeFileSync(MARCA_PAGINA, new Date().toISOString()); } catch {}
    process.env.YTDLP_COOKIES_FILE = RUTA_COOKIES;
    console.log(`[cookies] ${total} cookies actualizadas desde la página privada (${youtube} de YouTube/Google).`);
    return json(200, { ok: true, total, youtube, ytDlp: tieneYtDlp });
  }
  if (u.pathname === '/health') {
    return json(200, { ok: true, service: 'cocardo-scraper', ytDlp: tieneYtDlp, pot: tienePot, instancias: (await instanciasInvidious()).length, cookiesKey: Boolean(COOKIES_KEY), cookies: (() => { try { const c = process.env.YTDLP_COOKIES_FILE || '/etc/secrets/cookies.txt'; return fs.existsSync(c) ? fs.readFileSync(c, 'utf8').split('\n').filter((l) => l.includes('\t')).length : 0; } catch { return -1; } })(), uptimeSec: Math.floor(process.uptime()) });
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
