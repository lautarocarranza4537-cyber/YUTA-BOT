// Canal de WhatsApp (newsletter) de Cocardo Bot.
//
// Canal predeterminado de Jonathan (link público que él pasó).
// canal: muestra el canal predeterminado.
// enviar (citando media) / enviar <texto>: publica en el canal.
// subirvoz (citando un audio): nota de voz a Estados de WhatsApp.
//
// Todo owner-only estricto (gate en commands.js): publicar en el
// canal es personal de Jonathan, nadie más puede dispararlo.
//
// API Baileys (newsletter): el JID del canal es <id>@newsletter y
// sock.newsletterMetadata('invite', codigo) resuelve el link
// https://whatsapp.com/channel/<codigo> a la metadata, incluido
// viewer_metadata.role ('OWNER' | 'ADMIN' | 'SUBSCRIBER' | 'GUEST')
// cuando WhatsApp lo expone. Publicar es sendMessage al JID
// @newsletter con el contenido normal (texto/imagen/video/sticker/
// audio PTT/documento); Baileys sube la media como newsletter media.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';
import { resolverJidTelefono, normalizarJid } from './jid.js';
import { camposNotaVoz } from './ondas.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix };

export const CANAL_PREDETERMINADO = {
  invite: '0029VbEHx46KWEKxcRLf3z3x',
  link: 'https://whatsapp.com/channel/0029VbEHx46KWEKxcRLf3z3x',
};

const archivoCanal = () => join(config.dataDir, 'canal.json');

// Topes de enviar al canal: mucho más altos que el genérico de
// media citada (180 s/32 MB), porque una nota de voz o un video de
// canal duran más. Audio/video hasta 30 min; el tamaño manda en
// video/documento (WhatsApp acepta ~100 MB, pero el bot tiene
// 1 GB de RAM: 64 MB en buffer es el techo seguro). El audio se
// re-codifica a Opus adaptativo, así 30 min quedan en ~7-14 MB.
const MB_CANAL = 1024 * 1024;
export const TOPES_ENVIAR_CANAL = {
  maxSecondsByKind: { audio: 1800, video: 1800, sticker: 60, image: 0, document: 0 },
  maxBytesByKind: {
    audio: 64 * MB_CANAL, video: 64 * MB_CANAL, document: 64 * MB_CANAL,
    image: 32 * MB_CANAL, sticker: 8 * MB_CANAL,
  },
};

export const TOPES_SUBIRVOZ = {
  maxSecondsByKind: { audio: 600 },
  maxBytesByKind: { audio: 64 * MB_CANAL },
};
// Bitrate Opus de estado: música audible, sin filtros de voz.
export function bitrateVozEstado(segundos) {
  if (!segundos || segundos <= 180) return '96k';
  if (segundos <= 360) return '80k';
  return '64k';
}

// Bitrate Opus según duración: corto suena mejor, largo pesa poco.
export function bitrateVozCanal(segundos) {
  if (!segundos || segundos <= 600) return '64k';
  if (segundos <= 1200) return '48k';
  return '32k';
}

export function cargarCanal() {
  try {
    if (!existsSync(archivoCanal())) return null;
    const datos = JSON.parse(readFileSync(archivoCanal(), 'utf8'));
    // Solo vale la caché del canal predeterminado; un canal.json
    // viejo de aggcanal se ignora y se reemplaza al resolver.
    if (datos?.jid?.endsWith('@newsletter') && datos.invite === CANAL_PREDETERMINADO.invite) return datos;
  } catch {}
  return null;
}

// Caché en memoria del canal: las descargas piden el contextInfo
// en cada envío y no deben tocar disco ni esperar red (ver
// contextoDescargaCanal). guardarCanal la mantiene al día.
let canalEnMemoria;
let resolviendoEnFondo = null;

function guardarCanal(datos) {
  mkdirSync(config.dataDir, { recursive: true });
  writeFileSync(archivoCanal(), JSON.stringify(datos, null, 2));
  canalEnMemoria = datos;
}

// La caché guarda JID/nombre/rol, pero el canal puede cambiar de
// nombre: si la caché tiene más de 15 min se refresca la metadata
// antes de publicar (y el comando canal siempre refresca), así la
// confirmación dice el nombre actual y no el viejo. Si el refresco
// falla se usa la caché tal cual, sin frenar la publicación.
export const REFRESCO_CANAL_MS = 15 * 60 * 1000;
const TIMEOUT_METADATA_MS = 6000;

