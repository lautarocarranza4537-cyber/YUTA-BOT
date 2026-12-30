// Cocardo Bot v9: comandos livianos 100% locales (sin APIs pesadas ni claves).
// Nombres verificados contra EXTRA/V3-V8 y los comandos core de commands.js
// (moneda, dado, 8ball, amor, compatibilidad, elegir, energia, suerte, chiste,
// dato, perfil, ping, encuesta, porcentaje, password, repetir, invertir, mayus
// y cuentaregresiva ya existían, por eso aquí van variantes con otro nombre).
// Handlers: ({ input, reply, message, sock }) igual que v5/v8.
import { createHash, randomInt } from 'node:crypto';
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const pick = (a) => a[randomInt(a.length)];
const need = (input, ej) => { if (!input?.trim()) throw new Error(`Ejemplo: *${p}${ej}*`); return input.trim(); };
const say = (texts) => async ({ reply }) => reply({ text: pick([].concat(texts)) });
const shuffle = (a) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = randomInt(i + 1); [x[i], x[j]] = [x[j], x[i]]; } return x; };
const bar = (pct, n = 10) => '█'.repeat(Math.round((pct / 100) * n)) + '░'.repeat(n - Math.round((pct / 100) * n));
const senderOf = (message) => message?.key?.participant || message?.key?.remoteJid || message?.pushName || 'anonimo';
const hoyBA = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date());
// Determinístico: mismo usuario + mismo día (Buenos Aires) = mismo resultado.
const hashNum = (seed, mod) => parseInt(createHash('sha256').update(String(seed)).digest('hex').slice(0, 8), 16) % mod;
const diario = (message, tema, mod) => hashNum(`${tema}|${senderOf(message)}|${hoyBA()}`, mod);
const listaNombres = (input, ej) => {
  const ns = need(input, ej).split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 40);
  if (ns.length < 2) throw new Error(`Ejemplo: *${p}${ej}* (separa con comas)`);
  return ns;
};
const parseFecha = (s, ej) => {
  const f = new Date(`${s}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(f)) throw new Error(`Ejemplo: *${p}${ej}*`);
  return f;
};
const fmtFecha = (d) => new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);

export const V9_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V9_COMMANDS[n] = fn; };

// ---------- Azar / juegos rápidos ----------
cmd(['caraocruz', 'cruzocara'], async ({ input, reply }) => {
  const sale = pick(['cara', 'cruz']);
  const eleccion = (input || '').trim().toLowerCase();
  let extra = '';
  if (eleccion === 'cara' || eleccion === 'cruz') extra = eleccion === sale ? '\n🏆 ¡Acertaste!' : '\n💀 No fue esta vez.';
  await reply({ text: `🪙 Salió: *${sale.toUpperCase()}* ${sale === 'cara' ? '🙂' : '✝️'}${extra}` });
});

cmd(['dados', 'tirardados'], async ({ input, reply }) => {
  const m = (input || '1d6').trim().toLowerCase().match(/^(\d{1,2})d(\d{1,4})$/);
  if (!m) throw new Error(`Ejemplo: *${p}dados* 2d6 (cantidad d caras)`);
  const n = Math.min(20, Math.max(1, +m[1]));
  const caras = Math.min(1000, Math.max(2, +m[2]));
  const tiradas = Array.from({ length: n }, () => 1 + randomInt(caras));
  await reply({ text: `🎲 ${n}d${caras}: *${tiradas.join(' + ')}*${n > 1 ? ` = *${tiradas.reduce((a, b) => a + b, 0)}*` : ''}` });
});

cmd(['escoger', 'decision'], async ({ input, reply }) => {
  const ops = need(input, 'escoger pizza, sushi, tacos').split(/,|\s+o\s+/i).map((s) => s.trim()).filter(Boolean);
  if (ops.length < 2) throw new Error(`Ejemplo: *${p}escoger* pizza, sushi, tacos`);
  await reply({ text: `🤔 Entre: ${ops.join(' · ')}\n🎯 Elijo: *${pick(ops)}*` });
});

cmd(['bolamagica', 'bola8'], async ({ input, reply }) => {
  need(input, 'bolamagica ¿voy a aprobar?');
  const r = pick(['Sí, sin dudarlo. ✅', 'Es muy probable. 🌟', 'Las señales apuntan a que sí. 🔮', 'Pregunta de nuevo más tarde… 🌫️', 'Mejor no te lo digo ahora. 🤐', 'No cuentes con eso. ❌', 'Mi respuesta es no. 🚫', 'Todo indica que sí. 💫', 'Concéntrate y pregunta otra vez. 🧘', 'Sin duda alguna. 🏆']);
  await reply({ text: `🎱 *${input.trim().slice(0, 120)}*\n${r}` });
});

const parDeterministico = (emoji, titulo, frase) => async ({ input, reply }) => {
  const t = need(input, `${titulo.toLowerCase()} Ana y Luis`);
  const partes = t.split(/\s+y\s+|,/i).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const pct = hashNum(`${titulo}|${[...partes].sort().join('|')}`, 101);
  await reply({ text: `${emoji} *${titulo}* de ${t}: *${pct}%*\n${bar(pct)} ${frase(pct)}` });
};
cmd(['quimica', 'nivelquimica'], parDeterministico('🧪', 'Química', (n) => (n > 80 ? '¡Explosiva! 💥' : n > 50 ? 'Hay chispa ✨' : n > 25 ? 'Tibia, a trabajar' : 'Casi nada… 🧊')));
cmd(['amorometro'], parDeterministico('💘', 'Amorómetro', (n) => (n > 80 ? '¡Pareja del año! 💍' : n > 50 ? 'Van por buen camino 💕' : n > 25 ? 'Falta regar la planta 🌱' : 'Mejor amigos nomás 🤝')));
cmd(['nivelamistad'], parDeterministico('🫂', 'Amistad', (n) => (n > 80 ? 'Hermanos de otra madre' : n > 50 ? 'Buenos compas' : n > 25 ? 'Se conocen de vista' : 'Extraños totales')));
cmd(['rivalidad'], parDeterministico('⚔️', 'Rivalidad', (n) => (n > 80 ? '¡Rivales legendarios!' : n > 50 ? 'Se pican seguido' : n > 25 ? 'Competencia sana' : 'Paz total 🕊️')));

// ---------- Diario determinístico (usuario + fecha) ----------
cmd(['suertedeldia', 'suertehoy'], async ({ reply, message }) => {
  const pct = diario(message, 'suerte', 101);
  const numero = 1 + diario(message, 'numero', 99);
  const color = ['rojo', 'azul', 'verde', 'dorado', 'rosa', 'violeta', 'negro', 'blanco'][diario(message, 'color', 8)];
  await reply({ text: `🍀 *Tu suerte de hoy:* ${pct}%\n${bar(pct)}\n🔢 Número: *${numero}* · 🎨 Color: *${color}*\n_(Igual todo el día, cambia mañana)_` });
});
cmd(['nivelenergia', 'energiahoy'], async ({ reply, message }) => {
  const pct = diario(message, 'energia', 101);
  const estado = pct > 80 ? '¡A full! ⚡' : pct > 55 ? 'Bien cargado 🔋' : pct > 30 ? 'Medio tanque 🪫' : 'A recargar… 😴';
  await reply({ text: `⚡ *Energía de hoy:* ${pct}%\n${bar(pct)} ${estado}` });
});
cmd(['destinohoy'], async ({ reply, message }) => {
  const frases = ['Hoy alguien te va a hacer reír cuando menos lo esperes.', 'Un mensaje viejo vuelve con buenas noticias.', 'Evita decidir con hambre: come algo primero. 🍔', 'Tu paciencia de hoy paga mañana.', 'Alguien nota tu esfuerzo aunque no lo diga.', 'Buen día para terminar eso que vienes pateando.', 'Una canción te va a traer un recuerdo lindo. 🎧', 'Hoy la suerte está en los detalles pequeños.'];
  await reply({ text: `🔮 *Tu destino de hoy:* ${frases[diario(message, 'destino', frases.length)]}` });
});
cmd(['cartadeldia', 'tarot'], async ({ reply, message }) => {
  const cartas = [['☀️ El Sol', 'claridad y buenas noticias'], ['🌙 La Luna', 'intuición, no todo es lo que parece'], ['⭐ La Estrella', 'esperanza y un deseo en camino'], ['🎡 La Rueda', 'un giro inesperado a tu favor'], ['💪 La Fuerza', 'paciencia que vence'], ['🧙 El Mago', 'tienes las herramientas, úsalas'], ['🏰 La Torre', 'cambio brusco pero necesario'], ['❤️ Los Enamorados', 'una decisión del corazón'], ['⚖️ La Justicia', 'lo justo llega'], ['🌍 El Mundo', 'cierre de ciclo con éxito']];
  const [carta, sig] = cartas[diario(message, 'tarot', cartas.length)];
  await reply({ text: `🃏 *Tu carta de hoy:* ${carta}\nSignificado: ${sig}.` });
});
cmd(['colordehoy'], async ({ reply, message }) => {
  const colores = [['🔴 Rojo', 'energía y decisión'], ['🔵 Azul', 'calma y enfoque'], ['🟢 Verde', 'suerte y crecimiento'], ['🟡 Amarillo', 'alegría y creatividad'], ['🩷 Rosa', 'buena onda y cariño'], ['🟣 Violeta', 'intuición y misterio'], ['⚫ Negro', 'elegancia y poder'], ['⚪ Blanco', 'paz y comienzo nuevo']];
  const [color, sig] = colores[diario(message, 'colordehoy', colores.length)];
  await reply({ text: `🎨 *Tu color de hoy:* ${color} — ${sig}.` });
});
cmd(['misiondeldia'], async ({ reply, message }) => {
  const misiones = ['Manda un mensaje lindo a alguien sin motivo. 💌', 'Camina 15 minutos sin mirar el celular. 🚶', 'Toma 2 litros de agua hoy. 💧', 'Ordena un cajón o tu escritorio. 🧹', 'Aprende una palabra nueva y úsala. 📚', 'Escucha un álbum entero sin saltar temas. 🎧', 'Haz 20 sentadillas repartidas en el día. 🏋️', 'Escribe 3 cosas buenas de tu semana. ✍️'];
  await reply({ text: `🎯 *Misión de hoy:* ${misiones[diario(message, 'mision', misiones.length)]}` });
});

// ---------- Fecha / hora ----------
cmd(['horamundial', 'horamundo'], async ({ input, reply }) => {
  const ciudades = [
    ['Buenos Aires 🇦🇷', 'America/Argentina/Buenos_Aires'], ['Ciudad de México 🇲🇽', 'America/Mexico_City'],
    ['Bogotá 🇨🇴', 'America/Bogota'], ['Lima 🇵🇪', 'America/Lima'], ['Santiago 🇨🇱', 'America/Santiago'],
    ['Madrid 🇪🇸', 'Europe/Madrid'], ['Nueva York 🇺🇸', 'America/New_York'], ['Tokio 🇯🇵', 'Asia/Tokyo'],
    ['Sídney 🇦🇺', 'Australia/Sydney'],
  ];
  const q = (input || '').trim().toLowerCase();
  const sel = q ? ciudades.filter(([n]) => n.toLowerCase().includes(q)) : ciudades;
  if (!sel.length) throw new Error(`Ciudades: ${ciudades.map(([n]) => n).join(', ')}`);
  const hora = (tz) => new Intl.DateTimeFormat('es-AR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).format(new Date());
  await reply({ text: `🌍 *Hora mundial*\n${sel.map(([n, tz]) => `• ${n}: *${hora(tz)}*`).join('\n')}` });
});
cmd(['fecha', 'fechahoy'], async ({ reply }) => {
  const f = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  await reply({ text: `📅 Hoy es *${f}* (Buenos Aires).` });
});
cmd(['faltapara', 'faltan'], async ({ input, reply }) => {
  const [fechaStr, ...resto] = need(input, 'faltapara 2027-01-01 Año Nuevo').split(/\s+/);
  const f = parseFecha(fechaStr, 'faltapara 2027-01-01 Año Nuevo');
  const etiqueta = resto.join(' ') || 'esa fecha';
  const ms = f - Date.now();
  if (ms < 0) { await reply({ text: `📅 *${etiqueta}* ya pasó hace ${Math.floor(-ms / 86400000)} días.` }); return; }
  await reply({ text: `⏳ Para *${etiqueta}* (${fmtFecha(f)}) faltan:\n*${Math.floor(ms / 86400000)} días, ${Math.floor(ms / 3600000) % 24} h y ${Math.floor(ms / 60000) % 60} min*` });
});
cmd(['desdecuando'], async ({ input, reply }) => {
  const [fechaStr, ...resto] = need(input, 'desdecuando 2024-03-15 que nos conocimos').split(/\s+/);
  const f = parseFecha(fechaStr, 'desdecuando 2024-03-15 que nos conocimos');
  const dias = Math.floor((Date.now() - f) / 86400000);
  await reply({ text: `🗓️ Desde *${resto.join(' ') || fmtFecha(f)}* pasaron *${dias} días* (${(dias / 365.25).toFixed(1)} años).` });
});
cmd(['diasentrefechas', 'entrefechas'], async ({ input, reply }) => {
  const [a, b] = need(input, 'diasentrefechas 2026-01-01 2026-12-31').split(/\s+/);
  const fa = parseFecha(a || '', 'diasentrefechas 2026-01-01 2026-12-31');
  const fb = parseFecha(b || '', 'diasentrefechas 2026-01-01 2026-12-31');
  await reply({ text: `📏 Entre ${a} y ${b} hay *${Math.abs(Math.round((fb - fa) / 86400000))} días*.` });
});
cmd(['sumardias', 'fechaen'], async ({ input, reply }) => {
  const partes = need(input, 'sumardias 30').split(/\s+/);
  let base = new Date(); let dias;
  if (/^\d{4}-\d{2}-\d{2}$/.test(partes[0])) { base = parseFecha(partes[0], 'sumardias 2026-01-01 30'); dias = parseInt(partes[1], 10); }
  else dias = parseInt(partes[0], 10);
  if (!Number.isFinite(dias) || Math.abs(dias) > 36500) throw new Error(`Ejemplo: *${p}sumardias* 30  ·  *${p}sumardias* 2026-01-01 30`);
  const r = new Date(base.getTime() + dias * 86400000);
  await reply({ text: `📅 ${dias >= 0 ? 'En' : 'Hace'} ${Math.abs(dias)} días: *${fmtFecha(r)}* (${r.toISOString().slice(0, 10)})` });
});
cmd(['calendario', 'calendariomes'], async ({ reply }) => {
  const ahora = new Date(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' }).format(new Date()) + 'T12:00:00Z');
  const y = ahora.getUTCFullYear(); const m = ahora.getUTCMonth(); const hoy = ahora.getUTCDate();
  const primero = new Date(Date.UTC(y, m, 1));
  const diasMes = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const offset = (primero.getUTCDay() + 6) % 7; // lunes primero
  const celdas = [...Array(offset).fill('  '), ...Array.from({ length: diasMes }, (_, i) => String(i + 1).padStart(2, ' '))];
  const filas = [];
  for (let i = 0; i < celdas.length; i += 7) filas.push(celdas.slice(i, i + 7).join(' '));
  const mes = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', month: 'long', year: 'numeric' }).format(primero);
  await reply({ text: `📆 *${mes}* (hoy: ${hoy})\n\`\`\`\nLu Ma Mi Ju Vi Sá Do\n${filas.join('\n')}\n\`\`\`` });
});
cmd(['faltacumple', 'cumpleanos'], async ({ input, reply }) => {
  const s = need(input, 'faltacumple 1998-05-20').split(/\s+/)[0];
  const m = s.match(/^(?:(\d{4})-)?(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`Ejemplo: *${p}faltacumple* 1998-05-20  o  *${p}faltacumple* 05-20`);
  const hoy = new Date(hoyBA() + 'T12:00:00Z');
  let prox = new Date(Date.UTC(hoy.getUTCFullYear(), +m[2] - 1, +m[3], 12));
  if (prox < hoy) prox = new Date(Date.UTC(hoy.getUTCFullYear() + 1, +m[2] - 1, +m[3], 12));
  const dias = Math.round((prox - hoy) / 86400000);
  const edad = m[1] ? ` Cumples *${prox.getUTCFullYear() - +m[1]} años*.` : '';
  await reply({ text: dias === 0 ? `🎂 ¡Feliz cumpleaños!${edad}` : `🎂 Faltan *${dias} días* para tu cumple (${fmtFecha(prox)}).${edad}` });
});

// Cronómetro en memoria (por chat+usuario; se reinicia si el bot se reinicia)
const cronometros = new Map();
cmd(['cronometro'], async ({ input, reply, message }) => {
  const clave = `${message?.key?.remoteJid || ''}|${senderOf(message)}`;
  const accion = (input || 'ver').trim().toLowerCase();
  if (accion === 'iniciar' || accion === 'start') {
    if (cronometros.size > 500) cronometros.clear();
    cronometros.set(clave, Date.now());
    await reply({ text: `⏱️ Cronómetro iniciado. Para con *${p}cronometro* parar` });
  } else if (accion === 'parar' || accion === 'stop') {
    const ini = cronometros.get(clave);
    if (!ini) throw new Error(`No hay cronómetro corriendo. Inicia con *${p}cronometro* iniciar`);
    cronometros.delete(clave);
    const s = (Date.now() - ini) / 1000;
    await reply({ text: `⏱️ Tiempo: *${Math.floor(s / 60)} min ${Math.floor(s % 60)} s* (${s.toFixed(1)} s)` });
  } else {
    const ini = cronometros.get(clave);
    await reply({ text: ini ? `⏱️ Van *${((Date.now() - ini) / 1000).toFixed(1)} s*` : `⏱️ Sin cronómetro. Inicia con *${p}cronometro* iniciar` });
  }
});

// Tareas en memoria por chat (liviano; se pierden al reiniciar el bot)
const tareasPorChat = new Map();
cmd(['tareas', 'listatareas'], async ({ input, reply, message }) => {
  const chat = message?.key?.remoteJid || 'privado';
  const lista = tareasPorChat.get(chat) || [];
  const [accionRaw, ...resto] = (input || 'listar').trim().split(/\s+/);
  const accion = accionRaw.toLowerCase();
  if (accion === 'agregar' || accion === 'add') {
    const t = resto.join(' ').trim();
    if (!t) throw new Error(`Ejemplo: *${p}tareas* agregar comprar pan`);
    if (lista.length >= 20) throw new Error('Máximo 20 tareas por chat.');
    lista.push(t.slice(0, 120)); tareasPorChat.set(chat, lista);
    await reply({ text: `✅ Tarea ${lista.length} agregada: ${t.slice(0, 120)}` });
  } else if (accion === 'borrar' || accion === 'del') {
    const i = parseInt(resto[0], 10) - 1;
    if (!lista[i]) throw new Error(`Ejemplo: *${p}tareas* borrar 1`);
    const [fuera] = lista.splice(i, 1); tareasPorChat.set(chat, lista);
    await reply({ text: `🗑️ Borrada: ${fuera}` });
  } else if (accion === 'limpiar') {
    tareasPorChat.delete(chat);
    await reply({ text: '🧹 Lista de tareas vaciada.' });
  } else {
    await reply({ text: lista.length ? `📝 *Tareas*\n${lista.map((t, i) => `${i + 1}. ${t}`).join('\n')}` : `📝 Sin tareas. Agrega con *${p}tareas* agregar <texto>` });
  }
});

// ---------- Texto ----------
cmd(['decorar', 'textodecorado'], async ({ input, reply }) => {
  let t = need(input, 'decorar hola mundo');
  let estilo = 1 + randomInt(4);
  const m = t.match(/^([1-4])\s+(.+)$/s);
  if (m) { estilo = +m[1]; t = m[2]; }
  const estilos = [
    `✨🌸 ${t} 🌸✨`,
    `★彡 ${t} 彡★`,
    `꧁༺ ${t} ༻꧂`,
    `♡ ${[...t].join(' ')} ♡`,
  ];
  await reply({ text: estilos[estilo - 1].slice(0, 500) });
});
cmd(['eco', 'repetirx'], async ({ input, reply }) => {
  const m = need(input, 'eco 3 hola').match(/^(\d{1,2})\s+(.+)$/s);
  if (!m) throw new Error(`Ejemplo: *${p}eco* 3 hola`);
  const veces = Math.min(10, Math.max(1, +m[1]));
  await reply({ text: Array(veces).fill(m[2].slice(0, 200)).join('\n') });
});
cmd(['voltear', 'textovolteado'], async ({ input, reply }) => {
  const mapa = { a: 'ɐ', b: 'q', c: 'ɔ', d: 'p', e: 'ǝ', f: 'ɟ', g: 'ƃ', h: 'ɥ', i: 'ᴉ', j: 'ɾ', k: 'ʞ', l: 'l', m: 'ɯ', n: 'u', o: 'o', p: 'd', q: 'b', r: 'ɹ', s: 's', t: 'ʇ', u: 'n', v: 'ʌ', w: 'ʍ', x: 'x', y: 'ʎ', z: 'z', '¿': '?', '?': '¿', '¡': '!', '!': '¡', '.': '˙', ',': "'", '(': ')', ')': '(' };
  const t = need(input, 'voltear hola mundo');
  await reply({ text: [...t.toLowerCase()].reverse().map((c) => mapa[c] || c).join('') });
});
cmd(['estadisticastexto', 'textostats'], async ({ input, reply }) => {
  const t = need(input, 'estadisticastexto pega tu texto aquí');
  const palabras = t.trim().split(/\s+/).filter(Boolean);
  const frases = t.split(/[.!?…]+/).filter((s) => s.trim()).length;
  const freq = {};
  for (const w of palabras) { const k = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); if (k.length > 2) freq[k] = (freq[k] || 0) + 1; }
  const top = Object.entries(freq).sort((a, b) => b[1] - a[1])[0];
  await reply({ text: `📊 *Estadísticas del texto*\n• Caracteres: ${t.length}\n• Palabras: ${palabras.length}\n• Frases: ${frases}\n• Largo medio: ${(palabras.join('').length / Math.max(1, palabras.length)).toFixed(1)} letras/palabra\n• Lectura aprox: ${Math.max(1, Math.round(palabras.length / 200 * 60))} s${top ? `\n• Palabra más usada: *${top[0]}* (${top[1]}x)` : ''}` });
});
cmd(['contarsilabas', 'silabas'], async ({ input, reply }) => {
  const t = need(input, 'contarsilabas murciélago');
  const contar = (w) => {
    const limpia = w.toLowerCase().replace(/[^a-záéíóúüñ]/g, '');
    if (!limpia) return 0;
    const grupos = limpia.match(/[aeiouáéíóúü]+/g) || [];
    // Núcleos: diptongo (débil+fuerte, fuerte+débil, débil+débil) = 1;
    // hiato (fuerte+fuerte o débil acentuada í/ú) suma núcleo.
    const fuerte = (c) => 'aeoáéó'.includes(c);
    let n = 0;
    for (const g of grupos) {
      n += 1;
      for (let i = 1; i < g.length; i++) {
        if ((fuerte(g[i - 1]) && fuerte(g[i])) || 'íú'.includes(g[i - 1]) || 'íú'.includes(g[i])) n += 1;
      }
    }
    return Math.max(1, n);
  };
  const palabras = t.split(/\s+/).filter(Boolean);
  await reply({ text: `🔤 ${palabras.map((w) => `${w}: *${contar(w)}*`).join(' · ')} sílaba(s) aprox.` });
});

