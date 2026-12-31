import assert from 'node:assert';
import { limpiarRespuestaIA, fallbackIA } from '../src/commands-v4.js';

assert.equal(limpiarRespuestaIA('<html><body>error</body></html>'), '');
assert.equal(limpiarRespuestaIA('{"error":{"message":"x"}}'), '');
assert.equal(limpiarRespuestaIA('Free limit reached: 30 replies a day'), '');
assert.equal(limpiarRespuestaIA('hola', 'hola'), '');
assert.equal(limpiarRespuestaIA('Cocardo: ¡Hola! 🌴'), '¡Hola! 🌴');
assert.equal(limpiarRespuestaIA('**Hola** mundo'), '*Hola* mundo');
assert.ok(!/jujutsu|maldita/i.test(limpiarRespuestaIA('Soy de Jujutsu Kaisen con energía maldita. Pero descargo música.')));
const larga = limpiarRespuestaIA('palabra '.repeat(400));
assert.ok(larga.length <= 1201 && larga.endsWith('…'));
assert.match(fallbackIA('hola'), /Cocardo/);
assert.match(fallbackIA('¿quién sos?'), /bot de WhatsApp de Jonathan/);
assert.match(fallbackIA('quiero descargar música'), /cocardo descarga/);
assert.match(fallbackIA('qué hora es'), /Argentina/);
console.log('IA OK');
