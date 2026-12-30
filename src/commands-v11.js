// Cocardo Bot v11: juegos de grupo con estado acotado, estilos de texto
// y generadores. 100% local, sin APIs ni claves: no satura RAM ni red.
// Estado por chat con tope (100 chats) y vencimiento (30 min), para que
// un grupo abandonado no acumule memoria.
import { randomInt } from 'node:crypto';
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const pick = (a) => a[randomInt(a.length)];
const need = (input, ej) => { if (!input?.trim()) throw new Error(`Ejemplo: *${p}${ej}*`); return input.trim(); };
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = randomInt(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const senderOf = (message) => (message?.key?.participantAlt || message?.key?.participant || message?.key?.remoteJid || 'anonimo').split('@')[0].split(':')[0];
const nombreDe = (message) => message?.pushName || senderOf(message);

export const V11_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V11_COMMANDS[n] = fn; };

// Estado por chat: Map jid -> { tipo, vence, ... } con poda FIFO + TTL.
const juegos = new Map();
const TTL = 30 * 60_000;
function guardar(jid, estado) {
  juegos.delete(jid);
  if (juegos.size >= 100) juegos.delete(juegos.keys().next().value);
  juegos.set(jid, { ...estado, vence: Date.now() + TTL });
}
function leer(jid, tipo) {
  const e = juegos.get(jid);
  if (!e) return null;
  if (Date.now() > e.vence) { juegos.delete(jid); return null; }
  return !tipo || e.tipo === tipo ? e : null;
}

// ---------- Número oculto ----------
cmd(['numerooculto', 'adivinaelnumero'], async ({ jid, reply, input }) => {
  const max = Math.min(1000, Math.max(10, parseInt(input, 10) || 100));
  guardar(jid, { tipo: 'numero', secreto: 1 + randomInt(max), max, intentos: 0 });
  await reply({ text: `🔢 *Número oculto*\nPensé un número del 1 al ${max}. Adivínalo con *${p}intento <n>*.\nGana quien lo acierte en menos intentos del grupo.` });
});
cmd(['intento'], async ({ jid, reply, input, message }) => {
  const e = leer(jid, 'numero');
  if (!e) throw new Error(`No hay juego activo. Empieza con *${p}numerooculto*`);
  const n = parseInt(input, 10);
  if (!Number.isInteger(n) || n < 1 || n > e.max) throw new Error(`Ejemplo: *${p}intento* ${Math.ceil(e.max / 2)} (1 a ${e.max})`);
  e.intentos += 1;
  if (n === e.secreto) {
    juegos.delete(jid);
    await reply({ text: `🏆 *¡${nombreDe(message)} acertó!* Era el *${e.secreto}* en ${e.intentos} intento(s) del grupo. 🎉` });
    return;
  }
  const cerca = Math.abs(n - e.secreto) <= Math.max(2, e.max / 20) ? ' 🔥 ¡Muy cerca!' : '';
  await reply({ text: `${n < e.secreto ? '⬆️ Más alto' : '⬇️ Más bajo'} que ${n}.${cerca} (intentos: ${e.intentos})` });
});

