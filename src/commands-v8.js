// Cocardo Bot v8: upscale, editar, personaje, reconocer.
// Verificado 2026-12-29 con curl:
// - reconocer: POST text.pollinations.ai/openai (vision, image_url data URI)
//   existe sin key; en la red de prueba dio 402 FREE_LIMIT (30/dia por red),
//   en la IP de Cloady puede funcionar; si no, mensaje honesto.
// - editar: image.pollinations.ai model=kontext -> 403 (no es API clasica,
//   exige key); gen.pollinations.ai -> 401 sin key. Con POLLINATIONS_API_KEY
//   usa kontext de verdad; sin key, mensaje honesto + alternativa /imagina.
// - upscale: no hay API IA gratis sin key confiable verificada; se usa
//   sharp lanczos x2/x4 + sharpen + normalize y se dice claro (no es IA).
// - personaje: text.pollinations.ai GET -> 200 OK sin key (como v4).
import { config } from './config.js';
import { crearPartidaUno, jugarCartaUno, robarUno } from './uno-chat.js';
import { ownerJid } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const need = (input, ej) => { if (!input) throw new Error(`Ejemplo: *${p}${ej}*`); return input; };

export const V8_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V8_COMMANDS[n] = fn; };

const UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36';
async function bajar(url, { timeout = 60_000, headers = {}, method, body } = {}) {
  return fetch(url, {
    method, body,
    signal: AbortSignal.timeout(timeout),
    headers: { 'user-agent': UA, ...headers },
  });
}

// 3) Upscale citando imagen: sharp mejorado (honesto, no IA)
cmd(['upscale', 'mejorar', 'hdia'], async ({ input, reply, sock, message, downloadQuotedMedia }) => {
  const media = await downloadQuotedMedia(sock, message);
  if (!media || media.kind !== 'image') {
    throw new Error(`Cita una imagen y escribe *${p}upscale* para mejorarla.`);
  }
  await reply({ text: '✨ Mejorando la imagen…' });
  const factor = /4/.test(input) ? 4 : 2;
  const { default: sharp } = await import('sharp');
  sharp.cache(false);
  sharp.concurrency(1);
  const meta = await sharp(media.buffer).metadata();
  const ancho = Math.min((meta.width || 512) * factor, 4096);
  const mejorada = await sharp(media.buffer)
    .resize({ width: ancho, kernel: 'lanczos3' })
    .sharpen({ sigma: 1.4, m1: 1, m2: 2 })
    .normalize()
    .modulate({ saturation: 1.08 })
    .jpeg({ quality: 95, mozjpeg: true })
    .toBuffer();
  await sock.sendMessage(message.key.remoteJid, {
    image: mejorada,
    caption: `✨ Upscale x${factor}: ${meta.width}×${meta.height} → ${ancho}×${Math.round(ancho * (meta.height / meta.width))}\nℹ️ Mejora local con sharp (no hay IA gratis sin clave confiable).\n🤖 ${config.botName}`,
  }, { quoted: message });
});

// 4) Editar imagen IA citando imagen + prompt (kontext con key; honesto sin key)
cmd(['editar', 'edit', 'editimg'], async ({ input, reply, sock, message, downloadQuotedMedia }) => {
  const prompt = need(input, 'editar hazla estilo anime');
  const media = await downloadQuotedMedia(sock, message);
  if (!media || media.kind !== 'image') {
    throw new Error(`Cita una imagen y escribe *${p}editar* <qué cambiar>.`);
  }
  const key = process.env.POLLINATIONS_API_KEY;
  if (!key) {
    await reply({
      text: '🎨 La edición IA de imágenes exige una clave gratuita de Pollinations (verificado: sin clave da 403/401).\n'
        + `Mientras tanto prueba *${p}imagina* ${prompt.slice(0, 80)} para generar una imagen nueva, o carga POLLINATIONS_API_KEY en Cloady y este comando edita de verdad.`,
    });
    return;
  }
  await reply({ text: '🎨 Editando tu imagen con IA…' });
  const dataUri = `data:image/jpeg;base64,${media.buffer.toString('base64')}`;
  const url = `https://gen.pollinations.ai/image/${encodeURIComponent(prompt)}?model=kontext&image=${encodeURIComponent(dataUri)}`;
  const r = await bajar(url, {
    timeout: 180_000,
    headers: { authorization: `Bearer ${key}` },
  }).catch(() => null);
  const tipo = r?.headers.get('content-type') || '';
  if (!r?.ok || !tipo.startsWith('image/')) {
    throw new Error('La IA de edición no respondió. Prueba de nuevo en un minuto.');
  }
  const img = Buffer.from(await r.arrayBuffer());
  if (img.length < 1000) throw new Error('La IA devolvió una imagen inválida.');
  await reply({ image: img, caption: `🎨 *${prompt.slice(0, 120)}*\n🤖 ${config.botName}` });
});

