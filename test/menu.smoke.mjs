// Consistencia del menú único con resúmenes: cada comando nombrado
// tiene que existir de verdad.
import assert from 'node:assert/strict';
import { menuText } from '../src/menu.js';
import { ALL_COMMANDS } from '../src/commands.js';

const texto = menuText('conectado');
const existentes = new Set(ALL_COMMANDS());
const nombrados = [...texto.matchAll(/¢([a-z0-9ñáéíóú]+)/gi)].map((m) => m[1].toLowerCase());
const unicos = [...new Set(nombrados)];
const faltantes = unicos.filter((c) => !existentes.has(c));
assert.deepEqual(faltantes, [], `comandos del menú que no existen: ${faltantes.join(', ')}`);
assert.ok(texto.length > 4000, 'menú con resúmenes completo');
assert.ok(!/menu2/i.test(texto), 'sin menu2');
console.log(`✓ menú: ${unicos.length} comandos nombrados, todos existen, ${texto.length} caracteres`);
console.log('MENU OK');