// ---------- Quiz de grupo ----------
const QUIZ = [
  ['¿Cuál es la capital de Japón?', ['Seúl', 'Tokio', 'Pekín', 'Bangkok'], 1],
  ['¿Cuántos lados tiene un hexágono?', ['5', '6', '7', '8'], 1],
  ['¿Qué planeta es el más cercano al Sol?', ['Venus', 'Marte', 'Mercurio', 'Tierra'], 2],
  ['¿En qué año llegó el humano a la Luna?', ['1959', '1969', '1979', '1989'], 1],
  ['¿Cuál es el océano más grande?', ['Atlántico', 'Índico', 'Ártico', 'Pacífico'], 3],
  ['¿Cuántos minutos tiene un día?', ['720', '1080', '1440', '1600'], 2],
  ['¿Qué gas respiramos para vivir?', ['CO2', 'Oxígeno', 'Helio', 'Nitrógeno puro'], 1],
  ['¿Cuál es el animal terrestre más rápido?', ['León', 'Caballo', 'Guepardo', 'Antílope'], 2],
  ['¿Cuánto es 15 × 4?', ['45', '50', '60', '75'], 2],
  ['¿Qué instrumento mide la temperatura?', ['Barómetro', 'Termómetro', 'Altímetro', 'Sismógrafo'], 1],
  ['¿Cuál es el río más largo del mundo?', ['Nilo', 'Amazonas', 'Yangtsé', 'Misisipi'], 1],
  ['¿Cuántos colores tiene el arcoíris?', ['5', '6', '7', '8'], 2],
  ['¿Qué metal es líquido a temperatura ambiente?', ['Plomo', 'Mercurio', 'Estaño', 'Zinc'], 1],
  ['¿Cuál es la capital de Australia?', ['Sídney', 'Melbourne', 'Canberra', 'Perth'], 2],
  ['¿Cuántos huesos tiene un adulto aprox.?', ['106', '206', '306', '406'], 1],
  ['¿Qué fuerza nos mantiene en el suelo?', ['Magnetismo', 'Fricción', 'Gravedad', 'Inercia'], 2],
  ['¿Cuál es el idioma más hablado del mundo?', ['Inglés', 'Hindi', 'Mandarín', 'Español'], 2],
  ['¿Cuánto es la raíz cuadrada de 144?', ['11', '12', '13', '14'], 1],
  ['¿Qué órgano bombea la sangre?', ['Hígado', 'Pulmón', 'Corazón', 'Riñón'], 2],
  ['¿Cuál es el desierto cálido más grande?', ['Gobi', 'Sahara', 'Atacama', 'Kalahari'], 1],
];
cmd(['quizgrupo', 'preguntagrupo'], async ({ jid, reply }) => {
  const [pregunta, opciones, correcta] = pick(QUIZ);
  const orden = shuffle(opciones.map((o, i) => [o, i === correcta]));
  guardar(jid, { tipo: 'quiz', orden, puntos: leer(jid, 'quiz')?.puntos || {} });
  const letras = ['A', 'B', 'C', 'D'];
  await reply({ text: `🧠 *Quiz de grupo*\n${pregunta}\n${orden.map(([o], i) => `*${letras[i]})* ${o}`).join('\n')}\nResponde con *${p}responder <letra>*` });
});
cmd(['responder'], async ({ jid, reply, input, message }) => {
  const e = leer(jid, 'quiz');
  if (!e || e.cerrada) throw new Error(`No hay quiz activo. Empieza con *${p}quizgrupo*`);
  const i = 'abcd'.indexOf((input || '').trim().toLowerCase()[0] || '');
  if (i < 0 || i >= e.orden.length) throw new Error(`Ejemplo: *${p}responder* B`);
  const [texto, ok] = e.orden[i];
  const quien = senderOf(message);
  if (ok) {
    e.puntos[quien] = (e.puntos[quien] || 0) + 1;
    const tabla = Object.entries(e.puntos).sort((a, b) => b[1] - a[1]).slice(0, 5)
      .map(([n, pts], x) => `${x + 1}. ${n} — ${pts} pt`).join('\n');
    guardar(jid, { tipo: 'quiz', orden: e.orden, puntos: e.puntos, cerrada: true });
    await reply({ text: `✅ *¡${nombreDe(message)} acertó!* Era *${texto}*.\n🏅 Tabla:\n${tabla}\nOtra con *${p}quizgrupo*` });
  } else {
    await reply({ text: `❌ ${nombreDe(message)}, *${texto}* no es. ¡Que pruebe otro!` });
  }
});

