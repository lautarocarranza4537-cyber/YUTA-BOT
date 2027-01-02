// Cocardo Bot: capacidades nativas de WhatsApp vía Baileys que se
// ven adentro de WhatsApp en cuenta personal (sin Business API):
// lista de selección, evento nativo, fijar mensaje y botón copiar.
import { config } from './config.js';
import { CATEGORIAS } from './menu.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix };

function contextoDe(message) {
  const m = message?.message?.ephemeralMessage?.message
    || message?.message?.viewOnceMessage?.message
    || message?.message || {};
  return m.extendedTextMessage?.contextInfo
    || m.imageMessage?.contextInfo
    || m.videoMessage?.contextInfo
    || m.documentMessage?.contextInfo
    || {};
}

export const BAILEYS_COMMANDS = {
  // Lista nativa de WhatsApp: tocar una fila ejecuta ese comando
  // (el parser lee selectedRowId como comando).
  lista: async ({ sock, jid }) => {
    const secciones = CATEGORIAS.map(([categoria, descripcion, comandos]) => ({
      title: categoria,
      rows: comandos.slice(0, 10).map(([nombre, desc]) => {
        const limpio = nombre.replace(/<[^>]+>/g, '').trim();
        const primero = limpio.split('•')[0].trim().split(/\s+/)[0];
        return { id: primero, title: `${p}${limpio}`.slice(0, 72), description: desc.slice(0, 72) };
      }),
    }));
    await sock.sendMessage(jid, {
      list: {
        body: '🍨 *Cocardo Bot*\nElegí un comando de la lista y se ejecuta solo.',
        buttonText: 'Ver comandos',
        title: '🎲 Comandos',
        footer: 'Cocardo Bot🌴',
        sections: secciones,
      },
    });
  },

  // Evento nativo de WhatsApp con RSVP (Voy / No voy / Quizás).
  evento: async ({ sock, jid, input }) => {
    const partes = String(input || '').split('|').map((s) => s.trim());
    if (partes.length < 2 || !partes[0] || !partes[1]) {
      throw new Error(`Ejemplo: *${p}evento* Partido de Los forajidos | 2027-01-03 20:00 | Traer helado`);
    }
    const fecha = new Date(partes[1].replace(' ', 'T') + (partes[1].includes('T') ? '' : ':00') + '-03:00');
    if (Number.isNaN(fecha.getTime())) {
      throw new Error(`Fecha no válida. Ejemplo: *${p}evento* Partido | 2027-01-03 20:00`);
    }
    await sock.sendMessage(jid, {
      event: {
        name: partes[0].slice(0, 100),
        description: (partes[2] || 'Evento de Cocardo Bot 🍨').slice(0, 500),
        startDate: fecha,
        extraGuestsAllowed: true,
        reminderOffsetSec: 3600,
      },
    });
  },

  // Fija el mensaje citado por 7 días (en grupos puede pedir admin).
  fijar: async ({ sock, jid, message, reply }) => {
    const ctx = contextoDe(message);
    if (!ctx.stanzaId) throw new Error(`Citá el mensaje que querés fijar y escribí *${p}fijar*`);
    await sock.sendMessage(jid, {
      pin: {
        remoteJid: jid,
        id: ctx.stanzaId,
        participant: ctx.participant,
        fromMe: false,
      },
      type: 1, // PIN_FOR_ALL
      time: 604800, // 7 días
    });
    await reply({ text: '📌 Mensaje fijado por 7 días.' });
  },

  // Botón nativo "copiar": ideal para links, códigos y comandos.
  copiar: async ({ sock, jid, input, message }) => {
    const ctx = contextoDe(message);
    const citado = ctx.quotedMessage?.conversation
      || ctx.quotedMessage?.extendedTextMessage?.text || '';
    const texto = String(input || '').trim() || citado.trim();
    if (!texto) throw new Error(`Ejemplo: *${p}copiar* https://ejemplo.com (o citá un mensaje)`);
    await sock.sendMessage(jid, {
      interactive: {
        body: `📋 Tocá el botón para copiar:\n${texto.slice(0, 300)}`,
        footer: 'Cocardo Bot🌴',
        nativeFlow: {
          buttons: [{ type: 'cta_copy', text: 'Copiar', code: texto.slice(0, 1000) }],
          messageVersion: 1,
        },
      },
    });
  },
};
