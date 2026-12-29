// Respaldo del estado de Cocardo Bot (sin economía).
// Guarda historial, recordatorios/notas (v3), colección/grupo (v4),
// memoria de la IA y banner personalizado en un JSON comprimido con
// rotación (máx. 7) dentro de DATA_DIR/backups. No sube nada a
// servicios externos ni al repo: con ¢backup el archivo te llega como
// documento de WhatsApp (copia fuera del servidor) y con ¢restaurar
// citando ese documento se recupera.

import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { config } from './config.js';

const MAX_BACKUPS = 7;
const MAX_RESTAURAR_BYTES = 10 * 1024 * 1024;
// Solo estos archivos entran/salen del respaldo (nunca sesión ni caché).
const ARCHIVOS = [
  'v3-state.json',
  'v4-state.json',
  'ia-memoria.json',
  'historial.json',
  'banner-custom.jpg',
  'banner-custom.mp4',
];
const backupsDir = join(config.dataDir, 'backups');

function nombreBackup(fecha = new Date()) {
  const s = fecha.toISOString().replace(/[:.]/g, '-').slice(0, 23);
  return `yuta-backup-${s}.json.gz`;
}

export function crearBackup() {
  const archivos = {};
  for (const nombre of ARCHIVOS) {
    const ruta = join(config.dataDir, nombre);
    if (!existsSync(ruta)) continue;
    const datos = readFileSync(ruta);
    if (!datos.length) continue;
    archivos[nombre] = nombre.endsWith('.json')
      ? { tipo: 'json', datos: datos.toString('utf8') }
      : { tipo: 'base64', datos: datos.toString('base64') };
  }
  const payload = {
    app: 'Cocardo Bot',
    version: 1,
    creado: new Date().toISOString(),
    archivos,
  };
  const buffer = gzipSync(Buffer.from(JSON.stringify(payload), 'utf8'));
  const nombre = nombreBackup();
  try {
    mkdirSync(backupsDir, { recursive: true });
    writeFileSync(join(backupsDir, nombre), buffer);
    podarBackups();
  } catch {
    // Disco no escribible: igual devolvemos el buffer para ¢backup.
  }
  return { nombre, buffer, incluidos: Object.keys(archivos) };
}

function podarBackups() {
  try {
    const files = readdirSync(backupsDir)
      .filter((f) => f.startsWith('yuta-backup-') && f.endsWith('.json.gz'))
      .map((f) => ({ f, t: statSync(join(backupsDir, f)).mtimeMs }))
      .sort((a, b) => a.t - b.t);
    while (files.length > MAX_BACKUPS) unlinkSync(join(backupsDir, files.shift().f));
  } catch {}
}

export function listarBackups() {
  try {
    return readdirSync(backupsDir)
      .filter((f) => f.startsWith('yuta-backup-') && f.endsWith('.json.gz'))
      .sort();
  } catch {
    return [];
  }
}

// Restaura desde el buffer de un documento ¢backup. Valida todo antes
// de tocar disco y escribe cada archivo de forma atómica (tmp+rename).
export function restaurarBackup(buffer) {
  if (!buffer?.length) throw new Error('El documento citado está vacío.');
  if (buffer.length > MAX_RESTAURAR_BYTES) {
    throw new Error('Ese archivo es demasiado grande para ser un backup de Cocardo Bot.');
  }
  let payload;
  try {
    const texto = buffer[0] === 0x1f && buffer[1] === 0x8b
      ? gunzipSync(buffer).toString('utf8')
      : buffer.toString('utf8');
    payload = JSON.parse(texto);
  } catch {
    throw new Error('Ese documento no es un backup válido de Cocardo Bot.');
  }
  if (payload?.app !== 'Cocardo Bot' || !payload.archivos || typeof payload.archivos !== 'object') {
    throw new Error('Ese documento no es un backup válido de Cocardo Bot.');
  }
  const aEscribir = [];
  for (const [nombre, entrada] of Object.entries(payload.archivos)) {
    if (!ARCHIVOS.includes(nombre)) continue; // lista blanca estricta
    if (entrada?.tipo === 'json' && typeof entrada.datos === 'string') {
      JSON.parse(entrada.datos); // debe ser JSON válido o no se restaura nada
      aEscribir.push([nombre, Buffer.from(entrada.datos, 'utf8')]);
    } else if (entrada?.tipo === 'base64' && typeof entrada.datos === 'string') {
      const datos = Buffer.from(entrada.datos, 'base64');
      if (datos.length > 5 * 1024 * 1024) throw new Error('El banner del backup es demasiado grande.');
      aEscribir.push([nombre, datos]);
    }
  }
  if (!aEscribir.length) throw new Error('El backup no trae datos para restaurar.');
  mkdirSync(config.dataDir, { recursive: true });
  for (const [nombre, datos] of aEscribir) {
    const destino = join(config.dataDir, nombre);
    const tmp = `${destino}.restore-tmp`;
    writeFileSync(tmp, datos);
    renameSync(tmp, destino);
  }
  return { restaurados: aEscribir.map(([n]) => n), creado: payload.creado || '' };
}

// Respaldo automático: uno al arrancar, diario y al apagar (SIGTERM
// de Render / SIGINT). Solo local; la copia fuera del servidor es el
// documento que manda ¢backup.
let timerDiario = null;
export function iniciarBackupAutomatico() {
  const seguro = () => { try { crearBackup(); } catch {} };
  seguro();
  if (!timerDiario) {
    timerDiario = setInterval(seguro, 24 * 60 * 60 * 1000);
    timerDiario.unref?.();
  }
  for (const senal of ['SIGTERM', 'SIGINT']) {
    process.once(senal, () => {
      seguro();
      process.exit(0);
    });
  }
}