function cacheVencida(canal) {
  const marca = Date.parse(canal?.actualizadoEn || canal?.guardadoEn || '');
  return !Number.isFinite(marca) || Date.now() - marca > REFRESCO_CANAL_MS;
}

async function pedirMetadataCanal(sock) {
  let temporizador;
  try {
    return await Promise.race([
      sock.newsletterMetadata('invite', CANAL_PREDETERMINADO.invite),
      new Promise((_, rechazar) => {
        temporizador = setTimeout(() => rechazar(new Error('metadata timeout')), TIMEOUT_METADATA_MS);
      }),
    ]);
  } finally {
    clearTimeout(temporizador);
  }
}

// Resuelve el JID del canal predeterminado la primera vez y lo
// cachea en DATA_DIR/canal.json; después usa la caché, refrescando
// nombre/rol cuando venció o cuando se fuerza (comando canal).
export async function resolverCanal(sock, { forzar = false } = {}) {
  if (canalEnMemoria === undefined) canalEnMemoria = cargarCanal();
  const cacheado = canalEnMemoria;
  if (cacheado && !forzar && !cacheVencida(cacheado)) return cacheado;
  if (typeof sock?.newsletterMetadata !== 'function') {
    if (cacheado) return cacheado;
    throw new Error('Esta versión de Baileys no expone la API de canales.');
  }
  let meta = null;
  try {
    meta = await pedirMetadataCanal(sock);
  } catch {}
  const jid = jidDeMetadata(meta);
  if (!meta || !jid.endsWith('@newsletter')) {
    // Refresco fallido con caché: se sigue con lo guardado (nombre
    // viejo incluido) y se reintenta en el próximo uso, porque no
    // se toca actualizadoEn.
    if (cacheado) return cacheado;
    throw new Error('No pude resolver el canal predeterminado. Probá de nuevo en un rato.');
  }
  const rol = meta.viewer_metadata?.role || cacheado?.rol || null;
  if (!cacheado && rol && !['ADMIN', 'OWNER'].includes(rol)) {
    throw new Error(`En el canal predeterminado tu rol es ${rol}, no admin. Solo se puede publicar donde sos admin o dueño.`);
  }
  const ahora = new Date().toISOString();
  const canal = {
    jid,
    nombre: nombreDeMetadata(meta) || cacheado?.nombre || 'Canal de Cocardo',
    invite: CANAL_PREDETERMINADO.invite,
    rol,
    guardadoEn: cacheado?.guardadoEn || ahora,
    actualizadoEn: ahora,
  };
  guardarCanal(canal);
  return canal;
}

// contextInfo para que una descarga (play/tt/ig/mp4/…) se vea como
// reenviada del canal de Jonathan, con el "Ver canal" debajo, igual
// que al reenviar a mano desde un canal. Pedido 2027-01-02.
// forwardedNewsletterMessageInfo es campo real del proto de Baileys
// (ContextInfo: newsletterJid/newsletterName/serverMessageId,
// verificado encode/decode); serverMessageId 1 alcanza para que el
// cliente arme el enlace al canal — que se muestre "Ver canal"
// depende del cliente de WhatsApp de quien recibe.
// NUNCA bloquea la descarga: devuelve al instante lo cacheado en
// memoria/disco y, si venció o falta, refresca en segundo plano
// (deduplicado) para el próximo envío. Sin canal resuelto todavía
// devuelve null y la descarga sale normal, sin marca.
export function contextoDescargaCanal(sock) {
  if (canalEnMemoria === undefined) canalEnMemoria = cargarCanal();
  const canal = canalEnMemoria;
  if ((!canal || cacheVencida(canal)) && sock && !resolviendoEnFondo) {
    resolviendoEnFondo = resolverCanal(sock)
      .catch(() => null)
      .finally(() => { resolviendoEnFondo = null; });
  }
  if (!canal?.jid?.endsWith('@newsletter')) return null;
  return {
    forwardingScore: 1,
    isForwarded: true,
    forwardedNewsletterMessageInfo: {
      newsletterJid: canal.jid,
      newsletterName: canal.nombre || 'Canal de Cocardo',
      serverMessageId: 1,
    },
  };
}

// Solo para harness: olvida la caché en memoria.
export function _resetContextoCanal() {
  canalEnMemoria = undefined;
  resolviendoEnFondo = null;
}

