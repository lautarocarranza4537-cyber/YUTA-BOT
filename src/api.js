// API de descargas en streaming, pensada para Render.
//
//   GET /health                          -> estado (lo usa Render)
//   GET /api/status                      -> estado del bot y descargas activas
//   GET /api/info?url=<enlace>           -> título, duración, tamaño aprox.
//   GET /api/search?q=<texto>            -> búsqueda en YouTube
//   GET /api/stream?url=<enlace>&type=video|audio
//                                        -> el archivo, en stream directo
//   GET /api/stream?url=<mediafire>&type=file
//
// Si API_KEY está definida, /api/* pide el header `x-api-key` (o ?key=).
// El bot de WhatsApp consume esta misma API por localhost, así que lo que
// llega al chat también viaja en streaming, sin tocar el disco.

import express from 'express';
import { timingSafeEqual } from 'node:crypto';
import { config } from './config.js';
import { Readable } from 'node:stream';
import {
  getInfo, searchYouTube, openStream, openMediaFireStream,
  getActiveStreams, safeFilename, YOUTUBE_CLIENT_SETS,
  openYouTubeAudioFast, openTikTokFast, MAX_AUDIO_BYTES,
} from './downloader.js';
import { Transform } from 'node:stream';
import { openProviderStream, openEsdeathStream, openAlyacoreStream } from './providers.js';