const UNIDADES = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DECENAS = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];
function aLetras(n) {
  if (n === 0) return 'cero';
  if (n === 100) return 'cien';
  if (n < 30) return UNIDADES[n];
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ` y ${UNIDADES[n % 10]}` : '');
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ` ${aLetras(n % 100)}` : '');
  if (n < 1000000) { const mil = Math.floor(n / 1000); return `${mil === 1 ? 'mil' : `${aLetras(mil)} mil`}${n % 1000 ? ` ${aLetras(n % 1000)}` : ''}`; }
  const mill = Math.floor(n / 1000000);
  return `${mill === 1 ? 'un millón' : `${aLetras(mill)} millones`}${n % 1000000 ? ` ${aLetras(n % 1000000)}` : ''}`;
}
cmd(['numeroaletras', 'enletras'], async ({ input, reply }) => {
  const n = parseInt(need(input, 'numeroaletras 2026').replace(/[.\s]/g, ''), 10);
  if (!Number.isFinite(n) || n < 0 || n > 999999999) throw new Error('Número entre 0 y 999.999.999.');
  await reply({ text: `🔢 ${n.toLocaleString('es-AR')} = *${aLetras(n)}*` });
});

const SINONIMOS = { feliz: 'contento, alegre, dichoso', triste: 'apenado, melancólico, afligido', grande: 'enorme, gigante, inmenso', pequeno: 'chico, diminuto, reducido', rapido: 'veloz, ligero, ágil', lento: 'pausado, despacio, tardío', bonito: 'hermoso, lindo, precioso', feo: 'horrible, desagradable, espantoso', inteligente: 'listo, brillante, capaz', fuerte: 'poderoso, robusto, resistente', debil: 'frágil, flojo, endeble', casa: 'hogar, vivienda, morada', amigo: 'compañero, compa, aliado', dinero: 'plata, efectivo, capital', trabajo: 'empleo, labor, tarea', amor: 'cariño, afecto, pasión', miedo: 'temor, pánico, susto', enojo: 'ira, furia, bronca', comida: 'alimento, plato, manjar', mirar: 'observar, ver, contemplar' };
cmd(['sinonimo'], async ({ input, reply }) => {
  const w = need(input, 'sinonimo feliz').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  await reply({ text: SINONIMOS[w] ? `📖 Sinónimos de *${w}*: ${SINONIMOS[w]}` : `📖 No tengo *${w}* en mi lista corta. Prueba: ${Object.keys(SINONIMOS).slice(0, 8).join(', ')}…` });
});
const ANTONIMOS = { feliz: 'triste', grande: 'pequeño', rapido: 'lento', bonito: 'feo', fuerte: 'débil', alto: 'bajo', caliente: 'frío', dia: 'noche', amor: 'odio', luz: 'oscuridad', lleno: 'vacío', abierto: 'cerrado', entrar: 'salir', subir: 'bajar', ganar: 'perder', rico: 'pobre', joven: 'viejo', facil: 'difícil', bueno: 'malo', cerca: 'lejos' };
cmd(['antonimo'], async ({ input, reply }) => {
  const w = need(input, 'antonimo feliz').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  await reply({ text: ANTONIMOS[w] ? `📖 Antónimo de *${w}*: *${ANTONIMOS[w]}*` : `📖 No tengo *${w}* en mi lista corta. Prueba: ${Object.keys(ANTONIMOS).slice(0, 8).join(', ')}…` });
});

