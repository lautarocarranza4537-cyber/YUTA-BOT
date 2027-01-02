// Nombres visibles para la IA: pushName del mensaje, contacto
// guardado (name/notify/verifiedName), participante de grupo y
// caché persistente por JID. La caché une LID y número telefónico
// cuando Baileys entrega el par alineado, así un autor citado se
// puede nombrar aunque ese mensaje no traiga pushName. Nunca se
// devuelve un número/JID como si fuera un nombre.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

const archivo = () => join(config.dataDir, 'nombres-contactos.json');
let cache = null;
let guardarTimer = null;

export function normalizarJidNombre(jid) {
  const valor = String(jid || '').trim();
  const m = valor.match(/^([^@:]+)(?::\d+)?@((?:s\.whatsapp\.net)|lid)$/i);
  if (!m) return '';
  return `${m[1]}@${m[2].toLowerCase()}`;
}

export function limpiarNombreVisible(nombre) {
  let limpio = String(nombre || '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^[@~]+/, '')
    .slice(0, 40)
    .trim();
  if (!limpio) return '';
  // Un JID, teléfono, URL o token largo no es un nombre visible.
  if (/@(?:s\.whatsapp\.net|lid|g\.us|newsletter)\b/i.test(limpio)) return '';
  if (/https?:\/\//i.test(limpio)) return '';
  if (/^\+?[\d\s().-]+$/.test(limpio) && limpio.replace(/\D/g, '').length >= 7) return '';
  if (/^[A-Za-z0-9_-]{28,}$/.test(limpio)) return '';
  // Quita un teléfono pegado al final sin borrar nombres con números
  // cortos tipo "Garci 2109".
  limpio = limpio.replace(/(?:\+?\d[\s().-]?){8,}\d\s*$/, '').trim();
  return limpio;
}

export function nombreDesdeContacto(contacto) {
  if (!contacto || typeof contacto !== 'object') return '';
  return limpiarNombreVisible(
    contacto.name || contacto.notify || contacto.verifiedName || contacto.username || '',
  );
}

function cargar() {
  if (cache) return cache;
  cache = {};
  try {
    const ruta = archivo();
    if (existsSync(ruta)) {
      const datos = JSON.parse(readFileSync(ruta, 'utf8'));
      if (datos && typeof datos === 'object' && !Array.isArray(datos)) {
        for (const [jid, entrada] of Object.entries(datos)) {
          const normalizado = normalizarJidNombre(jid);
          const nombre = limpiarNombreVisible(
            typeof entrada === 'string' ? entrada : entrada?.nombre,
          );
          if (normalizado && nombre) {
            cache[normalizado] = {
              nombre,
              actualizado: Number(entrada?.actualizado) || 0,
            };
          }
        }
      }
    }
  } catch {}
  return cache;
}

function guardarDiferido() {
  if (guardarTimer) return;
  guardarTimer = setTimeout(() => {
    guardarTimer = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      const ruta = archivo();
      writeFileSync(`${ruta}.tmp`, JSON.stringify(cargar()));
      renameSync(`${ruta}.tmp`, ruta);
    } catch {}
  }, 800);
  guardarTimer.unref?.();
}

function idsNormalizados(ids) {
  const lista = Array.isArray(ids) ? ids : [ids];
  return [...new Set(lista.map(normalizarJidNombre).filter(Boolean))];
}

// Registra el mismo nombre para todos los IDs alineados recibidos
// (por ejemplo participant @lid + participantAlt telefónico, o
// contacto id/lid/phoneNumber). Así cualquiera de las dos formas
// resuelve después, también en mensajes citados.
export function registrarNombreContacto(ids, nombreOContacto) {
  const nombre = typeof nombreOContacto === 'string'
    ? limpiarNombreVisible(nombreOContacto)
    : nombreDesdeContacto(nombreOContacto);
  const normalizados = idsNormalizados(ids);
  if (!nombre || !normalizados.length) return '';
  const datos = cargar();
  let cambio = false;
  for (const jid of normalizados) {
    if (datos[jid]?.nombre !== nombre) cambio = true;
    datos[jid] = { nombre, actualizado: Date.now() };
  }
  const entradas = Object.entries(datos)
    .sort((a, b) => (a[1].actualizado || 0) - (b[1].actualizado || 0));
  while (entradas.length > 2000) {
    const [viejo] = entradas.shift();
    delete datos[viejo];
    cambio = true;
  }
  if (cambio) guardarDiferido();
  return nombre;
}

export function registrarContactoConNombre(contacto) {
  if (!contacto || typeof contacto !== 'object') return '';
  return registrarNombreContacto(
    [contacto.id, contacto.lid, contacto.phoneNumber],
    contacto,
  );
}

export function nombreContactoCache(ids) {
  const datos = cargar();
  for (const jid of idsNormalizados(ids)) {
    const nombre = limpiarNombreVisible(datos[jid]?.nombre);
    if (nombre) return nombre;
  }
  return '';
}

function participanteCoincide(participante, ids) {
  const buscados = new Set(idsNormalizados(ids));
  if (!buscados.size || !participante) return false;
  return [participante.id, participante.lid, participante.phoneNumber]
    .map(normalizarJidNombre)
    .some((jid) => jid && buscados.has(jid));
}

// Prioridad pedida: owner Jonathan, pushName actual, contacto,
// participante de grupo y caché persistente. Cuando aparece un
// nombre nuevo se guarda asociado a todos los IDs conocidos.
export function resolverNombreVisible({
  pushName = '',
  ids = [],
  contacto = null,
  participantes = [],
  esOwner = false,
} = {}) {
  if (esOwner) {
    registrarNombreContacto(ids, 'Jonathan');
    return 'Jonathan';
  }
  const desdePush = limpiarNombreVisible(pushName);
  if (desdePush) {
    registrarNombreContacto(ids, desdePush);
    return desdePush;
  }
  const desdeContacto = nombreDesdeContacto(contacto);
  if (desdeContacto) {
    registrarNombreContacto(ids, desdeContacto);
    return desdeContacto;
  }
  const participante = (participantes || []).find((p) => participanteCoincide(p, ids));
  const desdeParticipante = nombreDesdeContacto(participante);
  if (desdeParticipante) {
    registrarNombreContacto(
      [...idsNormalizados(ids), participante.id, participante.lid, participante.phoneNumber],
      desdeParticipante,
    );
    return desdeParticipante;
  }
  return nombreContactoCache(ids);
}
