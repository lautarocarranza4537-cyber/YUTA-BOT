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
import { config } from './config.js';
import { Readable } from 'node:stream';
import {
  getInfo, searchYouTube, openStream, openMediaFireStream,
  getActiveStreams, safeFilename, YOUTUBE_CLIENT_SETS,
} from './downloader.js';
import { openProviderStream } from './providers.js';
import { requestPairingCodeFor } from './whatsapp.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const pairPage = readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'pair.html'),
  'utf8',
);

export function createApi({ getWhatsAppState = () => 'desconocido' } = {}) {
  const app = express();
  app.disable('x-powered-by');

  app.get('/', (_req, res) => res.type('html').send(pairPage));
  app.get('/pair', (_req, res) => res.type('html').send(pairPage));

  app.get('/health', (_req, res) => {
    res.json({ ok: true, bot: config.botName, whatsapp: getWhatsAppState() });
  });

  app.post('/api/pair', express.json(), async (req, res) => {
    try {
      const { code } = await requestPairingCodeFor(req.body?.phone);
      res.json({ ok: true, code });
    } catch (error) {
      res.status(400).json({ ok: false, error: error.message });
    }
  });

  app.use('/api', (req, res, next) => {
    if (!config.apiKey) return next();
    const provided = req.get('x-api-key') || req.query.key || '';
    if (provided !== config.apiKey) {
      return res.status(401).json({ ok: false, error: 'API key inválida o ausente.' });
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

  app.get('/api/stream', async (req, res) => {
    const url = String(req.query.url || '');
    const type = ['audio', 'file'].includes(req.query.type) ? req.query.type : 'video';
    const asDocument = req.query.document === '1';
    const maxMb = asDocument ? config.maxDocumentMb : config.maxDownloadMb;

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
            error: `Pesa más de ${maxMb} MB, el límite configurado.`,
          });
        }
      }

      const contentType = type === 'audio' ? 'audio/mpeg' : 'video/mp4';

      // Esperar el primer byte antes de responder: si yt-dlp falla al
      // arrancar, se prueba el siguiente conjunto de clientes de
      // YouTube y recién al final los proveedores de respaldo.
      const waitFirstChunk = (opened) => new Promise((resolve) => {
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
      });

      let opened = null;
      let firstChunk = null;
      let stderr = '';
      const attempts = type === 'file'
        ? [null]
        : YOUTUBE_CLIENT_SETS.slice(0, 3);
      for (const clients of attempts) {
        opened = type === 'file'
          ? await openMediaFireStream(url)
          : openStream(url, { type, clients });
        firstChunk = await waitFirstChunk(opened);
        if (firstChunk) break;
        ({ stderr } = await opened.done);
        opened.kill();
        // Si el error no es de bloqueo, reintentar con otro cliente
        // no ayuda (privado, borrado, no soportado…).
        if (!/bloqueó|anti-bot|privado|iniciar sesión/i.test(stderr || '')) break;
      }

      const filename = type === 'file'
        ? opened.filename
        : safeFilename(info?.title || 'descarga', type === 'audio' ? 'mp3' : 'mp4');
      const finalContentType = type === 'file' ? opened.contentType : contentType;

      if (!firstChunk) {
        // Respaldo: proveedores públicos de descarga (YouTube).
        const fallback = type !== 'file'
          ? await openProviderStream(url, { type }).catch(() => null)
          : null;
        if (!fallback) {
          return res.status(502).json({
            ok: false,
            error: stderr || 'La plataforma no entregó el archivo. Prueba con otro enlace.',
          });
        }
        const fallbackName = safeFilename(
          fallback.title || info?.title || 'descarga',
          type === 'audio' ? 'mp3' : 'mp4',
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
        Readable.fromWeb(fallback.stream).pipe(res);
        return undefined;
      }

      res.setHeader('Content-Type', finalContentType);
      res.setHeader(
        'Content-Disposition',
        `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      );
      res.setHeader('Accept-Ranges', 'none');
      res.setHeader('Cache-Control', 'no-store');
      if (info?.title) res.setHeader('X-Title', encodeURIComponent(info.title));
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
      opened.stream.pipe(res);
      opened.stream.resume();
      return undefined;
    } catch (error) {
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
