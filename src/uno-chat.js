// UNO 1v1 por chat: manos privadas por DM, mesa y turno en el chat.
// El segundo jugador solo puede usar unocarta/unorobar (ver whatsapp.js).
import { config } from './config.js';

const COL = ['rojo', 'verde', 'azul', 'amarillo'];
const EM = { rojo: '🔴', verde: '🟢', azul: '🔵', amarillo: '🟡', negro: '⚫' };
const partidas = new Map(); // chatJid -> partida

const digits = (jid = '') => jid.split('@')[0].split(':')[0].replace(/\D/g, '');
const nombre = (jid) => `@${digits(jid)}`;
const cartaTxt = (c) => `${EM[c.c]} *${c.c.toUpperCase()} ${c.v}*`;

function barajar(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
function crearMazo() {
  const d = [];
  for (const c of COL) {
    for (let n = 0; n <= 9; n++) { d.push({ c, v: `${n}` }); if (n) d.push({ c, v: `${n}` }); }
    for (const v of ['+2', 'Salta', 'Rev']) { d.push({ c, v }); d.push({ c, v }); }
  }
  for (let i = 0; i < 4; i++) { d.push({ c: 'negro', v: 'Color' }); d.push({ c: 'negro', v: '+4' }); }
  return barajar(d);
}
const valida = (mesa, x) => x.c === 'negro' || x.c === mesa.c || x.v === mesa.v;

function manoTxt(partida, idx) {
  const mano = partida.manos[idx];
  const lineas = mano.map((c, i) => `${i + 1}. ${EM[c.c]} ${c.c} ${c.v}${valida(partida.mesa, c) ? ' ✅' : ''}`);
  return `🃏 *Tu mano UNO* (${mano.length} cartas)\n${lineas.join('\n')}\n\nMesa: ${cartaTxt(partida.mesa)}\nJuega con *${config.prefix}unocarta <n>*${mano.some((c) => c.c === 'negro') ? ' (comodín: agrega el color, ej: unocarta 3 rojo)' : ''} o roba con *${config.prefix}unorobar*.`;
}

async function enviarManos(sock, partida) {
  for (let i = 0; i < 2; i++) {
    await sock.sendMessage(partida.jugadores[i], { text: manoTxt(partida, i) }).catch(() => {});
  }
}
async function anunciar(sock, partida, extra = '') {
  const turno = partida.jugadores[partida.turno];
  await sock.sendMessage(partida.chatJid, {
    text: `🃏 *UNO 1v1* ${nombre(partida.jugadores[0])} (${partida.manos[0].length}) vs ${nombre(partida.jugadores[1])} (${partida.manos[1].length})\nMesa: ${cartaTxt(partida.mesa)}\n👉 Turno de ${nombre(turno)}${extra ? `\n${extra}` : ''}`,
    mentions: partida.jugadores,
  }).catch(() => {});
}

export async function crearPartidaUno(sock, chatJid, jugadorA, jugadorB) {
  if (digits(jugadorA) === digits(jugadorB)) throw new Error('Etiqueta a otro usuario para el 1v1.');
  const mazo = crearMazo();
  const partida = {
    chatJid, mazo, manos: [[], []], jugadores: [jugadorA, jugadorB],
    turno: 0, mesa: null, creada: Date.now(),
  };
  for (let i = 0; i < 7; i++) { partida.manos[0].push(mazo.pop()); partida.manos[1].push(mazo.pop()); }
  do { partida.mesa = mazo.pop(); } while (partida.mesa.c === 'negro');
  partidas.set(chatJid, partida);
  await enviarManos(sock, partida);
  await anunciar(sock, partida, '📩 Manos enviadas por privado. ¡Que empiece!');
  return partida;
}

function buscarPartida(chatJid, senderJid) {
  const directa = partidas.get(chatJid);
  if (directa && directa.jugadores.some((j) => digits(j) === digits(senderJid))) return directa;
  for (const p of partidas.values()) {
    if (p.jugadores.some((j) => digits(j) === digits(senderJid))) return p;
  }
  return null;
}

/** ¿Este mensaje es unocarta/unorobar de un jugador con partida activa? */
export function esComandoUnoActivo(message) {
  const m = message.message || {};
  const texto = (m.conversation || m.extendedTextMessage?.text || '').trim();
  const prefijos = config.prefixes?.length ? config.prefixes : [config.prefix];
  const usado = prefijos.find((x) => texto.startsWith(x));
  if (!usado) return false;
  const comando = texto.slice(usado.length).trim().split(/\s+/)[0]?.toLowerCase();
  if (!['unocarta', 'unorobar'].includes(comando)) return false;
  const sender = message.key.participant || message.key.remoteJid || '';
  return Boolean(buscarPartida(message.key.remoteJid, sender));
}

function robar(partida, idx, n = 1) {
  for (let i = 0; i < n; i++) {
    if (!partida.mazo.length) partida.mazo = crearMazo();
    partida.manos[idx].push(partida.mazo.pop());
  }
}

async function terminarSiGano(sock, partida, idx) {
  if (partida.manos[idx].length) return false;
  partidas.delete(partida.chatJid);
  await sock.sendMessage(partida.chatJid, {
    text: `🏆 *¡${nombre(partida.jugadores[idx])} ganó el UNO 1v1!* 🎉`,
    mentions: partida.jugadores,
  }).catch(() => {});
  return true;
}

export async function jugarCartaUno(sock, chatJid, senderJid, input) {
  const partida = buscarPartida(chatJid, senderJid);
  if (!partida) throw new Error(`No hay partida UNO activa. Crea una con *${config.prefix}uno @usuario*.`);
  const idx = partida.jugadores.findIndex((j) => digits(j) === digits(senderJid));
  if (idx !== partida.turno) throw new Error('No es tu turno en el UNO.');
  const [numTxt, colorTxt] = input.trim().toLowerCase().split(/\s+/);
  const n = Number.parseInt(numTxt, 10);
  const mano = partida.manos[idx];
  if (!n || n < 1 || n > mano.length) throw new Error(`Elige una carta de tu mano: *${config.prefix}unocarta <1-${mano.length}>*`);
  const carta = mano[n - 1];
  if (!valida(partida.mesa, carta)) throw new Error(`Esa carta no va sobre ${cartaTxt(partida.mesa)}. Revisa tu mano por privado.`);
  let colorElegido = null;
  if (carta.c === 'negro') {
    colorElegido = COL.find((c) => c === (colorTxt || '').normalize('NFD').replace(/[̀-ͯ]/g, ''));
    if (!colorElegido) throw new Error(`Comodín: elige color. Ej: *${config.prefix}unocarta ${n} rojo* (rojo/verde/azul/amarillo)`);
  }
  mano.splice(n - 1, 1);
  partida.mesa = colorElegido ? { c: colorElegido, v: carta.v } : carta;
  const rival = 1 - idx;
  let extra = `${nombre(partida.jugadores[idx])} jugó ${EM[carta.c]} ${carta.c} ${carta.v}${colorElegido ? ` → color ${EM[colorElegido]} ${colorElegido}` : ''}`;
  if (await terminarSiGano(sock, partida, idx)) return;
  if (mano.length === 1) extra += '\n🗣️ ¡UNO! Le queda 1 carta.';
  if (carta.v === '+2' || carta.v === '+4') {
    const cant = carta.v === '+2' ? 2 : 4;
    robar(partida, rival, cant);
    extra += `\n${nombre(partida.jugadores[rival])} roba ${cant} y pierde el turno.`;
    // turno sigue en idx
  } else if (carta.v === 'Salta' || carta.v === 'Rev') {
    extra += `\n⏭️ ${nombre(partida.jugadores[rival])} pierde el turno.`;
  } else {
    partida.turno = rival;
  }
  await enviarManos(sock, partida);
  await anunciar(sock, partida, extra);
}

export async function robarUno(sock, chatJid, senderJid) {
  const partida = buscarPartida(chatJid, senderJid);
  if (!partida) throw new Error(`No hay partida UNO activa. Crea una con *${config.prefix}uno @usuario*.`);
  const idx = partida.jugadores.findIndex((j) => digits(j) === digits(senderJid));
  if (idx !== partida.turno) throw new Error('No es tu turno en el UNO.');
  robar(partida, idx, 1);
  partida.turno = 1 - idx;
  await enviarManos(sock, partida);
  await anunciar(sock, partida, `${nombre(partida.jugadores[idx])} robó una carta.`);
}