// ---------- Versus con votos ----------
cmd(['versus', 'vsgrupo'], async ({ jid, reply, input }) => {
  const t = need(input, 'versus pizza vs sushi');
  const partes = t.split(/\s+vs\.?\s+/i).map((s) => s.trim()).filter(Boolean);
  if (partes.length !== 2) throw new Error(`Ejemplo: *${p}versus* pizza vs sushi`);
  guardar(jid, { tipo: 'versus', a: partes[0].slice(0, 60), b: partes[1].slice(0, 60), votos: {} });
  await reply({ text: `⚔️ *VERSUS*\n🅰️ ${partes[0]}\n🆚\n🅱️ ${partes[1]}\nVota con *${p}votar a* o *${p}votar b* · Cierra con *${p}cerrarvs*` });
});
cmd(['votar'], async ({ jid, reply, input, message }) => {
  const e = leer(jid, 'versus');
  if (!e) throw new Error(`No hay versus activo. Empieza con *${p}versus* A vs B`);
  const v = (input || '').trim().toLowerCase()[0];
  if (v !== 'a' && v !== 'b') throw new Error(`Ejemplo: *${p}votar* a`);
  e.votos[senderOf(message)] = v;
  const va = Object.values(e.votos).filter((x) => x === 'a').length;
  const vb = Object.values(e.votos).length - va;
  await reply({ text: `🗳️ Voto registrado, ${nombreDe(message)}.\n🅰️ ${e.a}: *${va}* · 🅱️ ${e.b}: *${vb}*` });
});
cmd(['cerrarvs', 'resultadosvs'], async ({ jid, reply }) => {
  const e = leer(jid, 'versus');
  if (!e) throw new Error(`No hay versus activo. Empieza con *${p}versus* A vs B`);
  juegos.delete(jid);
  const va = Object.values(e.votos).filter((x) => x === 'a').length;
  const vb = Object.values(e.votos).length - va;
  const ganador = va === vb ? '🤝 ¡Empate!' : `🏆 Gana *${va > vb ? e.a : e.b}*`;
  await reply({ text: `⚔️ *Resultado del versus*\n🅰️ ${e.a}: *${va}*\n🅱️ ${e.b}: *${vb}*\n${ganador}` });
});

// ---------- Historia loca colaborativa ----------
cmd(['historialoca'], async ({ jid, reply, input, message }) => {
  const frase = need(input, 'historialoca Había una vez un cocardo…').slice(0, 200);
  const e = leer(jid, 'historia') || { tipo: 'historia', partes: [] };
  if (e.partes.length >= 30) throw new Error('La historia ya tiene 30 partes. Léela con *verhistoria* y bórrala con *borrarhistoria*.');
  e.partes.push({ quien: nombreDe(message), frase });
  guardar(jid, e);
  await reply({ text: `📖 Parte ${e.partes.length} agregada por ${nombreDe(message)}.\nSigue con *${p}historialoca <frase>* o léela con *${p}verhistoria*` });
});
cmd(['verhistoria'], async ({ jid, reply }) => {
  const e = leer(jid, 'historia');
  if (!e?.partes.length) throw new Error(`Todavía no hay historia. Empieza con *${p}historialoca <frase>*`);
  await reply({ text: `📖 *Historia loca del grupo*\n\n${e.partes.map((x) => x.frase).join(' ')}\n\n— ${[...new Set(e.partes.map((x) => x.quien))].join(', ')}` });
});
cmd(['borrarhistoria'], async ({ jid, reply }) => {
  if (leer(jid, 'historia')) juegos.delete(jid);
  await reply({ text: '🗑️ Historia borrada. Empieza otra con *historialoca*.' });
});
cmd(['cancelarjuego'], async ({ jid, reply }) => {
  const e = leer(jid);
  if (e) juegos.delete(jid);
  await reply({ text: e ? `🛑 Juego *${e.tipo}* cancelado.` : 'No había ningún juego activo en este chat.' });
});