// ---------- Generadores ----------
cmd(['generarnombre', 'nombreazar'], async ({ input, reply }) => {
  const inicios = ['Kai', 'Yuna', 'Ren', 'Sora', 'Mika', 'Takeshi', 'Akira', 'Hana', 'Ryu', 'Luna', 'Nico', 'Valen', 'Thiago', 'Cata', 'Bauti', 'Milo'];
  const finales = ['Tanaka', 'Sato', 'Kimura', 'Rossi', 'Fernández', 'Gómez', 'Silva', 'Moreira', 'Costa', 'Pérez', 'Luna', 'Vega', 'Ríos', 'Campos'];
  const cantidad = Math.min(10, Math.max(1, parseInt(input, 10) || 1));
  const nombres = Array.from({ length: cantidad }, () => `${pick(inicios)} ${pick(finales)}`);
  await reply({ text: `🪪 ${nombres.map((n) => `*${n}*`).join('\n🪪 ')}` });
});
cmd(['nickgamer', 'nombregamer'], async ({ input, reply }) => {
  const a = ['Dark', 'Shadow', 'Pixel', 'Turbo', 'Neo', 'Mega', 'Ultra', 'Ghost', 'Cyber', 'Toxic', 'Silent', 'Crimson'];
  const b = ['Wolf', 'Dragon', 'Sniper', 'Ninja', 'Fox', 'Viper', 'Titan', 'Reaper', 'Storm', 'Blade', 'Panda', 'Cobra'];
  const base = (input || '').trim().replace(/\s+/g, '');
  const nick = base ? `${pick(a)}${base[0].toUpperCase()}${base.slice(1)}${randomInt(100)}` : `${pick(a)}${pick(b)}${randomInt(100)}`;
  await reply({ text: `🎮 Tu nick gamer: *${nick}*` });
});
cmd(['nombreclan'], async ({ reply }) => {
  const a = ['Legión', 'Clan', 'Orden', 'Manada', 'Imperio', 'Alianza', 'Escuadrón', 'Círculo'];
  const b = ['del Alba', 'de la Luna', 'del Trueno', 'de Sombras', 'del Fénix', 'de Cristal', 'del Vacío', 'de la Rosa'];
  await reply({ text: `🛡️ Nombre de clan: *${pick(a)} ${pick(b)}*` });
});
cmd(['fraseclave'], async ({ reply }) => {
  const palabras = ['luna', 'rio', 'tigre', 'nube', 'piedra', 'viento', 'fuego', 'bosque', 'estrella', 'camino', 'puente', 'jardin', 'oceano', 'montana', 'relampago', 'cuaderno', 'guitarra', 'ventana', 'espejo', 'tren'];
  const frase = `${shuffle(palabras).slice(0, 4).join('-')}-${10 + randomInt(90)}${pick(['!', '#', '$', '*'])}`;
  await reply({ text: `🔐 Frase clave generada:\n\`${frase}\`\n_(Guárdala en un gestor de contraseñas, no la compartas)_` });
});
cmd(['poema', 'versos'], async ({ input, reply }) => {
  const tema = (input || 'la luna').trim().slice(0, 40);
  const versos = [
    `En silencio llega ${tema},`,
    pick(['y el corazón se despierta,', 'con su luz en la ventana,', 'trayendo un viento de calma,']),
    pick(['como un río que no cesa,', 'como un sueño que regresa,', 'como un faro en la tormenta,']),
    pick(['y me quedo hasta que amanezca. 🌙', 'y todo vuelve a empezar. ✨', 'y el alma aprende a volar. 🕊️']),
  ];
  await reply({ text: `📜 *Poema para ${tema}*\n${versos.join('\n')}` });
});
cmd(['cuentocorto'], async ({ input, reply }) => {
  const heroe = (input || 'Cocardo').trim().slice(0, 40);
  const lugar = pick(['un bosque de bambú', 'una ciudad flotante', 'una estación abandonada', 'una isla de cristal']);
  const objeto = pick(['una llave dorada', 'un mapa que cambiaba solo', 'una brújula que apuntaba a los sueños', 'una carta sin remitente']);
  const final = pick(['y desde ese día, nunca volvió a tener miedo.', 'y el pueblo lo recuerda cada primavera.', 'y guardó el secreto bajo la almohada.', 'y aprendió que el tesoro era el viaje.']);
  await reply({ text: `📖 *El cuento de ${heroe}*\nUna noche, ${heroe} llegó a ${lugar} y encontró ${objeto}. Lo siguió hasta el amanecer, cruzó el río cantando y venció al guardián con una broma, ${final} 🌸` });
});
cmd(['rima'], async ({ input, reply }) => {
  const w = need(input, 'rima amor').toLowerCase();
  const grupos = [
    [/or$/, 'amor, color, flor, dolor, rumor, calor, valor'],
    [/on$/, 'canción, corazón, razón, ilusión, pasión, rincón'],
    [/a$/, 'luna, fortuna, ninguna, cuna, laguna, bruma'],
    [/o$/, 'cielo, vuelo, suelo, anhelo, desvelo, consuelo'],
    [/e$/, 'fuente, puente, gente, mente, presente, valiente'],
    [/ia$/, 'alegría, poesía, melodía, fantasía, armonía'],
    [/ad$/, 'verdad, ciudad, libertad, amistad, eternidad'],
    [/uz$/, 'luz, cruz, andaluz, capuz'],
  ];
  const g = grupos.find(([re]) => re.test(w));
  await reply({ text: g ? `🎤 Rimas con *${w}*: ${g[1]}` : `🎤 No tengo rimas para *${w}* en mi lista corta. Prueba con amor, canción, luna, cielo…` });
});

