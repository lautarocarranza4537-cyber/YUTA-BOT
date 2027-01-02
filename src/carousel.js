// Tarjetas deslizables (carousel) con botones, estilo bots grandes:
// cada tarjeta lleva imagen, título, descripción y botones
// (enlace externo o respuesta rápida que ejecuta un comando).
// Si WhatsApp/Baileys rechaza el carousel, se cae a álbum: las
// imágenes seguidas con su descripción (WhatsApp las agrupa).
import { config } from './config.js';

function botonCarousel(b) {
  if (b.url) {
    const url = new URL(b.url);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('URL de botón inválida.');
    return { type: 'cta_url', text: b.texto, url: url.href };
  }
  if (!b.id) throw new Error('Botón de carrusel sin URL ni id.');
  return { type: 'quick_reply', text: b.texto, id: b.id };
}

/**
 * cards: [{ imageUrl|videoBuffer|videoUrl, titulo, descripcion, footer,
 *           botones: [{ texto, url } | { texto, id }] }]
 * El id de botón respuesta es un comando sin prefijo (ej "dl <url>"),
 * que commands.js ejecuta al tocarlo.
 *
 * Se envía con la API interactiva nativa de Baileys, no con relayMessage
 * manual: sendMessage agrega el nodo <biz> que WhatsApp exige para
 * renderizar interactivos, pone messageVersion=1 en el carrusel y en
 * cada tarjeta, sube la media completa y manda el interactiveMessage
 * sin envolver en viewOnceMessage. El envío manual anterior omitía el
 * <biz> y las versiones: el servidor lo aceptaba (diag ok) pero el
 * cliente Android no lo mostraba.
 */
export async function enviarCarousel(sock, jid, { texto, cards, comando = 'carousel', textoEnFallback = true, contexto = null }) {
  const validas = cards.filter((c) => c.imageUrl || c.videoBuffer || c.videoUrl).slice(0, 10);
  if (!validas.length) throw new Error('Sin tarjetas para enviar.');
  try {
    const tarjetas = validas.map((card) => {
      const esVideo = Boolean(card.videoBuffer || card.videoUrl);
      const botones = (card.botones || []).slice(0, 2).map(botonCarousel);
      if (!botones.length) throw new Error('Tarjeta de carrusel sin botones.');
      return {
        header: {
          title: (card.titulo || '').slice(0, 60),
          ...(esVideo
            ? { video: card.videoBuffer || { url: card.videoUrl } }
            : { image: { url: card.imageUrl } }),
        },
        body: (card.descripcion || card.titulo || ' ').slice(0, 200),
        footer: card.footer || config.botName,
        buttons: botones,
      };
    });
    await sock.sendMessage(jid, {
      // Descargas (pin): como reenviado del canal si viene contexto.
      ...(contexto ? { contextInfo: contexto } : {}),
      interactive: {
        body: texto,
        footer: config.botName,
        carousel: { cards: tarjetas, messageVersion: 1 },
      },
    });
    globalThis.__cocardoCarouselDiag = {
      comando, ok: true, tarjetas: tarjetas.length, error: null,
      estructura: 'interactive-nativo',
      at: new Date().toISOString(),
    };
    console.log(`[carousel] ${comando} ok, ${tarjetas.length} tarjetas`);
    return 'carousel';
  } catch (error) {
    console.log(`[carousel] falló (${error.message}), envío seguido`);
    globalThis.__cocardoCarouselDiag = {
      comando, ok: false, tarjetas: validas.length, estructura: 'interactive-nativo',
      error: String(error.message || error).slice(0, 200),
      at: new Date().toISOString(),
    };
    if (textoEnFallback) await sock.sendMessage(jid, { text: texto });
    for (const card of validas) {
      const botones = (card.botones || [])
        .map((b) => (b.url ? `🔗 ${b.texto}: ${b.url}` : `👉 ${b.texto}: escribe *${config.prefix}${b.id}*`))
        .join('\n');
      const caption = `*${card.titulo || ''}*\n${card.descripcion || ''}${botones ? `\n${botones}` : ''}`;
      if (card.videoBuffer || card.videoUrl) {
        await sock.sendMessage(jid, {
          video: card.videoBuffer || { url: card.videoUrl },
          mimetype: 'video/mp4', caption,
          ...(contexto ? { contextInfo: contexto } : {}),
        });
      } else {
        await sock.sendMessage(jid, { image: { url: card.imageUrl }, caption, ...(contexto ? { contextInfo: contexto } : {}) });
      }
      await new Promise((r) => setTimeout(r, 300));
    }
    return 'album';
  }
}

/**
 * Botones de respuesta rápida (máx 3 por mensaje, límite WhatsApp).
 * botones: [{ texto, id }] — id = comando sin prefijo.
 * Si falla, cae a texto con los comandos para escribir.
 */
