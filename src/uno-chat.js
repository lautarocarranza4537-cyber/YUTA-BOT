// UNO 1v1 totalmente por privado:
// - En el grupo solo se anuncia el inicio y, al final, quién ganó.
// - Mesa, turno, eventos y manos van por DM a cada jugador.
// - Mesa y mano se envían como tarjetas visuales separadas (SVG -> PNG
//   con sharp); si sharp falla, se usa texto como fallback.
// El segundo jugador solo puede usar unocarta/unorobar (ver whatsapp.js).
import { config } from './config.js';

const COL = ['rojo', 'verde', 'azul', 'amarillo'];
const EM = { rojo: '🔴', verde: '🟢', azul: '🔵', amarillo: '🟡', negro: '⚫' };
const HEX = { rojo: '#e53935', verde: '#43a047', azul: '#1e88e5', amarillo: '#fdd835', negro: '#212121' };
const partidas = new Map(); // id -> partida
const DURACION_MAX_MS = 2 * 60 * 60 * 1000;

const digits = (jid = '') => jid.split('@')[0].split(':')[0].replace(/\D/g, '');
const nombre = (jid) => `@${digits(jid)}`;
const cartaTxt = (c) => `${EM[c.c]} *${c.c.toUpperCase()} ${c.v}*`;
const esc = (s = '') => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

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