// ---------- Diversión local ----------
cmd(['citaanime', 'animequote'], say([
  '🌸 “Si no te gusta tu destino, no lo aceptes.” — Naruto Uzumaki',
  '⚔️ “No importa lo fuerte que seas, siempre hay alguien a quien proteger.” — estilo shonen',
  '🔥 “Voy a ser el Rey de los Piratas.” — Monkey D. Luffy',
  '💪 “Supera tus límites, aquí y ahora.” — Yami Sukehiro (Black Clover)',
  '🌙 “El trabajo duro es inútil para quien no cree en sí mismo.” — Naruto',
  '✨ “No hay atajos para ser el mejor.” — filosofía de entrenamiento',
  '🗡️ “Un héroe no es quien nunca cae, es quien se levanta.” — estilo shonen',
  '🎧 “La música es la magia que nos une.” — espíritu idol',
]));
cmd(['chistecorto', 'chistesano'], say([
  '😂 ¿Qué hace un pez en el cine? Nada, porque ya vio la película… en el agua.',
  '😂 ¿Por qué el tomate se puso rojo? Porque vio a la ensalada desnuda.',
  '😂 ¿Qué le dice un semáforo a otro? No me mires, me estoy cambiando.',
  '😂 ¿Cómo se llama el campeón de buceo japonés? Tokofondo. Y el subcampeón: Kasitoko.',
  '😂 ¿Qué hace una vaca con los ojos cerrados? Leche concentrada.',
  '😂 ¿Por qué los pájaros no usan Facebook? Porque ya tienen Twitter… bueno, X.',
  '😂 ¿Qué le dice una iguana a su hermana gemela? Somos iguanitas.',
  '😂 ¿Cuál es el colmo de un electricista? Que su mujer se llame Luz y sus hijos le sigan la corriente.',
]));
cmd(['datocurioso', 'sabiasque'], say([
  '🧠 ¿Sabías que los pulpos tienen tres corazones y sangre azul?',
  '🧠 ¿Sabías que la miel encontrada en tumbas egipcias sigue siendo comestible?',
  '🧠 ¿Sabías que un día en Venus dura más que un año en Venus?',
  '🧠 ¿Sabías que las nutrias se toman de la mano para no separarse al dormir?',
  '🧠 ¿Sabías que el corazón de una ballena azul es del tamaño de un auto chico?',
  '🧠 ¿Sabías que hay más combinaciones posibles en un mazo de cartas que átomos en la Tierra?',
  '🧠 ¿Sabías que los flamencos nacen grises y se vuelven rosas por lo que comen?',
  '🧠 ¿Sabías que la Gran Muralla no se ve desde el espacio a simple vista, es un mito?',
  '🧠 ¿Sabías que tu nariz puede recordar unos 50.000 olores distintos?',
  '🧠 ¿Sabías que los koalas tienen huellas dactilares casi idénticas a las humanas?',
]));
cmd(['trabalenguas'], say([
  '👅 Tres tristes tigres tragaban trigo en un trigal.',
  '👅 El cielo está enladrillado, ¿quién lo desenladrillará? El desenladrillador que lo desenladrille, buen desenladrillador será.',
  '👅 Pablito clavó un clavito, ¿qué clavito clavó Pablito?',
  '👅 Como poco coco como, poco coco compro.',
  '👅 El arzobispo de Constantinopla se quiere desarzobispoconstantinopolizar.',
  '👅 Pepe Pecas pica papas con un pico, con un pico pica papas Pepe Pecas.',
]));
cmd(['acertijo'], say([
  '🤔 Tengo ciudades sin casas, ríos sin agua y bosques sin árboles. ¿Qué soy? ||Un mapa||',
  '🤔 Cuanto más me quitas, más grande me vuelvo. ¿Qué soy? ||Un agujero||',
  '🤔 Tengo llaves pero no abro puertas. ¿Qué soy? ||Un piano / un teclado||',
  '🤔 Siempre delante de ti pero nunca me ves. ¿Qué soy? ||El futuro||',
  '🤔 Subo y bajo sin moverme. ¿Qué soy? ||La escalera||',
  '🤔 Tengo un ojo pero no veo. ¿Qué soy? ||Una aguja||',
]));
cmd(['verdaderoofalso', 'vof'], say([
  '❓ Verdadero o falso: los tiburones son mamíferos. ||Falso: son peces||',
  '❓ Verdadero o falso: el agua hierve a 100 °C al nivel del mar. ||Verdadero||',
  '❓ Verdadero o falso: la Luna tiene atmósfera como la Tierra. ||Falso: es casi nula||',
  '❓ Verdadero o falso: los pingüinos pueden volar. ||Falso: nadan, no vuelan||',
  '❓ Verdadero o falso: el Sol es una estrella. ||Verdadero||',
  '❓ Verdadero o falso: Australia es un país y un continente. ||Verdadero||',
]));
cmd(['queprefieres', 'prefieres'], say([
  '🤔 ¿Qué prefieres: volar o ser invisible?',
  '🤔 ¿Qué prefieres: pizza infinita o sushi infinito?',
  '🤔 ¿Qué prefieres: vivir en la playa o en la montaña?',
  '🤔 ¿Qué prefieres: saber todos los idiomas o tocar todos los instrumentos?',
  '🤔 ¿Qué prefieres: viajar al pasado o al futuro?',
  '🤔 ¿Qué prefieres: siempre llegar 10 min tarde o 20 min temprano?',
]));
cmd(['yonunca', 'nuncahe'], say([
  '🙊 Yo nunca he cantado en la ducha a todo volumen.',
  '🙊 Yo nunca he dormido más de 12 horas seguidas.',
  '🙊 Yo nunca he comido pizza fría en el desayuno.',
  '🙊 Yo nunca he visto una serie entera en un día.',
  '🙊 Yo nunca he hablado con mi mascota como si me entendiera.',
  '🙊 Yo nunca he fingido estar ocupado para evitar a alguien.',
]));
cmd(['tipdeldia'], say([
  '💡 Regla de los 2 minutos: si algo toma menos de 2 minutos, hazlo ahora.',
  '💡 Deja el celular en otro cuarto al dormir: duermes mejor.',
  '💡 Anota tus 3 tareas clave antes de abrir redes sociales.',
  '💡 Un vaso de agua antes de cada comida ayuda a hidratarte.',
  '💡 Ordena 10 minutos al día y nunca tendrás que ordenar todo junto.',
  '💡 Aprende atajos de teclado: ahorras horas al mes.',
]));
cmd(['recetarapida'], say([
  '🍳 *Huevos revueltos cremosos:* 3 huevos + chorrito de leche, fuego bajo, revuelve sin parar, sal al final.',
  '🍝 *Pasta al ajo:* pasta + aceite de oliva, ajo laminado dorado, ají molido, perejil y queso.',
  '🥑 *Tostada power:* pan tostado, palta pisada con limón, huevo poche y semillas.',
  '🍚 *Arroz salteado:* arroz frío de ayer + verduras + huevo + salsa de soja, sartén bien caliente.',
  '🍌 *Batido express:* banana, leche, avena, miel y hielo. Licúa 1 minuto.',
  '🧀 *Quesadilla:* tortilla, queso, jamón, dobla y dora de ambos lados.',
]));
cmd(['rutinaexpress', 'ejerciciorapido'], async ({ reply }) => {
  const ejercicios = shuffle(['20 sentadillas', '15 flexiones', '30 s de plancha', '20 zancadas', '40 saltos de tijera', '15 abdominales', '30 s de puente de glúteo', '20 escaladores']);
  await reply({ text: `🏋️ *Rutina express (3 rondas)*\n${ejercicios.slice(0, 4).map((e) => `• ${e}`).join('\n')}\nDescansa 1 min entre rondas. 💪` });
});
cmd(['respiracion', 'respirar'], async ({ reply }) => {
  await reply({ text: '🧘 *Respiración 4-4-4*\n1) Inhala por la nariz contando 4.\n2) Aguanta el aire contando 4.\n3) Exhala lento contando 4.\nRepite 5 veces. 🌬️' });
});
cmd(['estiramiento'], say([
  '🤸 Estira el cuello: oreja al hombro, 20 s por lado.',
  '🤸 Tócate los pies con piernas estiradas, 30 s sin rebotar.',
  '🤸 Gato-vaca: en cuatro apoyos, arquea y redondea la espalda 8 veces.',
  '🤸 Abre el pecho: manos detrás de la espalda y junta los omóplatos 20 s.',
  '🤸 Sentadilla profunda sostenida 30 s, talones en el suelo.',
]));

