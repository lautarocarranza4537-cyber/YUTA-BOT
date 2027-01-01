// Banner del menú: por defecto rota entre las fotos de assets/banners,
// y con ¢setbanner se puede poner una imagen o GIF propio.
// El banner personalizado se guarda en DATA_DIR (en Render free se pierde
// al reiniciar, igual que la sesión; con disco persistente queda fijo).

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';

const assetsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'banners');
const customBase = join(config.dataDir, 'banner-custom');
const EXTENSIONS = { image: 'jpg', video: 'mp4' };

function customBannerPath() {
  for (const [kind, ext] of Object.entries(EXTENSIONS)) {
    const path = `${customBase}.${ext}`;
    if (existsSync(path)) return { kind, path };
  }
  return null;
}

// Devuelve el contenido listo para sendMessage: { image } o
// { video, gifPlayback: true } si el banner es un GIF/video.
let cachedDefault = null;
let cachedCustom = null;
export function getBanner() {
  try {
    return getBannerInterno();
  } catch {
    // Banner ilegible / DATA_DIR sin permisos: menú sin foto, no explotar.
    return null;
  }
}
function getBannerInterno() {
  const custom = customBannerPath();
  if (custom) {
    try {
    const mtime = statSync(custom.path).mtimeMs;
    if (!cachedCustom || cachedCustom.path !== custom.path || cachedCustom.mtime !== mtime) {
      const buffer = readFileSync(custom.path);
      if (buffer.length < 100) throw new Error('banner corrupto');
      cachedCustom = {
        path: custom.path, mtime,
        contenido: custom.kind === 'video'
          ? { video: buffer, gifPlayback: true }
          : { image: buffer },
      };
    }
    return cachedCustom.contenido;
    } catch {
      // Banner personalizado corrupto/ilegible: caer al de fábrica.
      cachedCustom = null;
    }
  }
  // Banner predeterminado: animación de Muse (GIF).
  const museGif = join(assetsDir, 'banner-cocardo.mp4.b64');
  if (existsSync(museGif)) {
    if (!cachedDefault) {
      cachedDefault = {
        video: Buffer.from(readFileSync(museGif, 'utf8'), 'base64'),
        gifPlayback: true,
      };
    }
    return cachedDefault;
  }
  const files = existsSync(assetsDir)
    ? readdirSync(assetsDir).filter((f) => /\.(jpe?g|png|webp)(\.b64)?$/i.test(f))
    : [];
  if (!files.length) return null;
  // Preferir los .b64 (así viajan en el repo) y no duplicar la misma foto.
  const b64 = files.filter((f) => f.endsWith('.b64'));
  const pool = b64.length ? b64 : files;
  // La foto de Cocardo es el banner principal del menú.
  const file = pool.find((f) => f.includes('okkotsu'))
    || pool[Math.floor(Math.random() * pool.length)];
  if (!cachedDefault) {
    const raw = readFileSync(join(assetsDir, file));
    cachedDefault = { image: file.endsWith('.b64') ? Buffer.from(raw.toString(), 'base64') : raw };
  }
  return cachedDefault;
}

export function setBanner(buffer, kind) {
  try {
    mkdirSync(config.dataDir, { recursive: true });
    clearBanner();
    writeFileSync(`${customBase}.${EXTENSIONS[kind]}`, buffer);
    cachedCustom = null;
  } catch {
    throw new Error('No pude guardar el banner: el disco de datos no es escribible en este momento.');
  }
}

export function clearBanner() {
  cachedCustom = null;
  for (const ext of Object.values(EXTENSIONS)) {
    try { rmSync(`${customBase}.${ext}`, { force: true }); } catch {}
  }
}

let cachedAudio = null;
export function getBannerAudio() {
  try {
    const f = join(assetsDir, 'banner-cocardo.mp3.b64');
    if (!existsSync(f)) return null;
    if (!cachedAudio) cachedAudio = Buffer.from(readFileSync(f, 'utf8'), 'base64');
    return cachedAudio;
  } catch { return null; }
}

let cachedThumb = null;
// Miniatura JPG del banner para la vista previa grande del menú en un
// solo mensaje (externalAdReply). Si el banner personalizado es imagen,
// se usa esa; si es GIF/video, la foto de fábrica de Cocardo.
export function getBannerThumbnail() {
  try {
    const custom = customBannerPath();
    if (custom?.kind === 'image') {
      const buffer = readFileSync(custom.path);
      if (buffer.length >= 100) return buffer;
    }
    if (!cachedThumb) {
      const f = join(assetsDir, 'banner-cocardo.jpg.b64');
      if (!existsSync(f)) return null;
      cachedThumb = Buffer.from(readFileSync(f, 'utf8'), 'base64');
    }
    return cachedThumb;
  } catch { return null; }
}