// ---------- Tarjetas visuales (SVG -> PNG) ----------
function cartaSvg(c, x, y, w, h, { numero = null, ok = false } = {}) {
  const valor = c.v === 'Color' ? 'COLOR' : c.v === 'Salta' ? 'SALTA' : c.v === 'Rev' ? 'REV' : c.v;
  const fs = valor.length > 2 ? Math.round(w * 0.24) : Math.round(w * 0.46);
  const textoColor = c.c === 'amarillo' ? '#212121' : '#ffffff';
  const fondo = c.c === 'negro'
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="#212121"/>
       <path d="M${x} ${y + h} L${x + w / 2} ${y + h / 2} L${x + w} ${y + h} Z" fill="${HEX.rojo}" opacity="0.85"/>
       <path d="M${x} ${y} L${x + w / 2} ${y + h / 2} L${x + w} ${y} Z" fill="${HEX.azul}" opacity="0.85"/>
       <path d="M${x} ${y} L${x + w / 2} ${y + h / 2} L${x} ${y + h} Z" fill="${HEX.verde}" opacity="0.85"/>
       <path d="M${x + w} ${y} L${x + w / 2} ${y + h / 2} L${x + w} ${y + h} Z" fill="${HEX.amarillo}" opacity="0.85"/>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="18" fill="${HEX[c.c]}"/>`;
  return `<g>
    ${fondo}
    <rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}" rx="14" fill="none"
      stroke="${ok ? '#00e676' : '#ffffff'}" stroke-width="${ok ? 7 : 4}"/>
    <ellipse cx="${x + w / 2}" cy="${y + h / 2}" rx="${w * 0.40}" ry="${h * 0.30}"
      fill="#ffffff" opacity="0.92" transform="rotate(-24 ${x + w / 2} ${y + h / 2})"/>
    <text x="${x + w / 2}" y="${y + h / 2 + fs * 0.36}" text-anchor="middle"
      font-family="sans-serif" font-weight="bold" font-size="${fs}" fill="${c.c === 'negro' ? '#212121' : HEX[c.c]}">${esc(valor)}</text>
    <text x="${x + w / 2}" y="${y + h - 14}" text-anchor="middle"
      font-family="sans-serif" font-weight="bold" font-size="${Math.max(15, Math.round(w * 0.13))}"
      fill="${textoColor}">${esc(c.c.toUpperCase())}</text>
    ${numero !== null ? `<circle cx="${x + 24}" cy="${y + 24}" r="19" fill="#ffffff" stroke="#212121" stroke-width="3"/>
      <text x="${x + 24}" y="${y + 31}" text-anchor="middle" font-family="sans-serif"
        font-weight="bold" font-size="21" fill="#212121">${numero}</text>` : ''}
    ${ok ? `<rect x="${x + w - 58}" y="${y + 8}" width="50" height="30" rx="15" fill="#00c853"/>
      <text x="${x + w - 33}" y="${y + 29}" text-anchor="middle" font-family="sans-serif"
        font-weight="bold" font-size="17" fill="#ffffff">OK</text>` : ''}
  </g>`;
}

function mesaSvg(partida) {
  const w = 900; const h = 560;
  return `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${w}" height="${h}" fill="#10251c"/>
    <circle cx="450" cy="300" r="215" fill="#175c3a"/>
    <text x="450" y="62" text-anchor="middle" font-family="sans-serif" font-weight="bold"
      font-size="44" fill="#ffffff">UNO 1v1 · MESA</text>
    <text x="450" y="102" text-anchor="middle" font-family="sans-serif" font-size="24"
      fill="#c8e6c9">Partida privada</text>
    ${cartaSvg(partida.mesa, 365, 135, 170, 245)}
    <text x="450" y="432" text-anchor="middle" font-family="sans-serif" font-weight="bold"
      font-size="30" fill="#ffffff">Cartas en mano: ${partida.manos[0].length} - ${partida.manos[1].length}</text>
    <text x="450" y="482" text-anchor="middle" font-family="sans-serif" font-size="23"
      fill="#c8e6c9">Solo ustedes ven esta partida</text>
  </svg>`;
}

function manoSvg(partida, idx) {
  const mano = partida.manos[idx];
  const cols = 5; const cw = 150; const ch = 210; const gap = 18; const margen = 39;
  const filas = Math.max(1, Math.ceil(mano.length / cols));
  const w = margen * 2 + cols * cw + (cols - 1) * gap;
  const h = 150 + filas * ch + (filas - 1) * gap + 45;
  const cartas = mano.map((c, i) => {
    const x = margen + (i % cols) * (cw + gap);
    const y = 150 + Math.floor(i / cols) * (ch + gap);
    return cartaSvg(c, x, y, cw, ch, { numero: i + 1, ok: valida(partida.mesa, c) });
  }).join('');
  return `<svg width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">
    <rect width="${w}" height="${h}" fill="#10251c"/>
    <text x="${w / 2}" y="58" text-anchor="middle" font-family="sans-serif" font-weight="bold"
      font-size="42" fill="#ffffff">TU MANO (${mano.length})</text>
    <text x="${w / 2}" y="102" text-anchor="middle" font-family="sans-serif" font-size="24"
      fill="#c8e6c9">Las marcadas OK se pueden jugar ahora</text>
    ${cartas}
  </svg>`;
}

let sharpListo = null;
async function svgPng(svg) {
  if (!sharpListo) {
    sharpListo = import('sharp').then(({ default: sharp }) => {
      sharp.cache(false);
      sharp.concurrency(1);
      return sharp;
    });
  }
  const sharp = await sharpListo;
  return sharp(Buffer.from(svg)).png({ compressionLevel: 6 }).toBuffer();
}

// ---------- Mensajes privados ----------
function turnoTxt(partida, idx) {
  return partida.turno === idx
    ? `👉 *Es tu turno.* Juega con *${config.prefix}unocarta <n>* o roba con *${config.prefix}unorobar*.`
    : '⏳ Turno de tu rival. Espera su jugada por privado.';
}

function manoTxt(partida, idx, evento = '') {
  const mano = partida.manos[idx];
  const lineas = mano.map((c, i) => `${i + 1}. ${EM[c.c]} ${c.c} ${c.v}${valida(partida.mesa, c) ? ' ✅' : ''}`);
  return `🃏 *UNO 1v1 privado*${evento ? `\n${evento}` : ''}\n\nMesa: ${cartaTxt(partida.mesa)}\nCartas: tú ${partida.manos[idx].length} · rival ${partida.manos[1 - idx].length}\n\n*Tu mano:*\n${lineas.join('\n')}\n\n${turnoTxt(partida, idx)}${mano.some((c) => c.c === 'negro') ? `\nComodín: agrega el color, ej. *${config.prefix}unocarta 3 rojo*.` : ''}`;
}

/**
 * Envía el estado completo solo por DM. `eventos[idx]` permite redactar
 * el último movimiento desde la perspectiva de cada jugador.
 */
async function enviarEstadoPrivado(sock, partida, eventos = ['', '']) {
  let mesaPng = null;
  let manosPng = [null, null];
  try {
    // Secuencial y liviano: una sola imagen por vez (sharp concurrency 1).
    mesaPng = await svgPng(mesaSvg(partida));
    manosPng[0] = await svgPng(manoSvg(partida, 0));
    manosPng[1] = await svgPng(manoSvg(partida, 1));
  } catch {
    mesaPng = null;
    manosPng = [null, null];
  }

  const resultados = [];
  for (let idx = 0; idx < 2; idx++) {
    const jid = partida.jugadores[idx];
    const evento = eventos[idx] || '';
    try {
      if (mesaPng && manosPng[idx]) {
        await sock.sendMessage(jid, {
          image: mesaPng,
          caption: `🃏 *UNO 1v1 privado*${evento ? `\n${evento}` : ''}\nMesa: ${cartaTxt(partida.mesa)}\nCartas: tú ${partida.manos[idx].length} · rival ${partida.manos[1 - idx].length}\n${turnoTxt(partida, idx)}`,
        });
        await sock.sendMessage(jid, {
          image: manosPng[idx],
          caption: `🎴 *Tu mano privada* (${partida.manos[idx].length} cartas)\n${turnoTxt(partida, idx)}${partida.manos[idx].some((c) => c.c === 'negro') ? `\nComodín: agrega el color, ej. *${config.prefix}unocarta 3 rojo*.` : ''}`,
        });
      } else {
        await sock.sendMessage(jid, { text: manoTxt(partida, idx, evento) });
      }
      resultados.push(true);
    } catch {
      resultados.push(false);
    }
  }
  return resultados;
}

function limpiarVencidas() {
  const ahora = Date.now();
  for (const [id, p] of partidas) {
    if (ahora - p.creada > DURACION_MAX_MS) partidas.delete(id);
  }
}

export async function crearPartidaUno(sock, chatJid, jugadorA, jugadorB) {
  limpiarVencidas();
  if (digits(jugadorA) === digits(jugadorB)) throw new Error('Etiqueta a otro usuario para el 1v1.');
  const yaActiva = [...partidas.values()].some((p) => p.chatJid === chatJid
    && p.jugadores.some((j) => [jugadorA, jugadorB].some((x) => digits(j) === digits(x))));
  if (yaActiva) throw new Error('Ya hay una partida UNO 1v1 activa en este chat. Termínenla por privado.');

  const mazo = crearMazo();
  const partida = {
    id: `${chatJid}:${digits(jugadorA)}:${digits(jugadorB)}:${Date.now()}`,
    chatJid, mazo, manos: [[], []], jugadores: [jugadorA, jugadorB],
    turno: 0, mesa: null, creada: Date.now(),
  };
  for (let i = 0; i < 7; i++) { partida.manos[0].push(mazo.pop()); partida.manos[1].push(mazo.pop()); }
  do { partida.mesa = mazo.pop(); } while (partida.mesa.c === 'negro');
  partidas.set(partida.id, partida);

  const enviados = await enviarEstadoPrivado(sock, partida, [
    '⚔️ Reto aceptado. La partida se juega solo por privado.',
    '⚔️ Reto aceptado. La partida se juega solo por privado.',
  ]);

  // Único mensaje de inicio en el grupo: sin mesa, manos ni turnos.
  const avisoPrivado = enviados.every(Boolean)
    ? 'La partida se juega por privado 📩'
    : 'No pude enviar el privado a uno de los jugadores; revisen que el bot pueda escribirles.';
  await sock.sendMessage(chatJid, {
    text: `🃏 *UNO 1v1* ${nombre(jugadorA)} vs ${nombre(jugadorB)}\n${avisoPrivado}`,
    mentions: partida.jugadores,
  }).catch(() => {});
  return partida;
}

function buscarPartida(chatJid, senderJid) {
  limpiarVencidas();
  const delJugador = [...partidas.values()]
    .filter((p) => p.jugadores.some((j) => digits(j) === digits(senderJid)))
    .sort((a, b) => b.creada - a.creada);
  return delJugador.find((p) => p.chatJid === chatJid) || delJugador[0] || null;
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
  partidas.delete(partida.id);
  const rival = 1 - idx;
  // Resultado por privado a ambos…
  await sock.sendMessage(partida.jugadores[idx], {
    text: '🏆 *¡Ganaste el UNO 1v1!* 🎉\nEl resultado se anunció en el grupo.',
  }).catch(() => {});
  await sock.sendMessage(partida.jugadores[rival], {
    text: '🃏 *Perdiste el UNO 1v1.* Tu rival se quedó sin cartas.\nEl resultado se anunció en el grupo.',
  }).catch(() => {});
  // …y único mensaje de cierre en el grupo original, con menciones.
  await sock.sendMessage(partida.chatJid, {
    text: `🏆 *¡${nombre(partida.jugadores[idx])} ganó el UNO 1v1 contra ${nombre(partida.jugadores[rival])}!* 🎉`,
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
  const descripcion = `${EM[carta.c]} ${carta.c} ${carta.v}${colorElegido ? ` → color ${EM[colorElegido]} ${colorElegido}` : ''}`;
  const eventos = ['', ''];
  eventos[idx] = `Jugaste ${descripcion}.`;
  eventos[rival] = `Tu rival jugó ${descripcion}.`;
  if (await terminarSiGano(sock, partida, idx)) return;
  if (mano.length === 1) {
    eventos[idx] += '\n🗣️ ¡UNO! Te queda 1 carta.';
    eventos[rival] += '\n🗣️ ¡UNO! A tu rival le queda 1 carta.';
  }
  if (carta.v === '+2' || carta.v === '+4') {
    const cant = carta.v === '+2' ? 2 : 4;
    robar(partida, rival, cant);
    eventos[idx] += `\nTu rival roba ${cant} y pierde el turno.`;
    eventos[rival] += `\nRobas ${cant} y pierdes el turno.`;
    // turno sigue en idx
  } else if (carta.v === 'Salta' || carta.v === 'Rev') {
    eventos[idx] += '\n⏭️ Tu rival pierde el turno.';
    eventos[rival] += '\n⏭️ Pierdes el turno.';
  } else {
    partida.turno = rival;
  }
  await enviarEstadoPrivado(sock, partida, eventos);
}

export async function robarUno(sock, chatJid, senderJid) {
  const partida = buscarPartida(chatJid, senderJid);
  if (!partida) throw new Error(`No hay partida UNO activa. Crea una con *${config.prefix}uno @usuario*.`);
  const idx = partida.jugadores.findIndex((j) => digits(j) === digits(senderJid));
  if (idx !== partida.turno) throw new Error('No es tu turno en el UNO.');
  robar(partida, idx, 1);
  partida.turno = 1 - idx;
  const eventos = ['', ''];
  eventos[idx] = 'Robaste una carta.';
  eventos[1 - idx] = 'Tu rival robó una carta.';
  await enviarEstadoPrivado(sock, partida, eventos);
}