// ---------- Grupos / chat ----------
cmd(['idgrupo', 'idchat'], async ({ reply, message }) => {
  const jid = message?.key?.remoteJid || 'desconocido';
  const tipo = jid.endsWith('@g.us') ? 'grupo 👥' : 'chat privado 👤';
  await reply({ text: `🆔 ID de este chat (${tipo}):\n\`${jid}\`` });
});
cmd(['infochat', 'chatinfo'], async ({ reply, message, sock }) => {
  const jid = message?.key?.remoteJid || '';
  if (jid.endsWith('@g.us') && sock?.groupMetadata) {
    try {
      const meta = await sock.groupMetadata(jid);
      const admins = (meta.participants || []).filter((x) => x.admin).length;
      await reply({ text: `👥 *${meta.subject || 'Grupo'}*\n• Miembros: ${(meta.participants || []).length}\n• Admins: ${admins}\n• ID: \`${jid}\`${meta.desc ? `\n• Descripción: ${String(meta.desc).slice(0, 200)}` : ''}` });
      return;
    } catch { /* cae al resumen básico */ }
  }
  await reply({ text: `💬 *Info del chat*\n• Tipo: ${jid.endsWith('@g.us') ? 'grupo' : 'privado'}\n• ID: \`${jid || 'desconocido'}\`\n• Bot: ${config.botName}` });
});
cmd(['miperfil', 'perfilrapido'], async ({ reply, message }) => {
  const numero = senderOf(message).replace(/@.*/, '').replace(/\D/g, '');
  const enmascarado = numero.length > 6 ? `${numero.slice(0, 3)}•••${numero.slice(-4)}` : numero || '—';
  await reply({ text: `👤 *Perfil rápido*\n• Nombre: ${message?.pushName || 'sin nombre'}\n• Número: ${enmascarado}\n• Chat: ${message?.key?.remoteJid?.endsWith('@g.us') ? 'grupo 👥' : 'privado 👤'}\n• Energía de hoy: ${diario(message, 'energia', 101)}% · Suerte: ${diario(message, 'suerte', 101)}%` });
});
cmd(['reglas', 'reglasgrupo'], async ({ input, reply }) => {
  const nombre = (input || 'este grupo').trim().slice(0, 60);
  await reply({ text: `📜 *Reglas de ${nombre}*\n1. Respeto ante todo, sin insultos.\n2. Nada de spam ni enlaces sospechosos.\n3. Sin contenido +18 ni ilegal.\n4. No compartir datos personales de otros.\n5. Los admins tienen la última palabra.\n6. ¡A divertirse! 🌸\n_(Plantilla editable: cópiala y ajústala)_` });
});
cmd(['plantillaencuesta', 'votacionrapida'], async ({ input, reply }) => {
  const [pregunta, opcionesRaw] = need(input, 'plantillaencuesta ¿Pizza o sushi? | Pizza, Sushi').split('|').map((s) => s.trim());
  const ops = (opcionesRaw || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!pregunta || ops.length < 2) throw new Error(`Ejemplo: *${p}plantillaencuesta* ¿Pizza o sushi? | Pizza, Sushi, Tacos`);
  const emojis = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
  await reply({ text: `🗳️ *${pregunta}*\n${ops.slice(0, 10).map((o, i) => `${emojis[i]} ${o}`).join('\n')}\nVota reaccionando o respondiendo el número.\n_(Para encuesta nativa usa *${p}encuesta*)_` });
});
cmd(['armarequipos', 'equipos'], async ({ input, reply }) => {
  let t = need(input, 'armarequipos Ana, Luis, Mara, Juan');
  let cantidad = 2;
  const m = t.match(/^(\d)\s*:\s*(.+)$/s);
  if (m) { cantidad = Math.min(6, Math.max(2, +m[1])); t = m[2]; }
  const nombres = shuffle(listaNombres(t, 'armarequipos Ana, Luis, Mara, Juan'));
  const equipos = Array.from({ length: cantidad }, () => []);
  nombres.forEach((n, i) => equipos[i % cantidad].push(n));
  await reply({ text: `🏆 *Equipos sorteados*\n${equipos.map((e, i) => `Equipo ${i + 1}: ${e.join(', ')}`).join('\n')}` });
});
cmd(['emparejar', 'parejas'], async ({ input, reply }) => {
  const nombres = shuffle(listaNombres(input, 'emparejar Ana, Luis, Mara, Juan'));
  const lineas = [];
  for (let i = 0; i < nombres.length; i += 2) lineas.push(nombres[i + 1] ? `💞 ${nombres[i]} + ${nombres[i + 1]}` : `🙋 ${nombres[i]} queda libre`);
  await reply({ text: `🎲 *Parejas sorteadas*\n${lineas.join('\n')}` });
});
cmd(['torneo', 'bracket'], async ({ input, reply }) => {
  const nombres = shuffle(listaNombres(input, 'torneo Ana, Luis, Mara, Juan'));
  const lineas = [];
  for (let i = 0; i < nombres.length; i += 2) lineas.push(nombres[i + 1] ? `⚔️ ${nombres[i]} vs ${nombres[i + 1]}` : `🏅 ${nombres[i]} pasa directo (bye)`);
  await reply({ text: `🏆 *Llaves del torneo*\n${lineas.join('\n')}` });
});