export async function enviarBotones(sock, jid, { texto, botones }) {
  try {
    const { proto, generateWAMessageFromContent } = await import('@whiskeysockets/baileys');
    for (let i = 0; i < botones.length; i += 3) {
      const grupo = botones.slice(i, i + 3);
      const interactive = proto.Message.InteractiveMessage.create({
        header: { title: config.botName, hasMediaAttachment: false },
        body: { text: i === 0 ? texto : '👇 Más categorías:' },
        footer: { text: config.botName },
        nativeFlowMessage: {
          buttons: grupo.map((b) => ({
            name: 'quick_reply',
            buttonParamsJson: JSON.stringify({ display_text: b.texto, id: b.id }),
          })),
        },
      });
      const msg = generateWAMessageFromContent(jid, {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage: interactive,
          },
        },
      }, {});
      await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
      globalThis.__cocardoAlbumes.set(msg.key.id, registro);
    }
    return 'botones';
  } catch (error) {
    console.log(`[botones] falló (${error.message}), envío como texto`);
    const lista = botones.map((b) => `• *${b.texto}* → escribe *${config.prefix}${b.id}*`).join('\n');
    await sock.sendMessage(jid, { text: `${texto}\n\n${lista}` });
    return 'texto';
  }
}

/** Lista desplegable "Ver categorías" estilo bots grandes. */
export async function enviarLista(sock, jid, { texto, titulo, boton, secciones }) {
  try {
    await sock.sendMessage(jid, {
      text: texto,
      footer: config.botName,
      title: titulo,
      buttonText: boton,
      sections: secciones,
    });
    return 'lista';
  } catch (error) {
    console.log(`[lista] falló (${error.message}), envío como texto`);
    const filas = secciones.flatMap((s) => s.rows)
      .map((r) => `• *${r.title}* → escribe *${config.prefix}${r.rowId}*`).join('\n');
    await sock.sendMessage(jid, { text: `${texto}\n\n${filas}` });
    return 'texto';
  }
}

/**
 * Álbum nativo de WhatsApp: varias imágenes/videos agrupados.
 * medias: [{ tipo:'image'|'video', url?|buffer?, caption? }]
 * Si falla, envía seguidos (WhatsApp igual los agrupa visualmente).
 */
export async function enviarAlbum(sock, jid, medias, captionAlbum, contexto = null) {
  const lista = medias.slice(0, 30);
  try {
    const { prepareWAMessageMedia, generateWAMessageFromContent } =
      await import('@whiskeysockets/baileys');
    const album = generateWAMessageFromContent(jid, {
      albumMessage: {
        expectedImageCount: lista.filter((m) => m.tipo === 'image').length,
        expectedVideoCount: lista.filter((m) => m.tipo === 'video').length,
      },
    }, {});
    await sock.relayMessage(jid, album.message, { messageId: album.key.id });
    globalThis.__cocardoAlbumes = globalThis.__cocardoAlbumes || new Map();
    // Poda FIFO + TTL: sin esto cada álbum retenía sus buffers para siempre.
    while (globalThis.__cocardoAlbumes.size > 60) {
      globalThis.__cocardoAlbumes.delete(globalThis.__cocardoAlbumes.keys().next().value);
    }
    const registro = { medias: lista.map((m) => (m.url ? { tipo: m.tipo, url: m.url } : m)), at: Date.now() };
    setTimeout(() => {
      for (const [k, v] of globalThis.__cocardoAlbumes) if (v === registro) globalThis.__cocardoAlbumes.delete(k);
    }, 15 * 60_000).unref?.();
    globalThis.__cocardoAlbumes.set(album.key.id, registro);
    for (const [i, m] of lista.entries()) {
      const contenido = m.buffer ? { [m.tipo]: m.buffer } : { [m.tipo]: { url: m.url } };
      const media = await prepareWAMessageMedia(contenido, { upload: sock.waUploadToServer });
      const clave = m.tipo === 'image' ? 'imageMessage' : 'videoMessage';
      if (i === 0 && captionAlbum) media[clave].caption = captionAlbum;
      else if (m.caption) media[clave].caption = m.caption;
      if (contexto) media[clave].contextInfo = contexto;
      const msg = generateWAMessageFromContent(jid, {
        [clave]: media[clave],
        messageContextInfo: {
          messageAssociation: { associationType: 1, parentMessageKey: album.key },
        },
      }, {});
      await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
      globalThis.__cocardoAlbumes.set(msg.key.id, registro);
    }
    return 'album';
  } catch (error) {
    console.log(`[album] falló (${error.message}), envío seguido`);
    for (const [i, m] of lista.entries()) {
      const contenido = m.buffer ? { [m.tipo]: m.buffer } : { [m.tipo]: { url: m.url } };
      await sock.sendMessage(jid, {
        ...contenido,
        caption: i === 0 ? captionAlbum : m.caption,
        ...(contexto ? { contextInfo: contexto } : {}),
      });
      await new Promise((r) => setTimeout(r, 200));
    }
    return 'seguido';
  }
}
