// YUTA BOT v3: economía, niveles, recordatorios, notas, juegos con
// estado y utilidades en vivo (dólar, cripto, noticias).
// El estado se guarda en DATA_DIR (en Render free se reinicia al
// redeployar; con disco persistente queda fijo).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

const p = config.prefix;
const cacheViva = new Map();
async function conCache(clave, ms, fn) {
  const hit = cacheViva.get(clave);
  if (hit && Date.now() - hit.at < ms) return hit.valor;
  const valor = await fn();
  if (cacheViva.size > 50) cacheViva.clear();
  cacheViva.set(clave, { at: Date.now(), valor });
  return valor;
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const stateFile = join(config.dataDir, 'v3-state.json');
let state = { xp: 0, monedas: 100, ultimoDiario: 0, notas: [], inventario: [], afk: '', recordatorios: [] };
try {
  if (existsSync(stateFile)) state = { ...state, ...JSON.parse(readFileSync(stateFile, 'utf8')) };
} catch {}
// Estado corrupto o de una versión vieja no debe romper comandos.
for (const k of ['xp', 'monedas', 'ultimoDiario']) if (!Number.isFinite(state[k])) state[k] = k === 'monedas' ? 100 : 0;
for (const k of ['notas', 'inventario', 'recordatorios']) if (!Array.isArray(state[k])) state[k] = [];
state.recordatorios = state.recordatorios.filter((r) => r && Number.isFinite(r.cuando) && typeof r.texto === 'string' && typeof r.jid === 'string');
if (typeof state.afk !== 'string') state.afk = '';
let saveTimer = null;
function save() {
  if (saveTimer) return;
  saveTimer = setTimeout(() => {
    saveTimer = null;
    try {
      mkdirSync(config.dataDir, { recursive: true });
      writeFileSync(stateFile, JSON.stringify(state));
    } catch {}
  }, 1500);
  saveTimer.unref?.();
}
export function addXp(amount = 5) {
  state.xp += amount;
  save();
}
const nivel = () => Math.floor(Math.sqrt(state.xp / 50)) + 1;

export const V3_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V3_COMMANDS[n] = fn; };

// ------------------------------------------------------------ economía
cmd(['perfil', 'nivel', 'xp'], async ({ reply }) => {
  const n = nivel();
  const falta = 50 * n * n - state.xp;
  await reply({ text:
`🌸⚔️ *Perfil de ${config.ownerName}*
🧙 Grado hechicero: *${n}*
✨ XP: *${state.xp}* (faltan ${falta} para el siguiente grado)
🪙 Monedas: *${state.monedas}*
🎒 Inventario: ${state.inventario.length ? state.inventario.join(', ') : 'vacío'}
${state.afk ? `💤 AFK: ${state.afk}` : ''}` });
});
cmd('monedas', async ({ reply }) => reply({ text: `🪙 Tienes *${state.monedas}* monedas.` }));
cmd('diario', async ({ reply }) => {
  const ahora = Date.now();
  const espera = 20 * 3600 * 1000 - (ahora - state.ultimoDiario);
  if (espera > 0) {
    throw new Error(`Ya reclamaste el diario. Vuelve en ${Math.ceil(espera / 3600000)} h.`);
  }
  const premio = 100 + Math.floor(Math.random() * 101);
  state.monedas += premio;
  state.ultimoDiario = ahora;
  save();
  await reply({ text: `🎁 Recompensa diaria: *+${premio} monedas* 🪙\nSaldo: *${state.monedas}*` });
});
cmd('trabajar', async ({ reply }) => {
  const ganancia = 20 + Math.floor(Math.random() * 61);
  state.monedas += ganancia;
  save();
  await reply({ text: `${pick(['⚔️ Exorcizaste una maldición', '🌸 Ayudaste en la escuela de hechicería', '🗡️ Afilaste katanas todo el día'])}: *+${ganancia} monedas* 🪙\nSaldo: *${state.monedas}*` });
});
const TIENDA = {
  katana: { precio: 500, emoji: '⚔️' },
  rika: { precio: 2000, emoji: '👻' },
  dominio: { precio: 1500, emoji: '🌸' },
  pocion: { precio: 100, emoji: '🧪' },
  escudo: { precio: 300, emoji: '🛡️' },
  anillo: { precio: 800, emoji: '💍' },
};
cmd('tienda', async ({ reply }) => reply({ text:
  `🏪 *Tienda de energía maldita*\n${Object.entries(TIENDA).map(([n, i]) => `${i.emoji} ${n} — ${i.precio} 🪙`).join('\n')}\n\nCompra con *${p}comprar* <objeto>` }));