// ---------- Calculadoras útiles ----------
const numArg = (input, ej) => { const n = parseFloat(need(input, ej).replace(',', '.')); if (!Number.isFinite(n)) throw new Error(`Ejemplo: *${p}${ej}*`); return n; };
cmd(['hidratacion', 'aguahoy'], async ({ input, reply }) => {
  const kg = numArg(input, 'hidratacion 70');
  if (kg <= 0 || kg > 400) throw new Error('Peso en kg, ej: 70');
  await reply({ text: `💧 Para ${kg} kg: aprox *${(kg * 0.035).toFixed(1)} litros* de agua al día (35 ml/kg).` });
});
cmd(['horadedormir', 'suenoideal'], async ({ input, reply }) => {
  const m = need(input, 'horadedormir 07:00').match(/^(\d{1,2}):(\d{2})$/);
  if (!m) throw new Error(`Ejemplo: *${p}horadedormir* 07:00`);
  const despertar = (+m[1]) * 60 + (+m[2]);
  const fmt = (min) => `${String(Math.floor(((min % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((min % 60) + 60) % 60).padStart(2, '0')}`;
  const opciones = [6, 5, 4].map((ciclos) => `• ${fmt(despertar - ciclos * 90 - 15)} (${ciclos} ciclos, ${(ciclos * 1.5).toFixed(1)} h)`);
  await reply({ text: `😴 Para despertar *${fmt(despertar)}*, acuéstate a las:\n${opciones.join('\n')}\n_(Ciclos de 90 min + 15 min para dormirte)_` });
});
cmd(['repartircuenta', 'dividirgasto'], async ({ input, reply }) => {
  const [total, personas, propina] = need(input, 'repartircuenta 30000 4').split(/[\s,]+/).map(Number);
  if (!total || !personas || personas < 1) throw new Error(`Ejemplo: *${p}repartircuenta* 30000 4 10  (total, personas, propina % opcional)`);
  const conPropina = total * (1 + (propina || 0) / 100);
  await reply({ text: `🧾 Total: $${conPropina.toFixed(2)}${propina ? ` (con ${propina}% de propina)` : ''}\n👥 Entre ${personas}: *$${(conPropina / personas).toFixed(2)}* por persona` });
});
cmd(['metaahorro', 'ahorrometa'], async ({ input, reply }) => {
  const [meta, mensual] = need(input, 'metaahorro 500000 50000').split(/[\s,]+/).map(Number);
  if (!meta || !mensual || mensual <= 0) throw new Error(`Ejemplo: *${p}metaahorro* 500000 50000  (meta y ahorro mensual)`);
  const meses = Math.ceil(meta / mensual);
  const fecha = new Date(Date.now() + meses * 30.44 * 86400000);
  await reply({ text: `🐷 Meta $${meta.toLocaleString('es-AR')} ahorrando $${mensual.toLocaleString('es-AR')}/mes:\n⏳ *${meses} meses* (llegas aprox. en ${new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric' }).format(fecha)})` });
});
cmd(['tiempoleectura'], async ({ input, reply }) => {
  const t = need(input, 'tiempoleectura pega tu texto o un número de palabras');
  const palabras = /^\d+$/.test(t) ? parseInt(t, 10) : t.split(/\s+/).filter(Boolean).length;
  const min = palabras / 200;
  await reply({ text: `📖 ${palabras} palabras ≈ *${min < 1 ? `${Math.round(min * 60)} segundos` : `${min.toFixed(1)} minutos`}* de lectura (200 palabras/min).` });
});
cmd(['tallezapato'], async ({ input, reply }) => {
  const ar = numArg(input, 'tallezapato 42');
  if (ar < 20 || ar > 50) throw new Error('Talle AR/EU entre 20 y 50, ej: 42');
  await reply({ text: `👟 Talle *${ar}* (AR/EU) ≈ US hombre *${(ar - 33).toFixed(1)}* · US mujer *${(ar - 31).toFixed(1)}* · pie aprox *${(ar / 1.5 - 1.5).toFixed(1)} cm*\n_(Aproximado, varía por marca)_` });
});
cmd(['edadperro'], async ({ input, reply }) => {
  const anos = numArg(input, 'edadperro 5');
  if (anos < 0 || anos > 30) throw new Error('Edad del perro en años, ej: 5');
  const humana = anos <= 1 ? anos * 15 : anos <= 2 ? 15 + (anos - 1) * 9 : 24 + (anos - 2) * 5;
  await reply({ text: `🐶 Un perro de ${anos} años equivale a aprox *${Math.round(humana)} años humanos*.` });
});
cmd(['edadgato'], async ({ input, reply }) => {
  const anos = numArg(input, 'edadgato 5');
  if (anos < 0 || anos > 35) throw new Error('Edad del gato en años, ej: 5');
  const humana = anos <= 1 ? anos * 15 : anos <= 2 ? 15 + (anos - 1) * 9 : 24 + (anos - 2) * 4;
  await reply({ text: `🐱 Un gato de ${anos} años equivale a aprox *${Math.round(humana)} años humanos*.` });
});

