// Configuración de Cocardo Bot.
// Todo se puede cambiar con variables de entorno en Render, sin tocar el código.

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
  dataDir: process.env.DATA_DIR || './data',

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
  ytdlpCookiesFile: process.env.YTDLP_COOKIES_FILE || (process.env.RENDER ? '/etc/secrets/cookies.txt' : './cookies.txt'),
  // PO Token provider (bgutil) corriendo en el mismo contenedor.
  potProviderUrl: process.env.POT_PROVIDER_URL || 'http://127.0.0.1:4416',

  // Proveedores públicos de descarga como respaldo para YouTube
  // cuando yt-dlp cae en el bloqueo anti-bot de la IP de Render.
  providersEnabled: process.env.PROVIDERS !== '0',
  providerUrls: (process.env.PROVIDER_URLS || [
    'https://api.siputzx.my.id/api/d/yt{type}?url={url}',
    'https://api.davidcyriltech.my.id/download/yt{type}?url={url}',
    'https://api.agatz.xyz/api/yt{type}?url={url}',
    'https://api.vreden.my.id/api/yt{type}?url={url}',
    'https://api.ryzendesu.vip/api/downloader/yt{type}?url={url}',
    'https://api.akuari.my.id/downloader/youtube?link={url}',
    'https://api.giftedtech.my.id/api/download/yt{type}?apikey=gifted&url={url}',
    'https://api.dreaded.site/api/ytdl/audio?url={url}',
    'https://api.princetechn.com/api/download/yt{type}?apikey=prince&url={url}',
    'https://api.maher-zubair.tech/download/yt{type}?url={url}',
    'https://api.nexoracle.com/downloader/yt-audio?apikey=free_key@maher_apis&url={url}',
  ].join(',')).split(',').map((u) => u.trim()).filter(Boolean),

  disableWhatsApp: process.env.DISABLE_WHATSAPP === '1',
};

config.phoneNumber = config.ownerNumber; // compat: owner
export const ownerJid = `${config.ownerNumber}@s.whatsapp.net`;
