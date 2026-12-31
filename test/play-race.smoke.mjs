// Smoke de la carrera /play en paralelo.
//   node test/play-race.smoke.mjs          -> simulado, sin red
//   node test/play-race.smoke.mjs --real   -> + Cobalt e Invidious reales
//                                             (video sgjA4O76lSc)
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import {
  raceMediaSources, esChunkMediaValido, validarRespuestaMedia,
  openCobaltStream, openInvidiousStream, vigilarStream,
  fuenteEnCooldown, registrarResultadoFuente, _resetCircuitBreaker,
} from '../src/providers.js';

const mp3 = Buffer.concat([Buffer.from('ID3'), Buffer.alloc(64, 1)]);
const m4a = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypM4A '), Buffer.alloc(32)]);
const ogg = Buffer.concat([Buffer.from('OggS'), Buffer.alloc(64)]);
const webm = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(64)]);

// --- magic: válidos e inválidos ---
for (const buf of [mp3, m4a, ogg, webm]) assert.equal(esChunkMediaValido(buf, 'audio'), true);
assert.equal(esChunkMediaValido(Buffer.from('<!doctype html><html>'), 'audio'), false);
assert.equal(esChunkMediaValido(Buffer.from('{"error":"nope"}'), 'audio'), false);
assert.equal(esChunkMediaValido(mp3, 'video'), false, 'un MP3 no gana carrera de video');
assert.equal(esChunkMediaValido(m4a, 'video'), true);
console.log('✓ magic ID3/ftyp/OggS/EBML, HTML/JSON rechazados, MP3 no gana video');

// --- validarRespuestaMedia: HTML, JSON, oversize, válido ---
const respuesta = (body, headers = {}) => new Response(body, { status: 200, headers });
await assert.rejects(
  validarRespuestaMedia(respuesta('<html>error</html>'), { type: 'audio', maxBytes: 1000, provider: 'fake' }),
  /HTML/,
);
await assert.rejects(
  validarRespuestaMedia(respuesta('{"ok":false}'), { type: 'audio', maxBytes: 1000, provider: 'fake' }),
  /JSON/,
);
await assert.rejects(
  validarRespuestaMedia(
    respuesta(mp3, { 'content-length': '99999999' }),
    { type: 'audio', maxBytes: 20 * 1024 * 1024, provider: 'fake' },
  ),
  /supera el límite/,
);
const valido = await validarRespuestaMedia(respuesta(mp3), {
  type: 'audio', maxBytes: 1000, provider: 'fake',
});
let bytesValido = 0;
for await (const chunk of valido.stream) bytesValido += chunk.length;
assert.equal(bytesValido, mp3.length);
assert.equal(valido.ext, 'mp3');
console.log('✓ validarRespuestaMedia: HTML/JSON/oversize fuera, MP3 pasa entero');

// --- carrera simulada: gana el válido rápido, perdedores cancelados ---
let lentaCancelada = false;
const resultado = await raceMediaSources([
  {
    name: 'lenta-valida',
    run: (signal) => new Promise((resolve, reject) => {
      const timer = setTimeout(() => resolve({ provider: 'lenta-valida', stream: null, kill() {} }), 400);
      signal.addEventListener('abort', () => {
        lentaCancelada = true;
        clearTimeout(timer);
        reject(new Error('cancelada'));
      }, { once: true });
    }),
  },
  {
    name: 'rapida-html',
    run: async () => {
      await new Promise((r) => setTimeout(r, 10));
      throw new Error('devolvió HTML en vez de media');
    },
  },
  { name: 'sin-resultado', run: async () => null },
  {
    name: 'ganadora',
    run: async () => {
      await new Promise((r) => setTimeout(r, 60));
      return { provider: 'ganadora', stream: null, kill() {} };
    },
  },
], { deadlineMs: 5_000, etiqueta: 'audio smoke' });
assert.equal(resultado.winner.provider, 'ganadora');
assert.equal(lentaCancelada, true, 'la perdedora lenta recibió abort');
assert.ok(resultado.ms < 400, `ganó sin esperar a la lenta (${resultado.ms}ms)`);
assert.deepEqual(
  resultado.failures.map((f) => f.name).sort(),
  ['rapida-html', 'sin-resultado'],
);
console.log(`✓ carrera: ganó "ganadora" en ${resultado.ms}ms, perdedora cancelada, fallos registrados`);