// Acepta link completo, link con parámetros, código suelto o JID.
export function codigoDeLinkCanal(input) {
  const texto = String(input || '').trim();
  const link = texto.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/i);
  if (link) return { tipo: 'invite', clave: link[1] };
  if (/^\d+@newsletter$/.test(texto)) return { tipo: 'jid', clave: texto };
  if (/^[A-Za-z0-9_-]{10,}$/.test(texto)) return { tipo: 'invite', clave: texto };
  return null;
}

function nombreDeMetadata(meta) {
  const nombre = meta?.thread_metadata?.name?.text || meta?.thread_metadata?.name
    || meta?.name?.text || meta?.name || '';
  return String(nombre).trim();
}

function jidDeMetadata(meta) {
  const id = String(meta?.id || '').trim();
  if (!id) return '';
  return id.includes('@') ? id : `${id}@newsletter`;
}

function desenvolver(m) {
  return m?.ephemeralMessage?.message
    || m?.viewOnceMessage?.message
    || m?.viewOnceMessageV2?.message
    || m?.documentWithCaptionMessage?.message
    || m || {};
}

function contextoDe(message) {
  const m = desenvolver(message?.message);
  return m.extendedTextMessage?.contextInfo
    || m.imageMessage?.contextInfo
    || m.videoMessage?.contextInfo
    || m.documentMessage?.contextInfo
    || m.audioMessage?.contextInfo
    || m.stickerMessage?.contextInfo
    || {};
}

// Mensaje sintético con una media citada puntual, para reusar
// downloadQuotedMedia de commands.js (con sus topes de tamaño).
function mensajeConCitada(message, citada) {
  return {
    key: message.key,
    message: {
      extendedTextMessage: {
        text: '',
        contextInfo: {
          stanzaId: contextoDe(message).stanzaId,
          participant: contextoDe(message).participant,
          quotedMessage: citada,
        },
      },
    },
  };
}

async function audioComoVoz(ctx, media, bitrate = null) {
  // Nota de voz de canal: Ogg/Opus mono 48 kHz con ptt:true, igual
  // que sendvoice. Si ffmpeg falla y el original ya es Ogg, va ese.
  const ext = { 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/webm': 'webm' }[
    String(media.data?.mimetype || '').split(';')[0].trim()
  ] || 'ogg';
  const segundos = Number(media.data?.seconds) || 0;
  try {
    const ogg = await ctx.ffmpegFromBuffer(media.buffer, ext, (input) => [
      '-hide_banner', '-loglevel', 'error', '-i', input, '-vn',
      '-ac', '1', '-ar', '48000',
      '-codec:a', 'libopus', '-b:a', bitrate || bitrateVozCanal(segundos),
      '-compression_level', '0', '-f', 'ogg', 'pipe:1',
    ], {
      // 30 min de audio en 0,5 vCPU necesita más que 90 s.
      timeoutMs: Math.min(600_000, Math.max(90_000, segundos * 400)),
      maxOutputBytes: 32 * MB_CANAL,
    });
    if (ogg?.length) return ogg;
  } catch {}
  if (media.buffer.subarray(0, 4).toString() === 'OggS') return media.buffer;
  throw new Error('No pude convertir ese audio a nota de voz.');
}

async function publicarEnCanal(ctx, canal, contenido) {
  try {
    await ctx.sock.sendMessage(canal.jid, contenido);
  } catch (e) {
    throw new Error(`WhatsApp no dejó publicar en el canal *${canal.nombre || 'predeterminado'}*. Revisá que sigas siendo admin del canal y probá de nuevo. (${String(e?.message || e).slice(0, 120)})`);
  }
}


// Contactos conocidos persistidos para la audiencia de Estados:
// cada mensaje/contacto/chat que Baileys ve deja su par LID->PN o
// su JID telefónico en DATA_DIR/contactos-estado.json. Sin esto la
// audiencia dependía solo de grupos/XP del momento.
const archivoContactos = () => join(config.dataDir, 'contactos-estado.json');
let contactosCache = null;
let guardadoContactos = null;
function cargarContactos() {
  if (contactosCache) return contactosCache;
  try {
    const d = JSON.parse(readFileSync(archivoContactos(), 'utf8'));
    contactosCache = { pn: Array.isArray(d?.pn) ? d.pn : [], pares: d?.pares || {} };
  } catch { contactosCache = { pn: [], pares: {} }; }
  return contactosCache;
}
function guardarContactosDiferido() {
  if (guardadoContactos) return;
  guardadoContactos = setTimeout(() => {
    guardadoContactos = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      const c = cargarContactos();
      writeFileSync(archivoContactos(), JSON.stringify({
        pn: [...new Set(c.pn)].slice(-2000), pares: c.pares,
      }));
    } catch {}
  }, 2000);
  guardadoContactos.unref?.();
}
// Registra un JID y su alt alineado (participant/participantAlt,
// contacto id/lid, chat id). Solo guarda telefónicos y pares LID->PN.
export function registrarContactoConocido(jid, alt = '') {
  try {
    const c = cargarContactos();
    let cambio = false;
    for (const valor of [jid, alt]) {
      const n = normalizarJid(valor);
      if (n?.endsWith('@s.whatsapp.net') && !c.pn.includes(n)) { c.pn.push(n); cambio = true; }
    }
    const a = normalizarJid(jid); const b = normalizarJid(alt);
    const lid = a?.endsWith('@lid') ? a : b?.endsWith('@lid') ? b : null;
    const pn = a?.endsWith('@s.whatsapp.net') ? a : b?.endsWith('@s.whatsapp.net') ? b : null;
    if (lid && pn && c.pares[lid] !== pn) { c.pares[lid] = pn; cambio = true; }
    if (cambio) guardarContactosDiferido();
  } catch {}
}