// ---------- Carrera y torneo simulados ----------
const lista = (input, ej) => {
  const ns = need(input, ej).split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 16);
  if (ns.length < 2) throw new Error(`Ejemplo: *${p}${ej}* (separa con comas)`);
  return ns;
};
cmd(['carrera', 'carreraemoji'], async ({ reply, input }) => {
  const ns = lista(input, 'carrera Ana, Luis, Marta, Leo');
  const emojis = ['🏎️', '🚀', '🐢', '🦄', '🐎', '🚲', '🛸', '🐆', '🦖', '🚁', '🐙', '🦩', '🚂', '🐬', '🦅', '🛹'];
  const corredores = ns.map((n, i) => ({ n, e: emojis[i % emojis.length], avance: randomInt(4, 11) }))
    .sort((a, b) => b.avance - a.avance);
  const pista = corredores.map((c) => `${'·'.repeat(c.avance)}${c.e} ${c.n}`).join('\n');
  await reply({ text: `🏁 *Carrera Cocardo*\n${pista}\n🏆 Ganador: *${corredores[0].n}* ${corredores[0].e}` });
});
cmd(['torneorapido'], async ({ reply, input }) => {
  let ronda = shuffle(lista(input, 'torneorapido Ana, Luis, Marta, Leo'));
  const rondas = [];
  let n = 1;
  while (ronda.length > 1) {
    const ganadores = [];
    const lineas = [`*Ronda ${n}*`];
    for (let i = 0; i < ronda.length; i += 2) {
      if (i + 1 >= ronda.length) { ganadores.push(ronda[i]); lineas.push(`• ${ronda[i]} pasa directo`); break; }
      const g = pick([ronda[i], ronda[i + 1]]);
      ganadores.push(g);
      lineas.push(`• ${ronda[i]} 🆚 ${ronda[i + 1]} → *${g}*`);
    }
    rondas.push(lineas.join('\n'));
    ronda = ganadores;
    n += 1;
  }
  await reply({ text: `🏆 *Torneo rápido*\n${rondas.join('\n')}\n👑 Campeón: *${ronda[0]}*` });
});

// ---------- Pomodoro (1 por chat, tope 60 min) ----------
const pomodoros = new Map();
cmd(['pomodoro'], async ({ jid, reply, input, sock }) => {
  const min = Math.min(60, Math.max(1, parseInt(input, 10) || 25));
  if (pomodoros.has(jid)) throw new Error('Ya hay un pomodoro corriendo en este chat. Cancélalo con *cancelarpomodoro*.');
  if (pomodoros.size >= 50) throw new Error('Hay demasiados pomodoros activos. Prueba en un rato.');
  const timer = setTimeout(() => {
    pomodoros.delete(jid);
    sock?.sendMessage(jid, { text: `🍅 *¡Pomodoro terminado!* ${min} min de enfoque cumplidos. Descansa 5 min. 🎉` }).catch(() => {});
  }, min * 60_000);
  timer.unref?.();
  pomodoros.set(jid, timer);
  await reply({ text: `🍅 Pomodoro de *${min} min* iniciado. Te aviso al terminar. Cancela con *${p}cancelarpomodoro*` });
});
cmd(['cancelarpomodoro'], async ({ jid, reply }) => {
  const t = pomodoros.get(jid);
  if (t) { clearTimeout(t); pomodoros.delete(jid); }
  await reply({ text: t ? '🍅 Pomodoro cancelado.' : 'No había pomodoro activo en este chat.' });
});

// ---------- Estilos de texto ----------
const estilo = (fn) => async ({ reply, input }) => {
  const t = need(input, 'glitch hola cocardo').slice(0, 300);
  await reply({ text: fn(t) });
};
cmd(['glitch'], estilo((t) => {
  const marcas = ['\u0300', '\u0301', '\u0302', '\u0303', '\u0304', '\u0308', '\u0334', '\u0335'];
  return [...t].map((c) => (c === ' ' ? c : c + pick(marcas) + pick(marcas))).join('');
}));
cmd(['vaporwave', 'aesthetic'], estilo((t) => [...t.toUpperCase()].map((c) => (c >= 'A' && c <= 'Z' ? String.fromCharCode(c.charCodeAt(0) + 0xFEE0) : c === ' ' ? '　' : c)).join('')));
cmd(['neon'], estilo((t) => `✨💜 ${[...t.toUpperCase()].join(' ')} 💜✨`));
cmd(['robot'], estilo((t) => `🤖 ${t.toUpperCase().replace(/[AEIOU]/g, (v) => ({ A: '4', E: '3', I: '1', O: '0', U: '(_)'}[v]))} [FIN]`));
cmd(['uwu'], estilo((t) => `${t.replace(/[rl]/gi, 'w').replace(/n([aeiou])/gi, 'ny$1')} uwu~ 💕`));
cmd(['pirata'], estilo((t) => `🏴‍☠️ ¡${t.replace(/\bhola\b/gi, 'ahoy').replace(/\bamigo\b/gi, 'compañero de tripulación').replace(/\bdinero\b/gi, 'doblones')}! ¡Arrr!`));
cmd(['gritotexto'], estilo((t) => `📢 ${t.toUpperCase().split('').join(' ')} !!!`));

