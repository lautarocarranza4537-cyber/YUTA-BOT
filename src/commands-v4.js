// YUTA BOT v4: comandos estilo bots grandes (buscadores, economía,
// gacha, herramientas, grupo, juegos y reacciones anime).
// Se omiten a propósito: NSFW, spam, OSINT/doxeo y contenido adulto.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';

const p = config.prefix;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const need = (input, ejemplo) => {
  if (!input) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  return input;
};

const stateFile = join(config.dataDir, 'v4-state.json');
let state = {
  banco: 0, monedasExtra: 0, cofre: 0, semanal: 0, mensual: 0, salud: 100,
  harem: [], pareja: '', descripcion: '', warns: {}, muted: [],
  welcome: '', bye: '',
};
try {
  if (existsSync(stateFile)) state = { ...state, ...JSON.parse(readFileSync(stateFile, 'utf8')) };
} catch {}
for (const k of ['banco', 'monedasExtra', 'cofre', 'semanal', 'mensual', 'salud']) if (!Number.isFinite(state[k])) state[k] = k === 'salud' ? 100 : 0;
for (const k of ['harem', 'muted']) if (!Array.isArray(state[k])) state[k] = [];
if (!state.warns || typeof state.warns !== 'object' || Array.isArray(state.warns)) state.warns = {};
for (const k of ['pareja', 'descripcion', 'welcome', 'bye']) if (typeof state[k] !== 'string') state[k] = '';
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
const ganar = (n) => { state.monedasExtra += n; save(); return state.monedasExtra; };

export const V4_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V4_COMMANDS[n] = fn; };
const say = (texts) => async ({ reply }) => reply({ text: pick([].concat(texts)) });
const guide = (texto) => async ({ reply }) => reply({ text: texto });

