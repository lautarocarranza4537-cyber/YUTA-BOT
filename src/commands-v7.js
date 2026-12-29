// Cocardo Bot v7: IA pesada vía APIs externas gratuitas (nada corre local
// salvo el beat de respaldo). Verificado 2026-12-29 con curl:
// - imagina: image.pollinations.ai -> 200 image/jpeg sin key.
// - voz: translate.google.com/translate_tts -> 200 audio/mpeg sin key.
// - sinfondo: bgninja.com/api/remove -> 200 image/png sin key (10/día/IP).
// - musicaia: gen.pollinations.ai/audio exige API key (401 sin key);
//   si hay POLLINATIONS_API_KEY la usa, si no genera un beat local con
//   ffmpeg y lo dice claro.
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const need = (input, ej) => { if (!input) throw new Error(`Ejemplo: *${p}${ej}*`); return input; };

export const V7_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V7_COMMANDS[n] = fn; };

async function bajar(url, { timeout = 60_000, headers = {}, method, body } = {}) {
  const r = await fetch(url, {
    method, body,
    signal: AbortSignal.timeout(timeout),
    headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120 Safari/537.36', ...headers },
  });
  return r;
}

// 1) Imagen IA
cmd(['imagina', 'imagine', 'iaimagen'], async ({ input, reply }) => {
  const prompt = need(input, 'imagina un gato anime con energía rosa');
  await reply({ text: '🎨 Imaginando tu imagen…' });
  const seed = Math.floor(Math.random() * 1_000_000);
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=1024&height=1024&nologo=true&seed=${seed}`;
  const r = await bajar(url, { timeout: 120_000 }).catch(() => null);
  const tipo = r?.headers.get('content-type') || '';
  if (!r?.ok || !tipo.startsWith('image/')) {
    throw new Error('La IA de imágenes no respondió. Prueba de nuevo en un minuto.');
  }
  const img = Buffer.from(await r.arrayBuffer());
  if (img.length < 1000 || img.length > 15 * 1024 * 1024) throw new Error('La IA devolvió una imagen inválida, prueba otro prompt.');
  await reply({ image: img, caption: `🎨 *${prompt.slice(0, 120)}*\n🤖 ${config.botName}` });
});

// 2) Nota de voz TTS (Google Translate TTS, trozos de ~180 caracteres)
cmd(['voz', 'tts', 'habla'], async ({ input, reply, ffmpegFromBuffer }) => {
  const texto = need(input, 'voz hola, soy Cocardo').slice(0, 600);
  const trozos = texto.match(/[^.!?\n]{1,180}[.!?]?/g)?.map((t) => t.trim()).filter(Boolean) || [texto];
  const partes = [];
  for (const trozo of trozos.slice(0, 4)) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=es&q=${encodeURIComponent(trozo)}`;
    const r = await bajar(url, { timeout: 30_000 }).catch(() => null);
    if (!r?.ok) throw new Error('La voz IA no respondió. Prueba de nuevo.');
    partes.push(Buffer.from(await r.arrayBuffer()));
  }
  const mp3 = Buffer.concat(partes);
  // WhatsApp nota de voz = Ogg/Opus real.
  const ogg = await ffmpegFromBuffer(mp3, 'mp3', (input) => [
    '-hide_banner', '-loglevel', 'error', '-i', input,
    '-ac', '1', '-ar', '48000', '-codec:a', 'libopus', '-b:a', '64k',
    '-compression_level', '0', '-f', 'ogg', 'pipe:1',
  ]).catch(() => null);
  if (ogg?.length) {
    await reply({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true });
  } else {
    await reply({ audio: mp3, mimetype: 'audio/mpeg', fileName: 'voz.mp3' });
  }
});