// ---------- Generadores ----------
const generador = (fn) => async ({ reply, input }) => reply({ text: fn((input || '').trim()) });
cmd(['ideavideo'], generador(() => `🎬 *Idea de video:* ${pick(['24 horas', 'Probando', 'Ranking de', 'Lo que nadie te cuenta de', 'Reto:'])} ${pick(['comiendo solo comida de un color', 'los peores inventos de internet', 'mi bot de WhatsApp contra otros bots', 'juegos HTML imposibles', 'ascensores embrujados', 'comida callejera de mi ciudad'])} ${pick(['con un giro al final', 'sin dormir', 'con mi carnal', 'en vivo con el grupo'])}`));
cmd(['ideanegocio'], generador(() => `💼 *Idea de negocio:* ${pick(['Stickers personalizados', 'Juegos HTML para grupos', 'Snacks temáticos anime', 'Edición de videos cortos', 'Bots de WhatsApp para negocios'])} ${pick(['por suscripción mensual', 'con pedidos por WhatsApp', 'para cumpleaños y eventos', 'con entrega en el día'])}.`));
cmd(['nombrenegocio'], generador((t) => `🏪 *${pick(['La Casa de', 'Mundo', 'Planeta', 'El Rincón de', 'Studio'])} ${t || pick(['Cocardo', 'los Sueños', 'la Luna', 'Neón'])}* ${pick(['✨', '🌴', '🔥', '💜'])}`));
cmd(['nombrejuego'], generador(() => `🎮 *${pick(['Ascensor', 'Reino', 'Neón', 'Sombra', 'Turbo', 'Cristal'])} ${pick(['Infinito', 'Perdido', 'de Medianoche', 'Eterno', 'Oculto', 'Final'])}*`));
cmd(['apodo'], generador((t) => `😎 ${t ? `*${t}*` : 'Tu apodo'}: *${pick(['El', 'La'])} ${pick(['Cocardo', 'Turbo', 'Neón', 'Fantasma', 'Relámpago', 'Sombra'])} ${pick(['de Oro', 'Nocturno', 'Legendario', 'Imparable', 'del Grupo'])}*`));
cmd(['misiongrupo'], generador(() => `🎯 *Misión del grupo:* ${pick(['todos manden su foto más graciosa', 'nadie escriba por 10 minutos', 'cada uno recomiende una canción', 'hagan una historia loca entre todos', 'voten el mejor apodo del grupo', 'cuenten su sueño más raro'])}. Premio: gloria eterna 🏆`));
cmd(['retogrupo'], generador(() => `🔥 *Reto:* ${pick(['habla solo con emojis por 5 mensajes', 'manda un audio cantando', 'cambia tu foto por 1 hora', 'escribe todo al revés por 3 mensajes', 'cuenta un chiste malo', 'haz 10 sentadillas y mándalo en audio'])}.`));
cmd(['preguntagrupo2', 'debatir'], generador(() => `💬 *Para debatir:* ${pick(['¿Pizza con piña sí o no?', '¿Playa o montaña?', '¿Madrugar o trasnochar?', '¿Perros o gatos?', '¿Verano o invierno?', '¿Dulce o salado?', '¿Ciudad o campo?'])} Voten con *${p}versus*.`));