// --- deadline global: nadie entrega, todo se aborta ---
const sinGanador = await raceMediaSources([
  { name: 'colgada', run: () => new Promise(() => {}) },
], { deadlineMs: 150, etiqueta: 'audio smoke deadline' });
assert.equal(sinGanador.winner, null);
assert.match(sinGanador.failures[0].error, /deadline/);
console.log('✓ deadline global aborta y reporta');

// --- fuentes que se suman en caliente (descubrimiento Invidious) ---
const conExpansion = await raceMediaSources(
  [{ name: 'falla', run: async () => { throw new Error('HTTP 500'); } }],
  {
    deadlineMs: 5_000,
    etiqueta: 'audio smoke expand',
    expand: async (agregar) => {
      await new Promise((r) => setTimeout(r, 30));
      agregar('descubierta', async () => ({ provider: 'descubierta', stream: null, kill() {} }));
    },
  },
);
assert.equal(conExpansion.winner.provider, 'descubierta');
console.log('✓ expand: fuente descubierta en caliente puede ganar');

if (process.argv.includes('--real')) {
  const url = 'https://www.youtube.com/watch?v=sgjA4O76lSc';
  const maxBytes = 20 * 1024 * 1024;

  const cobalt = await openCobaltStream(url, { type: 'audio', maxBytes });
  let total = 0;
  for await (const chunk of cobalt.stream) total += chunk.length;
  assert.equal(esChunkMediaValido(cobalt.firstChunk, 'audio'), true);
  console.log(`✓ REAL cobalt: provider=${cobalt.provider} ext=${cobalt.ext} `
    + `bytes=${total} contentLength=${cobalt.contentLength} titulo="${cobalt.title}"`);
  assert.ok(total > 100_000, 'cobalt entregó un archivo real');

  const invidious = await openInvidiousStream(url, { type: 'audio', maxBytes });
  assert.ok(invidious, 'invidious entregó');
  assert.equal(esChunkMediaValido(invidious.firstChunk, 'audio'), true);
  console.log(`✓ REAL invidious: provider=${invidious.provider} ext=${invidious.ext} `
    + `contentLength=${invidious.contentLength} titulo="${invidious.title}" (cancelo tras validar)`);
  invidious.kill();
}

// --- vigilancia anti-estancamiento del ganador ---
const consumir = async (stream) => { let n = 0; for await (const c of stream) n += c.length; return n; };
// OK: entrega rápido y completo
assert.equal(await consumir(vigilarStream(Readable.from([mp3, mp3]), { provider: 'fake' })), mp3.length * 2);
// Estancado: primer chunk y silencio -> error en ~idleMs, no cuelga
const t0 = Date.now();
await assert.rejects(
  consumir(vigilarStream(Readable.from((async function* () {
    yield mp3;
    await new Promise((r) => setTimeout(r, 5_000));
    yield mp3;
  })()), { idleMs: 150, provider: 'fake-lenta' })),
  /stream estancado/,
);
assert.ok(Date.now() - t0 < 2_000, 'el estancamiento se detecta rápido');
// Lento: gotea bajo el mínimo tras la gracia -> error
await assert.rejects(
  consumir(vigilarStream(Readable.from((async function* () {
    for (let i = 0; i < 50; i += 1) {
      yield Buffer.alloc(100);
      await new Promise((r) => setTimeout(r, 30));
    }
  })()), { idleMs: 5_000, graciaMs: 100, minBps: 24 * 1024, provider: 'fake-goteo' })),
  /demasiado lento/,
);
console.log('✓ vigilarStream: ok pasa, estancado y lento abortan rápido');

// --- circuit breaker por fuente ---
_resetCircuitBreaker();
registrarResultadoFuente('muerta', false);
registrarResultadoFuente('muerta', false);
assert.equal(fuenteEnCooldown('muerta'), false);
registrarResultadoFuente('muerta', false);
assert.equal(fuenteEnCooldown('muerta'), true, '3 fallos -> cooldown');
registrarResultadoFuente('viva', false);
registrarResultadoFuente('viva', true);
assert.equal(fuenteEnCooldown('viva'), false, 'éxito resetea');
_resetCircuitBreaker();
console.log('✓ circuit breaker: 3 fallos enfrían la fuente, éxito resetea');

console.log('SMOKE OK');