cmd('comprar', async ({ input, reply }) => {
  const item = input.toLowerCase().trim();
  const data = TIENDA[item];
  if (!data) throw new Error(`Ejemplo: *${p}comprar* katana (mira *${p}tienda*)`);
  if (state.inventario.includes(item)) throw new Error(`Ya tienes ${data.emoji} ${item}.`);
  if (state.monedas < data.precio) throw new Error(`Te faltan ${data.precio - state.monedas} monedas. Gana con *${p}trabajar* y *${p}diario*.`);
  state.monedas -= data.precio;
  state.inventario.push(item);
  save();
  await reply({ text: `✅ Compraste ${data.emoji} *${item}* por ${data.precio} 🪙\nSaldo: *${state.monedas}*` });
});
cmd('inventario', async ({ reply }) => reply({ text: `🎒 Inventario: ${state.inventario.length ? state.inventario.map((i) => `${TIENDA[i]?.emoji || '📦'} ${i}`).join(', ') : 'vacío. Mira *' + p + 'tienda*'}` }));
cmd('apostar', async ({ input, reply }) => {
  const apuesta = Math.floor(Number(input));
  if (!apuesta || apuesta <= 0) throw new Error(`Ejemplo: *${p}apostar* 50`);
  if (apuesta > state.monedas) throw new Error(`Solo tienes ${state.monedas} monedas.`);
  const gana = Math.random() < 0.45;
  state.monedas += gana ? apuesta : -apuesta;
  save();
  await reply({ text: gana
    ? `🎰 ¡Ganaste *${apuesta} monedas*! 🪙 Saldo: *${state.monedas}*`
    : `💀 Perdiste *${apuesta} monedas*. Saldo: *${state.monedas}*` });
});
cmd('ranking', async ({ reply }) => reply({ text:
`🏆 *Ranking de hechiceros*
🥇 ${config.ownerName} — grado ${nivel()} · ${state.xp} XP
🥈 Yuta Okkotsu — grado especial
🥉 Satoru Gojo — grado especial` }));

