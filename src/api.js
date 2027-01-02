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
import { config, guardarCookies } from './config.js';
import {
  getInfo, searchYouTube, openMediaFireStream,
  getActiveStreams, safeFilename, MAX_AUDIO_BYTES,
} from './downloader.js';
import { Transform } from 'node:stream';
import { openParallelStream, descargarBufferConReintento } from './providers.js';
import { registrarControladorDescarga } from './descargas.js';
import { paginaProbar, probarComando, listaComandos, comandosBloqueados } from './probar.js';
import { ALL_COMMANDS } from './commands.js';
import { menuInteractivoHtml } from './menu-interactivo.js';

export function createApi({ getWhatsAppState = () => 'desconocido' } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api/cookies', express.json({ limit: '256kb' }));
  app.use(express.json({ limit: '16kb' }));
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    next();
  });

  app.get('/', (_req, res) => {
    res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>${config.botName}</title></head>
<body style="font-family:system-ui;background:#0b141a;color:#e9edef;display:grid;place-items:center;min-height:100vh;margin:0">
<main style="text-align:center;padding:24px"><h1 style="margin:0 0 4px">🌴 ${config.botName}</h1><p style="opacity:.8;margin:0 0 16px">Vinculación por número</p>
<p>Bot de WhatsApp activo. Escribe <b>${config.prefix}menu</b> desde el número vinculado.</p>
</main></body></html>`);
  });

  app.get('/codigo', (_req, res) => {
    const code = globalThis.__yutaCodigo?.();
    res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Código ${config.botName}</title></head>
<body style="font-family:system-ui;background:#0b141a;color:#e9edef;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center">
<main><h1>🌴 ${config.botName}</h1>
<p>Código para el número del bot terminado en <b>…${config.pairingNumber.slice(-4)}</b></p>
${code ? `<p>🔑 CÓDIGO DE VINCULACIÓN</p><p style="font-size:44px;font-weight:800;letter-spacing:3px">${code.slice(0,4)}-${code.slice(4)}</p><p>Mételo en WhatsApp → Dispositivos vinculados → Vincular con número de teléfono.</p>`
: `<p>Generando código… esta página se recarga sola.</p><script>setTimeout(()=>location.reload(),10000)</script>`}
</main></body></html>`);
  });

  // Menú épico alojado: lo abre el botón CTA del mensaje interactivo
  // de WhatsApp en su navegador interno. Sin buscador; los comandos se
  // despliegan con <details>, sin depender de JavaScript.
  app.get('/menu-cocardo', (req, res) => {
    const pedido = String(req.query.p || '').slice(0, 16);
    const prefijo = pedido && !/\s/.test(pedido) ? pedido : config.prefix;
    const comandos = ALL_COMMANDS();
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.type('html').send(menuInteractivoHtml({
      total: comandos.length,
      comandos,
      prefijo,
    }));
  });

  app.get('/health', (_req, res) => {
    res.json({ ok: true, bot: config.botName, whatsapp: getWhatsAppState(), pairing: globalThis.__yutaPairingDiag?.() || null, reacciones: globalThis.__cocardoReactionDiag?.() || null, cookies: config.cookiesCount || 0, cookiesEstado: config.cookiesEstado || null, descargas: globalThis.__cocardoDescargaDiag || null, bannerTarjeta: globalThis.__cocardoBannerDiag || null, carousel: globalThis.__cocardoCarouselDiag || null, build: 'pin-carousel-diag-2' });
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

  app.get('/probar', (_req, res) => {
    res.type('html').send(paginaProbar());
  });

  // Página privada de cookies: solo con la API_KEY de Cloady.
  // Jonathan pega su cookies.txt y queda guardado en el volumen
  // persistente, sin variables de entorno ni redespliegues.
  app.get('/cookies', (_req, res) => {
    res.type('html').send(`<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Cookies · ${config.botName}</title>
<style>body{font-family:system-ui;background:#0b141a;color:#e9edef;margin:0;padding:18px}
input,textarea{width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #2a3942;background:#1f2c34;color:#e9edef;padding:12px;margin:8px 0;font-size:15px}
textarea{min-height:180px;font-family:monospace;font-size:12px}
button{width:100%;padding:15px;border:0;border-radius:10px;background:#00a884;color:#fff;font-size:17px;font-weight:700}
#estado{font-weight:700;min-height:24px}</style></head><body>
<h1>🍪 Cookies de Cocardo</h1>
<p>Página privada. Pegá tu <b>cookies.txt</b> completo y tocá guardar: queda actualizado al instante, sin tocar Cloady.</p>
<input id="clave" type="password" placeholder="Tu API key de Cloady" autocomplete="off">
<textarea id="cookies" placeholder="Pegá acá el contenido completo del cookies.txt"></textarea>
<button id="guardar" type="button">Guardar cookies</button>
<p id="estado"></p>
<script>
document.getElementById('guardar').addEventListener('click', async () => {
  const estado = document.getElementById('estado');
  estado.textContent = 'Guardando…';
  try {
    const r = await fetch('/api/cookies', { method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': document.getElementById('clave').value.trim() },
      body: JSON.stringify({ cookies: document.getElementById('cookies').value }) });
    const d = await r.json().catch(() => ({}));
    estado.textContent = r.ok ? ('✅ Listo: ' + d.total + ' cookies guardadas (' + d.youtube + ' de YouTube/Google). Ya están activas.')
      : ('⚠️ ' + (d.error || 'No se pudo guardar. Revisá la API key.'));
    if (r.ok) document.getElementById('cookies').value = '';
  } catch { estado.textContent = '⚠️ Error de red, probá de nuevo.'; }
});
</script></body></html>`);
  });

  app.post('/api/cookies', (req, res) => {
    try {
      const resultado = guardarCookies(req.body?.cookies);
      res.json({ ok: true, ...resultado });
    } catch (error) {
      res.status(400).json({ ok: false, error: error.message });
    }
  });

  app.get('/api/comandos', (_req, res) => {
    res.json({ ok: true, comandos: listaComandos(), bloqueados: comandosBloqueados() });
  });

  app.post('/api/probar', async (req, res) => {
    const resultado = await probarComando(req.body?.texto, getWhatsAppState);
    res.json(resultado);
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
    while (hitsPorIp.size > 500) hitsPorIp.delete(hitsPorIp.keys().next().value);
    hitsPorIp.set(ip, hits);
    const url = String(req.query.url || '');
    const type = ['audio', 'file'].includes(req.query.type) ? req.query.type : 'video';
    const asDocument = req.query.document === '1';
    // play/audio: límite duro de 20 MB pedido por el owner.
    const maxMb = type === 'audio' && !asDocument ? 20
      : asDocument ? config.maxDocumentMb : config.maxDownloadMb;
    const cancelacion = new AbortController();
    // Registrada para que *reload corte también esta descarga.
    const liberarDescarga = registrarControladorDescarga(cancelacion, String(req.headers['x-descarga-id'] || '') || undefined);
    res.on('close', liberarDescarga);
    cancelacion.signal.addEventListener('abort', () => {
      // Si ya se estaba streameando, cortar la respuesta: el cliente
      // (commands) descarta el archivo incompleto, sin caché envenenada.
      if (res.headersSent && !res.writableEnded) res.destroy();
    }, { once: true });
    req.on('close', () => cancelacion.abort());

    try {
      const maxBytes = maxMb * 1024 * 1024;
      // Tope duro de bytes en streaming, sea cual sea la fuente ganadora.
      const crearTope = (alSuperar) => {
        let enviados = 0;
        return new Transform({
          transform(chunk, _enc, cb) {
            enviados += chunk.length;
            if (enviados > maxBytes) {
              alSuperar?.();
              cb(new Error(type === 'audio' && !asDocument
                ? 'Esa canción supera los 20 MB de límite de play.'
                : `Supera el límite de ${maxMb} MB.`));
              return;
            }
            cb(null, chunk);
          },
        });
      };

      if (type === 'file') {
        // MediaFire: archivo genérico, fuera de la carrera de media.
        const opened = await openMediaFireStream(url);
        const firstChunk = await new Promise((resolve) => {
          let settled = false;
          const settle = (chunk) => { if (!settled) { settled = true; resolve(chunk); } };
          opened.stream.once('data', (chunk) => { opened.stream.pause(); settle(chunk); });
          opened.stream.once('end', () => settle(null));
          opened.stream.once('error', () => settle(null));
          cancelacion.signal.addEventListener('abort', () => { opened.kill(); settle(null); }, { once: true });
          setTimeout(() => settle(null), 30_000).unref?.();
        });
        if (!firstChunk) {
          opened.kill();
          if (cancelacion.signal.aborted) return undefined;
          return res.status(502).json({
            ok: false,
            error: 'MediaFire no entregó el archivo. Prueba con otro enlace.',
          });
        }
        res.setHeader('Content-Type', opened.contentType || 'application/octet-stream');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename*=UTF-8''${encodeURIComponent(opened.filename || 'archivo')}`,
        );
        res.setHeader('Cache-Control', 'no-store');
        if (opened.contentLength) res.setHeader('Content-Length', opened.contentLength);
        req.on('close', () => opened.kill());
        opened.stream.on('error', () => res.destroy());
        const topeFile = crearTope(() => opened.kill());
        topeFile.on('error', () => res.destroy());
        res.write(firstChunk);
        opened.stream.pipe(topeFile).pipe(res);
        opened.stream.resume();
        return undefined;
      }

      // Carrera EN PARALELO: yt-dlp, Cobalt, todos los proveedores
      // públicos, Invidious, AlyaCore, ES-DEATH y scraper a la vez;
      // gana el primer archivo válido y se cancelan los perdedores.
      // La info corre en paralelo (solo nombra y frena lo demasiado
      // largo/pesado), ya no retrasa el arranque de la descarga.
      // Audio: descarga completa a buffer con reintento excluyendo la
      // fuente estancada (≤20 MB, RAM acotada). Streamear a ciegas hacía
      // que un ganador lento colgara el /play sin poder reintentar.
      // Video: stream directo con vigilancia anti-estancamiento.
      const carrera = type === 'audio'
        ? descargarBufferConReintento(url, { type, signal: cancelacion.signal, maxBytes })
        : openParallelStream(url, { type, signal: cancelacion.signal, maxBytes });
      carrera.catch(() => {});

      let info = null;
      if (req.query.fast !== '1') {
        info = await Promise.race([
          getInfo(url).catch(() => null),
          new Promise((r) => setTimeout(() => r(null), 8_000).unref?.()),
        ]);
        const rechazar = (error) => {
          cancelacion.abort();
          carrera.then(({ winner }) => winner?.kill?.()).catch(() => {});
          return res.status(413).json({ ok: false, error });
        };
        if (info?.duration && info.duration > config.maxDurationSec) {
          return rechazar(`Dura más de ${Math.round(config.maxDurationSec / 60)} minutos.`);
        }
        if (info?.filesize && info.filesize > maxBytes) {
          return rechazar(type === 'audio'
            ? 'Esa canción pesa más de 20 MB, el límite de play.'
            : `Pesa más de ${maxMb} MB, el límite configurado.`);
        }
        // Estimación por duración para audio (96-128 kbps ≈ 16 KB/s).
        if (type === 'audio' && info?.duration && info.duration * 16 * 1024 > MAX_AUDIO_BYTES) {
          return rechazar('Esa canción es demasiado larga: supera los 20 MB de límite de play.');
        }
      }

      const resultado = await carrera;
      const winner = resultado.winner;
      if (cancelacion.signal.aborted) {
        winner?.kill?.();
        return undefined;
      }
      if (!winner || (type === 'audio' && !resultado.buffer)) {
        return res.status(502).json({
          ok: false,
          error: `Ninguna fuente entregó el ${type === 'audio' ? 'audio' : 'video'} tras probar todas en paralelo (yt-dlp, Cobalt, proveedores, Invidious…). Prueba de nuevo en un momento o con otro enlace.`,
        });
      }

      // El título de la info/búsqueda manda sobre el del proveedor
      // (hay proveedores con metadata mala, ej. PrinceTech).
      const titulo = info?.title || winner.title || 'descarga';
      const filename = safeFilename(titulo, winner.ext || (type === 'audio' ? 'ogg' : 'mp4'));
      res.setHeader('Content-Type', winner.contentType || (type === 'audio' ? 'audio/ogg; codecs=opus' : 'video/mp4'));
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
      res.setHeader('Accept-Ranges', 'none');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Title', encodeURIComponent(titulo));
      res.setHeader('X-Provider', winner.provider || '?');
      if (type === 'audio') {
        res.setHeader('Content-Length', resultado.buffer.length);
        return res.end(resultado.buffer);
      }
      if (winner.contentLength) res.setHeader('Content-Length', winner.contentLength);

      req.on('close', () => winner.kill());
      winner.stream.on('error', () => res.destroy());
      const tope = crearTope(() => winner.kill());
      tope.on('error', () => res.destroy());
      winner.stream.pipe(tope).pipe(res);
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
