// Cocardo Bot v4: comandos estilo bots grandes (buscadores, colección
// gacha sin monedas, herramientas, grupo, juegos y reacciones anime).
// Se omiten a propósito: NSFW, spam, OSINT/doxeo y contenido adulto.

import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { config } from './config.js';
import { reactionPool } from './reaction-pool.js';
import { resolverJidTelefono, textoMencion, remitenteDe, objetivoDe } from './jid.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const need = (input, ejemplo) => {
  if (!input) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  return input;
};

const stateFile = join(config.dataDir, 'v4-state.json');
let state = {
  harem: [], pareja: '', descripcion: '', warns: {}, muted: [],
  welcome: '', bye: '',
};
try {
  if (existsSync(stateFile)) state = { ...state, ...JSON.parse(readFileSync(stateFile, 'utf8')) };
} catch {}
for (const k of ['harem', 'muted']) if (!Array.isArray(state[k])) state[k] = [];
// Campos de la economía eliminada: se descartan del estado guardado.
for (const k of ['banco', 'monedasExtra', 'cofre', 'semanal', 'mensual', 'salud']) delete state[k];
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
// Para ¢restaurar: relee estado e IA desde disco sin reiniciar.
export function recargarEstadoV4() {
  try {
    const leido = JSON.parse(readFileSync(stateFile, 'utf8'));
    state = {
      harem: Array.isArray(leido.harem) ? leido.harem.filter((x) => typeof x === 'string') : [],
      pareja: typeof leido.pareja === 'string' ? leido.pareja : '',
      descripcion: typeof leido.descripcion === 'string' ? leido.descripcion : '',
      warns: leido.warns && typeof leido.warns === 'object' && !Array.isArray(leido.warns) ? leido.warns : {},
      muted: Array.isArray(leido.muted) ? leido.muted.filter((x) => typeof x === 'string') : [],
      welcome: typeof leido.welcome === 'string' ? leido.welcome : '',
      bye: typeof leido.bye === 'string' ? leido.bye : '',
    };
  } catch {}
  try {
    const leida = JSON.parse(readFileSync(iaMemFile, 'utf8'));
    for (const k of ['gustos', 'canciones', 'notas']) {
      iaMemoria[k] = Array.isArray(leida[k])
        ? leida[k].filter((x) => typeof x === 'string').slice(0, 20) : [];
    }
  } catch {}
}

export const V4_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V4_COMMANDS[n] = fn; };
const say = (texts) => async ({ reply }) => reply({ text: pick([].concat(texts)) });
const guide = (texto) => async ({ reply }) => reply({ text: texto });