// ---------- Info local ----------
const PAISES = {
  argentina: ['🇦🇷', 'Buenos Aires', 'Peso argentino (ARS)', 'Español', '+54'],
  chile: ['🇨🇱', 'Santiago', 'Peso chileno (CLP)', 'Español', '+56'],
  peru: ['🇵🇪', 'Lima', 'Sol (PEN)', 'Español', '+51'],
  mexico: ['🇲🇽', 'Ciudad de México', 'Peso mexicano (MXN)', 'Español', '+52'],
  colombia: ['🇨🇴', 'Bogotá', 'Peso colombiano (COP)', 'Español', '+57'],
  espana: ['🇪🇸', 'Madrid', 'Euro (EUR)', 'Español', '+34'],
  brasil: ['🇧🇷', 'Brasilia', 'Real (BRL)', 'Portugués', '+55'],
  uruguay: ['🇺🇾', 'Montevideo', 'Peso uruguayo (UYU)', 'Español', '+598'],
  paraguay: ['🇵🇾', 'Asunción', 'Guaraní (PYG)', 'Español y guaraní', '+595'],
  bolivia: ['🇧🇴', 'Sucre (constitucional)', 'Boliviano (BOB)', 'Español y lenguas indígenas', '+591'],
  ecuador: ['🇪🇨', 'Quito', 'Dólar (USD)', 'Español', '+593'],
  venezuela: ['🇻🇪', 'Caracas', 'Bolívar (VES)', 'Español', '+58'],
  estadosunidos: ['🇺🇸', 'Washington D. C.', 'Dólar (USD)', 'Inglés', '+1'],
  japon: ['🇯🇵', 'Tokio', 'Yen (JPY)', 'Japonés', '+81'],
  francia: ['🇫🇷', 'París', 'Euro (EUR)', 'Francés', '+33'],
  italia: ['🇮🇹', 'Roma', 'Euro (EUR)', 'Italiano', '+39'],
  alemania: ['🇩🇪', 'Berlín', 'Euro (EUR)', 'Alemán', '+49'],
  corea: ['🇰🇷', 'Seúl', 'Won (KRW)', 'Coreano', '+82'],
};
const buscarPais = (input, ej) => {
  const clave = need(input, ej).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '');
  const pais = PAISES[clave];
  if (!pais) throw new Error(`Países en mi lista: ${Object.keys(PAISES).join(', ')}`);
  return [clave, pais];
};
cmd(['paisinfo'], async ({ input, reply }) => {
  const [nombre, [bandera, capital, moneda, idioma, prefijo]] = buscarPais(input, 'paisinfo argentina');
  await reply({ text: `${bandera} *${nombre[0].toUpperCase()}${nombre.slice(1)}*\n• Capital: ${capital}\n• Moneda: ${moneda}\n• Idioma: ${idioma}\n• Prefijo telefónico: ${prefijo}` });
});
cmd(['codigoarea', 'prefijotelefonico'], async ({ input, reply }) => {
  const [nombre, [bandera, , , , prefijo]] = buscarPais(input, 'codigoarea argentina');
  await reply({ text: `☎️ Prefijo de ${bandera} *${nombre}*: *${prefijo}*` });
});
cmd(['monedaoficial'], async ({ input, reply }) => {
  const [nombre, [bandera, , moneda]] = buscarPais(input, 'monedaoficial japon');
  await reply({ text: `💱 Moneda de ${bandera} *${nombre}*: *${moneda}*` });
});