// ----------------------------------------------------------- buscadores
cmd(['tiktoksearch', 'tiktoks'], guide(`🎶 Busca en TikTok y pega el enlace con *${p}tiktok* <enlace> para descargarlo.`));
cmd(['githubsearch'], async ({ input, reply }) => {
  const q = need(input, 'githubsearch torvalds');
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(q)}`, {
    headers: { 'user-agent': 'YUTA-BOT' }, signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error('Usuario de GitHub no encontrado.');
  const u = await res.json();
  await reply({ image: { url: u.avatar_url }, caption:
`🐙 *${u.login}*${u.name ? ` — ${u.name}` : ''}
📦 Repos: ${u.public_repos} · 👥 Seguidores: ${u.followers}
📝 ${u.bio || 'Sin bio'}
🔗 ${u.html_url}` });
});
cmd(['imagen', 'image'], async ({ input, reply }) => {
  const q = need(input, 'imagen yuta okkotsu');
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json&gsrlimit=1`, {
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => null);
  const page = Object.values(data?.query?.pages || {})[0];
  const url = page?.imageinfo?.[0]?.url;
  if (!url) throw new Error('No encontré imágenes de eso.');
  await reply({ image: { url }, caption: `🖼️ ${q}` });
});
cmd(['animesearch', 'animess', 'infoanime', 'animeinfo'], async ({ input, reply }) => {
  const q = need(input, 'animesearch jujutsu kaisen');
  const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`, {
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => null);
  const anime = data?.data?.[0];
  if (!anime) throw new Error('Anime no encontrado.');
  await reply({ image: { url: anime.images.jpg.image_url }, caption:
`📺 *${anime.title}*
⭐ Nota: ${anime.score || '—'} · 🎬 Episodios: ${anime.episodes || '—'}
📅 ${anime.year || ''} · ${anime.status || ''}
📝 ${(anime.synopsis || '').slice(0, 400)}` });
});
cmd(['npmjs'], async ({ input, reply }) => {
  const q = need(input, 'npmjs express');
  const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(q)}`, {
    signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error('Paquete no encontrado en npm.');
  const data = await res.json();
  await reply({ text: `📦 *${data.name}* v${data['dist-tags']?.latest || '?'}\n📝 ${data.description || 'Sin descripción'}\n🔗 https://www.npmjs.com/package/${data.name}` });
});
cmd(['mfsearch', 'mediafiresearch'], guide(`🗂️ Pega el enlace de MediaFire con *${p}mediafire* <enlace> y lo descargo.`));

// ------------------------------------------------------------- economía
cmd(['w', 'work'], async ({ reply }) => reply({ text: `💼 Trabajaste y ganaste *+${ganar(20 + Math.floor(Math.random() * 61))} monedas* extra 🪙` }));
cmd(['cf'], say(['🪙 Cara: ¡ganaste!', '🪙 Cruz: perdiste esta vez.']));
cmd(['crime', 'crimen'], async ({ reply }) => {
  const ok = Math.random() < 0.5;
  await reply({ text: ok
    ? `🦹 Crimen perfecto: *+${ganar(80 + Math.floor(Math.random() * 121))} monedas* 🪙`
    : '🚨 Te atraparon exorcizando sin permiso. Sin botín.' });
});
cmd(['cofre'], async ({ reply }) => {
  const espera = 20 * 3600000 - (Date.now() - state.cofre);
  if (espera > 0) throw new Error(`El cofre se recarga en ${Math.ceil(espera / 3600000)} h.`);
  state.cofre = Date.now(); save();
  await reply({ text: `🧰 Abriste el cofre: *+${ganar(150 + Math.floor(Math.random() * 151))} monedas* 🪙` });
});
cmd(['weekly', 'semanal'], async ({ reply }) => {
  const espera = 7 * 24 * 3600000 - (Date.now() - state.semanal);
  if (espera > 0) throw new Error(`El regalo semanal vuelve en ${Math.ceil(espera / 86400000)} días.`);
  state.semanal = Date.now(); save();
  await reply({ text: `🎁 Regalo semanal: *+${ganar(500)} monedas* 🪙` });
});
cmd(['monthly', 'mensual'], async ({ reply }) => {
  const espera = 30 * 24 * 3600000 - (Date.now() - state.mensual);
  if (espera > 0) throw new Error(`El regalo mensual vuelve en ${Math.ceil(espera / 86400000)} días.`);
  state.mensual = Date.now(); save();
  await reply({ text: `🎁 Regalo mensual: *+${ganar(2000)} monedas* 🪙` });
});
cmd(['cartera', 'wallet'], async ({ reply }) => reply({ text: `👛 Cartera (extra v4): *${state.monedasExtra} monedas* · 🏦 Banco: *${state.banco}*` }));
cmd(['banco', 'bank'], async ({ reply }) => reply({ text: `🏦 Banco: *${state.banco} monedas*` }));
cmd(['deposit', 'depositar'], async ({ input, reply }) => {
  const n = Math.floor(Number(input));
  if (!n || n <= 0 || n > state.monedasExtra) throw new Error(`Ejemplo: *${p}depositar* 100 (tienes ${state.monedasExtra} en cartera extra)`);
  state.monedasExtra -= n; state.banco += n; save();
  await reply({ text: `🏦 Depositaste ${n} 🪙 · Banco: *${state.banco}*` });
});
cmd(['with', 'retirar', 'withdraw'], async ({ input, reply }) => {
  const n = Math.floor(Number(input));
  if (!n || n <= 0 || n > state.banco) throw new Error(`Ejemplo: *${p}retirar* 100 (banco: ${state.banco})`);
  state.banco -= n; state.monedasExtra += n; save();
  await reply({ text: `👛 Retiraste ${n} 🪙 · Cartera extra: *${state.monedasExtra}*` });
});
cmd(['mining', 'minar', 'mine'], async ({ reply }) => reply({ text: `⛏️ Minaste ${pick(['💎 un diamante', '🪨 carbón', '🥇 oro', '🔮 un cristal de energía'])}: *+${ganar(30 + Math.floor(Math.random() * 71))} monedas* 🪙` }));
cmd(['aventura', 'adventure'], async ({ reply }) => {
  state.salud = Math.max(10, state.salud - Math.floor(Math.random() * 25)); save();
  await reply({ text: `🗺️ Aventura completada: *+${ganar(60 + Math.floor(Math.random() * 91))} monedas* 🪙 · ❤️ Salud: ${state.salud}%` });
});
cmd(['cazar', 'hunt'], async ({ reply }) => reply({ text: `🏹 Cazaste ${pick(['🦌 un ciervo', '🐗 un jabalí', '🐰 un conejo', '👻 una maldición menor'])}: *+${ganar(40 + Math.floor(Math.random() * 61))} monedas* 🪙` }));
cmd(['curar', 'heal'], async ({ reply }) => {
  state.salud = 100; save();
  await reply({ text: '💚 Salud restaurada al 100% con energía inversa.' });
});
cmd(['mazmorra', 'explorar'], async ({ reply }) => reply({ text: `🏰 Mazmorra explorada: *+${ganar(90 + Math.floor(Math.random() * 121))} monedas* 🪙` }));
cmd(['gremio', 'mision'], async ({ reply }) => reply({ text: `📜 Misión del gremio completada: *+${ganar(70 + Math.floor(Math.random() * 81))} monedas* 🪙` }));
cmd(['canjear'], guide('🎟️ No hay códigos promocionales activos por ahora.'));

// ---------------------------------------------------------------- gacha
const PERSONAJES = ['Yuta Okkotsu ⚔️', 'Rika Orimoto 👻', 'Satoru Gojo 🕶️', 'Megumi Fushiguro 🐺',
  'Nobara Kugisaki 🔨', 'Yuji Itadori 👊', 'Maki Zenin 🗡️', 'Toge Inumaki 🍙', 'Panda 🐼', 'Sukuna 👑'];
let ultimoRoll = '';
cmd(['rollwaifu', 'rw', 'roll'], async ({ reply }) => {
  ultimoRoll = pick(PERSONAJES);
  await reply({ text: `🎲 Te salió: *${ultimoRoll}*\nReclámalo con *${p}claim*` });
});
cmd(['claim', 'reclamar'], async ({ reply }) => {
  if (!ultimoRoll) throw new Error(`Primero tira con *${p}roll*`);
  if (state.harem.includes(ultimoRoll)) {
    const repetido = ultimoRoll;
    ultimoRoll = '';
    throw new Error(`Ya tienes a ${repetido}. Tira de nuevo con *${p}roll*`);
  }
  state.harem.push(ultimoRoll); save();
  await reply({ text: `✅ Reclamaste a *${ultimoRoll}* para tu colección.` });
  ultimoRoll = '';
});
cmd(['harem', 'waifus', 'claims'], async ({ reply }) => reply({ text: state.harem.length
  ? `💖 *Tu colección* (${state.harem.length})\n${state.harem.map((x) => `• ${x}`).join('\n')}`
  : `💖 Colección vacía. Tira con *${p}roll*` }));
cmd(['charinfo', 'winfo', 'waifuinfo'], async ({ input, reply }) => {
  const nombre = need(input, 'charinfo yuta');
  await reply({ text: `🎭 *${nombre}*\n⭐ Rareza: ${pick(['SSR', 'SR', 'R'])} · 💎 Valor: ${100 + Math.floor(Math.random() * 900)} monedas` });
});
cmd(['ginfo', 'gachainfo'], async ({ reply }) => reply({ text: `🎰 Gacha: ${state.harem.length} personajes reclamados.` }));

// ----------------------------------------------------------- herramientas
cmd(['horario'], async ({ reply }) => {
  const zonas = [['🇦🇷 Argentina', 'America/Buenos_Aires'], ['🇲🇽 México', 'America/Mexico_City'],
    ['🇪🇸 España', 'Europe/Madrid'], ['🇯🇵 Japón', 'Asia/Tokyo'], ['🇺🇸 Nueva York', 'America/New_York']];
  const lineas = zonas.map(([n, z]) => `${n}: ${new Date().toLocaleTimeString('es-AR', { timeZone: z, hour: '2-digit', minute: '2-digit' })}`);
  await reply({ text: `🕐 *Horario mundial*\n${lineas.join('\n')}` });
});
cmd(['letra'], async ({ input, reply }) => {
  const t = need(input, 'letra hola');
  const mapa = { a:'𝖺',b:'𝖻',c:'𝖼',d:'𝖽',e:'𝖾',f:'𝖿',g:'𝗀',h:'𝗁',i:'𝗂',j:'𝗃',k:'𝗄',l:'𝗅',m:'𝗆',n:'𝗇',o:'𝗈',p:'𝗉',q:'𝗊',r:'𝗋',s:'𝗌',t:'𝗍',u:'𝗎',v:'𝗏',w:'𝗐',x:'𝗑',y:'𝗒',z:'𝗓' };
  await reply({ text: [...t.toLowerCase()].map((c) => mapa[c] || c).join('') });
});
cmd(['say', 'decir'], async ({ input, reply }) => reply({ text: need(input, 'say hola') }));
cmd(['ss', 'ssweb'], async ({ input, reply }) => {
  const url = need(input, 'ss https://ejemplo.com');
  await reply({ image: { url: `https://image.thum.io/get/width/900/${url}` }, caption: `🌐 ${url}` });
});
cmd(['todoc', 'todocument'], guide(`📄 Usa *${p}mp4doc* para video como documento o cita un archivo.`));
cmd(['enhance', 'remini', 'hd'], guide('✨ Mejora de imagen no disponible en este servidor; prueba *' + p + 'gris* o *' + p + 'sepia*.'));
cmd(['removebg', 'sinfondo'], guide('🖼️ Quitar fondo no disponible en este servidor.'));

// ---------------------------------------------------------------- perfil
cmd(['profile'], async ({ reply }) => reply({ text:
`🌸 *Perfil*
👑 ${config.ownerName}
💍 Pareja: ${state.pareja || 'sin pareja'}
📝 ${state.descripcion || 'Sin descripción'}
🎭 Colección: ${state.harem.length} personajes` }));
cmd(['marry'], async ({ input, reply }) => {
  const quien = need(input, 'marry @usuario');
  state.pareja = quien; save();
  await reply({ text: `💍 ¡Matrimonio aceptado con ${quien}! Felicidades 🌸` });
});
cmd(['divorce'], async ({ reply }) => {
  state.pareja = ''; save();
  await reply({ text: '💔 Divorcio registrado. A seguir, hechicero.' });
});
cmd(['setdesc', 'setdescription'], async ({ input, reply }) => {
  state.descripcion = need(input, 'setdesc Amo el anime'); save();
  await reply({ text: '📝 Descripción guardada.' });
});
cmd(['deldesc', 'deldescription'], async ({ reply }) => {
  state.descripcion = ''; save();
  await reply({ text: '📝 Descripción borrada.' });
});
cmd(['confesiones', 'confesar'], async ({ input, reply }) => {
  need(input, 'confesar me gusta alguien');
  await reply({ text: '🤫 Confesión registrada de forma anónima. Tu secreto está a salvo.' });
});

// ----------------------------------------------------------------- grupo
cmd(['encuesta', 'poll'], async ({ sock, jid, input }) => {
  const partes = input.split('|').map((s) => s.trim()).filter(Boolean);
  if (partes.length < 3) throw new Error(`Ejemplo: *${p}encuesta* ¿Pizza o sushi? | Pizza | Sushi`);
  if (partes.length > 13) throw new Error('Máximo 12 opciones en la encuesta.');
  await sock.sendMessage(jid, {
    poll: { name: partes[0], values: partes.slice(1, 13), selectableCount: 1 },
  });
});
cmd(['advertir', 'warn', 'warning'], async ({ input, reply }) => {
  const quien = need(input, 'advertir @usuario');
  state.warns[quien] = (state.warns[quien] || 0) + 1; save();
  await reply({ text: `⚠️ ${quien} tiene *${state.warns[quien]}* advertencia(s).` });
});
cmd(['unwarn', 'delwarn'], async ({ input, reply }) => {
  const quien = need(input, 'unwarn @usuario');
  state.warns[quien] = Math.max(0, (state.warns[quien] || 0) - 1); save();
  await reply({ text: `✅ ${quien} queda con *${state.warns[quien]}* advertencia(s).` });
});
cmd(['advlist', 'listadv'], async ({ reply }) => {
  const entradas = Object.entries(state.warns).filter(([, n]) => n > 0);
  await reply({ text: entradas.length
    ? `⚠️ *Advertidos*\n${entradas.map(([q, n]) => `• ${q}: ${n}`).join('\n')}`
    : '✅ Nadie tiene advertencias.' });
});
cmd(['mute'], async ({ input, reply }) => {
  const quien = need(input, 'mute @usuario');
  if (!state.muted.includes(quien)) state.muted.push(quien);
  save();
  await reply({ text: `🔇 ${quien} silenciado (registro del bot).` });
});
cmd(['unmute'], async ({ input, reply }) => {
  const quien = need(input, 'unmute @usuario');
  state.muted = state.muted.filter((x) => x !== quien); save();
  await reply({ text: `🔊 ${quien} ya puede hablar.` });
});
cmd(['setwelcome'], async ({ input, reply }) => {
  state.welcome = need(input, 'setwelcome ¡Bienvenido!'); save();
  await reply({ text: '🎉 Mensaje de bienvenida guardado.' });
});
cmd(['setbye'], async ({ input, reply }) => {
  state.bye = need(input, 'setbye ¡Hasta luego!'); save();
  await reply({ text: '👋 Mensaje de despedida guardado.' });
});
cmd(['gpname', 'groupname'], async ({ sock, jid, isGroup, input, reply }) => {
  if (!isGroup) throw new Error('Solo para grupos.');
  await sock.groupUpdateSubject(jid, need(input, 'gpname Nuevo nombre'));
  await reply({ text: '✅ Nombre del grupo actualizado.' });
});
cmd(['gpdesc', 'groupdesc'], async ({ sock, jid, isGroup, input, reply }) => {
  if (!isGroup) throw new Error('Solo para grupos.');
  await sock.groupUpdateDescription(jid, need(input, 'gpdesc Nueva descripción'));
  await reply({ text: '✅ Descripción del grupo actualizada.' });
});
cmd(['fantasmas'], guide('👻 No puedo ver la actividad de cada miembro desde este servidor.'));
cmd(['config', 'on'], async ({ reply }) => reply({ text: `⚙️ Configuración: prefijo *${p}* · owner-only · stream directo.` }));

// ---------------------------------------------------------------- juegos
cmd(['facto'], say(['🧠 Facto: dormir bien es la mejor técnica de recuperación.', '🧠 Facto: practicar 10 minutos diarios gana a estudiar 3 horas una vez.']));
cmd(['iq', 'iqtest'], async ({ reply }) => reply({ text: `🧠 IQ estimado: *${70 + Math.floor(Math.random() * 81)}*` }));
cmd(['meme'], async ({ reply }) => {
  const res = await fetch('https://meme-api.com/gimme', { signal: AbortSignal.timeout(12_000) });
  const data = await res.json().catch(() => null);
  if (!data?.url) throw new Error('No se pudo obtener un meme.');
  await reply({ image: { url: data.url }, caption: `😂 ${data.title || 'Meme'}` });
});
cmd(['nombreninja'], async ({ reply }) => reply({ text: `🥷 Tu nombre ninja: *${pick(['Sombra Rosa', 'Katana Silenciosa', 'Luna Maldita', 'Viento de Rika', 'Ojo Carmesí'])}*` }));
cmd(['personalidad'], async ({ reply }) => reply({ text: `🎭 Personalidad: ${pick(['líder nato', 'soñador creativo', 'estratega tranquilo', 'energía pura', 'protector leal'])}.` }));
cmd(['pregunta'], say(['🔮 Sí, definitivamente.', '🔮 No por ahora.', '🔮 Pregunta de nuevo más tarde.', '🔮 Las señales apuntan a que sí.']));
cmd(['sorteo'], async ({ reply }) => reply({ text: `🎉 Sorteo iniciado. Número ganador: *${1 + Math.floor(Math.random() * 100)}*` }));
cmd(['top'], async ({ reply }) => reply({ text: `🏆 *Top hechiceros*\n1. ${config.ownerName}\n2. Yuta Okkotsu\n3. Satoru Gojo` }));
let mates = null;
cmd(['mates', 'matematicas'], async ({ input, reply }) => {
  const respuesta = Number(input);
  if (mates && input && Number.isFinite(respuesta)) {
    const ok = respuesta === mates;
    mates = null;
    await reply({ text: ok ? '🏆 ¡Correcto! +1 punto de honor.' : '❌ Incorrecto. Pide otra con *' + p + 'mates*' });
    return;
  }
  const a = 2 + Math.floor(Math.random() * 20);
  const b = 2 + Math.floor(Math.random() * 20);
  mates = a * b;
  await reply({ text: `🧮 ¿Cuánto es *${a} × ${b}*? Responde con *${p}mates* <respuesta>` });
});
cmd(['sopa', 'buscarpalabra'], async ({ reply }) => reply({ text: '🔤 Sopa de letras: encuentra *YUTA* entre QWERTYUIOPASDFGHJKLZXCVBNM' }));

// ------------------------------------------------------- reacciones anime
const REACCIONES = {
  bite: '🦷 *Muerde*', morder: '🦷 *Muerde*', bleh: '😛', meh: '😛',
  blowkiss: '😘💨', besito: '😘💨', bonk: '🔨💥 ¡Bonk!', golpe: '🔨💥',
  bored: '🥱 Qué aburrido…', aburrido: '🥱', bully: '😈 *Molesta*', molestar: '😈',
  call: '📞 *Llamando…*', llamar: '📞', clap: '👏👏👏', aplaudir: '👏👏👏',
  coffee: '☕ *Toma café*', cafe: '☕', cold: '🥶 ¡Qué frío!', comfort: '🫂 *Consuela*',
  consolar: '🫂', cringe: '😬 Cringe total.', cuddle: '🥰 *Se acurruca*', acurrucar: '🥰',
  curious: '🤔 Curioso…', curioso: '🤔', dramatic: '🎭 ¡Drama!', drama: '🎭',
  draw: '🎨 *Dibuja*', dibujar: '🎨', facepalm: '🤦', gaming: '🎮 *Jugando*', jugar: '🎮',
  handhold: '🤝 *Se toman de la mano*', happy: '😄 ¡Feliz!', feliz: '😄',
  heat: '🥵 ¡Qué calor!', calor: '🥵', highfive: '🙌 ¡Choca esos cinco!', chocar: '🙌',
  jump: '🦘 *Salta de alegría*', saltar: '🦘', kill: '⚔️ *Exorciza la maldición*', matar: '⚔️',
  kisscheek: '😘 Beso en la mejilla.', lick: '👅', lamer: '👅', nope: '🙅 Nope.', nop: '🙅',
  peek: '👀 *Espía*', pout: '🥺', mueca: '🥺', punch: '👊💥', golpear: '👊💥',
  push: '🫸 *Empuja*', empujar: '🫸', sad: '😢', triste: '😢', scared: '😱 ¡Qué miedo!',
  asustado: '😱', shy: '😳', timido: '😳', smile: '😊', sonreir: '😊', smug: '😏',
  presumir: '😏', sniff: '👃 *Olfatea*', oler: '👃', snuggle: '🥰 *Se acurruca*',
  stare: '👁️ *Mira fijamente*', mirar: '👁️', think: '🤔 *Piensa*', pensar: '🤔',
  tickle: '🤣 *Cosquillas*', cosquillas: '🤣', trip: '🤕 *Tropieza*', tropezar: '🤕',
  walk: '🚶 *Camina*', caminar: '🚶', wave: '👋 ¡Hola!', saludar: '👋',
  dias: '☀️ ¡Buenos días!', days: '☀️', noches: '🌙 ¡Buenas noches!', nights: '🌙',
  bath: '🛁 *Se baña*', 'bañarse': '🛁', drunk: '🥴', eat2: '🍜',
};
const GIF_MAP = {
  bite:'bite', morder:'bite', bleh:'bleh', meh:'bleh', blowkiss:'blowkiss', besito:'blowkiss',
  bonk:'bonk', golpe:'bonk', bored:'bored', aburrido:'bored', bully:'bully', molestar:'bully',
  call:'call', llamar:'call', clap:'clap', aplaudir:'clap', coffee:'coffee', cafe:'coffee',
  cold:'cold', comfort:'comfort', consolar:'comfort', cringe:'cringe', cuddle:'cuddle',
  acurrucar:'cuddle', curious:'think', curioso:'think', dramatic:'dramatic', drama:'dramatic',
  draw:'draw', dibujar:'draw', facepalm:'facepalm', gaming:'gaming', jugar:'gaming',
  handhold:'handhold', happy:'happy', feliz:'happy', heat:'heat', calor:'heat',
  highfive:'highfive', chocar:'highfive', jump:'jump', saltar:'jump', kill:'kill', matar:'kill',
  kisscheek:'kiss', lick:'lick', lamer:'lick', nope:'nope', nop:'nope', peek:'peek',
  pout:'pout', mueca:'pout', punch:'punch', golpear:'punch', push:'push', empujar:'push',
  sad:'sad', triste:'sad', scared:'scared', asustado:'scared', shy:'shy', timido:'shy',
  smile:'smile', sonreir:'smile', smug:'smug', presumir:'smug', sniff:'sniff', oler:'sniff',
  snuggle:'snuggle', stare:'stare', mirar:'stare', think:'think', pensar:'think',
  tickle:'tickle', cosquillas:'tickle', trip:'trip', tropezar:'trip', walk:'walk',
  caminar:'walk', wave:'wave', saludar:'wave', bath:'bath', 'bañarse':'bath', drunk:'drunk',
  hug:'hug', abrazar:'hug', kiss:'kiss', besar:'kiss', slap:'slap', pat:'pat',
  poke:'poke', dance:'dance', bailar:'dance', cry:'cry', llorar:'cry', laugh:'laugh',
  wink:'wink', blush:'blush', angry:'angry', sleep:'sleep', dormir:'sleep', eat:'eat',
  comer:'eat', run:'run', correr:'run', sing:'sing', cantar:'sing', love:'love', amor:'love',
};
const gifCache = new Map();
async function gifReaccion(nombre, texto, { reply, mentions }) {
  const destino = mentions?.length ? ` @${mentions[0].split('@')[0]}` : '';
  const claveGif = GIF_MAP[nombre] || nombre;
  const cacheado = gifCache.get(claveGif);
  if (cacheado) {
    await reply({ video: cacheado, gifPlayback: true, caption: `${texto}${destino}`, mentions: mentions || [] });
    return;
  }
  try {
    const res = await fetch(`https://nekos.best/api/v2/${GIF_MAP[nombre] || nombre}`, {
      signal: AbortSignal.timeout(10_000),
    });
    const data = await res.json().catch(() => null);
    const url = data?.results?.[0]?.url;
    if (!url) throw new Error('sin gif');
    // WhatsApp no reproduce GIF crudo: se convierte a MP4 (gifPlayback).
    const gifRes = await fetch(url, { signal: AbortSignal.timeout(15_000) });
    if (!gifRes.ok) throw new Error('gif no descargable');
    const gif = Buffer.from(await gifRes.arrayBuffer());
    if (gif.length > 8 * 1024 * 1024) throw new Error('gif muy pesado');
    const { spawn } = await import('node:child_process');
    const mp4 = await new Promise((resolve, reject) => {
      const child = spawn(config.ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
        '-movflags', 'frag_keyframe+empty_moov', '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-f', 'mp4', 'pipe:1',
      ], { stdio: ['pipe', 'pipe', 'pipe'] });
      const chunks = [];
      const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('ffmpeg gif timeout')); }, 30_000);
      timer.unref?.();
      child.stdout.on('data', (d) => chunks.push(d));
      child.on('error', (e) => { clearTimeout(timer); reject(e); });
      child.on('close', (code) => {
        clearTimeout(timer);
        return code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg gif'));
      });
      child.stdin.on('error', () => {});
      child.stdin.end(gif);
    });
    if (gifCache.size > 12) gifCache.clear();
    gifCache.set(claveGif, mp4);
    await reply({
      video: mp4, gifPlayback: true,
      caption: `${texto}${destino}`,
      mentions: mentions || [],
    });
  } catch (error) {
    console.log(`🎌 GIF ${nombre} falló: ${error.message}`);
    await reply({ text: `${texto}${destino}`, mentions: mentions || [] });
  }
}
for (const [nombre, texto] of Object.entries(REACCIONES)) {
  cmd([nombre], (ctx) => gifReaccion(nombre, texto, ctx));
}
for (const nombre of ['hug','abrazar','kiss','besar','slap','pat','poke','dance','bailar','cry','llorar','laugh','wink','blush','angry','sleep','dormir','eat','comer','run','correr','sing','cantar']) {
  if (!V4_COMMANDS[nombre]) cmd([nombre], (ctx) => gifReaccion(nombre, '🌸', ctx));
}

