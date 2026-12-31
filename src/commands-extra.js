// 100+ comandos extra de Cocardo Bot: diversión, texto, matemática,
// conversiones, anime, utilidades y efectos de media.
// Cada handler recibe ctx { sock, jid, message, input, args, reply,
// downloadQuotedMedia, ffmpegFromBuffer, isGroup } y responde con reply().

import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
// Caché corta de respuestas externas (menos espera y menos pedidos).
const cacheExterna = new Map();
async function conCache(clave, ms, fn) {
  const hit = cacheExterna.get(clave);
  if (hit && Date.now() - hit.at < ms) return hit.valor;
  const valor = await fn();
  while (cacheExterna.size > 100) cacheExterna.delete(cacheExterna.keys().next().value);
  cacheExterna.set(clave, { at: Date.now(), valor });
  return valor;
}
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const num = (s) => {
  const n = Number(String(s ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
const nums = (input) => input.split(/\s+/).map(num).filter((n) => n !== null);
const needNum = (input, ejemplo) => {
  const n = num(input.split(/\s+/)[0]);
  if (n === null) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  return n;
};
const needText = (input, ejemplo) => {
  if (!input) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  return input;
};

export const EXTRA_COMMANDS = {};
const cmd = (names, fn) => {
  for (const name of [].concat(names)) EXTRA_COMMANDS[name] = fn;
};
const say = (texts) => async ({ reply }) => reply({ text: pick([].concat(texts)) });
const textCmd = (ejemplo, fn) => async ({ input, reply }) =>
  reply({ text: fn(needText(input, ejemplo)) });
const numCmd = (ejemplo, fn) => async ({ input, reply }) =>
  reply({ text: fn(needNum(input, ejemplo), input) });


// ------------------------------------------------------------- saludos
cmd('hola', say(['🌴 ¡Hola! Soy Cocardo. ¿Qué descargamos hoy?', '🕶️ ¡Hola! Escribí *' + p + 'menu* para ver todo lo que hago.', '🌴 ¡Hola! Decime *cocardo descarga* y una canción.']));
cmd('chau', say(['👋 ¡Chau! Volvé pronto.', '🌴 Nos vemos. Cocardo queda en línea.']));
cmd('gracias', say(['🌴 ¡De nada!', '🍨 Para eso estoy.']));
cmd('amordeldia', async ({ reply }) => reply({ text: `💘 Nivel de amor de hoy: *${Math.floor(Math.random() * 101)}%*` }));
cmd('suerte', async ({ reply }) => reply({ text: `🍀 Tu suerte hoy: *${Math.floor(Math.random() * 101)}%*` }));
cmd('chiste', say(['😂 ¿Por qué el libro de matemáticas estaba triste? Porque tenía muchos problemas.', '😂 ¿Qué hace una abeja en el gimnasio? ¡Zum-ba!', '😂 ¿Cómo se despiden los químicos? Ácido un placer.']));
cmd('dato', say(['🧠 Dato: el corazón de un camarón está en su cabeza.', '🧠 Dato: los pulpos tienen tres corazones.', '🧠 Dato: la miel nunca se echa a perder.']));

// --------------------------------------------------------------- texto
cmd('mayus', textCmd('mayus hola mundo', (t) => t.toUpperCase()));
cmd('minus', textCmd('minus HOLA MUNDO', (t) => t.toLowerCase()));
cmd('reverso', textCmd('reverso hola', (t) => [...t].reverse().join('')));
cmd('contar', textCmd('contar hola mundo', (t) => `🔤 ${t.length} caracteres · ${t.trim().split(/\s+/).length} palabras`));
cmd('repetir', async ({ input, reply }) => {
  const [nRaw, ...rest] = input.split(/\s+/);
  const n = Math.min(10, Math.max(1, parseInt(nRaw, 10) || 1));
  const text = rest.join(' ');
  if (!text) throw new Error(`Ejemplo: *${p}repetir* 3 hola`);
  await reply({ text: Array(n).fill(text.slice(0, 200)).join('\n') });
});
cmd('binario', textCmd('binario hola', (t) => [...t].map((c) => c.charCodeAt(0).toString(2).padStart(8, '0')).join(' ')));
cmd('base64', textCmd('base64 hola', (t) => Buffer.from(t, 'utf8').toString('base64')));
cmd('desbase64', textCmd('desbase64 aG9sYQ==', (t) => Buffer.from(t, 'base64').toString('utf8')));
cmd('rot13', textCmd('rot13 hola', (t) => t.replace(/[a-z]/gi, (c) => {
  const base = c <= 'Z' ? 65 : 97;
  return String.fromCharCode(((c.charCodeAt(0) - base + 13) % 26) + base);
})));
const MORSE = { a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',' ':'/' };
cmd('morse', textCmd('morse hola', (t) => [...t.toLowerCase()].map((c) => MORSE[c] || '').join(' ')));

// ---------------------------------------------------------- matemática
const math2 = (ejemplo, fn, simbolo) => async ({ input, reply }) => {
  const [a, b] = nums(input);
  if (a === undefined || b === undefined) throw new Error(`Ejemplo: *${p}${ejemplo}*`);
  await reply({ text: `🧮 ${a} ${simbolo} ${b} = *${fn(a, b)}*` });
};
cmd('suma', math2('suma 2 3', (a, b) => a + b, '+'));
cmd('raiz', numCmd('raiz 144', (n) => (n < 0 ? '⚠️ No hay raíz real de un número negativo.' : `√${n} = *${Math.sqrt(n)}*`)));
cmd('promedio', async ({ input, reply }) => {
  const list = nums(input);
  if (!list.length) throw new Error(`Ejemplo: *${p}promedio* 4 8 15`);
  await reply({ text: `📊 Promedio de ${list.join(', ')} = *${list.reduce((a, b) => a + b, 0) / list.length}*` });
});
cmd('factorial', numCmd('factorial 5', (n) => {
  if (!Number.isInteger(n) || n < 0 || n > 170) return '⚠️ Usa un entero entre 0 y 170.';
  let r = 1; for (let i = 2; i <= n; i++) r *= i;
  return `${n}! = *${r}*`;
}));
cmd('primo', numCmd('primo 17', (n) => {
  if (!Number.isInteger(n)) return '⚠️ Usa un número entero.';
  if (n > 1e12) return '⚠️ Número demasiado grande para comprobar.';
  if (n < 2) return `${n} no es primo.`;
  for (let i = 2; i * i <= n; i++) if (n % i === 0) return `${n} no es primo (divisible por ${i}).`;
  return `✅ ${n} es primo.`;
}));
cmd('fibonacci', numCmd('fibonacci 10', (n) => {
  const count = Math.min(30, Math.max(1, Math.floor(n)));
  const seq = [0, 1];
  while (seq.length < count) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
  return `🌀 ${seq.slice(0, count).join(', ')}`;
}));
cmd('random', async ({ input, reply }) => {
  const [a, b] = nums(input);
  let min = a === undefined ? 1 : a;
  let max = b === undefined ? 100 : b;
  if (min > max) [min, max] = [max, min];
  await reply({ text: `🎲 Número entre ${min} y ${max}: *${Math.floor(Math.random() * (max - min + 1)) + min}*` });
});
cmd('d20', async ({ reply }) => reply({ text: `🎲 Dado de 20: *${1 + Math.floor(Math.random() * 20)}*` }));
cmd('calcular', textCmd('calcular 2+3*4', (t) => {
  if (t.length > 100) return '⚠️ Cuenta demasiado larga.';
  if (!/^[\d+\-*/().\s%]+$/.test(t)) return '⚠️ Solo números y + − * / ( ) %';
  try {
    const r = Function(`"use strict"; return (${t})`)();
    if (!Number.isFinite(r)) return '⚠️ Ese resultado no es un número válido.';
    return `🧮 ${t} = *${r}*`;
  }
  catch { return '⚠️ Esa cuenta no se pudo resolver.'; }
}));

// --------------------------------------------------------- conversiones
cmd('kmamillas', numCmd('kmamillas 10', (n) => `🛣️ ${n} km = *${(n * 0.621371).toFixed(2)} millas*`));
cmd('celsius', numCmd('celsius 25', (n) => `🌡️ ${n}°C = *${(n * 9 / 5 + 32).toFixed(1)}°F*`));
cmd('kgalibras', numCmd('kgalibras 70', (n) => `⚖️ ${n} kg = *${(n * 2.20462).toFixed(2)} lb*`));
cmd('segundos', numCmd('segundos 3661', (n) => `⏱️ ${n}s = *${Math.floor(n / 3600)}h ${Math.floor(n % 3600 / 60)}m ${Math.floor(n % 60)}s*`));

// -------------------------------------------------------------- juegos
cmd('ppt', async ({ input, reply }) => {
  const opciones = ['piedra', 'papel', 'tijera'];
  const mia = pick(opciones);
  const tuya = input.toLowerCase().trim();
  if (!opciones.includes(tuya)) throw new Error(`Ejemplo: *${p}ppt* piedra`);
  const gana = { piedra: 'tijera', papel: 'piedra', tijera: 'papel' };
  const resultado = tuya === mia ? '🤝 Empate' : gana[tuya] === mia ? '🏆 ¡Ganaste!' : '💀 Gana Cocardo Bot';
  await reply({ text: `✊ Tú: *${tuya}* · 🤖 Yo: *${mia}*\n${resultado}` });
});
cmd('adivina', async ({ input, reply }) => {
  const n = num(input);
  const secreto = 1 + Math.floor(Math.random() * 10);
  if (n === null) throw new Error(`Ejemplo: *${p}adivina* 7 (del 1 al 10)`);
  await reply({ text: n === secreto ? `🎉 ¡Acertaste! Era el *${secreto}*.` : `❌ Era el *${secreto}*. ¡Otra vez!` });
});
cmd('slot', async ({ reply }) => {
  const simbolos = ['🌴', '🍨', '🍒', '⭐', '💎', '🔔'];
  const tirada = [pick(simbolos), pick(simbolos), pick(simbolos)];
  const premio = tirada[0] === tirada[1] && tirada[1] === tirada[2] ? '🏆 ¡JACKPOT!' : new Set(tirada).size === 2 ? '🎉 ¡Dos iguales!' : '😢 Sin premio';
  await reply({ text: `🎰 ${tirada.join(' | ')}\n${premio}` });
});
cmd('triviaextra', say([
  '🧠 Trivia: ¿Cuál es el planeta más grande? ||Júpiter||',
  '🧠 Trivia: ¿Cuántos lados tiene un hexágono? ||6||',
  '🧠 Trivia: ¿Quién escribió Don Quijote? ||Miguel de Cervantes||',
]));
cmd('energia', async ({ reply }) => {
  const pct = Math.floor(Math.random() * 101);
  const barra = '█'.repeat(Math.round(pct / 10)) + '░'.repeat(10 - Math.round(pct / 10));
  await reply({ text: `🌴 Energía de Cocardo actual: *${pct}%* ${barra}` });
});
cmd('dominio', say(['🌴 *Modo Cocardo activado* — gafas puestas, descargas listas.', '🕶️ *Cocardo en modo épico*: serio, de perfil, mirando al frente.']));

// --------------------------------------------------------------- anime
cmd('yuta', say(['🌴 Soy Cocardo, el bot de Jonathan|Owner. No soy Yuta: palmera, gafas de sol y descargas rápidas. Escribí *' + p + 'menu*.']));
cmd('gojo', say(['🕶️ Satoru Gojo: el más fuerte, Seis Ojos e Infinito.', '♾️ «No te preocupes, soy el más fuerte.» — Gojo']));
cmd('sukuna', say(['👑 Ryomen Sukuna: el Rey de las Maldiciones.', '🔥 «Conoce tu lugar, tonto.» — Sukuna']));
cmd('rika', say(['👻 Rika Orimoto es un personaje de anime. Yo soy Cocardo 🌴, el bot de Jonathan.']));
cmd('quienhoy', say(['🎭 Hoy eres: *Cocardo* 🌴', '🎭 Hoy eres: *Satoru Gojo* 🕶️', '🎭 Hoy eres: *Megumi Fushiguro* 🐺', '🎭 Hoy eres: *Nobara Kugisaki* 🔨']));

// ------------------------------------------------------------ utilidades
cmd('hora', async ({ reply }) => reply({ text: `🕐 Hora: *${new Date().toLocaleTimeString('es-AR', { timeZone: 'America/Buenos_Aires' })}* (Argentina)` }));
cmd('qr2', async ({ input, reply }) => {
  const text = needText(input, 'qr https://ejemplo.com');
  const url = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&color=1a0512&bgcolor=ffe4f1&data=${encodeURIComponent(text)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error('No se pudo generar el QR.');
  await reply({ image: Buffer.from(await res.arrayBuffer()), caption: `🔳 QR de: ${text}` });
});
cmd('clima', async ({ input, reply }) => {
  const ciudad = needText(input, 'clima Córdoba');
  const texto = await conCache(`clima:${ciudad.toLowerCase()}`, 10 * 60_000, async () => {
    const res = await fetch(`https://wttr.in/${encodeURIComponent(ciudad)}?format=%C+%t+%h+%w&lang=es`, {
      headers: { 'user-agent': 'curl' }, signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) throw new Error('No se pudo obtener el clima.');
    return (await res.text()).trim();
  });
  await reply({ text: `🌤️ *${ciudad}*: ${texto}` });
});
cmd('wiki', async ({ input, reply }) => {
  const tema = needText(input, 'wiki Cocardo');
  // Primero buscar el título exacto, después el resumen.
  const search = await fetch(
    `https://es.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(tema)}&format=json&srlimit=1`,
    { headers: { 'user-agent': 'CocardoBot/1.0' }, signal: AbortSignal.timeout(15_000) },
  ).then((r) => r.json()).catch(() => null);
  const titulo = search?.query?.search?.[0]?.title || tema;
  const res = await fetch(`https://es.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titulo)}`, {
    headers: { 'user-agent': 'CocardoBot/1.0' },
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error('No encontré eso en Wikipedia.');
  const data = await res.json().catch(() => null);
  if (!data?.title) throw new Error('No encontré eso en Wikipedia.');
  const texto = `📚 *${data.title}*\n${(data.extract || '').slice(0, 700)}\n🔗 ${data.content_urls?.desktop?.page || ''}`;
  if (data.thumbnail?.source) {
    await reply({ image: { url: data.thumbnail.source }, caption: texto });
  } else {
    await reply({ text: texto });
  }
});
cmd('acortar2', async ({ input, reply }) => {
  const url = needText(input, 'acortar https://ejemplo.com/muy/largo');
  const res = await fetch(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(15_000),
  });
  const short = (await res.text()).trim();
  if (!res.ok || !short.startsWith('http')) throw new Error('No se pudo acortar ese enlace.');
  await reply({ text: `🔗 ${short}` });
});
cmd('traducir2', async ({ input, reply }) => {
  const text = needText(input, 'traducir hello world');
  const res = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|es`, {
    signal: AbortSignal.timeout(15_000),
  });
  const data = await res.json().catch(() => null);
  const translated = data?.responseData?.translatedText;
  if (!translated) throw new Error('No se pudo traducir.');
  await reply({ text: `🌐 ${translated}` });
});
cmd('ip', async ({ reply }) => {
  const res = await fetch('https://api.ipify.org?format=json', { signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const data = res?.ok ? await res.json().catch(() => null) : null;
  if (!data?.ip) throw new Error('No pude consultar la IP ahora, prueba de nuevo.');
  await reply({ text: `🌐 IP del servidor: *${data.ip}*` });
});

// -------------------------------------------------------- efectos media
const mediaEffect = (kind, ext, args, send) => async (ctx) => {
  const media = await ctx.downloadQuotedMedia(ctx.sock, ctx.message);
  if (!media || media.kind !== kind) {
    throw new Error(`Cita ${kind === 'image' ? 'una imagen' : 'un video/audio'} y vuelve a intentarlo.`);
  }
  const out = await ctx.ffmpegFromBuffer(media.buffer, ext, args);
  if (!out.length) throw new Error('No se pudo procesar ese archivo.');
  await send(ctx.reply, out);
};
cmd('gris', mediaEffect('image', 'jpg',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vf', 'format=gray', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
  (reply, out) => reply({ image: out, caption: '🖤 Blanco y negro' })));
cmd('sepia', mediaEffect('image', 'jpg',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vf', 'colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
  (reply, out) => reply({ image: out, caption: '🤎 Sepia' })));
cmd('invertir', mediaEffect('image', 'jpg',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vf', 'negate', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
  (reply, out) => reply({ image: out, caption: '🙃 Invertida' })));
cmd('rotar', mediaEffect('image', 'jpg',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vf', 'transpose=1', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
  (reply, out) => reply({ image: out, caption: '🔄 Rotada 90°' })));
cmd('espejo', mediaEffect('image', 'jpg',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vf', 'hflip', '-f', 'image2pipe', '-vcodec', 'png', 'pipe:1'],
  (reply, out) => reply({ image: out, caption: '🪞 Espejo' })));
cmd('bass', mediaEffect('video', 'mp4',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vn', '-af', 'bass=g=18', '-codec:a', 'libmp3lame', '-b:a', '160k', '-f', 'mp3', 'pipe:1'],
  (reply, out) => reply({ audio: out, mimetype: 'audio/mpeg', fileName: 'bass.mp3' })));
cmd('lento', mediaEffect('video', 'mp4',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vn', '-af', 'atempo=0.7', '-codec:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1'],
  (reply, out) => reply({ audio: out, mimetype: 'audio/mpeg', fileName: 'lento.mp3' })));
cmd('rapido', mediaEffect('video', 'mp4',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vn', '-af', 'atempo=1.5', '-codec:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1'],
  (reply, out) => reply({ audio: out, mimetype: 'audio/mpeg', fileName: 'rapido.mp3' })));
cmd('reversa', mediaEffect('video', 'mp4',
  (input) => ['-hide_banner', '-loglevel', 'error', '-i', input, '-vn', '-af', 'areverse', '-codec:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1'],
  (reply, out) => reply({ audio: out, mimetype: 'audio/mpeg', fileName: 'reversa.mp3' })));

// ---------------------------------------------------------------- grupo
cmd('admins', async ({ sock, jid, isGroup, reply }) => {
  if (!isGroup) throw new Error('Este comando es solo para grupos.');
  const metadata = await sock.groupMetadata(jid);
  const admins = metadata.participants.filter((x) => x.admin);
  await reply({
    text: `👑 *Admins del grupo* (${admins.length}):\n${admins.map((a) => `@${a.id.split('@')[0]}`).join('\n')}`,
    mentions: admins.map((a) => a.id),
  });
});
cmd('infogrupo', async ({ sock, jid, isGroup, reply }) => {
  if (!isGroup) throw new Error('Este comando es solo para grupos.');
  const metadata = await sock.groupMetadata(jid);
  await reply({ text: `👥 *${metadata.subject}*\n🧑 Miembros: ${metadata.participants.length}\n📝 ${metadata.desc || 'Sin descripción'}` });
});
cmd('linkgrupo', async ({ sock, jid, isGroup, reply }) => {
  if (!isGroup) throw new Error('Este comando es solo para grupos.');
  const code = await sock.groupInviteCode(jid);
  await reply({ text: `🔗 https://chat.whatsapp.com/${code}` });
});
cmd('miembros', async ({ sock, jid, isGroup, reply }) => {
  if (!isGroup) throw new Error('Este comando es solo para grupos.');
  const metadata = await sock.groupMetadata(jid);
  await reply({ text: `👥 Este grupo tiene *${metadata.participants.length}* miembros.` });
});

// ------------------------------------------- descargas extra (aliases)
cmd(['soundcloud', 'reddit', 'twitch', 'threads', 'spotify'], async (ctx) => {
  throw new Error(`Usa *${p}dl* con el enlace y lo descargo en stream.`);
});