const ELEMENTOS = { h: ['Hidrógeno', 1, 'gas más ligero del universo'], he: ['Helio', 2, 'gas de los globos'], li: ['Litio', 3, 'baterías recargables'], c: ['Carbono', 6, 'base de la vida y del diamante'], n: ['Nitrógeno', 7, '78% del aire'], o: ['Oxígeno', 8, 'lo que respiramos'], na: ['Sodio', 11, 'con cloro forma la sal'], mg: ['Magnesio', 12, 'en la clorofila de las plantas'], al: ['Aluminio', 13, 'latas y aviones'], si: ['Silicio', 14, 'chips y arena'], p: ['Fósforo', 15, 'huesos y cerillas'], s: ['Azufre', 16, 'olor a huevo podrido'], cl: ['Cloro', 17, 'desinfecta piscinas'], k: ['Potasio', 19, 'en la banana'], ca: ['Calcio', 20, 'huesos y dientes'], fe: ['Hierro', 26, 'sangre y acero'], cu: ['Cobre', 29, 'cables eléctricos'], zn: ['Zinc', 30, 'galvaniza el acero'], ag: ['Plata', 47, 'joyería y espejos'], sn: ['Estaño', 50, 'soldadura'], i: ['Yodo', 53, 'antiséptico'], au: ['Oro', 79, 'el metal precioso clásico'], hg: ['Mercurio', 80, 'único metal líquido a temperatura ambiente'], pb: ['Plomo', 82, 'muy denso y tóxico'], u: ['Uranio', 92, 'combustible nuclear'] };
cmd(['elementoquimico', 'elementotabla'], async ({ input, reply }) => {
  const q = (input || '').trim().toLowerCase();
  const clave = !q ? pick(Object.keys(ELEMENTOS))
    : ELEMENTOS[q] ? q : Object.keys(ELEMENTOS).find((k) => ELEMENTOS[k][0].toLowerCase() === q);
  if (!clave) throw new Error(`Símbolos en mi lista: ${Object.keys(ELEMENTOS).map((k) => k.toUpperCase()).join(', ')}`);
  const [nombre, numero, dato] = ELEMENTOS[clave];
  await reply({ text: `⚗️ *${nombre}* (${clave[0].toUpperCase()}${clave.slice(1)}) · Nº atómico ${numero}\nDato: ${dato}.` });
});

const PLANETAS = {
  mercurio: '☿️ El más cercano al Sol y el más rápido: su año dura 88 días.',
  venus: '♀️ El más caliente (465 °C) y gira al revés que los demás.',
  tierra: '🌍 Nuestro hogar: el único con vida conocida (por ahora).',
  marte: '🔴 El planeta rojo, con el volcán más grande: el Olimpo.',
  jupiter: '🪐 El gigante: caben 1.300 Tierras dentro.',
  saturno: '🪐 Famoso por sus anillos de hielo y roca.',
  urano: '🔵 Gira acostado, como rodando alrededor del Sol.',
  neptuno: '🔵 El más lejano, con vientos de 2.000 km/h.',
};
cmd(['planeta', 'planetainfo'], async ({ input, reply }) => {
  const q = (input || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const nombre = q && PLANETAS[q] ? q : pick(Object.keys(PLANETAS));
  if (q && !PLANETAS[q]) throw new Error(`Planetas: ${Object.keys(PLANETAS).join(', ')}`);
  await reply({ text: `🪐 *${nombre[0].toUpperCase()}${nombre.slice(1)}*: ${PLANETAS[nombre]}` });
});
cmd(['constelacion'], say([
  '✨ *Orión:* el cazador, inconfundible por las Tres Marías.',
  '✨ *Osa Mayor:* su cucharón apunta a la Estrella Polar.',
  '✨ *Cruz del Sur:* guía del hemisferio sur, está en la bandera de Brasil.',
  '✨ *Escorpio:* forma de escorpión con la estrella roja Antares.',
  '✨ *Casiopea:* una W brillante en el cielo del norte.',
  '✨ *Leo:* el león, con Régulo como su corazón.',
]));

// ---------- Quiz / desafíos ----------
cmd(['adivinabandera'], async ({ reply }) => {
  const [nombre, [bandera]] = pick(Object.entries(PAISES));
  await reply({ text: `🏳️ ¿De qué país es esta bandera? ${bandera}\n||Respuesta: ${nombre}||` });
});
cmd(['quizcapital'], async ({ reply }) => {
  const [nombre, [bandera, capital]] = pick(Object.entries(PAISES));
  await reply({ text: `🏙️ ¿Cuál es la capital de ${bandera} *${nombre}*?\n||Respuesta: ${capital}||` });
});
cmd(['calculomental'], async ({ input, reply }) => {
  const nivel = (input || 'facil').trim().toLowerCase();
  let pregunta; let respuesta;
  if (nivel === 'dificil') { const a = 12 + randomInt(88); const b = 3 + randomInt(12); pregunta = `${a} × ${b}`; respuesta = a * b; }
  else if (nivel === 'medio') { const a = 6 + randomInt(20); const b = 6 + randomInt(20); pregunta = `${a} × ${b} + ${randomInt(50)}`; respuesta = a * b + parseInt(pregunta.split('+ ')[1], 10); }
  else { const a = 7 + randomInt(90); const b = 7 + randomInt(90); pregunta = `${a} + ${b}`; respuesta = a + b; }
  await reply({ text: `🧮 Calcula mentalmente: *${pregunta}* = ?\n||Respuesta: ${respuesta}||` });
});
cmd(['secuencia'], async ({ reply }) => {
  const tipo = randomInt(3);
  let nums; let sigue;
  if (tipo === 0) { const ini = 2 + randomInt(20); const paso = 2 + randomInt(9); nums = [0, 1, 2, 3].map((i) => ini + i * paso); sigue = ini + 4 * paso; }
  else if (tipo === 1) { const ini = 2 + randomInt(5); const razon = 2 + randomInt(3); nums = [0, 1, 2, 3].map((i) => ini * razon ** i); sigue = ini * razon ** 4; }
  else { const a = 1 + randomInt(9); const b = a + 1 + randomInt(9); nums = [a, b, a + b, a + 2 * b]; sigue = 2 * a + 3 * b; }
  await reply({ text: `🔢 ¿Qué número sigue? ${nums.join(', ')}, …\n||Respuesta: ${sigue}||` });
});
cmd(['desordenada'], async ({ reply }) => {
  const palabra = pick(['mariposa', 'elefante', 'guitarra', 'planeta', 'chocolate', 'ventana', 'biblioteca', 'murcielago', 'computadora', 'arcoiris']);
  let mezclada = shuffle([...palabra]).join('');
  if (mezclada === palabra) mezclada = [...palabra].reverse().join('');
  await reply({ text: `🔀 Ordena las letras: *${mezclada.toUpperCase()}*\n||Respuesta: ${palabra}||` });
});

// ---------- Personaje / poder (determinístico por nombre) ----------
const nombreObjetivo = (input, message) => (input || '').trim() || message?.pushName || 'tú';
cmd(['nivelpoder', 'poderdepelea'], async ({ input, reply, message }) => {
  const nombre = nombreObjetivo(input, message);
  const poder = 100 + hashNum(`poder|${nombre.toLowerCase()}`, 99900);
  const rango = poder > 80000 ? '¡Nivel dios! 👑' : poder > 50000 ? 'Guerrero legendario ⚔️' : poder > 20000 ? 'Élite 🔥' : poder > 5000 ? 'Guerrero fuerte 💪' : 'En entrenamiento 🌱';
  await reply({ text: `💥 Poder de pelea de *${nombre}*: *${poder.toLocaleString('es-AR')}*\n${rango}` });
});
cmd(['poderanime'], async ({ input, reply, message }) => {
  const nombre = nombreObjetivo(input, message);
  const poderes = ['control del fuego 🔥', 'teletransportación 🌀', 'curación instantánea 💚', 'leer mentes 🧠', 'control del tiempo ⏳', 'invocar sombras 🌑', 'super velocidad ⚡', 'crear escudos de energía 🛡️', 'hablar con animales 🐾', 'manipular el agua 🌊'];
  await reply({ text: `✨ El poder anime de *${nombre}* es: *${poderes[hashNum(`poderanime|${nombre.toLowerCase()}`, poderes.length)]}*` });
});
cmd(['tuanimal'], async ({ input, reply, message }) => {
  const nombre = nombreObjetivo(input, message);
  const animales = ['🦊 zorro astuto', '🦁 león líder', '🐺 lobo leal', '🦉 búho sabio', '🐼 panda tranquilo', '🦅 águila libre', '🐬 delfín sociable', '🐯 tigre valiente', '🦋 mariposa libre', '🐢 tortuga paciente'];
  await reply({ text: `🐾 El animal interior de *${nombre}* es: *${animales[hashNum(`animal|${nombre.toLowerCase()}`, animales.length)]}*` });
});