// ------------------------------------------------- recordatorios/notas
// Recordatorios persistentes: se guardan en DATA_DIR y se rearman
// al conectar WhatsApp, así sobreviven reinicios/redeploys.
const timersRecordatorio = new Map();
let sockRecordatorios = null;
function programarRecordatorio(rec) {
  clearTimeout(timersRecordatorio.get(rec.id));
  const espera = rec.cuando - Date.now();
  const timer = setTimeout(async () => {
    timersRecordatorio.delete(rec.id);
    state.recordatorios = state.recordatorios.filter((r) => r.id !== rec.id);
    save();
    if (sockRecordatorios) {
      await sockRecordatorios.sendMessage(rec.jid, {
        text: `⏰ *Recordatorio:* ${rec.texto}`,
      }).catch(() => {});
    }
  }, Math.max(0, Math.min(espera, 2_147_000_000)));
  timer.unref?.();
  timersRecordatorio.set(rec.id, timer);
}
export function iniciarRecordatorios(sock) {
  sockRecordatorios = sock;
  if (!Array.isArray(state.recordatorios)) state.recordatorios = [];
  for (const rec of state.recordatorios) programarRecordatorio(rec);
}
cmd('recordar', async ({ sock, jid, input, reply }) => {
  const match = input.match(/^(\d+)\s*(s|m|h|d)\s+(.+)$/i);
  if (!match) throw new Error(`Ejemplo: *${p}recordar* 5m tomar agua`);
  const [, cantidad, unidad, textoRaw] = match;
  const factor = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unidad.toLowerCase()];
  const ms = Number(cantidad) * factor;
  if (ms <= 0) throw new Error(`Ejemplo: *${p}recordar* 5m tomar agua`);
  if (ms > 7 * 86400000) throw new Error('Máximo 7 días.');
  if (!Array.isArray(state.recordatorios)) state.recordatorios = [];
  if (state.recordatorios.length >= 50) throw new Error('Tienes 50 recordatorios pendientes, borra alguno.');
  const rec = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cuando: Date.now() + ms,
    texto: textoRaw.trim().slice(0, 300),
    jid,
  };
  state.recordatorios.push(rec);
  save();
  sockRecordatorios = sock;
  programarRecordatorio(rec);
  const hora = new Date(rec.cuando).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
  await reply({ text: `⏰ Te recuerdo en ${cantidad}${unidad.toLowerCase()} (${hora}): *${rec.texto}*` });
});
cmd(['recordatorios', 'misrecordatorios'], async ({ reply }) => {
  const lista = Array.isArray(state.recordatorios) ? state.recordatorios : [];
  await reply({ text: lista.length
    ? `⏰ *Recordatorios pendientes*\n${lista.map((r, i) => `${i + 1}. ${new Date(r.cuando).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' })} — ${r.texto}`).join('\n')}\nBorrar: *${p}borrarrecordatorio* <número>`
    : `⏰ Sin recordatorios. Crea uno: *${p}recordar* 5m tomar agua` });
});
cmd('borrarrecordatorio', async ({ input, reply }) => {
  const i = parseInt(input, 10) - 1;
  const lista = Array.isArray(state.recordatorios) ? state.recordatorios : [];
  if (!lista[i]) throw new Error(`Ejemplo: *${p}borrarrecordatorio* 1`);
  const [borrado] = lista.splice(i, 1);
  clearTimeout(timersRecordatorio.get(borrado.id));
  timersRecordatorio.delete(borrado.id);
  save();
  await reply({ text: `🗑️ Recordatorio borrado: ${borrado.texto}` });
});
cmd('nota', async ({ input, reply }) => {
  if (!input) throw new Error(`Ejemplo: *${p}nota* comprar katana`);
  if (state.notas.length >= 100) throw new Error('Tienes 100 notas, borra alguna con *' + p + 'borrarnota* <número>.');
  state.notas.push(input.slice(0, 500));
  save();
  await reply({ text: `📝 Nota guardada (#${state.notas.length}).` });
});
cmd('notas', async ({ reply }) => reply({ text: state.notas.length
  ? `📝 *Tus notas*\n${state.notas.map((n, i) => `${i + 1}. ${n}`).join('\n')}`
  : `📝 Sin notas. Guarda una con *${p}nota* <texto>` }));
cmd('borrarnota', async ({ input, reply }) => {
  const i = parseInt(input, 10) - 1;
  if (!state.notas[i]) throw new Error(`Ejemplo: *${p}borrarnota* 1`);
  const [borrada] = state.notas.splice(i, 1);
  save();
  await reply({ text: `🗑️ Nota borrada: ${borrada}` });
});
cmd('afk', async ({ input, reply }) => {
  state.afk = input || 'ausente';
  save();
  await reply({ text: `💤 AFK activado: ${state.afk}` });
});
cmd('volver', async ({ reply }) => {
  state.afk = '';
  save();
  await reply({ text: '🌸 ¡De vuelta! AFK desactivado.' });
});

// ------------------------------------------------------- datos en vivo
cmd('dolar', async ({ reply }) => {
  const texto = await conCache('dolar', 5 * 60_000, async () => {
    const res = await fetch('https://dolarapi.com/v1/dolares', { signal: AbortSignal.timeout(12_000) });
    if (!res.ok) throw new Error('No se pudo obtener el dólar.');
    const data = await res.json().catch(() => null);
    if (!Array.isArray(data) || !data.length) throw new Error('No se pudo obtener el dólar.');
    const lineas = data.slice(0, 6).map((d) => `💵 ${d.nombre}: compra $${d.compra ?? '—'} · venta $${d.venta ?? '—'}`);
    return `💱 *Dólar en Argentina*\n${lineas.join('\n')}`;
  });
  await reply({ text: texto });
});
cmd('cripto', async ({ input, reply }) => {
  const moneda = (input || 'bitcoin').toLowerCase().trim();
  const res = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(moneda)}&vs_currencies=usd`, {
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => ({}));
  const precio = data[moneda]?.usd;
  if (!precio) throw new Error(`No encontré esa cripto. Ejemplo: *${p}cripto* bitcoin`);
  await reply({ text: `🪙 *${moneda}*: $${precio.toLocaleString('en-US')} USD` });
});
cmd('noticias', async ({ reply }) => {
  const texto = await conCache('noticias', 10 * 60_000, async () => {
  const res = await fetch('https://news.google.com/rss?hl=es-419&gl=AR&ceid=AR:es-419', {
    headers: { 'user-agent': 'Mozilla/5.0 (compatible; YUTA-BOT/1.0)' },
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error('No se pudieron obtener noticias.');
  const xml = await res.text();
  const titulos = [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/g)]
    .slice(0, 5).map((m) => m[1].trim());
  if (!titulos.length) throw new Error('Sin noticias por ahora.');
  return `📰 *Titulares*\n${titulos.map((t, i) => `${i + 1}. ${t}`).join('\n')}`;
  });
  await reply({ text: texto });
});
cmd('definicion', async ({ input, reply }) => {
  const palabra = input.trim().toLowerCase();
  if (!palabra) throw new Error(`Ejemplo: *${p}definicion* energía`);
  const res = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(palabra)}`, {
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error('No encontré esa palabra.');
  const data = await res.json();
  const def = (data.extract || '').slice(0, 500);
  if (!def) throw new Error('Sin definición disponible.');
  await reply({ text: `📖 *${palabra}*: ${def}` });
});

// ------------------------------------------------------------ juegos v3
let ahorcado = null;
cmd('ahorcado', async ({ input, reply }) => {
  const palabras = ['yuta', 'katana', 'maldicion', 'hechicero', 'dominio', 'energia', 'sukuna', 'gojo'];
  const letra = input.toLowerCase().trim();
  if (!ahorcado || letra === 'nuevo') {
    ahorcado = { palabra: pick(palabras), letras: new Set(), fallos: 0 };
    await reply({ text: `🎮 *Ahorcado* — ${'_ '.repeat(ahorcado.palabra.length)}\nAdivina con *${p}ahorcado* <letra>` });
    return;
  }
  if (!/^[a-zñ]$/.test(letra)) throw new Error(`Ejemplo: *${p}ahorcado* a`);
  if (ahorcado.palabra.includes(letra)) ahorcado.letras.add(letra);
  else ahorcado.fallos += 1;
  const vista = [...ahorcado.palabra].map((c) => (ahorcado.letras.has(c) ? c : '_')).join(' ');
  if (!vista.includes('_')) {
    const palabra = ahorcado.palabra;
    ahorcado = null;
    state.monedas += 50; save();
    await reply({ text: `🏆 ¡Ganaste! La palabra era *${palabra}*. +50 monedas 🪙` });
  } else if (ahorcado.fallos >= 6) {
    const palabra = ahorcado.palabra;
    ahorcado = null;
    await reply({ text: `💀 Perdiste. Era *${palabra}*. Nuevo juego: *${p}ahorcado* nuevo` });
  } else {
    await reply({ text: `🎮 ${vista}\n❌ Fallos: ${ahorcado.fallos}/6` });
  }
});
let tateti = null;
const LINEAS_TATETI = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function ganadorTateti(t) {
  for (const [a,b,c] of LINEAS_TATETI) {
    if (t[a] && t[a] === t[b] && t[a] === t[c]) return t[a];
  }
  return t.every(Boolean) ? 'empate' : null;
}
function jugadaBot(t) {
  const libres = t.map((v,i)=>v?null:i).filter((v)=>v!==null);
  const buscar = (marca) => libres.find((i)=>{ t[i]=marca; const g=ganadorTateti(t)===marca; t[i]=''; return g; });
  return buscar('O') ?? buscar('X') ?? (t[4]==='' ? 4 : null)
    ?? [0,2,6,8].find((i)=>t[i]==='') ?? libres[Math.floor(Math.random()*libres.length)];
}
function vistaTateti(t) {
  const simbolo = (v,i) => v==='X' ? '❌' : v==='O' ? '⭕' : ['1️⃣','2️⃣','3️⃣','4️⃣','5️⃣','6️⃣','7️⃣','8️⃣','9️⃣'][i];
  return [0,3,6].map((i)=>t.slice(i,i+3).map((v,j)=>simbolo(v,i+j)).join('')).join('\n');
}
cmd('tateti', async ({ input, reply }) => {
  const arg = input.toLowerCase().trim();
  if (!tateti || arg === 'nuevo') {
    tateti = { tablero: Array(9).fill('') };
    await reply({ text: `🎮 *Ta-te-ti* — tú ❌, YUTA ⭕\n${vistaTateti(tateti.tablero)}\nJuega con *${p}tateti* <1-9>` });
    return;
  }
  if (arg === 'rendirse') {
    tateti = null;
    await reply({ text: '🏳️ Te rendiste. Nuevo juego: *' + p + 'tateti* nuevo' });
    return;
  }
  const pos = parseInt(arg, 10);
  if (!pos || pos < 1 || pos > 9) {
    await reply({ text: `🎮 *Ta-te-ti*\n${vistaTateti(tateti.tablero)}\nJuega con *${p}tateti* <1-9> · *${p}tateti* nuevo para reiniciar` });
    return;
  }
  if (tateti.tablero[pos-1]) throw new Error('Esa casilla ya está ocupada, elige otra.');
  tateti.tablero[pos-1] = 'X';
  let fin = ganadorTateti(tateti.tablero);
  if (!fin) {
    tateti.tablero[jugadaBot(tateti.tablero)] = 'O';
    fin = ganadorTateti(tateti.tablero);
  }
  const vista = vistaTateti(tateti.tablero);
  if (fin === 'X') {
    tateti = null; state.monedas += 30; save();
    await reply({ text: `🎮 ${vista}\n🏆 ¡Ganaste! +30 monedas 🪙 Nuevo: *${p}tateti* nuevo` });
  } else if (fin === 'O') {
    tateti = null;
    await reply({ text: `🎮 ${vista}\n💀 Ganó YUTA. Revancha: *${p}tateti* nuevo` });
  } else if (fin === 'empate') {
    tateti = null;
    await reply({ text: `🎮 ${vista}\n🤝 Empate. Nuevo: *${p}tateti* nuevo` });
  } else {
    await reply({ text: `🎮 *Ta-te-ti*\n${vista}\nTu turno: *${p}tateti* <1-9>` });
  }
});
cmd('memoria', async ({ reply }) => {
  const secuencia = Array.from({ length: 5 }, () => pick(['🌸', '⚔️', '👻', '🕶️', '🐺', '🔨']));
  await reply({ text: `🧠 Memoriza: ${secuencia.join(' ')}\n(Te la pregunto en el próximo mensaje… mentira, era broma 😄)` });
});
cmd('velocidad', async ({ reply }) => {
  const inicio = Date.now();
  await reply({ text: '⚡ Midiendo…' });
  await reply({ text: `⚡ Respuesta en *${Date.now() - inicio} ms*` });
});

// ------------------------------------------------------------- menú v3
cmd(['menu2', 'extras', 'comandos2'], async ({ reply }) => reply({ text:
`🌸⚔️ *Comandos extra de ${config.botName}* ⚔️🌸

📥 *Descargas:* ${p}play ${p}mp4 ${p}dl ${p}tiktok ${p}instagram ${p}historial ${p}otravez ${p}ultimas ${p}cache ${p}limpiarcache
🤖 *IA:* ${p}ia (o di "yuta ..." sin prefijo) · ${p}ayuda <comando> · ${p}botinfo
💬 *Diversión:* ${p}hola ${p}chiste ${p}dato ${p}abrazo ${p}dance ${p}amor ${p}suerte ${p}destino
🔤 *Texto:* ${p}mayus ${p}reverso ${p}leet ${p}binario ${p}base64 ${p}morse ${p}contar
🧮 *Matemática:* ${p}suma ${p}calcular ${p}raiz ${p}primo ${p}fibonacci ${p}d20 ${p}random
🔄 *Conversiones:* ${p}celsius ${p}kmamillas ${p}kgalibras ${p}segundos
🎮 *Juegos:* ${p}ppt ${p}adivina ${p}slot ${p}ruleta ${p}ahorcado ${p}tateti ${p}trivia
🌸 *Anime:* ${p}yuta ${p}gojo ${p}sukuna ${p}rika ${p}dominio ${p}energia ${p}personaje
🛠️ *Utilidades:* ${p}clima ${p}wiki ${p}qr ${p}acortar ${p}traducir ${p}dolar ${p}cripto ${p}noticias ${p}definicion
🎨 *Efectos:* ${p}gris ${p}sepia ${p}invertir ${p}espejo ${p}bass ${p}lento ${p}rapido ${p}reversa
🪙 *Economía:* ${p}perfil ${p}diario ${p}trabajar ${p}tienda ${p}comprar ${p}apostar ${p}ranking
📝 *Personal:* ${p}recordar 5m texto · ${p}recordatorios · ${p}borrarrecordatorio <n> · ${p}nota · ${p}notas · ${p}afk · ${p}volver
👥 *Grupo:* ${p}admins ${p}infogrupo ${p}linkgrupo ${p}miembros

✿ Menú principal: *${p}menu*` }));
