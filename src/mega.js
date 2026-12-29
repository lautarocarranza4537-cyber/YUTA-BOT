// Descarga de archivos públicos de MEGA (link file/...#clave).
import { createDecipheriv } from 'node:crypto';

function base64UrlToBuffer(texto) {
  return Buffer.from(texto.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}
function a32(buffer) {
  const out = [];
  for (let i = 0; i < buffer.length; i += 4) out.push(buffer.readUInt32BE(i));
  return out;
}
function de32(words) {
  const buffer = Buffer.alloc(words.length * 4);
  words.forEach((w, i) => buffer.writeUInt32BE(w >>> 0, i * 4));
  return buffer;
}

export async function descargarMega(url, maxBytes = 100 * 1024 * 1024) {
  const match = url.match(/mega\.(?:nz|co\.nz)\/(?:file|#!)\/([A-Za-z0-9_-]+)[#!]([A-Za-z0-9_-]+)/)
    || url.match(/mega\.(?:nz|co\.nz)\/#!([A-Za-z0-9_-]+)!([A-Za-z0-9_-]+)/);
  if (!match) {
    throw new Error('Pega un link de archivo de MEGA (mega.nz/file/…). Las carpetas no se pueden descargar así.');
  }
  const [, id, claveTexto] = match;
  const clave = a32(base64UrlToBuffer(claveTexto));
  if (clave.length < 8) throw new Error('Ese link de MEGA no trae la clave completa.');
  const key = de32([
    clave[0] ^ clave[4], clave[1] ^ clave[5],
    clave[2] ^ clave[6], clave[3] ^ clave[7],
  ]);
  const iv = de32([clave[4], clave[5], 0, 0]);

  const res = await fetch('https://g.api.mega.co.nz/cs?id=0&lang=es', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify([{ a: 'g', g: 1, ssl: 0, p: id }]),
    signal: AbortSignal.timeout(30_000),
  });
  const datos = await res.json().catch(() => null);
  const info = Array.isArray(datos) ? datos[0] : null;
  if (!info?.g) throw new Error('MEGA no entregó ese archivo (¿link vencido o privado?).');
  if (info.s > maxBytes) {
    throw new Error(`Ese archivo pesa ${(info.s / 1024 / 1024).toFixed(0)} MB y el límite es ${maxBytes / 1024 / 1024} MB.`);
  }
  // Nombre cifrado con AES-ECB usando la misma clave.
  let nombre = 'mega-archivo';
  try {
    const { createDecipheriv: dec } = await import('node:crypto');
    const decipher = dec('aes-128-ecb', key, null);
    decipher.setAutoPadding(false);
    const plano = Buffer.concat([
      decipher.update(base64UrlToBuffer(info.at)), decipher.final(),
    ]).toString('utf8');
    nombre = JSON.parse(plano.replace(/^MEGA/, '').replace(/\0+$/, '')).n || nombre;
  } catch {}
  const descarga = await fetch(info.g, { signal: AbortSignal.timeout(180_000) });
  if (!descarga.ok) throw new Error('MEGA rechazó la descarga.');
  const cifrado = Buffer.from(await descarga.arrayBuffer());
  const decipher = createDecipheriv('aes-128-ctr', key, iv);
  const buffer = Buffer.concat([decipher.update(cifrado), decipher.final()]);
  return { buffer: buffer.subarray(0, info.s), nombre, tamano: info.s };
}