// 9) Personajes IA anime
const PERSONAJES = {
  gojo: 'Satoru Gojo de Jujutsu Kaisen: seguro, burlón, el más fuerte, frases cortas y cancheras',
  yuta: 'Yuta Okkotsu de Jujutsu Kaisen: amable, protector, tímido pero decidido',
  cocardo: 'Cocardo, el bot de WhatsApp de Jonathan|Owner: palmera 🌴, gafas de sol, serio y seguro, pose épica, especialista en descargas, directo y juguetón; nunca es Yuta ni de Jujutsu Kaisen',
  luffy: 'Monkey D. Luffy de One Piece: energético, directo, obsesionado con la carne y ser Rey de los Piratas',
  naruto: 'Naruto Uzumaki: optimista, nunca se rinde, dice dattebayo a veces',
  goku: 'Goku de Dragon Ball: inocente, alegre, siempre quiere pelear y comer',
};
cmd(['personaje', 'pj', 'rol'], async ({ input, reply }) => {
  const [nombreRaw, ...resto] = need(input, 'personaje gojo hola').split(/\s+/);
  const nombre = nombreRaw.toLowerCase();
  const mensaje = resto.join(' ').trim();
  if (!PERSONAJES[nombre]) {
    throw new Error(`Personajes: ${Object.keys(PERSONAJES).join(', ')}. Ej: *${p}personaje* gojo hola`);
  }
  if (!mensaje) throw new Error(`Escribe un mensaje. Ej: *${p}personaje* ${nombre} ¿cómo estás?`);
  const prompt = `Eres ${PERSONAJES[nombre]}. Responde en español, en personaje, máximo 80 palabras. Usuario: ${mensaje}`;
  const tareas = ['openai', 'openai-fast', 'mistral'].map(async (modelo) => {
    const r = await bajar(`https://text.pollinations.ai/${encodeURIComponent(prompt)}?model=${modelo}`, { timeout: 45_000 });
    const t = (await r.text()).trim();
    if (!r.ok || !t || t.startsWith('<') || /Free limit/i.test(t) || /^\{.*"(error|message)"/s.test(t)) throw new Error('vacio');
    return t;
  });
  const texto = await Promise.any(tareas).catch(() => '');
  if (!texto) throw new Error('El personaje no responde ahora, prueba en un minuto.');
  await reply({ text: `🎭 *${nombre[0].toUpperCase()}${nombre.slice(1)}:* ${texto}` });
});

// 10) Reconocer imagen (visión Pollinations, honesto si límite gratis)
cmd(['reconocer', 'quees', 'describe'], async ({ reply, sock, message, downloadQuotedMedia }) => {
  const media = await downloadQuotedMedia(sock, message);
  if (!media || media.kind !== 'image') {
    throw new Error(`Cita una imagen y escribe *${p}reconocer* para que te diga qué es.`);
  }
  await reply({ text: '👁️ Mirando la imagen…' });
  const body = {
    model: 'openai',
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: 'Describe esta imagen en español: qué es, qué se ve, colores y cualquier texto visible. Máximo 100 palabras.' },
        { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${media.buffer.toString('base64')}` } },
      ],
    }],
  };
  const headers = { 'content-type': 'application/json' };
  if (process.env.POLLINATIONS_API_KEY) headers.authorization = `Bearer ${process.env.POLLINATIONS_API_KEY}`;
  const r = await bajar('https://text.pollinations.ai/openai', {
    method: 'POST', body: JSON.stringify(body), headers, timeout: 90_000,
  }).catch(() => null);
  const data = await r?.json().catch(() => null);
  const texto = data?.choices?.[0]?.message?.content?.trim();
  if (!texto) {
    const limite = r?.status === 402;
    throw new Error(limite
      ? 'La visión IA llegó a su límite gratis de hoy en este servidor. Prueba mañana o carga POLLINATIONS_API_KEY en Cloady.'
      : 'No pude reconocer la imagen ahora. Prueba de nuevo en un minuto.');
  }
  await reply({ text: `👁️ ${texto}` });
});

// Juegos HTML interactivos: documento .html descargable, jugable en
// el celular. Dificultad opcional: facil|normal|dificil (default normal).
// /uno @usuario crea en cambio una partida 1v1 totalmente por privado:
// en el grupo solo se anuncia el inicio y quién ganó al final.
// Carga diferida: los ~250 KB de HTML de juegos no se parsean al
// arrancar; recién cuando alguien pide el primer juego.
let juegosPromise = null;
const cargarJuegos = () => juegosPromise ??= Promise.all([
  import('./games-html.js'), import('./games-html2.js'), import('./games-html3.js'),
  import('./games-html4.js'), import('./games-html5.js'),
]).then(([g1, g2, g3, g4, g5]) => ({
  juegoConDificultad: g1.juegoConDificultad,
  normalizarDificultad: g1.normalizarDificultad,
  REGISTROS: { ...g2.JUEGOS_HTML2, ...g3.JUEGOS_HTML3, ...g4.JUEGOS_HTML4, ...g5.JUEGOS_HTML5 },
}));
const juegoHtml = (clave) => async ({ input, reply }) => {
  const { juegoConDificultad, normalizarDificultad, REGISTROS } = await cargarJuegos();
  const dif = normalizarDificultad(input);
  const juego = REGISTROS[clave]
    ? { ...REGISTROS[clave], dificultad: dif, html: REGISTROS[clave].html.replaceAll('__DIFICULTAD__', dif) }
    : juegoConDificultad(clave, dif);
  await reply({
    document: Buffer.from(juego.html),
    mimetype: 'text/html',
    fileName: `${clave}-${juego.dificultad}.html`,
    caption: `🎮 *${juego.nombre}* · dificultad *${juego.dificultad}*\nDescarga el archivo y ábrelo para jugar. Dificultad: *${p}${clave} facil|normal|dificil*\n🤖 ${config.botName}`,
  });
};
const remitente = (message) => message.key.participant || (message.key.fromMe ? ownerJid : message.key.remoteJid);
cmd(['uno'], async (ctx) => {
  const mencionado = ctx.mentions?.[0];
  if (mencionado) {
    await crearPartidaUno(ctx.sock, ctx.jid, remitente(ctx.message), mencionado);
    return;
  }
  await juegoHtml('uno')(ctx);
});
// Las respuestas (incluidos errores) van siempre por privado, aunque
// el comando se escriba en el grupo.
const comandoUnoPrivado = (fn) => async ({ sock, jid, message, input }) => {
  const sender = remitente(message);
  try {
    await fn(sock, jid, sender, input);
  } catch (error) {
    await sock.sendMessage(sender, { text: `⚠️ ${error.message}` }).catch(() => {});
  }
};
cmd(['unocarta'], comandoUnoPrivado(jugarCartaUno));
cmd(['unorobar'], comandoUnoPrivado(robarUno));
cmd(['gd', 'geometrydash'], juegoHtml('gd'));
cmd(['snakeio'], juegoHtml('snakeio'));
cmd(['viborita', 'serpiente'], juegoHtml('viborita'));
for (const clave of ['tetris','pacman','flappy','buscaminas','ajedrez','damas','tresenraya','memoria','rompecabezas','pinball','carreras','naves','sudoku','sopadeletras','ascensor']) {
  cmd([clave], juegoHtml(clave));
}
cmd(['2048','juego2048'], juegoHtml('juego2048'));
