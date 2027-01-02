// Tarjetas deslizables (carousel) con botones, estilo bots grandes:
// cada tarjeta lleva imagen, título, descripción y botones
// (enlace externo o respuesta rápida que ejecuta un comando).
// Si WhatsApp/Baileys rechaza el carousel, se cae a álbum: las
// imágenes seguidas con su descripción (WhatsApp las agrupa).
import { config } from './config.js';

async function subirImagen(sock, prepareWAMessageMedia, imageUrl) {
  const media = await prepareWAMessageMedia(
    { image: { url: imageUrl } },
    { upload: sock.waUploadToServer },
  );
  return media.imageMessage;
}

async function subirVideo(sock, prepareWAMessageMedia, card) {
  const contenido = card.videoBuffer
    ? { video: card.videoBuffer, mimetype: 'video/mp4' }
    : { video: { url: card.videoUrl } };
  const media = await prepareWAMessageMedia(contenido, { upload: sock.waUploadToServer });
  return media.videoMessage;
}

/**
 * cards: [{ imageUrl|videoBuffer|videoUrl, titulo, descripcion, footer,
 *           botones: [{ texto, url } | { texto, id }] }]
 * El id de botón respuesta es un comando sin prefijo (ej "dl <url>"),
 * que commands.js ejecuta al tocarlo.
 */
export async function enviarCarousel(sock, jid, { texto, cards, comando = 'carousel', textoEnFallback = true }) {
  const validas = cards.filter((c) => c.imageUrl || c.videoBuffer || c.videoUrl).slice(0, 10);
  if (!validas.length) throw new Error('Sin tarjetas para enviar.');
  try {
    const {
      proto, prepareWAMessageMedia, generateWAMessageFromContent,
    } = await import('@whiskeysockets/baileys');
    const tarjetas = [];
    for (const card of validas) {
      const esVideo = Boolean(card.videoBuffer || card.videoUrl);
      const mediaMessage = esVideo
        ? await subirVideo(sock, prepareWAMessageMedia, card)
        : await subirImagen(sock, prepareWAMessageMedia, card.imageUrl);
      tarjetas.push({
        header: {
          title: (card.titulo || '').slice(0, 60),
          hasMediaAttachment: true,
          ...(esVideo ? { videoMessage: mediaMessage } : { imageMessage: mediaMessage }),
        },
        body: { text: (card.descripcion || card.titulo || ' ').slice(0, 200) },
        footer: { text: card.footer || config.botName },
        nativeFlowMessage: {
          buttons: (card.botones || []).slice(0, 2).map((b) => (b.url
            ? {
              name: 'cta_url',
              buttonParamsJson: JSON.stringify({
                display_text: b.texto,
                url: b.url,
                merchant_url: b.url,
              }),
            }
            : {
              name: 'quick_reply',
              buttonParamsJson: JSON.stringify({
                display_text: b.texto,
                id: b.id,
              }),
            })),
        },
      });
    }
    const interactive = proto.Message.InteractiveMessage.create({
      body: { text: texto },
      footer: { text: config.botName },
      carouselMessage: { cards: tarjetas },
    });
    const msg = generateWAMessageFromContent(
      jid,
      {
        viewOnceMessage: {
          message: {
            messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
            interactiveMessage: interactive,
          },
        },
      },
      {},
    );
    await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
    globalThis.__cocardoCarouselDiag = {
      comando, ok: true, tarjetas: tarjetas.length, error: null,
      at: new Date().toISOString(),
    };
    console.log(`[carousel] ${comando} ok, ${tarjetas.length} tarjetas`);
    return 'carousel';
  } catch (error) {
    console.log(`[carousel] falló (${error.message}), envío seguido`);
    globalThis.__cocardoCarouselDiag = {
      comando, ok: false, tarjetas: validas.length,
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
        });
      } else {
        await sock.sendMessage(jid, { image: { url: card.imageUrl }, caption });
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
export async function enviarAlbum(sock, jid, medias, captionAlbum) {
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
      });
      await new Promise((r) => setTimeout(r, 200));
    }
    return 'seguido';
  }
}
