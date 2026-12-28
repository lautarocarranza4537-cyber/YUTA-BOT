// Banner del menú: por defecto rota entre las fotos de assets/banners,
// y con ¢setbanner se puede poner una imagen o GIF propio.
// El banner personalizado se guarda en DATA_DIR (en Render free se pierde
// al reiniciar, igual que la sesión; con disco persistente queda fijo).

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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
export function getBanner() {
  const custom = customBannerPath();
  if (custom) {
    const buffer = readFileSync(custom.path);
    return custom.kind === 'video'
      ? { video: buffer, gifPlayback: true }
      : { image: buffer };
  }
  const files = existsSync(assetsDir)
    ? readdirSync(assetsDir).filter((f) => /\.(jpe?g|png|webp)(\.b64)?$/i.test(f))
    : [];
  if (!files.length) return null;
  // Preferir los .b64 (así viajan en el repo) y no duplicar la misma foto.
  const b64 = files.filter((f) => f.endsWith('.b64'));
  const pool = b64.length ? b64 : files;
  // La foto de Yuta Okkotsu es el banner principal del menú.
  const file = pool.find((f) => f.includes('okkotsu'))
    || pool[Math.floor(Math.random() * pool.length)];
  if (!cachedDefault) {
    const raw = readFileSync(join(assetsDir, file));
    cachedDefault = { image: file.endsWith('.b64') ? Buffer.from(raw.toString(), 'base64') : raw };
  }
  return cachedDefault;
}

export function setBanner(buffer, kind) {
  mkdirSync(config.dataDir, { recursive: true });
  clearBanner();
  writeFileSync(`${customBase}.${EXTENSIONS[kind]}`, buffer);
}

export function clearBanner() {
  for (const ext of Object.values(EXTENSIONS)) {
    rmSync(`${customBase}.${ext}`, { force: true });
  }
}