// Audiencia de Estados: Baileys exige statusJidList (a quién se le
// cifra/entrega el estado); sin lista, WhatsApp puede no mostrarlo
// a nadie. CLAVE (bug 2027-01-02, solo lo veía Jonathan): la lista
// mezclaba JIDs @lid sin resolver — participantes de grupo en modo
// LID, XP y chats guardados como LID — y esos destinatarios no
// reciben el estado; solo el propio número telefónico lo veía.
// Ahora TODO se resuelve a JID telefónico (@s.whatsapp.net) vía
// alt alineado, pares persistidos y lidMapping.getPNForLID; el LID
// que no resuelve se descarta y se cuenta en el diagnóstico.
// Fuentes: owner, contactos persistidos, participantes de grupos
// (phoneNumber/id/lid), chats bot-on y usuarios XP. Tope 512.
// Devuelve el array con .diagnostico {pn, lidSinResolver, privacidad}.
export async function audienciaEstado(sock, ctx = {}) {
  const candidatos = []; // [jid, alt]
  const agregar = (jid, alt = '') => { if (jid) candidatos.push([jid, alt]); };
  agregar(sock?.user?.id);
  if (config.ownerNumber) agregar(`${config.ownerNumber}@s.whatsapp.net`);
  agregar(ctx.jid);
  agregar(ctx.message?.key?.participant, ctx.message?.key?.participantAlt || ctx.message?.key?.participantPn);
  agregar(ctx.message?.key?.remoteJid, ctx.message?.key?.remoteJidAlt || ctx.message?.key?.remoteJidPn);
  const contactos = cargarContactos();
  for (const pn of contactos.pn) agregar(pn);
  for (const [lid, pn] of Object.entries(contactos.pares)) agregar(lid, pn);
  for (const archivo of ['bot-chats.json', 'teto-estado.json']) {
    try {
      const datos = JSON.parse(readFileSync(join(config.dataDir, archivo), 'utf8'));
      for (const jid of Object.keys(datos || {})) agregar(jid);
      for (const jid of Object.keys(datos?.xp || {})) agregar(jid);
    } catch {}
  }
  try {
    const grupos = await Promise.race([
      sock.groupFetchAllParticipating(),
      new Promise((_, rechazar) => setTimeout(() => rechazar(new Error('timeout')), 8000)),
    ]);
    for (const grupo of Object.values(grupos || {})) {
      for (const participante of grupo?.participants || []) {
        // En grupos LID, id=@lid y phoneNumber=@s.whatsapp.net (o al
        // revés según addressingMode): van como par alineado.
        agregar(participante.id, participante.phoneNumber || participante.lid || '');
        if (participante.phoneNumber) agregar(participante.phoneNumber, participante.lid || participante.id);
        if (participante.lid) agregar(participante.lid, participante.phoneNumber || '');
      }
    }
  } catch {}
  const pnSet = new Set();
  let lidSinResolver = 0;
  const vistos = new Set();
  for (const [jid, alt] of candidatos) {
    const clave = `${normalizarJid(jid) || jid}|${normalizarJid(alt) || ''}`;
    if (vistos.has(clave)) continue;
    vistos.add(clave);
    const n = normalizarJid(jid);
    if (!n || (!n.endsWith('@s.whatsapp.net') && !n.endsWith('@lid'))) continue;
    const pn = await resolverJidTelefono(jid, { alt, sock }).catch(() => null)
      || (n.endsWith('@lid') ? contactos.pares[n] : null);
    if (pn) { pnSet.add(pn); registrarContactoConocido(jid, pn); }
    else if (n.endsWith('@lid')) lidSinResolver += 1;
    if (pnSet.size >= 512) break;
  }
  // Privacidad de estados de la cuenta: si está en "nadie" o "solo
  // compartir con" vacío, WhatsApp puede no mostrarlo aunque la
  // lista vaya bien; se reporta en la confirmación, sin números.
  let privacidad = null;
  try {
    const ajustes = await Promise.race([
      sock.fetchPrivacySettings?.(),
      new Promise((r) => setTimeout(() => r(null), 4000)),
    ]);
    privacidad = ajustes?.status || null;
  } catch {}
  const lista = [...pnSet].slice(0, 512);
  lista.diagnostico = { pn: lista.length, lidSinResolver, privacidad };
  return lista;
}

