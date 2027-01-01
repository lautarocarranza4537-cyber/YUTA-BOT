// Configuración de Cocardo Bot.
// Todo se puede cambiar con variables de entorno en Render, sin tocar el código.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Cookies de YouTube vía variable de entorno (Cloady no tiene secret
// files): Jonathan pega YT_COOKIES_B64 (cookies.txt Netscape en base64,
// una sola línea) en el panel del host; acá se decodifica, se valida el
// formato y se escribe en DATA_DIR/cookies.txt con permisos 0600.
// NUNCA se loguean valores, solo la cantidad. Si el contenido es
// inválido se avisa y el bot sigue sin cookies, sin explotar.
function contarCookies(texto) {
  let total = 0;
  let youtube = 0;
  for (const linea of String(texto).split(/\r?\n/)) {
    const limpia = linea.replace(/^#HttpOnly_/, '');
    if (!limpia || limpia.startsWith('#')) continue;
    // Tabs normales, o espacios si el panel del host los convirtió.
    let campos = limpia.split('\t');
    if (campos.length < 7) campos = limpia.split(/\s+/);
    if (campos.length < 7) continue;
    total += 1;
    if (/(^|\.)(youtube\.com|google\.com|googlevideo\.com|youtube-nocookie\.com)$/i.test(campos[0].trim())) youtube += 1;
  }
  return { total, youtube };
}

function cargarCookiesDeEntorno(dataDir) {
  // Si Jonathan ya cargó cookies desde la página privada, esas mandan:
  // la variable de entorno no debe pisarlas en cada redespliegue.
  try {
    if (existsSync(join(dataDir, '.cookies-pagina'))) return { estado: 'ok' };
  } catch {}
  // Una sola variable, o en partes YT_COOKIES_B64_1, _2, ... si el panel
  // rechaza el valor largo ("invalid body").
  let b64 = (process.env.YT_COOKIES_B64 || '').trim();
  if (!b64 || b64.startsWith('#')) {
    const partes = [];
    for (let i = 1; i <= 20; i += 1) {
      const parte = (process.env[`YT_COOKIES_B64_${i}`] || '').trim();
      if (!parte) break;
      partes.push(parte);
    }
    if (partes.length) b64 = partes.join('');
  }
  const crudo = process.env.YT_COOKIES || '';
  if (!b64 && !crudo) return { estado: 'sin-variable' };
  try {
    let texto = crudo;
    if (b64) {
      // Acepta base64 (lo pedido) y también el cookies.txt crudo pegado
      // tal cual en la misma variable, por si el panel lo dejó pasar.
      texto = /\t|# Netscape|#HttpOnly_/.test(b64)
        ? b64.replace(/\\n/g, '\n').replace(/\\t/g, '\t')
        : Buffer.from(b64.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    }
    const { total, youtube } = contarCookies(texto);
    if (!total || !youtube) {
      console.log(`[cookies] YT_COOKIES${b64 ? '_B64' : ''} inválida: no parece un cookies.txt Netscape de YouTube (líneas de cookie: ${total}, de YouTube/Google: ${youtube}). Sigo sin cookies.`);
      return { estado: 'formato-invalido', total, youtube };
    }
    mkdirSync(dataDir, { recursive: true });
    const destino = join(dataDir, 'cookies.txt');
    const normalizado = texto.split(/\r?\n/).map((linea) => {
      const limpia = linea.replace(/^#HttpOnly_/, '');
      if (!limpia || limpia.startsWith('#') || limpia.includes('\t')) return linea;
      const campos = limpia.split(/\s+/);
      return campos.length >= 7 ? campos.slice(0, 6).concat(campos.slice(6).join(' ')).join('\t') : linea;
    }).join('\n');
    writeFileSync(destino, normalizado.endsWith('\n') ? normalizado : `${normalizado}\n`, { mode: 0o600 });
    console.log(`[cookies] ${total} cookies cargadas desde variable de entorno (${youtube} de YouTube/Google).`);
    return { file: destino, count: total, estado: 'ok' };
  } catch (error) {
    console.log(`[cookies] No pude cargar las cookies de la variable de entorno: ${error.message}. Sigo sin cookies.`);
    return { estado: 'error' };
  }
}

const dataDir = process.env.DATA_DIR || './data';
const cookiesEntorno = process.env.YTDLP_COOKIES_FILE ? null : cargarCookiesDeEntorno(dataDir);

function intEnv(name, fallback) {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const config = {
  botName: process.env.BOT_NAME || 'Cocardo Bot',
  ownerName: process.env.OWNER_NAME || 'Jonathan|Owner',

  // Número OWNER (Jonathan): comandos pesados/admin. Env OWNER_NUMBER
  // (PHONE_NUMBER queda como alias viejo).
  ownerNumber: (process.env.OWNER_NUMBER || process.env.PHONE_NUMBER || '5493513157041').replace(/\D/g, ''),
  // Número que se vincula como bot/subbot: el código sale para este.
  // Env PAIRING_NUMBER; default el subbot pedido por Jonathan.
  pairingNumber: (process.env.PAIRING_NUMBER || '5493513157041').replace(/\D/g, ''),
  // PAIRING_PAUSED=1: no pedir códigos (WhatsApp limita por número y
  // cada intento alimenta el rate-overlimit). Se reactiva quitándola.
  pairingPaused: process.env.PAIRING_PAUSED === '1',

  // Prefijo obligatorio antes de cada comando. Ej: ¢menu
  prefix: process.env.PREFIX || '¢', // mutable vía ¢setprefix, persiste en DATA_DIR/prefix.txt

  // Código de vinculación fijo opcional (8 caracteres). Se pone solo como
  // variable de entorno en Render, nunca en el repo: así el código es
  // siempre el mismo en cada reinicio y no hay que correr contra el
  // vencimiento de ~2 minutos de los códigos aleatorios.
  pairingCode: /^[A-Za-z0-9]{8}$/.test(process.env.PAIRING_CODE || '')
    ? process.env.PAIRING_CODE.toUpperCase()
    : '',

  port: intEnv('PORT', 3000),

  // Carpeta donde Baileys guarda la sesión de WhatsApp.
  // En Render, si contratas un disco persistente móntalo en /data
  // y pon AUTH_DIR=/data/session para no re-vincular en cada reinicio.
  authDir: process.env.AUTH_DIR || './session',

  // Carpeta de datos propios (banner personalizado del menú).
  // Con disco persistente en Render: DATA_DIR=/data/data
  dataDir,

  // Clave para usar la API de descargas desde fuera (header x-api-key).
  // Si queda vacía, la API queda abierta: en Render conviene poner una.
  apiKey: process.env.API_KEY || '',

  // Límites pensados para Render (poca RAM/disco): todo va en streaming.
  maxDownloadMb: intEnv('MAX_DOWNLOAD_MB', 50),
  maxDocumentMb: intEnv('MAX_DOCUMENT_MB', 100),
  maxDurationSec: intEnv('MAX_DURATION_SEC', 900),
  maxConcurrentStreams: intEnv('MAX_CONCURRENT_STREAMS', 1),
  streamTimeoutMs: intEnv('STREAM_TIMEOUT_MS', 10 * 60 * 1000),

  ytdlpPath: process.env.YTDLP_PATH || 'yt-dlp',
  ffmpegPath: process.env.FFMPEG_PATH || 'ffmpeg',
  // Runtime JS que yt-dlp usa para resolver los desafíos de YouTube.
  // En el Dockerfile ya viene Node, así que no hace falta instalar otro.
  ytdlpJsRuntime: process.env.YTDLP_JS_RUNTIME || 'node',
  // Clientes de YouTube que yt-dlp prueba. Desde IPs de datacenter como
  // Render, el cliente web suele caer en "Sign in to confirm you're not
  // a bot"; android_vr y tv normalmente pasan sin iniciar sesión.
  ytdlpPlayerClients: process.env.YTDLP_PLAYER_CLIENTS || 'tv_embedded,mediaconnect,mweb,tv',
  // Cookies opcionales (formato Netscape) para plataformas que piden
  // sesión. En Render se sube como Secret File llamado cookies.txt y
  // queda en /etc/secrets/cookies.txt. Nunca subirlas al repo.
  ytdlpCookiesFile: process.env.YTDLP_COOKIES_FILE || cookiesEntorno?.file || (process.env.RENDER ? '/etc/secrets/cookies.txt' : join(dataDir, 'cookies.txt')),
  // Cantidad de cookies cargadas (nunca valores): se expone en /health
  // para verificar la carga sin logs del host.
  cookiesCount: cookiesEntorno?.count || 0,
  cookiesEstado: cookiesEntorno?.estado || 'archivo',
  // PO Token provider (bgutil) corriendo en el mismo contenedor.
  potProviderUrl: process.env.POT_PROVIDER_URL || 'http://127.0.0.1:4416',

  // Proveedores públicos de descarga como respaldo para YouTube
  // cuando yt-dlp cae en el bloqueo anti-bot de la IP de Render.
  providersEnabled: process.env.PROVIDERS !== '0',
  // Proveedores públicos: podados 2026-12-31 tras fallar TODOS en dos
  // carreras reales (siputzx 404, davidcyril/agatz/vreden/giftedtech/
  // dreaded/maher fetch failed, ryzendesu 401, akuari 404). Quedan
  // PrinceTech (entregó MP3 real el 2026-12-30) y NexOracle (timeout,
  // no muerte comprobada). PROVIDER_URLS por env sigue mandando.
  providerUrls: (process.env.PROVIDER_URLS || [
    'https://api.princetechn.com/api/download/yt{type}?apikey=prince&url={url}',
    'https://api.nexoracle.com/downloader/yt-audio?apikey=free_key@maher_apis&url={url}',
  ].join(',')).split(',').map((u) => u.trim()).filter(Boolean),

  disableWhatsApp: process.env.DISABLE_WHATSAPP === '1',
};

config.phoneNumber = config.ownerNumber; // compat: owner
export const ownerJid = `${config.ownerNumber}@s.whatsapp.net`;

// Si las cookies vienen de archivo (secret file de Render o ./cookies.txt),
// contarlas igual para /health. Solo cantidad, jamás valores.
if (!config.cookiesCount) {
  try {
    if (existsSync(config.ytdlpCookiesFile)) {
      config.cookiesCount = contarCookies(readFileSync(config.ytdlpCookiesFile, 'utf8')).total;
    }
  } catch {}
}

/**
 * Guarda cookies pegadas por Jonathan en la página privada /cookies.
 * Valida formato Netscape de YouTube, escribe en DATA_DIR/cookies.txt
 * (0600, volumen persistente) y actualiza el estado sin reiniciar.
 * Nunca loguea valores, solo cantidades.
 */
export function guardarCookies(textoCrudo) {
  let texto = String(textoCrudo || '').trim();
  if (!texto) throw new Error('Pegá el contenido completo del cookies.txt.');
  if (!/\t|# Netscape|#HttpOnly_/.test(texto)) {
    // Quizás pegó el base64: decodificar.
    try {
      const decodificado = Buffer.from(texto.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
      if (/\t|# Netscape|#HttpOnly_/.test(decodificado)) texto = decodificado;
    } catch {}
  }
  texto = texto.replace(/\\n/g, '\n').replace(/\\t/g, '\t');
  const { total, youtube } = contarCookies(texto);
  if (!total || !youtube) {
    throw new Error(`Eso no parece un cookies.txt de YouTube (líneas de cookie: ${total}, de YouTube/Google: ${youtube}). Copialo completo, con tabulaciones.`);
  }
  const normalizado = texto.split(/\r?\n/).map((linea) => {
    const limpia = linea.replace(/^#HttpOnly_/, '');
    if (!limpia || limpia.startsWith('#') || limpia.includes('\t')) return linea;
    const campos = limpia.split(/\s+/);
    return campos.length >= 7 ? campos.slice(0, 6).concat(campos.slice(6).join(' ')).join('\t') : linea;
  }).join('\n');
  mkdirSync(dataDir, { recursive: true });
  const destino = join(dataDir, 'cookies.txt');
  writeFileSync(destino, normalizado.endsWith('\n') ? normalizado : `${normalizado}\n`, { mode: 0o600 });
  try { writeFileSync(join(dataDir, '.cookies-pagina'), new Date().toISOString(), { mode: 0o600 }); } catch {}
  config.ytdlpCookiesFile = destino;
  config.cookiesCount = total;
  config.cookiesEstado = 'ok';
  console.log(`[cookies] ${total} cookies actualizadas desde la página privada (${youtube} de YouTube/Google).`);
  return { total, youtube };
}
