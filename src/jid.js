// Resolución de JIDs para menciones de WhatsApp.
//
// Con el direccionamiento LID, el remitente/destinatario puede venir
// como "123456789@lid" y WhatsApp renderiza la mención como "@." si
// se manda ese JID tal cual en el texto y en mentions. La mención
// solo se ve bien con el JID telefónico "@s.whatsapp.net", así que
// acá se resuelve LID -> PN con todo lo que Baileys expone:
//  - campos *Alt / *Pn del contextInfo y de message.key
//  - sock.user.id cuando el mensaje es fromMe (chat consigo mismo)
//  - sock.signalRepository.lidMapping.getPNForLID (si existe)
// Si no se puede resolver, se devuelve null y el llamador usa un
// nombre visible en texto plano, nunca un "@." roto.

export function esJidTelefono(jid) {
  return typeof jid === 'string' && jid.endsWith('@s.whatsapp.net');
}
export function esJidLid(jid) {
  return typeof jid === 'string' && jid.endsWith('@lid');
}

// Quita el sufijo de dispositivo (":12") del usuario del JID.
export function normalizarJid(jid) {
  if (typeof jid !== 'string' || !jid.includes('@')) return null;
  const [user, domain] = jid.split('@');
  const limpio = user.split(':')[0].replace(/\D/g, '');
  if (!limpio || !domain) return null;
  return `${limpio}@${domain}`;
}

function comoTelefono(valor) {
  if (!valor) return null;
  const s = String(valor);
  if (esJidTelefono(s)) return normalizarJid(s);
  // getPNForLID a veces devuelve solo el número.
  const digitos = s.replace(/\D/g, '');
  if (!s.includes('@') && digitos.length >= 7) return `${digitos}@s.whatsapp.net`;
  return null;
}

// Resuelve un JID (posible @lid) a JID telefónico, o null.
// opts: { alt, sock, message, esRemitente }
export async function resolverJidTelefono(jid, opts = {}) {
  const directo = comoTelefono(jid);
  if (directo) return directo;
  const alt = comoTelefono(opts.alt);
  if (alt) return alt;

  const key = opts.message?.key || {};
  // Mensaje propio: el remitente es la cuenta vinculada. En un chat
  // privado remoteJid/remoteJidAlt son la OTRA persona, así que esos
  // campos nunca deben usarse para identificar al remitente fromMe
  // (bug: "@Francis abrazó a @Francis" al mencionar/citar en privado).
  if (opts.esRemitente && key.fromMe) {
    const propio = comoTelefono(opts.sock?.user?.id);
    if (propio) return propio;
  }

  // Campos alternativos que Baileys adjunta según la versión, SOLO si
  // el JID a resolver es ese mismo participante/chat. Antes se tomaba
  // el primer *Alt disponible para cualquier destino LID, y el destino
  // terminaba resuelto como el remitente (auto-abrazo fantasma).
  const objetivo = normalizarJid(jid);
  const pares = [
    [key.participant, key.participantAlt || key.participantPn],
    [key.remoteJid, key.remoteJidAlt || key.remoteJidPn],
  ];
  for (const [duenio, candidato] of pares) {
    if (!objetivo || normalizarJid(duenio) !== objetivo) continue;
    // En privado fromMe, remoteJid es el interlocutor, no el remitente.
    if (opts.esRemitente && key.fromMe && duenio === key.remoteJid) continue;
    const pn = comoTelefono(candidato);
    if (pn) return pn;
  }

  // Último recurso: el mapeo LID->PN del repositorio de señal.
  if (esJidLid(jid)) {
    try {
      const mapping = opts.sock?.signalRepository?.lidMapping;
      const pn = comoTelefono(await mapping?.getPNForLID?.(jid));
      if (pn) return pn;
    } catch {}
  }
  return null;
}

// Texto visible para una persona: "@numero" si se resolvió, o el
// nombre en texto plano (sin @) si no. Nunca devuelve "@.".
export function textoMencion(jidTelefono, nombreVisible) {
  if (esJidTelefono(jidTelefono)) return `@${jidTelefono.split('@')[0]}`;
  const nombre = String(nombreVisible || '').trim();
  return nombre || 'alguien';
}

// Remitente crudo + su alt alineado. fromMe -> cuenta vinculada
// (sock.user); grupo -> participant; privado ajeno -> remoteJid.
export function remitenteDe(message, sock) {
  const key = message?.key || {};
  if (key.fromMe) return { jid: sock?.user?.id || '', alt: '' };
  if (key.participant) {
    return { jid: key.participant, alt: key.participantAlt || key.participantPn || '' };
  }
  return { jid: key.remoteJid || '', alt: key.remoteJidAlt || key.remoteJidPn || '' };
}

// Objetivo de un comando: mención explícita primero, autor citado
// después. Devuelve { jid, alt } con el alt alineado a ese JID.
export function objetivoDe(ctx = {}) {
  const mentions = ctx.mentions || ctx.mentionedJid || [];
  const alts = ctx.mentionedJidAlt || [];
  if (mentions[0]) return { jid: mentions[0], alt: alts[0] || '' };
  if (ctx.quotedParticipant) {
    return { jid: ctx.quotedParticipant, alt: ctx.quotedParticipantAlt || '' };
  }
  return { jid: '', alt: '' };
}