async function subirVozEstado(ctx) {
  const citadaCruda = contextoDe(ctx.message).quotedMessage || null;
  const citada = citadaCruda ? desenvolver(citadaCruda) : null;
  if (!citada?.audioMessage) {
    throw new Error(`Citá un audio y escribí *${p}subirvoz* para subirlo a tu estado como nota de voz.`);
  }
  const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message, TOPES_SUBIRVOZ);
  if (!media || media.kind !== 'audio') {
    throw new Error(`Citá un audio y escribí *${p}subirvoz* para subirlo a tu estado como nota de voz.`);
  }
  const segundos = Number(media.data?.seconds) || 0;
  const voz = await audioComoVoz(ctx, media, bitrateVozEstado(segundos));
  const statusJidList = await audienciaEstado(ctx.sock, ctx);
  // Ondas propias desde el audio convertido (la citada puede no
  // traer waveform o traer el de otra duración tras convertir).
  const { _ondas, ...notaVoz } = await camposNotaVoz(voz, segundos);
  const contenido = {
    audio: voz,
    mimetype: 'audio/ogg; codecs=opus',
    ...notaVoz,
  };
  if (!contenido.waveform && media.data?.waveform?.length === 64) {
    contenido.waveform = media.data.waveform;
  }
  try {
    await ctx.sock.sendMessage('status@broadcast', contenido, {
      statusJidList,
      backgroundColor: '#075E54',
    });
  } catch (e) {
    throw new Error(`WhatsApp no dejó subir la nota de voz a tu estado. Probá de nuevo en un rato. (${String(e?.message || e).slice(0, 120)})`);
  }
  const diag = statusJidList.diagnostico || {};
  await ctx.reply({
    text: `✅ Nota de voz subida a tu estado 🎙️`
      + (statusJidList.length > 1
        ? `\nAudiencia: ${diag.pn ?? statusJidList.length} contactos telefónicos`
          + (diag.lidSinResolver ? ` (${diag.lidSinResolver} sin resolver quedaron fuera)` : '') + '.'
        : '\nOjo: solo pude armar audiencia con tu propio número; puede que tus contactos no lo vean.')
      + (diag.privacidad && diag.privacidad !== 'all' && diag.privacidad !== 'contacts'
        ? `\n⚠️ Tu privacidad de estados está en "${diag.privacidad}": revisala en WhatsApp → Privacidad → Estados, puede estar limitando quién lo ve.`
        : ''),
  });
}