// ------------------------------------------------------------------- IA
// IA real (modelo de lenguaje) vía servicio gratuito sin clave.
// Un modelo local no entra en los 512 MB del plan gratis de Render;
// esto responde como IA de verdad con personalidad de Yuta.
const iaHistorial = [];
const iaMemFile = join(config.dataDir, 'ia-memoria.json');
let iaMemoria = { gustos: [], canciones: [], notas: [] };
try {
  if (existsSync(iaMemFile)) iaMemoria = { ...iaMemoria, ...JSON.parse(readFileSync(iaMemFile, 'utf8')) };
} catch {}
for (const k of ['gustos', 'canciones', 'notas']) {
  iaMemoria[k] = Array.isArray(iaMemoria[k])
    ? iaMemoria[k].filter((x) => typeof x === 'string').slice(0, 20) : [];
}
function guardarIaMemoria() {
  try {
    mkdirSync(config.dataDir, { recursive: true });
    writeFileSync(iaMemFile, JSON.stringify(iaMemoria));
  } catch {}
}
export function ultimasCanciones() {
  return [...iaMemoria.canciones];
}
export function recordarCancion(titulo) {
  if (!titulo) return;
  iaMemoria.canciones = [titulo, ...iaMemoria.canciones.filter((c) => c !== titulo)].slice(0, 20);
  guardarIaMemoria();
}
async function preguntarIA(pregunta) {
  const gusto = pregunta.match(/me gusta(?:n)?\s+([^.!?]{2,60})/i)?.[1];
  if (gusto && !iaMemoria.gustos.includes(gusto.trim())) {
    iaMemoria.gustos = [gusto.trim(), ...iaMemoria.gustos].slice(0, 20);
    guardarIaMemoria();
  }
  const sistema = `Eres YUTA BOT, un asistente de WhatsApp con personalidad de Yuta Okkotsu de Jujutsu Kaisen: amable, protector, energía maldita rosa. Responde en español, breve y claro, máximo 120 palabras. Tu dueño es Jonathan|Owner. Si te piden descargar música o videos, diles que escriban: yuta descarga <nombre>. Memoria larga: gustos del dueño: ${iaMemoria.gustos.join(', ') || 'aún no sé'}; canciones que pidió: ${iaMemoria.canciones.slice(0, 5).join(', ') || 'ninguna todavía'}. Úsala cuando venga al caso.`;
  const contexto = iaHistorial.slice(-4).join('\n');
  const prompt = `${sistema}\n${contexto}\nUsuario: ${pregunta}\nYUTA BOT:`;
  let res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai`, {
    signal: AbortSignal.timeout(45_000),
  }).catch(() => null);
  if (!res?.ok) {
    res = await fetch(`https://text.pollinations.ai/${encodeURIComponent(pregunta)}?model=openai-fast`, {
      signal: AbortSignal.timeout(45_000),
    }).catch(() => null);
  }
  const texto = res?.ok ? (await res.text().catch(() => '')).trim() : '';
  // Pollinations caído a veces devuelve HTML o un error en JSON.
  if (!texto || texto.startsWith('<') || /^\{.*"(error|message)"/s.test(texto)) {
    return 'Mi energía maldita está recargando y la IA no responde ahora 🌸 Prueba de nuevo en un minuto. Mientras tanto sigo con los comandos: *¢menu* o dime *yuta descarga* <canción>.';
  }
  iaHistorial.push(`Usuario: ${pregunta}`, `YUTA BOT: ${texto.slice(0, 300)}`);
  if (iaHistorial.length > 12) iaHistorial.splice(0, iaHistorial.length - 12);
  return texto;
}
cmd(['ia', 'ai', 'chatgpt', 'gpt', 'preguntar'], async ({ input, reply }) => {
  const pregunta = need(input, 'ia ¿qué es la energía maldita?');
  const respuesta = await preguntarIA(pregunta);
  await reply({ text: `🌸⚔️ ${respuesta}` });
});
export { preguntarIA };
