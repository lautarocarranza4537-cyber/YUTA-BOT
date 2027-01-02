// Canal de WhatsApp (newsletter) de Cocardo Bot.
//
// aggcanal <link>: guarda el canal donde Jonathan es admin.
// canal: muestra el canal guardado.
// enviar (citando media) / enviar <texto>: publica en el canal.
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

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix };

const archivoCanal = () => join(config.dataDir, 'canal.json');

export function cargarCanal() {
  try {
    if (!existsSync(archivoCanal())) return null;
    const datos = JSON.parse(readFileSync(archivoCanal(), 'utf8'));
    if (datos?.jid?.endsWith('@newsletter')) return datos;
  } catch {}
  return null;
}

function guardarCanal(datos) {
  mkdirSync(config.dataDir, { recursive: true });
  writeFileSync(archivoCanal(), JSON.stringify(datos, null, 2));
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

async function audioComoVoz(ctx, media) {
  // Nota de voz de canal: Ogg/Opus mono 48 kHz con ptt:true, igual
  // que sendvoice. Si ffmpeg falla y el original ya es Ogg, va ese.
  const ext = { 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/webm': 'webm' }[
    String(media.data?.mimetype || '').split(';')[0].trim()
  ] || 'ogg';
  try {
    const ogg = await ctx.ffmpegFromBuffer(media.buffer, ext, (input) => [
      '-hide_banner', '-loglevel', 'error', '-i', input, '-vn',
      '-ac', '1', '-ar', '48000',
      '-codec:a', 'libopus', '-b:a', '64k', '-f', 'ogg', 'pipe:1',
    ], { timeoutMs: 90_000 });
    if (ogg?.length) return ogg;
  } catch {}
  if (media.buffer.subarray(0, 4).toString() === 'OggS') return media.buffer;
  throw new Error('No pude convertir ese audio a nota de voz para el canal.');
}

async function publicarEnCanal(ctx, canal, contenido) {
  try {
    await ctx.sock.sendMessage(canal.jid, contenido);
  } catch (e) {
    throw new Error(`WhatsApp no dejó publicar en el canal *${canal.nombre || 'guardado'}*. Revisá que sigas siendo admin del canal y probá de nuevo. (${String(e?.message || e).slice(0, 120)})`);
  }
}

export const CANAL_COMMANDS = {
  // Guardar el canal donde Jonathan es admin, desde su link.
  aggcanal: async (ctx) => {
    const parsed = codigoDeLinkCanal(ctx.input);
    if (!parsed) {
      throw new Error(`Ejemplo: *${p}aggcanal* https://whatsapp.com/channel/XXXXXXXX (el link del canal donde sos admin)`);
    }
    if (typeof ctx.sock.newsletterMetadata !== 'function') {
      throw new Error('Esta versión de Baileys no expone la API de canales.');
    }
    let meta = null;
    try {
      meta = await ctx.sock.newsletterMetadata(parsed.tipo, parsed.clave);
    } catch {}
    const jid = jidDeMetadata(meta);
    if (!meta || !jid.endsWith('@newsletter')) {
      throw new Error('No pude resolver ese link de canal. Revisá que sea el link completo del canal y probá de nuevo.');
    }
    const rol = meta.viewer_metadata?.role || null;
    if (rol && !['ADMIN', 'OWNER'].includes(rol)) {
      throw new Error(`En ese canal tu rol es ${rol}, no admin. Solo se puede publicar donde sos admin o dueño.`);
    }
    const canal = {
      jid,
      nombre: nombreDeMetadata(meta) || 'Canal de Cocardo',
      invite: meta.invite || meta.thread_metadata?.invite || (parsed.tipo === 'invite' ? parsed.clave : ''),
      rol,
      guardadoEn: new Date().toISOString(),
    };
    guardarCanal(canal);
    await ctx.reply({
      text: `✅ Canal guardado: *${canal.nombre}*${rol ? ` (rol: ${rol})` : ''}.\n`
        + `Ahora citá un audio, sticker, imagen o video y escribí *${p}enviar* para publicarlo ahí.`
        + (rol ? '' : '\n⚠️ WhatsApp no confirmó tu rol en la respuesta; si no sos admin, la publicación va a fallar.'),
    });
  },

  // Info del canal guardado.
  canal: async (ctx) => {
    const canal = cargarCanal();
    if (!canal) {
      throw new Error(`Todavía no hay canal guardado. Agregalo con *${p}aggcanal* <link del canal donde sos admin>.`);
    }
    await ctx.reply({
      text: `📣 Canal guardado: *${canal.nombre || 'Canal de Cocardo'}*`
        + `${canal.rol ? `\nRol: ${canal.rol}` : ''}`
        + `${canal.invite ? `\nLink: https://whatsapp.com/channel/${canal.invite}` : ''}`
        + `\nPublicar: citá media y escribí *${p}enviar*, o *${p}enviar* <texto>.`,
    });
  },

  // Publicar en el canal: media citada o texto.
  enviar: async (ctx) => {
    const canal = cargarCanal();
    if (!canal) {
      throw new Error(`Primero agregá tu canal con *${p}aggcanal* <link del canal donde sos admin>.`);
    }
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
        ctx.sock, mensajeConCitada(ctx.message, { stickerMessage: stickerSolo }));
      await publicarEnCanal(ctx, canal, {
        sticker: mediaSticker.buffer,
        isAnimated: Boolean(stickerSolo.isAnimated),
      });
      if (audioMessage) {
        const mediaAudio = await ctx.downloadQuotedMedia(
          ctx.sock, mensajeConCitada(ctx.message, { audioMessage }));
        const voz = await audioComoVoz(ctx, mediaAudio);
        await publicarEnCanal(ctx, canal, {
          audio: voz, mimetype: 'audio/ogg; codecs=opus', ptt: true,
        });
      }
      await ctx.reply({ text: `✅ Sticker con audio publicado en el canal *${canal.nombre}* (sticker + nota de voz, porque WhatsApp no deja stickers con sonido en canales).` });
      return;
    }

    const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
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
      await publicarEnCanal(ctx, canal, {
        audio: voz, mimetype: 'audio/ogg; codecs=opus', ptt: true,
      });
    } else if (media.kind === 'sticker') {
      await publicarEnCanal(ctx, canal, {
        sticker: media.buffer,
        isAnimated: Boolean(media.data?.isAnimated),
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
};