export const CANAL_COMMANDS = {
  // Info del canal predeterminado.
  canal: async (ctx) => {
    // Siempre refresca: si Jonathan renombró el canal, se ve el
    // nombre nuevo acá y queda guardado para enviar.
    const canal = await resolverCanal(ctx.sock, { forzar: true });
    await ctx.reply({
      text: `📣 Canal predeterminado: *${canal.nombre || 'Canal de Cocardo'}*`
        + `${canal.rol ? `\nRol: ${canal.rol}` : ''}`
        + `${canal.invite ? `\nLink: https://whatsapp.com/channel/${canal.invite}` : ''}`
        + `\nPublicar: citá media y escribí *${p}enviar*, o *${p}enviar* <texto>.`,
    });
  },

  // Publicar en el canal: media citada o texto.
  enviar: async (ctx) => {
    const canal = await resolverCanal(ctx.sock);
    const citadaCruda = contextoDe(ctx.message).quotedMessage || null;
    const citada = citadaCruda ? desenvolver(citadaCruda) : null;
    const textoArg = String(ctx.input || '').trim();

    if (!citada) {
      if (!textoArg) {
        throw new Error(`Citá un audio, sticker, imagen o video y escribí *${p}enviar*, o escribí *${p}enviar* <texto>.`);
      }
      await publicarEnCanal(ctx, canal, { text: textoArg.slice(0, 4000) });
      await ctx.reply({ text: `✅ Publicado en el canal *${canal.nombre}*.` });
      return;
    }

    // Sticker con sonido (saud): WhatsApp NO deja stickers con
    // sonido en canales (Baileys lo bloquea). Se publica el sticker
    // y su audio como nota de voz aparte, para no perder nada.
    const stickerConAudio = citada.audioStickerMessage?.message?.stickerMessage
      || (citada.stickerMessage?.audioMessage ? citada.stickerMessage : null);
    if (stickerConAudio) {
      const { audioMessage, ...stickerSolo } = stickerConAudio;
      const mediaSticker = await ctx.downloadQuotedMedia(
        ctx.sock, mensajeConCitada(ctx.message, { stickerMessage: stickerSolo }), TOPES_ENVIAR_CANAL);
      await publicarEnCanal(ctx, canal, {
        sticker: mediaSticker.buffer,
        isAnimated: Boolean(stickerSolo.isAnimated),
        // Jonathan: stickers al canal como reenviados, no publicación.
        contextInfo: { forwardingScore: 1, isForwarded: true },
      });
      if (audioMessage) {
        const mediaAudio = await ctx.downloadQuotedMedia(
          ctx.sock, mensajeConCitada(ctx.message, { audioMessage }), TOPES_ENVIAR_CANAL);
        const voz = await audioComoVoz(ctx, mediaAudio);
        const { _ondas, ...notaVoz } = await camposNotaVoz(voz, Number(mediaAudio.data?.seconds) || 0);
        await publicarEnCanal(ctx, canal, {
          audio: voz, mimetype: 'audio/ogg; codecs=opus', ...notaVoz,
        });
      }
      await ctx.reply({ text: `✅ Sticker con audio publicado en el canal *${canal.nombre}* (sticker + nota de voz, porque WhatsApp no deja stickers con sonido en canales).` });
      return;
    }

    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message, TOPES_ENVIAR_CANAL);
    if (!media) {
      // Citó texto: se publica ese texto (o el argumento si vino).
      const textoCitado = citada.conversation || citada.extendedTextMessage?.text || '';
      const texto = textoArg || textoCitado.trim();
      if (!texto) {
        throw new Error(`Citá un audio, sticker, imagen o video y escribí *${p}enviar*, o escribí *${p}enviar* <texto>.`);
      }
      await publicarEnCanal(ctx, canal, { text: texto.slice(0, 4000) });
      await ctx.reply({ text: `✅ Publicado en el canal *${canal.nombre}*.` });
      return;
    }

    const caption = (textoArg || media.data?.caption || '').trim().slice(0, 1024) || undefined;
    if (media.kind === 'audio') {
      const voz = await audioComoVoz(ctx, media);
      const { _ondas, ...notaVoz } = await camposNotaVoz(voz, Number(media.data?.seconds) || 0);
      await publicarEnCanal(ctx, canal, {
        audio: voz, mimetype: 'audio/ogg; codecs=opus', ...notaVoz,
      });
    } else if (media.kind === 'sticker') {
      await publicarEnCanal(ctx, canal, {
        sticker: media.buffer,
        isAnimated: Boolean(media.data?.isAnimated),
        contextInfo: { forwardingScore: 1, isForwarded: true },
      });
    } else if (media.kind === 'image') {
      await publicarEnCanal(ctx, canal, { image: media.buffer, caption });
    } else if (media.kind === 'video') {
      await publicarEnCanal(ctx, canal, {
        video: media.buffer,
        caption,
        gifPlayback: Boolean(media.data?.gifPlayback),
        mimetype: media.data?.mimetype || 'video/mp4',
      });
    } else if (media.kind === 'document') {
      await publicarEnCanal(ctx, canal, {
        document: media.buffer,
        mimetype: media.data?.mimetype || 'application/octet-stream',
        fileName: media.data?.fileName || 'archivo',
        caption,
      });
    } else {
      throw new Error('Ese tipo de mensaje no se puede publicar en el canal.');
    }
    await ctx.reply({ text: `✅ Publicado en el canal *${canal.nombre}*.` });
  },
  // Estado de WhatsApp como nota de voz (solo owner).
  subirvoz: subirVozEstado,
  subirviz: subirVozEstado,
  estadovoz: subirVozEstado,
};