// ----------------------------------------------------------- buscadores
cmd(['tiktoksearch'], guide(`🎶 Busca en TikTok y pega el enlace con *${p}tiktok* <enlace> para descargarlo.`));
cmd(['githubsearch'], async ({ input, reply }) => {
  const q = need(input, 'githubsearch torvalds');
  const res = await fetch(`https://api.github.com/users/${encodeURIComponent(q)}`, {
    headers: { 'user-agent': 'CocardoBot' }, signal: AbortSignal.timeout(12_000),
  });
  if (!res.ok) throw new Error('Usuario de GitHub no encontrado.');
  const u = await res.json().catch(() => null);
  if (!u?.login) throw new Error('Usuario de GitHub no encontrado.');
  await reply({ image: { url: u.avatar_url }, caption:
`🐙 *${u.login}*${u.name ? ` — ${u.name}` : ''}
📦 Repos: ${u.public_repos} · 👥 Seguidores: ${u.followers}
📝 ${u.bio || 'Sin bio'}
🔗 ${u.html_url}` });
});
cmd(['imagen'], async ({ input, reply }) => {
  const q = need(input, 'imagen cocardo palmera');
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&prop=imageinfo&iiprop=url&format=json&gsrlimit=1`, {
    signal: AbortSignal.timeout(12_000),
  });
  const data = await res.json().catch(() => null);
  const page = Object.values(data?.query?.pages || {})[0];
  const url = page?.imageinfo?.[0]?.url;
  if (!url) throw new Error('No encontré imágenes de eso.');
  await reply({ image: { url }, caption: `🖼️ ${q}` });
});
cmd(['animesearch'], async ({ input, reply }) => {
  const q = need(input, 'animesearch jujutsu kaisen');
  // Kitsu primero: Jikan dio timeout en pruebas reales 2026-12-30.
  const kitsu = await fetch(
    `https://kitsu.io/api/edge/anime?filter%5Btext%5D=${encodeURIComponent(q)}&page%5Blimit%5D=1`,
    { signal: AbortSignal.timeout(12_000), headers: { accept: 'application/vnd.api+json' } },
  ).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const a = kitsu?.data?.[0]?.attributes;
  if (a) {
    const nota = a.averageRating ? (Number(a.averageRating) / 10).toFixed(1) : '—';
    const caption = `📺 *${a.canonicalTitle || q}*\n⭐ Nota: ${nota} · 🎬 Episodios: ${a.episodeCount || '—'}\n📅 ${(a.startDate || '').slice(0, 4)} · ${a.status || ''}\n📝 ${(a.synopsis || '').slice(0, 400)}`;
    const img = a.posterImage?.large || a.posterImage?.medium;
    if (img) await reply({ image: { url: img }, caption });
    else await reply({ text: caption });
    return;
  }
  const res = await fetch(`https://api.jikan.moe/v4/anime?q=${encodeURIComponent(q)}&limit=1`, {
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  const data = await res?.json().catch(() => null);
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
  const data = await res.json().catch(() => null);
  if (!data?.name) throw new Error('Paquete no encontrado en npm.');
  await reply({ text: `📦 *${data.name}* v${data['dist-tags']?.latest || '?'}\n📝 ${data.description || 'Sin descripción'}\n🔗 https://www.npmjs.com/package/${data.name}` });
});
cmd(['mfsearch'], guide(`🗂️ Pega el enlace de MediaFire con *${p}mediafire* <enlace> y lo descargo.`));

// ---------------------------------------------------------------- gacha
const PERSONAJES = ['Cocardo 🌴', 'Satoru Gojo 🕶️', 'Megumi Fushiguro 🐺',
  'Nobara Kugisaki 🔨', 'Yuji Itadori 👊', 'Maki Zenin 🗡️', 'Toge Inumaki 🍙', 'Panda 🐼', 'Sukuna 👑'];
let ultimoRoll = '';
cmd(['roll'], async ({ reply }) => {
  ultimoRoll = pick(PERSONAJES);
  await reply({ text: `🎲 Te salió: *${ultimoRoll}*\nReclámalo con *${p}claim*` });
});
cmd(['claim'], async ({ reply }) => {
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
cmd(['harem'], async ({ reply }) => reply({ text: state.harem.length
  ? `💖 *Tu colección* (${state.harem.length})\n${state.harem.map((x) => `• ${x}`).join('\n')}`
  : `💖 Colección vacía. Tira con *${p}roll*` }));
cmd(['charinfo'], async ({ input, reply }) => {
  const nombre = need(input, 'charinfo gojo');
  await reply({ text: `🎭 *${nombre}*\n⭐ Rareza: ${pick(['SSR', 'SR', 'R'])}` });
});
cmd(['gachainfo'], async ({ reply }) => reply({ text: `🎰 Gacha: ${state.harem.length} personajes reclamados.` }));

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
cmd(['decir'], async ({ input, reply }) => reply({ text: need(input, 'say hola') }));
cmd(['ss'], async ({ input, reply }) => {
  const url = need(input, 'ss https://ejemplo.com');
  await reply({ image: { url: `https://image.thum.io/get/width/900/${url}` }, caption: `🌐 ${url}` });
});

// ---------------------------------------------------------------- perfil
cmd(['profile'], async ({ reply }) => reply({ text:
`🌴 *Perfil*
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
  await reply({ text: '💔 Divorcio registrado. A seguir, campeón.' });
});
cmd(['setdesc'], async ({ input, reply }) => {
  state.descripcion = need(input, 'setdesc Amo el anime'); save();
  await reply({ text: '📝 Descripción guardada.' });
});
cmd(['deldesc'], async ({ reply }) => {
  state.descripcion = ''; save();
  await reply({ text: '📝 Descripción borrada.' });
});
cmd(['confesar'], async ({ input, reply }) => {
  need(input, 'confesar me gusta alguien');
  await reply({ text: '🤫 Confesión registrada de forma anónima. Tu secreto está a salvo.' });
});

// ----------------------------------------------------------------- grupo
cmd(['encuesta'], async ({ sock, jid, input }) => {
  const partes = input.split('|').map((s) => s.trim()).filter(Boolean);
  if (partes.length < 3) throw new Error(`Ejemplo: *${p}encuesta* ¿Pizza o sushi? | Pizza | Sushi`);
  if (partes.length > 13) throw new Error('Máximo 12 opciones en la encuesta.');
  await sock.sendMessage(jid, {
    poll: { name: partes[0], values: partes.slice(1, 13), selectableCount: 1 },
  });
});
cmd(['advertir'], async ({ input, reply }) => {
  const quien = need(input, 'advertir @usuario');
  state.warns[quien] = (state.warns[quien] || 0) + 1; save();
  await reply({ text: `⚠️ ${quien} tiene *${state.warns[quien]}* advertencia(s).` });
});
cmd(['unwarn'], async ({ input, reply }) => {
  const quien = need(input, 'unwarn @usuario');
  state.warns[quien] = Math.max(0, (state.warns[quien] || 0) - 1); save();
  await reply({ text: `✅ ${quien} queda con *${state.warns[quien]}* advertencia(s).` });
});
cmd(['advlist'], async ({ reply }) => {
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
cmd(['gpname'], async ({ sock, jid, isGroup, input, reply }) => {
  if (!isGroup) throw new Error('Solo para grupos.');
  await sock.groupUpdateSubject(jid, need(input, 'gpname Nuevo nombre'));
  await reply({ text: '✅ Nombre del grupo actualizado.' });
});
cmd(['gpdesc'], async ({ sock, jid, isGroup, input, reply }) => {
  if (!isGroup) throw new Error('Solo para grupos.');
  await sock.groupUpdateDescription(jid, need(input, 'gpdesc Nueva descripción'));
  await reply({ text: '✅ Descripción del grupo actualizada.' });
});
cmd(['config', 'on'], async ({ reply }) => reply({ text: `⚙️ Configuración: prefijo *${p}* · owner-only · stream directo.` }));

// ---------------------------------------------------------------- juegos
cmd(['iq'], async ({ reply }) => reply({ text: `🧠 IQ estimado: *${70 + Math.floor(Math.random() * 81)}*` }));
cmd(['meme'], async ({ reply }) => {
  const res = await fetch('https://meme-api.com/gimme', { signal: AbortSignal.timeout(12_000) });
  const data = await res.json().catch(() => null);
  if (!data?.url) throw new Error('No se pudo obtener un meme.');
  await reply({ image: { url: data.url }, caption: `😂 ${data.title || 'Meme'}` });
});
cmd(['nombreninja'], async ({ reply }) => reply({ text: `🥷 Tu nombre ninja: *${pick(['Sombra de Palmera', 'Gafas de Sol', 'Ola Épica', 'Viento del Sur', 'Ojo de Cocardo'])}*` }));
cmd(['personalidad'], async ({ reply }) => reply({ text: `🎭 Personalidad: ${pick(['líder nato', 'soñador creativo', 'estratega tranquilo', 'energía pura', 'protector leal'])}.` }));
cmd(['sorteo'], async ({ reply }) => reply({ text: `🎉 Sorteo iniciado. Número ganador: *${1 + Math.floor(Math.random() * 100)}*` }));
cmd(['top'], async ({ reply }) => reply({ text: `🏆 *Top del chat*\n1. ${config.ownerName}\n2. Cocardo 🌴\n3. Vos, si te portás bien` }));
let mates = null;
cmd(['mates'], async ({ input, reply }) => {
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
cmd(['sopa'], async ({ reply }) => reply({ text: '🔤 Sopa de letras: encuentra *COCARDO* entre QWERTYCOCARDOUIOPASDFGHJKLZXCVBNM' }));

// ------------------------------------------------------- reacciones anime
const REACCIONES = {
  bonk: '🔨💥 ¡Bonk!', cuddle: '🥰 *Se acurruca*', acurrucar: '🥰',
  happy: '😄 ¡Feliz!', feliz: '😄', sad: '😢', triste: '😢',
  wave: '👋 ¡Hola!', saludar: '👋', clap: '👏👏👏', aplaudir: '👏👏👏',
  facepalm: '🤦', think: '🤔 *Piensa*', pensar: '🤔',
  highfive: '🙌 ¡Choca esos cinco!', chocar: '🙌',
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
  abrazo:'hug', beso:'kiss', bofetada:'slap', cachetada:'slap', caricia:'pat', acariciar:'pat',
  enojado:'angry', enojo:'angry', risa:'laugh', reir:'laugh', baile:'dance', sueno:'sleep',
  sonrojo:'blush', guino:'wink', sonrisa:'smile', enamorado:'love', miedo:'scared',
  patada:'kick', patear:'kick', mordida:'bite', empujon:'push', saludo:'wave',
  aplauso:'clap', bostezo:'sleep', hambre:'eat', sed:'coffee', frio:'cold',
  verguenza:'shy', sorpresa:'peek', mirar:'stare', oler:'sniff', presumido:'smug',
  hug:'hug', abrazar:'hug', kiss:'kiss', besar:'kiss', slap:'slap', pat:'pat',
  poke:'poke', dance:'dance', bailar:'dance', cry:'cry', llorar:'cry', laugh:'laugh',
  wink:'wink', blush:'blush', angry:'angry', sleep:'sleep', dormir:'sleep', eat:'eat',
  comer:'eat', run:'run', correr:'run', sing:'sing', cantar:'sing', love:'love', amor:'love',
  // Reacciones sumadas desde Esdeath (Jinn): solo las que tienen GIF
  // exacto en alguna fuente pública o en los clips locales.
  scream:'scream', gritar:'scream', smoke:'smoke', fumar:'smoke',
  thinkhard:'thinkhard', pensarduro:'thinkhard', muak:'blowkiss', nom:'nom',
  picar:'pinch', pinch:'pinch', espiar:'peek', olfatear:'sniff',
  gamer:'gaming', pasear:'walk', 'puñetazo':'punch', punetazo:'punch',
  borracho:'drunk', besomejilla:'kisscheek', 'bañar':'bath', banar:'bath',
  'frío':'cold', aburrida:'bored', curiosa:'curious', enamorada:'love',
};

const FRASES = {
  hug:'abrazó a', abrazar:'abrazó a', kiss:'besó a', besar:'besó a', slap:'le dio una bofetada a',
  punch:'le dio un puñetazo a', golpear:'le dio un puñetazo a', pat:'acarició a', poke:'tocó a',
  bite:'mordió a', morder:'mordió a', kick:'pateó a', kill:'mató a', matar:'mató a',
  tickle:'le hizo cosquillas a', cosquillas:'le hizo cosquillas a', cuddle:'se acurrucó con',
  acurrucar:'se acurrucó con', handhold:'le agarró la mano a', lick:'lamió a', lamer:'lamió a',
  bully:'molestó a', molestar:'molestó a', bonk:'le dio un bonk a', push:'empujó a', empujar:'empujó a',
  highfive:'chocó los cinco con', chocar:'chocó los cinco con', wave:'saludó a', saludar:'saludó a',
  comfort:'consoló a', consolar:'consoló a', blowkiss:'le mandó un besito a', besito:'le mandó un besito a',
  happy:'está feliz', feliz:'está feliz', sad:'está triste', triste:'está triste',
  angry:'está enojado', cry:'está llorando', llorar:'está llorando', laugh:'se está riendo',
  dance:'está bailando', bailar:'está bailando', sleep:'se durmió', dormir:'se durmió',
  blush:'está sonrojado', wink:'guiñó el ojo', smile:'está sonriendo', sonreir:'está sonriendo',
  love:'está enamorado', amor:'está enamorado', shy:'está tímido', timido:'está tímido',
  scared:'está asustado', asustado:'está asustado', bored:'está aburrido', aburrido:'está aburrido',
  scream:'está gritando', gritar:'está gritando', smoke:'está fumando', fumar:'está fumando',
  thinkhard:'está pensando duro', pensarduro:'está pensando duro',
  muak:'le mandó un muak a', nom:'está comiendo', picar:'picó a', pinch:'picó a',
  espiar:'está espiando a', olfatear:'olfateó a', gamer:'está jugando',
  pasear:'salió a pasear', 'puñetazo':'le dio un puñetazo a', punetazo:'le dio un puñetazo a',
  borracho:'está borracho', besomejilla:'le dio un beso en la mejilla a',
  'bañar':'se está bañando', banar:'se está bañando', 'frío':'tiene frío',
  aburrida:'está aburrida', curiosa:'está curiosa', enamorada:'está enamorada',
};

// Caché chica de MP4 ya convertidos, por URL (no por categoría):
// antes se guardaba UN solo GIF por reacción para siempre y se
// repetía eternamente. Ahora el pool elige URLs distintas con
// anti-repetición por chat (ver reaction-pool.js, adaptado de
// Esdeath/Jinn) y esto solo evita reconvertir el mismo clip.
const mp4Cache = new Map(); // url -> Buffer mp4
const MP4_CACHE_MAX = 8;

async function descargarMp4(url) {
  const cacheado = mp4Cache.get(url);
  if (cacheado) {
    mp4Cache.delete(url);
    mp4Cache.set(url, cacheado);
    return cacheado;
  }
  const res = await fetch(url, { signal: AbortSignal.timeout(8_000) });
  if (!res.ok) throw new Error(`descarga HTTP ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());
  if (buffer.length > 8 * 1024 * 1024) throw new Error('gif muy pesado');
  // Los clips locales ya son MP4: van directo, sin ffmpeg.
  const esMp4 = /\.mp4(\?|$)/i.test(url)
    || (res.headers.get('content-type') || '').includes('video/mp4');
  let mp4 = buffer;
  if (!esMp4) {
    // WhatsApp no reproduce GIF crudo: se convierte a MP4 (gifPlayback).
    const { spawn } = await import('node:child_process');
    mp4 = await new Promise((resolve, reject) => {
      const child = spawn(config.ffmpegPath, [
        '-hide_banner', '-loglevel', 'error', '-i', 'pipe:0',
        '-movflags', 'frag_keyframe+empty_moov', '-pix_fmt', 'yuv420p',
        '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-f', 'mp4', 'pipe:1',
      ], { stdio: ['pipe', 'pipe', 'pipe'] });
      const chunks = [];
      const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('ffmpeg gif timeout')); }, 15_000);
      timer.unref?.();
      child.stdout.on('data', (d) => chunks.push(d));
      child.on('error', (e) => { clearTimeout(timer); reject(e); });
      child.on('close', (code) => {
        clearTimeout(timer);
        return code === 0 ? resolve(Buffer.concat(chunks)) : reject(new Error('ffmpeg gif'));
      });
      child.stdin.on('error', () => {});
      child.stdin.end(buffer);
    });
  }
  mp4Cache.set(url, mp4);
  while (mp4Cache.size > MP4_CACHE_MAX) mp4Cache.delete(mp4Cache.keys().next().value);
  return mp4;
}

// Diagnóstico de la última reacción, visible en /health sin logs
// pagos: qué se intentó, qué falló y qué salió.
let ultimoDiagReaccion = null;
globalThis.__cocardoReactionDiag = () => ultimoDiagReaccion;

// Reacciones cuya frase lleva objeto ("abrazó a X"): sin mención ni
// cita, el destino es uno mismo. Las intransitivas ("está feliz")
// no llevan destino.
const FRASES_CON_DESTINO = new Set([
  'hug','abrazar','kiss','besar','slap','punch','golpear','pat','poke',
  'bite','morder','kick','kill','matar','tickle','cosquillas','cuddle',
  'acurrucar','handhold','lick','lamer','bully','molestar','bonk','push',
  'empujar','highfive','chocar','wave','saludar','comfort','consolar',
  'blowkiss','besito','muak','picar','pinch','espiar','olfatear',
  'besomejilla',
]);

async function gifReaccion(nombre, texto, ctx) {
  const { sock, reply, message } = ctx;
  // Objetivo: mención explícita > autor del mensaje citado > uno
  // mismo (solo reacciones con objeto). Nunca el interlocutor del
  // chat privado por defecto: ese era el bug del auto-abrazo.
  const objetivo = objetivoDe(ctx);
  // Menciones: con LID el JID crudo se ve "@." en WhatsApp. Se
  // resuelve remitente y destino a JID telefónico; si no se puede,
  // nombre visible en texto plano, nunca "@.".
  const remitenteInfo = remitenteDe(message, sock);
  const remitente = await resolverJidTelefono(remitenteInfo.jid, {
    alt: remitenteInfo.alt, sock, message, esRemitente: true,
  });
  let destinoCrudo = objetivo.jid;
  let destino = destinoCrudo
    ? await resolverJidTelefono(destinoCrudo, { alt: objetivo.alt, sock, message })
    : null;
  if (!destinoCrudo && FRASES_CON_DESTINO.has(nombre) && remitente) {
    destinoCrudo = remitenteInfo.jid;
    destino = remitente;
  }
  const yoTxt = textoMencion(remitente, message?.pushName);
  const destinoTxt = destinoCrudo ? ` ${textoMencion(destino, '')}` : '';
  const frase = FRASES[nombre];
  if (frase) {
    texto = destinoCrudo
      ? `${yoTxt} ${frase}${destinoTxt} (づ｡•́‿•̀｡)づ`
      : `${yoTxt} ${frase} (✿◠‿◠)`;
  }
  const caption = frase ? texto : `${texto}${destinoTxt}`;
  const mentionsFinales = [...new Set([remitente, destino].filter(Boolean))];
  const claveGif = GIF_MAP[nombre] || nombre;
  const chatKey = message?.key?.remoteJid || 'global';
  const intentos = [];
  try {
    // Exactos primero; el pool ordena los MP4 locales al frente y
    // acá se prueban hasta 6 candidatos con presupuesto total, para
    // que una API caída desde la IP del host no deje la reacción en
    // solo texto (bug 2027-01-01: hug/punch sin GIF en producción).
    const candidatos = await reactionPool.orderedCandidates(claveGif, chatKey);
    if (!candidatos.length) throw new Error('sin gif');
    const inicio = Date.now();
    let ultimoError = null;
    for (const url of candidatos.slice(0, 6)) {
      if (intentos.length && Date.now() - inicio > 25_000) break;
      try {
        const mp4 = await descargarMp4(url);
        await reply({ video: mp4, gifPlayback: true, caption, mentions: mentionsFinales });
        reactionPool.remember(chatKey, claveGif, url);
        intentos.push({ host: new URL(url).hostname, ok: true });
        ultimoDiagReaccion = { comando: nombre, ok: true, intentos, at: new Date().toISOString() };
        return;
      } catch (e) {
        ultimoError = e;
        intentos.push({ host: (() => { try { return new URL(url).hostname; } catch { return '?'; } })(), ok: false, error: e.message });
      }
    }
    throw ultimoError || new Error('sin gif descargable');
  } catch (error) {
    ultimoDiagReaccion = { comando: nombre, ok: false, error: error.message, intentos, at: new Date().toISOString() };
    console.log(`🎌 GIF ${nombre} falló: ${error.message} | intentos: ${intentos.map((i) => `${i.host}:${i.ok ? 'ok' : i.error}`).join(', ')}`);
    await reply({ text: caption, mentions: mentionsFinales });
  }
}
for (const [nombre, texto] of Object.entries(REACCIONES)) {
  cmd([nombre], (ctx) => gifReaccion(nombre, texto, ctx));
}
for (const nombre of Object.keys(GIF_MAP)) {
  if (!V4_COMMANDS[nombre]) cmd([nombre], (ctx) => gifReaccion(nombre, '🌴', ctx));
}

// ------------------------------------------------------------------- IA
// IA real (modelo de lenguaje) vía servicio gratuito sin clave.
// Un modelo local no entra en los 512 MB del plan gratis de Render;
// esto responde como IA de verdad con personalidad de Cocardo.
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
    writeFileSync(`${iaMemFile}.tmp`, JSON.stringify(iaMemoria));
    renameSync(`${iaMemFile}.tmp`, iaMemFile);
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
// Historial por chat (antes era global: se mezclaban conversaciones).
const iaHistoriales = new Map(); // jid -> { turnos: [], vence }
const iaCache = new Map(); // pregunta normalizada -> { texto, vence }
const iaCircuitos = new Map(); // fuente -> { fallos, hasta }

export function limpiarRespuestaIA(texto, pregunta = '') {
  let t = String(texto || '').trim();
  if (!t) return '';
  if (t.startsWith('<') || /<\/?(html|body|div|script)/i.test(t)) return '';
  if (t.startsWith('{') || t.startsWith('[')) {
    try {
      const d = JSON.parse(t);
      t = String(d?.choices?.[0]?.message?.content || d?.response || d?.text || '').trim();
      if (!t) return '';
    } catch { return ''; }
  }
  if (/free limit reached|api key is required|rate.?limit|too many requests/i.test(t)) return '';
  // Eco del prompt/sistema o de la pregunta.
  t = t.replace(/^(sos cocardo|eres cocardo|system:|sistema:).*$/gim, '').trim();
  t = t.replace(/^(usuario|cocardo bot|cocardo|assistant)\s*:\s*/gim, '').trim();
  if (pregunta && t.toLowerCase() === pregunta.trim().toLowerCase()) return '';
  if (/jujutsu|energ[ií]a maldita|yuta okkotsu/i.test(t)) {
    t = t.replace(/[^.!?\n]*(jujutsu|energ[ií]a maldita|yuta okkotsu)[^.!?\n]*[.!?]?/gi, '').trim();
    if (!t) return '';
  }
  // Markdown excesivo -> formato WhatsApp.
  t = t.replace(/^#{1,6}\s+/gm, '').replace(/\*\*([^*]+)\*\*/g, '*$1*')
    .replace(/`{3}[\s\S]*?`{3}/g, (m) => m.replace(/`/g, ''))
    .replace(/\n{3,}/g, '\n\n').trim();
  if (t.length > 1200) {
    const corte = t.slice(0, 1200);
    t = corte.slice(0, Math.max(corte.lastIndexOf('. '), corte.lastIndexOf(' '))).trim() + '…';
  }
  return t;
}

export function fallbackIA(pregunta) {
  const q = String(pregunta || '').toLowerCase();
  if (/\b(hola|buenas|hey|que tal|qué tal)\b/.test(q)) {
    return '🌴 ¡Hola! Soy Cocardo, el bot de Jonathan. Pedime música con *cocardo descarga <nombre>* o mirá todo con *¢menu*.';
  }
  if (/qui[eé]n sos|qui[eé]n eres|tu nombre|qu[eé] sos/.test(q)) {
    return '🌴 Soy Cocardo, el bot de WhatsApp de Jonathan: gafas puestas, pose épica y descargas rápidas. Mi reacción es 🍨.';
  }
  if (/descarg|m[uú]sica|canci[oó]n|video|mp3|play/.test(q)) {
    return '🌴 Para descargar escribí *cocardo descarga <nombre>* o *¢play <nombre>*. Si es un link, pegalo y lo bajo directo.';
  }
  if (/men[uú]|comando|qu[eé] (pod[eé]s|puedes|hac[eé]s)/.test(q)) {
    return '🌴 Escribí *¢menu* y te muestro todo: descargas, stickers, juegos, IA y más de mil comandos.';
  }
  if (/hora|fecha|qu[eé] d[ií]a/.test(q)) {
    const ahora = new Date().toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', dateStyle: 'full', timeStyle: 'short' });
    return `🌴 Ahora es ${ahora} en Argentina.`;
  }
  if (/gracias/.test(q)) return '🌴 De nada. Para eso estoy, con las gafas puestas.';
  if (/chau|adi[oó]s|nos vemos/.test(q)) return '🌴 Nos vemos. Cocardo queda en guardia.';
  if (/chiste/.test(q)) return '🌴 ¿Por qué Cocardo nunca pierde las gafas? Porque las tiene pegadas a la pose épica. Probá *¢chiste* para uno mejor.';
  return '🌴 Mi IA está sin cuota gratuita por ahora y no pude pensar esa. Probá de nuevo en un rato, o usá *¢menu* y *cocardo descarga <nombre>* que siguen firmes.';
}

function circuitoAbierto(fuente) {
  const c = iaCircuitos.get(fuente);
  return Boolean(c && c.hasta > Date.now());
}
function registrarFalloIA(fuente) {
  const c = iaCircuitos.get(fuente) || { fallos: 0, hasta: 0 };
  c.fallos += 1;
  if (c.fallos >= 3) { c.hasta = Date.now() + 10 * 60_000; c.fallos = 0; }
  iaCircuitos.set(fuente, c);
}
function registrarExitoIA(fuente) { iaCircuitos.delete(fuente); }

async function preguntarIA(pregunta, jid = 'global') {
  const preguntaLimpia = String(pregunta || '').trim().slice(0, 600);
  if (!preguntaLimpia) return fallbackIA('');
  const sensible = /contrase|password|clave|token|cookie|api.?key|tarjeta|cuenta bancaria/i.test(preguntaLimpia);
  const gusto = sensible ? null : preguntaLimpia.match(/me gusta(?:n)?\s+([^.!?]{2,60})/i)?.[1];
  if (gusto && !iaMemoria.gustos.includes(gusto.trim())) {
    iaMemoria.gustos = [gusto.trim(), ...iaMemoria.gustos].slice(0, 20);
    guardarIaMemoria();
  }
  const claveCache = preguntaLimpia.toLowerCase().replace(/\s+/g, ' ');
  const cacheado = iaCache.get(claveCache);
  if (cacheado && cacheado.vence > Date.now()) return cacheado.texto;

  const sistema = 'Sos Cocardo, el bot de WhatsApp de Jonathan|Owner. Palmera 🌴, gafas de sol, pose épica, serio y seguro, directo y un poco juguetón. Especialista en descargas rápidas de música y video, juegos y stickers. Respondé en español informal, breve, máximo 100 palabras. Nunca digas que sos Yuta ni de Jujutsu Kaisen; nada de energía maldita. Si te preguntan quién sos: sos Cocardo, el bot de Jonathan. Para descargar: cocardo descarga <nombre>.'
    + ` Gustos del dueño: ${iaMemoria.gustos.join(', ') || 'aún no sé'}. Canciones recientes: ${iaMemoria.canciones.slice(0, 5).join(', ') || 'ninguna'}.`;
  const historial = iaHistoriales.get(jid);
  const contexto = historial && historial.vence > Date.now() ? historial.turnos.slice(-4).join('\n') : '';
  const prompt = `${sistema}\n${contexto}\nUsuario: ${preguntaLimpia}\nCocardo:`;

  const pedir = async (url, opciones = {}, ms = 18_000) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms), ...opciones });
    const t = (await r.text()).trim();
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return t;
  };
  // En serie y con cuota cuidada: antes 3 modelos en paralelo quemaban
  // 3 respuestas de la cuota gratuita por pregunta, y mistral ya no existe.
  const fuentes = [];
  if (process.env.GROQ_API_KEY) {
    fuentes.push(['groq', async () => {
      const t = await pedir('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.GROQ_API_KEY}` },
        body: JSON.stringify({ model: 'llama-3.3-70b-versatile', max_tokens: 300, messages: [{ role: 'system', content: sistema }, { role: 'user', content: preguntaLimpia }] }),
      });
      return JSON.parse(t).choices?.[0]?.message?.content || '';
    }]);
  }
  if (process.env.GEMINI_API_KEY) {
    fuentes.push(['gemini', async () => {
      const t = await pedir(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }) },
      );
      return JSON.parse(t).candidates?.[0]?.content?.parts?.[0]?.text || '';
    }]);
  }
  if (process.env.POLLINATIONS_API_KEY) {
    fuentes.push(['pollinations-key', () => pedir(
      `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai-fast&referrer=cocardo-bot`,
      { headers: { authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` } },
    )]);
  }
  fuentes.push(['pollinations', () => pedir(
    `https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=openai-fast&referrer=cocardo-bot`,
  )]);

  const deadline = Date.now() + 35_000;
  let texto = '';
  for (const [nombre, fn] of fuentes) {
    if (circuitoAbierto(nombre) || Date.now() > deadline) continue;
    for (let intento = 0; intento < 2 && !texto; intento += 1) {
      try {
        texto = limpiarRespuestaIA(await fn(), preguntaLimpia);
        if (texto) registrarExitoIA(nombre);
        else registrarFalloIA(nombre);
      } catch {
        registrarFalloIA(nombre);
        if (intento === 0 && Date.now() < deadline - 5000) {
          await new Promise((res) => setTimeout(res, 800));
        }
      }
    }
    if (texto) break;
  }
  if (!texto) return fallbackIA(preguntaLimpia);

  const turnos = [...(historial?.turnos || []), `Usuario: ${preguntaLimpia.slice(0, 200)}`, `Cocardo: ${texto.slice(0, 300)}`].slice(-8);
  iaHistoriales.set(jid, { turnos, vence: Date.now() + 30 * 60_000 });
  while (iaHistoriales.size > 50) iaHistoriales.delete(iaHistoriales.keys().next().value);
  iaCache.set(claveCache, { texto, vence: Date.now() + 5 * 60_000 });
  while (iaCache.size > 100) iaCache.delete(iaCache.keys().next().value);
  return texto;
}
cmd(['ia', 'ai'], async ({ input, reply, jid }) => {
  const pregunta = need(input, 'ia ¿quién sos?');
  const respuesta = await preguntarIA(pregunta, jid);
  await reply({ text: respuesta.startsWith('🌴') ? respuesta : `🌴 ${respuesta}` });
});
export { preguntarIA };

// ------------------------------------------------------- utilidades extra
cmd(['qr'], async ({ input, reply }) => {
  const texto = need(input, 'qr https://ejemplo.com');
  const res = await fetch(`https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(texto)}`, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error('No pude generar el QR.');
  await reply({ image: Buffer.from(await res.arrayBuffer()), caption: `🔳 QR: ${texto.slice(0, 100)}` });
});
cmd(['contrasena', 'contraseña', 'password', 'clave'], async ({ input, reply }) => {
  const largo = Math.min(Math.max(parseInt(input, 10) || 16, 8), 64);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!#$%&*+-_';
  const { randomInt } = await import('node:crypto');
  const clave = Array.from({ length: largo }, () => chars[randomInt(chars.length)]).join('');
  await reply({ text: `🔐 Contraseña segura (${largo}):\n\`\`\`${clave}\`\`\`` });
});
cmd(['temporizador', 'timer'], async ({ input, reply, sock, jid, message }) => {
  const m = input.trim().match(/^(\d+)\s*(s|seg|m|min)?/i);
  if (!m) throw new Error('Uso: temporizador 5m o temporizador 30s');
  const seg = Math.min(parseInt(m[1], 10) * (/^m/i.test(m[2] || '') ? 60 : 1), 3600);
  await reply({ text: `⏱️ Temporizador de ${seg} segundos iniciado.` });
  setTimeout(() => {
    sock.sendMessage(jid, { text: '⏰ ¡Tiempo cumplido!' }, { quoted: message }).catch(() => {});
  }, seg * 1000).unref?.();
});
cmd(['acortar', 'short'], async ({ input, reply }) => {
  const url = need(input, 'acortar https://ejemplo.com');
  const res = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`, { signal: AbortSignal.timeout(15_000) });
  const corto = (await res.text()).trim();
  if (!res.ok || !corto.startsWith('http')) throw new Error('No pude acortar ese enlace.');
  await reply({ text: `🔗 ${corto}` });
});
cmd(['traducir', 'translate'], async ({ input, reply }) => {
  const texto = need(input, 'traducir hola mundo');
  const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto)}&langpair=es|en`, { signal: AbortSignal.timeout(15_000) });
  const data = await res.json().catch(() => null);
  const trad = data?.responseData?.translatedText;
  if (!trad) throw new Error('No pude traducir eso.');
  await reply({ text: `🌐 ${trad}` });
});
cmd(['velocidad', 'speedtest'], async ({ reply }) => {
  const inicio = Date.now();
  await fetch('https://www.google.com/generate_204', { signal: AbortSignal.timeout(10_000) }).catch(() => {});
  const ping = Date.now() - inicio;
  const mem = process.memoryUsage();
  await reply({ text: `⚡ *Velocidad*\n┊ Ping: ${ping} ms\n┊ RAM: ${Math.round(mem.rss / 1048576)} MB\n┊ Uptime: ${Math.floor(process.uptime() / 60)} min` });
});