// 5) Quitar fondo citando imagen (BGNinja, gratis sin key, 10/día por IP)
cmd(['sinfondo', 'removebg', 'quitarfondo'], async ({ reply, sock, message, downloadQuotedMedia }) => {
  const media = await downloadQuotedMedia(sock, message);
  if (!media || media.kind !== 'image') {
    throw new Error(`Cita una imagen y escribe *${p}sinfondo* para quitarle el fondo.`);
  }
  await reply({ text: '✂️ Quitando el fondo…' });
  const form = new FormData();
  form.append('file', new Blob([media.buffer], { type: 'image/jpeg' }), 'foto.jpg');
  const r = await bajar('https://bgninja.com/api/remove', {
    method: 'POST', body: form, timeout: 120_000,
  }).catch(() => null);
  const tipo = r?.headers.get('content-type') || '';
  if (!r?.ok || !tipo.startsWith('image/')) {
    throw new Error('No pude quitar el fondo (límite gratis de 10/día o servicio caído). Prueba mañana o con otra foto.');
  }
  const png = Buffer.from(await r.arrayBuffer());
  if (png.length < 100) throw new Error('No pude quitar el fondo de esa imagen.');
  // Documento para conservar la transparencia (como imagen WhatsApp la aplana).
  await reply({
    document: png, mimetype: 'image/png', fileName: 'sin-fondo.png',
    caption: `✂️ Sin fondo · 🤖 ${config.botName}`,
  });
});

// 9) Música IA: Pollinations con key si existe; si no, beat local honesto.
cmd(['musicaia', 'musicai', 'cancionia'], async ({ input, reply, ffmpegFromBuffer }) => {
  const prompt = need(input, 'musicaia lofi tranquilo para estudiar');
  await reply({ text: '🎼 Generando tu música…' });
  if (process.env.POLLINATIONS_API_KEY) {
    const url = `https://gen.pollinations.ai/audio/${encodeURIComponent(prompt)}?model=elevenmusic`;
    const r = await bajar(url, {
      timeout: 180_000,
      headers: { authorization: `Bearer ${process.env.POLLINATIONS_API_KEY}` },
    }).catch(() => null);
    const tipo = r?.headers.get('content-type') || '';
    if (r?.ok && tipo.startsWith('audio/')) {
      const audio = Buffer.from(await r.arrayBuffer());
      await reply({
        audio, mimetype: tipo.split(';')[0], fileName: 'musica-ia.mp3',
        caption: `🎼 *${prompt.slice(0, 100)}*`,
      });
      return;
    }
  }
  // Respaldo local: progresión de acordes + ritmo con ffmpeg, semilla
  // derivada del prompt. No es IA de verdad y se dice claro.
  let semilla = 0;
  for (const c of prompt) semilla = (semilla * 31 + c.charCodeAt(0)) >>> 0;
  const escalas = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
  const base = escalas[semilla % escalas.length];
  const tonos = [...base, base[0] * 2, base[1], base[2], base[0]];
  const fuentes = tonos.map((f, i) =>
    `sine=frequency=${f.toFixed(2)}:duration=2,adelay=${i * 2000}|${i * 2000},volume=0.25[a${i}]`).join(';');
  const mezcla = tonos.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${tonos.length}:duration=longest,afade=t=out:st=14:d=2`;
  const mp3 = await ffmpegFromBuffer(Buffer.alloc(0), 'mp3', () => [
    '-hide_banner', '-loglevel', 'error',
    '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
    '-filter_complex', `${fuentes};${mezcla}`,
    '-t', '16', '-codec:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', 'pipe:1',
  ]).catch(() => null);
  if (!mp3?.length) throw new Error('No pude generar la música. Prueba de nuevo.');
  await reply({
    audio: mp3, mimetype: 'audio/mpeg', fileName: 'beat-cocardo.mp3',
    caption: `🎼 Beat generado para: *${prompt.slice(0, 100)}*\n⚠️ La música IA de verdad pide clave gratuita de Pollinations; sin ella te dejo este beat local.`,
  });
});