export function createApi({ getWhatsAppState = () => 'desconocido' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/', (_req, res) => {
    res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>${config.botName}</title></head>
<body style="font-family:system-ui;background:#1a0512;color:#ffe4f1;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="text-align:center;padding:24px"><h1 style="margin:0 0 4px">🌸⚔️ ${config.botName}</h1><p style="opacity:.8;margin:0 0 16px">Vinculación por número</p>
<p>Bot de WhatsApp activo. Escribe <b>${config.prefix}menu</b> desde el número vinculado.</p>
</main></body></html>`);
  });

  app.get('/vincular', (_req, res) => {
    res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Vincular ${config.botName}</title></head>
<body style="font-family:system-ui;background:#1a0512;color:#ffe4f1;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="text-align:center;padding:24px;width:min(92vw,380px)">
<h1>🌸⚔️ ${config.botName}</h1>
<p>Escribe tu número sin el + y toca el botón.</p>
<input id="num" inputmode="numeric" placeholder="5491100000000"
 style="width:100%;padding:14px;font-size:18px;border-radius:12px;border:0;text-align:center;box-sizing:border-box">
<button id="btn" style="width:100%;margin-top:12px;padding:14px;font-size:18px;border-radius:12px;border:0;background:#ff5fa2;color:#fff;font-weight:700">🔑 Dame el código</button>
<p id="out" style="font-size:30px;font-weight:800;letter-spacing:2px;min-height:40px"></p>
<p id="msg"></p></main>
<script>
btn.onclick=async()=>{btn.disabled=true;msg.textContent='Pidiendo código…';out.textContent='';
try{const r=await fetch('/api/vincular',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({phone:num.value})});
const d=await r.json();if(d.ok){out.textContent=d.code;let t=60;const iv=setInterval(()=>{t--;msg.textContent='Mételo en WhatsApp → Dispositivos vinculados → Vincular con número de teléfono. Podés generar otro código en '+t+'s.';if(t<=0){clearInterval(iv);msg.textContent='Ya podés generar otro código.'}},1000)}
else{let t=15;msg.textContent='Generando… esperá '+t+'s';const iv=setInterval(()=>{t--;if(t>0)msg.textContent='Generando… esperá '+t+'s';else{clearInterval(iv);btn.click()}},1000)}}catch(e){msg.textContent='Sin conexión con el bot.'}
btn.disabled=false};
</script></body></html>`);
  });

  app.post('/api/vincular', async (req, res) => {
    try {
      const { code } = await globalThis.__yutaPairing(req.body?.phone);
      const formatted = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
      res.json({ ok: true, code: formatted });
    } catch (error) {
      res.status(400).json({ ok: false, error: error.message });
    }
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, bot: config.botName, whatsapp: getWhatsAppState() });
  });

  // API_KEY opcional por env: si no está, la API queda abierta (como hoy).
  // Para activarla: Render → Environment → API_KEY=<clave larga>.
  // El bot interno ya manda el header solo, no se rompe nada.
  app.use('/api', (req, res, next) => {
    if (!config.apiKey) return next();
    const provided = String(req.get('x-api-key') || req.query.key || '');
    const a = Buffer.from(provided);
    const b = Buffer.from(config.apiKey);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return res.status(401).json({ ok: false, error: 'API key inválida o ausente. Envía el header x-api-key.' });
    }
    return next();
  });
  // Límites de entrada: nada de URLs/textos gigantes.
  app.use('/api', (req, res, next) => {
    for (const valor of Object.values(req.query)) {
      if (typeof valor === 'string' && valor.length > 2048) {
        return res.status(414).json({ ok: false, error: 'Parámetro demasiado largo (máx. 2048 caracteres).' });
      }
    }
    return next();
  });

  app.get('/api/status', (_req, res) => {
    res.json({
      ok: true,
      bot: config.botName,
      prefix: config.prefix,
      whatsapp: getWhatsAppState(),
      activeStreams: getActiveStreams(),
      uptimeSec: Math.round(process.uptime()),
    });
  });

  app.get('/api/info', async (req, res) => {
    try {
      const info = await getInfo(String(req.query.url || ''));
      res.json({ ok: true, ...info });
    } catch (error) {
      res.status(400).json({ ok: false, error: error.message });
    }
  });

  app.get('/api/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) return res.status(400).json({ ok: false, error: 'Falta el parámetro q.' });
      const results = await searchYouTube(q, 10);
      return res.json({ ok: true, results });
    } catch (error) {
      return res.status(400).json({ ok: false, error: error.message });
    }
  });

  const hitsPorIp = new Map();
  app.get('/api/stream', async (req, res) => {
    const ip = req.ip || 'local';
    const ahora = Date.now();
    const hits = (hitsPorIp.get(ip) || []).filter((t) => ahora - t < 60_000);
    if (hits.length >= 20 && ip !== '127.0.0.1' && ip !== '::1') {
      return res.status(429).json({ ok: false, error: 'Demasiadas descargas seguidas, espera un minuto.' });
    }
    hits.push(ahora);
    if (hitsPorIp.size > 500) hitsPorIp.clear();
    hitsPorIp.set(ip, hits);
    const url = String(req.query.url || '');
    const type = ['audio', 'file'].includes(req.query.type) ? req.query.type : 'video';
    const asDocument = req.query.document === '1';
    // play/audio: límite duro de 20 MB pedido por el owner.
    const maxMb = type === 'audio' && !asDocument ? 20
      : asDocument ? config.maxDocumentMb : config.maxDownloadMb;

    try {
      // Primero la info: sirve para nombrar el archivo y frenar a tiempo
      // lo que sea demasiado largo o pesado para WhatsApp/Render.
      let info = null;
      if (type !== 'file' && req.query.fast !== '1') {
        info = await getInfo(url).catch(() => null);
        if (info?.duration && info.duration > config.maxDurationSec) {
          return res.status(413).json({
            ok: false,
            error: `Dura más de ${Math.round(config.maxDurationSec / 60)} minutos.`,
          });
        }
        if (info?.filesize && info.filesize > maxMb * 1024 * 1024) {
          return res.status(413).json({
            ok: false,
            error: type === 'audio'
              ? `Esa canción pesa más de 20 MB, el límite de play.`
              : `Pesa más de ${maxMb} MB, el límite configurado.`,
          });
        }
        // Estimación por duración para audio (96-128 kbps ≈ 16 KB/s).
        if (type === 'audio' && info?.duration && info.duration * 16 * 1024 > MAX_AUDIO_BYTES) {
          return res.status(413).json({
            ok: false,
            error: 'Esa canción es demasiado larga: supera los 20 MB de límite de play.',
          });
        }
      }

      const contentType = type === 'audio' ? 'audio/ogg; codecs=opus' : 'video/mp4';

      // Esperar el primer byte antes de responder: si yt-dlp falla al
      // arrancar, se prueba el siguiente conjunto de clientes de
      // YouTube y recién al final los proveedores de respaldo.
      const waitFirstChunk = (opened, timeoutMs = 75_000) => new Promise((resolve) => {
        let settled = false;
        const settle = (chunk) => {
          if (settled) return;
          settled = true;
          resolve(chunk);
        };
        opened.stream.once('data', (chunk) => {
          opened.stream.pause();
          settle(chunk);
        });
        opened.stream.once('end', () => settle(null));
        opened.stream.once('error', () => settle(null));
        opened.done.then(() => setTimeout(() => settle(null), 250));
        // Si en 75 s no llega ni un byte, se abandona ese intento
        // en vez de dejar la petición colgada 10 minutos.
        setTimeout(() => settle(null), timeoutMs).unref?.();
      });

      let opened = null;
      let firstChunk = null;
      let stderr = '';
      const attempts = type === 'file'
        ? [null]
        : YOUTUBE_CLIENT_SETS.slice(0, 3);
      for (const clients of attempts) {
        if (clients === attempts[0] && type !== 'file') {
          // Ruta rápida TikTok (tikwm): primer byte en ~3 s vs ~8 s
          // de yt-dlp en Render. Si no entrega en 12 s, yt-dlp.
          try {
            opened = await openTikTokFast(url, { type });
          } catch { opened = null; }
          if (opened) {
            firstChunk = await waitFirstChunk(opened, 12_000);
            if (firstChunk) break;
            opened.kill();
            opened = null;
          }
        }
        // Sin ruta rápida Innertube para audio: googlevideo corta
        // en ~1 MB sin PO token y la canción llegaba cortada
        // (medido 2026-12-29: 0.82 MB de 3.4 MB en 1.6 s).
        // yt-dlp con cookies entrega el audio completo.
        opened = type === 'file'
          ? await openMediaFireStream(url)
          : openStream(url, { type, clients });
        firstChunk = await waitFirstChunk(opened);
        if (firstChunk) break;
        // Matar ANTES de esperar done: si el intento se colgó sin dar
        // ni un byte, done no resuelve hasta el timeout de 10 min.
        opened.kill();
        ({ stderr } = await opened.done);
        // Si el error no es de bloqueo, reintentar con otro cliente
        // no ayuda (privado, borrado, no soportado…).
        if (!/bloqueó|anti-bot|privado|iniciar sesión/i.test(stderr || '')) break;
      }

      const filename = type === 'file'
        ? opened.filename
        : safeFilename(opened.title || info?.title || 'descarga',
          opened.ext || (type === 'audio' ? 'ogg' : 'mp4'));
      const finalContentType = opened.contentType || contentType;

      if (!firstChunk) {
        const fallback = type !== 'file'
          ? await openAlyacoreStream(url, { type }).catch(() => null)
            || await openEsdeathStream(url, { type }).catch(() => null)
            || await openProviderStream(url, { type }).catch(() => null)
          : null;
        if (!fallback) {
          return res.status(502).json({
            ok: false,
            error: stderr || 'La plataforma no entregó el archivo. Prueba con otro enlace.',
          });
        }
        const fallbackName = safeFilename(
          fallback.title || info?.title || 'descarga',
          type === 'audio' ? 'ogg' : 'mp4',
        );
        res.setHeader('Content-Type', finalContentType);
        res.setHeader(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(fallbackName)}`,
        );
        res.setHeader('Cache-Control', 'no-store');
        if (fallback.title || info?.title) {
          res.setHeader('X-Title', encodeURIComponent(fallback.title || info.title));
        }
        if (fallback.contentLength) res.setHeader('Content-Length', fallback.contentLength);
        const fallbackStream = Readable.fromWeb(fallback.stream);
        req.on('close', () => fallbackStream.destroy());
        fallbackStream.on('error', () => res.destroy());
        fallbackStream.pipe(res);
        return undefined;
      }

      res.setHeader('Content-Type', finalContentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
      res.setHeader('Accept-Ranges', 'none');
      res.setHeader('Cache-Control', 'no-store');
      if (opened.title || info?.title) res.setHeader('X-Title', encodeURIComponent(opened.title || info.title));
      if (opened.contentLength) res.setHeader('Content-Length', opened.contentLength);

      // Si el cliente corta (WhatsApp terminó, el navegador canceló),
      // se mata yt-dlp para no gastar CPU ni ancho de banda en Render.
      req.on('close', () => opened.kill());
      opened.stream.on('error', () => {
        opened.kill();
        if (!res.headersSent) res.status(502).json({ ok: false, error: 'La descarga falló.' });
        else res.destroy();
      });
      res.write(firstChunk);
      if (type === 'audio' && !asDocument) {
        let enviados = firstChunk.length;
        const limite = new Transform({
          transform(chunk, _enc, cb) {
            enviados += chunk.length;
            if (enviados > MAX_AUDIO_BYTES) {
              opened.kill();
              cb(new Error('Supera los 20 MB de límite de play.'));
              return;
            }
            cb(null, chunk);
          },
        });
        limite.on('error', () => res.destroy());
        opened.stream.pipe(limite).pipe(res);
      } else {
        opened.stream.pipe(res);
      }
      opened.stream.resume();
      return undefined;
    } catch (error) {
      if (res.headersSent) { res.destroy(); return undefined; }
      return res.status(error.status || 400).json({ ok: false, error: error.message });
    }
  });

  app.use((_req, res) => res.status(404).json({ ok: false, error: 'Ruta no encontrada.' }));

  return app;
}

export function startApi(options) {
  const app = createApi(options);
  return new Promise((resolve) => {
    const server = app.listen(config.port, () => {
      console.log(`🌐 API de ${config.botName} escuchando en el puerto ${config.port}`);
      resolve(server);
    });
  });
}
