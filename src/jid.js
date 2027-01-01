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
  // Campos alternativos que Baileys adjunta según la versión.
  for (const candidato of [
    key.participantAlt, key.participantPn,
    key.remoteJidAlt, key.remoteJidPn,
  ]) {
    const pn = comoTelefono(candidato);
    if (pn) return pn;
  }

  // Chat consigo mismo / mensaje propio: el remitente es el bot.
  if (opts.esRemitente && key.fromMe) {
    const propio = comoTelefono(opts.sock?.user?.id);
    if (propio) return propio;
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
