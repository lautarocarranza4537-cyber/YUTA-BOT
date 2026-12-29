// Cocardo Bot v6: 500+ comandos livianos generados por datos (tablas locales,
// sin APIs ni RAM extra: cada handler es una función pura sobre el input).
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const need = (input, ej) => { if (!input) throw new Error(`Ejemplo: *${p}${ej}*`); return input; };
const num = (input, ej) => { const n = parseFloat(String(need(input, ej)).replace(',', '.')); if (!Number.isFinite(n)) throw new Error(`Ejemplo: *${p}${ej}*`); return n; };
const nums = (input, ej, cant) => { const a = need(input, ej).split(/\s+/).map((x) => parseFloat(x.replace(',', '.'))); if (a.length < cant || a.some((x) => !Number.isFinite(x))) throw new Error(`Ejemplo: *${p}${ej}*`); return a; };
const fmt = (n) => Math.abs(n) >= 1e12 || (Math.abs(n) < 1e-6 && n !== 0) ? n.toExponential(4) : String(Math.round(n * 1e6) / 1e6);

export const V6_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) if (!V6_COMMANDS[n]) V6_COMMANDS[n] = fn; };

// ---------------------------------------------------------------- conversores
// Cada grupo: unidad -> factor a la unidad base. Se registra un comando por
// cada par ordenado: <origen>a<destino> (ej: mmacm, kgalibra).
const GRUPOS = {
  longitud: { mm: 0.001, cm: 0.01, metro: 1, km: 1000, pulgada: 0.0254, pie: 0.3048, yarda: 0.9144, milla: 1609.344 },
  peso: { mg: 0.001, gramo: 1, kg: 1000, tonelada: 1e6, libra: 453.592, onza: 28.3495 },
  volumen: { ml: 0.001, litro: 1, m3: 1000, galon: 3.78541, taza: 0.236588, cucharada: 0.0147868 },
  velocidad: { kmh: 1, mph: 1.60934, ms: 3.6, nudo: 1.852 },
  datos: { byte: 1, kb: 1024, mb: 1048576, gb: 1073741824, tb: 1099511627776 },
  tiempo: { segundo: 1, minuto: 60, hora: 3600, dia: 86400, semana: 604800, mes: 2629746, ano: 31557600 },
  area: { m2: 1, km2: 1e6, hectarea: 10000, acre: 4046.86, pie2: 0.092903 },
  energia: { julio: 1, caloria: 4.184, kcal: 4184, kwh: 3.6e6 },
  presion: { pa: 1, kpa: 1000, bar: 100000, psi: 6894.76, atm: 101325 },
};
for (const [grupo, unidades] of Object.entries(GRUPOS)) {
  for (const [desde, fDesde] of Object.entries(unidades)) {
    for (const [hasta, fHasta] of Object.entries(unidades)) {
      if (desde === hasta) continue;
      const nombre = `${desde}a${hasta}`;
      cmd([nombre], async ({ input, reply }) => {
        const v = num(input, `${nombre} 10`);
        await reply({ text: `🔄 ${fmt(v)} ${desde} = *${fmt(v * fDesde / fHasta)} ${hasta}*` });
      });
    }
  }
}
// Temperatura (no es lineal)
const TEMP = {
  celsius: { aK: (c) => c + 273.15, deK: (k) => k - 273.15 },
  fahrenheit: { aK: (f) => (f - 32) * 5 / 9 + 273.15, deK: (k) => (k - 273.15) * 9 / 5 + 32 },
  kelvin: { aK: (k) => k, deK: (k) => k },
};
for (const [desde, d] of Object.entries(TEMP)) for (const [hasta, h] of Object.entries(TEMP)) {
  if (desde === hasta) continue;
  const nombre = `${desde}a${hasta}`;
  cmd([nombre], async ({ input, reply }) => {
    const v = num(input, `${nombre} 30`);
    await reply({ text: `🌡️ ${fmt(v)} ${desde} = *${fmt(h.deK(d.aK(v)))} ${hasta}*` });
  });
}

// ---------------------------------------------------------------- calculadoras
const CALC = [
  ['areacuadrado', 'lado', 1, ([l]) => l * l, 'Área del cuadrado'],
  ['arearectangulo', 'base altura', 2, ([b, h]) => b * h, 'Área del rectángulo'],
  ['areatriangulo', 'base altura', 2, ([b, h]) => b * h / 2, 'Área del triángulo'],
  ['areacirculo', 'radio', 1, ([r]) => Math.PI * r * r, 'Área del círculo'],
  ['perimetrocuadrado', 'lado', 1, ([l]) => 4 * l, 'Perímetro del cuadrado'],
  ['perimetrorectangulo', 'base altura', 2, ([b, h]) => 2 * (b + h), 'Perímetro del rectángulo'],
  ['perimetrocirculo', 'radio', 1, ([r]) => 2 * Math.PI * r, 'Circunferencia'],
  ['volumencubo', 'lado', 1, ([l]) => l ** 3, 'Volumen del cubo'],
  ['volumenesfera', 'radio', 1, ([r]) => 4 / 3 * Math.PI * r ** 3, 'Volumen de la esfera'],
  ['volumencilindro', 'radio altura', 2, ([r, h]) => Math.PI * r * r * h, 'Volumen del cilindro'],
  ['volumencono', 'radio altura', 2, ([r, h]) => Math.PI * r * r * h / 3, 'Volumen del cono'],
  ['diagonalcuadrado', 'lado', 1, ([l]) => l * Math.SQRT2, 'Diagonal del cuadrado'],
  ['hipotenusa', 'cateto1 cateto2', 2, ([a, b]) => Math.hypot(a, b), 'Hipotenusa'],
  ['cateto', 'hipotenusa cateto', 2, ([h, c]) => Math.sqrt(Math.max(0, h * h - c * c)), 'Cateto'],
  ['promedio3', 'a b c', 3, ([a, b, c]) => (a + b + c) / 3, 'Promedio'],
  ['suma3', 'a b c', 3, ([a, b, c]) => a + b + c, 'Suma'],
  ['descuento', 'precio porcentaje', 2, ([pr, pc]) => pr * (1 - pc / 100), 'Precio con descuento'],
  ['iva', 'precio', 1, ([pr]) => pr * 1.21, 'Precio con IVA 21%'],
  ['siniva', 'precio', 1, ([pr]) => pr / 1.21, 'Precio sin IVA'],
  ['propina', 'cuenta porcentaje', 2, ([c, pc]) => c * pc / 100, 'Propina'],
  ['interessimple', 'capital tasa anos', 3, ([c, t, a]) => c * (1 + t / 100 * a), 'Interés simple (total)'],
  ['interescompuesto', 'capital tasa anos', 3, ([c, t, a]) => c * (1 + t / 100) ** a, 'Interés compuesto (total)'],
  ['cuotamensual', 'capital tasaMensual meses', 3, ([c, t, m]) => { const i = t / 100; return i ? c * i / (1 - (1 + i) ** -m) : c / m; }, 'Cuota mensual'],
  ['velocidadmedia', 'distanciaKm horas', 2, ([d, h]) => d / h, 'Velocidad media km/h'],
  ['distancia', 'velocidadKmh horas', 2, ([v, h]) => v * h, 'Distancia km'],
  ['tiempoViaje'.toLowerCase(), 'distanciaKm velocidadKmh', 2, ([d, v]) => d / v, 'Tiempo de viaje h'],
  ['consumo', 'litros km', 2, ([l, k]) => l / k * 100, 'Consumo L/100km'],
  ['autonomia', 'litros consumoCada100', 2, ([l, c]) => l / c * 100, 'Autonomía km'],
  ['densidad', 'masa volumen', 2, ([m, v]) => m / v, 'Densidad'],
  ['fuerza', 'masa aceleracion', 2, ([m, a]) => m * a, 'Fuerza N'],
  ['energiaCinetica'.toLowerCase(), 'masa velocidad', 2, ([m, v]) => 0.5 * m * v * v, 'Energía cinética J'],
  ['presioncalc', 'fuerza area', 2, ([f, a]) => f / a, 'Presión Pa'],
  ['porcentajede', 'porcentaje total', 2, ([pc, t]) => pc / 100 * t, 'Porcentaje del total'],
  ['queporcentaje', 'parte total', 2, ([pa, t]) => pa / t * 100, 'Qué porcentaje es'],
  ['aumentoporcentual', 'antes despues', 2, ([a, d]) => (d - a) / a * 100, 'Variación %'],
  ['regla3inversa', 'a b c', 3, ([a, b, c]) => a * b / c, 'Regla de tres inversa'],
  ['escala', 'medidaReal escala', 2, ([m, e]) => m / e, 'Medida a escala'],
  ['pendiente', 'subida avance', 2, ([s, a]) => s / a * 100, 'Pendiente %'],
  ['gradosaradianes', 'grados', 1, ([g]) => g * Math.PI / 180, 'Radianes'],
  ['radianesagrados', 'radianes', 1, ([r]) => r * 180 / Math.PI, 'Grados'],
];
for (const [nombre, ej, cant, fn, etiqueta] of CALC) {
  cmd([nombre], async ({ input, reply }) => {
    const a = nums(input, `${nombre} ${ej.split(' ').map(() => '10').join(' ')}`, cant);
    await reply({ text: `🧮 ${etiqueta}: *${fmt(fn(a))}*` });
  });
}

// ---------------------------------------------------------------- matemáticas
for (let n = 2; n <= 20; n++) {
  cmd([`tabla${n}`], async ({ reply }) => {
    const lineas = Array.from({ length: 10 }, (_, i) => `${n} × ${i + 1} = ${n * (i + 1)}`);
    await reply({ text: `✖️ *Tabla del ${n}*\n${lineas.join('\n')}` });
  });
}
const MATE1 = [
  ['cuadrado', (n) => n * n], ['cubo', (n) => n ** 3], ['raizcuadrada', (n) => Math.sqrt(n)],
  ['raizcubica', (n) => Math.cbrt(n)], ['doble', (n) => 2 * n], ['triple', (n) => 3 * n],
  ['mitad', (n) => n / 2], ['inverso', (n) => 1 / n], ['absoluto', (n) => Math.abs(n)],
  ['redondear', (n) => Math.round(n)], ['piso', (n) => Math.floor(n)], ['techo', (n) => Math.ceil(n)],
  ['seno', (n) => Math.sin(n * Math.PI / 180)], ['coseno', (n) => Math.cos(n * Math.PI / 180)],
  ['tangente', (n) => Math.tan(n * Math.PI / 180)], ['logaritmo', (n) => Math.log10(n)],
  ['lognatural', (n) => Math.log(n)], ['exponencial', (n) => Math.exp(n)],
  ['factorialcalc', (n) => { let r = 1; for (let i = 2; i <= Math.min(n, 170); i++) r *= i; return r; }],
  ['sumatoria', (n) => n * (n + 1) / 2],
  ['fibonaccicalc', (n) => { let a = 0, b = 1; for (let i = 0; i < Math.min(n, 78); i++) [a, b] = [b, a + b]; return a; }],
  ['esprimo', (n) => { if (n < 2) return 0; for (let i = 2; i * i <= n; i++) if (n % i === 0) return 0; return 1; }],
  ['espar', (n) => (n % 2 === 0 ? 1 : 0)], ['digitos', (n) => String(Math.abs(Math.trunc(n))).length],
  ['sumadigitos', (n) => String(Math.abs(Math.trunc(n))).split('').reduce((s, d) => s + +d, 0)],
  ['binariocalc', (n) => parseInt(Math.trunc(n).toString(2), 10)],
  ['hexadecimal', (n) => Math.trunc(n).toString(16)],
];
for (const [nombre, fn] of MATE1) {
  cmd([nombre], async ({ input, reply }) => {
    const v = num(input, `${nombre} 10`);
    const r = fn(v);
    const texto = nombre === 'esprimo' ? (r ? 'sí es primo ✅' : 'no es primo ❌')
      : nombre === 'espar' ? (r ? 'es par' : 'es impar') : `*${typeof r === 'number' ? fmt(r) : r}*`;
    await reply({ text: `🔢 ${nombre}(${fmt(v)}) = ${texto}` });
  });
}
const MATE2 = [
  ['potencia', ([a, b]) => a ** b], ['raizn', ([a, b]) => a ** (1 / b)],
  ['mcd', ([a, b]) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; }],
  ['mcm', ([a, b]) => { let x = Math.abs(a), y = Math.abs(b); const g = (() => { while (y) [x, y] = [y, x % y]; return x; })(); return Math.abs(a * b) / g; }],
  ['modulo', ([a, b]) => a % b], ['combinaciones', ([n, k]) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }],
  ['permutaciones', ([n, k]) => { let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; }],
];
for (const [nombre, fn] of MATE2) {
  cmd([nombre], async ({ input, reply }) => {
    const a = nums(input, `${nombre} 10 3`, 2);
    await reply({ text: `🔢 ${nombre}(${a.map(fmt).join(', ')}) = *${fmt(fn(a))}*` });
  });
}

// ---------------------------------------------------------------- texto
const TEXTO = [
  ['invertirtexto', (t) => [...t].reverse().join('')],
  ['sinvocales', (t) => t.replace(/[aeiouáéíóúAEIOUÁÉÍÓÚ]/g, '')],
  ['solovocales', (t) => t.replace(/[^aeiouáéíóúAEIOUÁÉÍÓÚ]/g, '')],
  ['contarvocales', (t) => String((t.match(/[aeiouáéíóú]/gi) || []).length)],
  ['contarconsonantes', (t) => String((t.match(/[bcdfghjklmnpqrstvwxyzñ]/gi) || []).length)],
  ['contarletras', (t) => String((t.match(/[a-záéíóúñ]/gi) || []).length)],
  ['contarnumeros', (t) => String((t.match(/\d/g) || []).length)],
  ['contarespacios', (t) => String((t.match(/ /g) || []).length)],
  ['sinespacios', (t) => t.replace(/\s+/g, '')],
  ['espaciosdobles', (t) => t.split('').join(' ')],
  ['alternar', (t) => [...t].map((c, i) => i % 2 ? c.toUpperCase() : c.toLowerCase()).join('')],
  ['cifradocesar', (t) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 3) % 26 + b); })],
  ['descifradocesar', (t) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 23) % 26 + b); })],
  ['rot13texto', (t) => t.replace(/[a-z]/gi, (c) => { const b = c <= 'Z' ? 65 : 97; return String.fromCharCode((c.charCodeAt(0) - b + 13) % 26 + b); })],
  ['morsetexto', (t) => { const M = { a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',' ':'/' }; return t.toLowerCase().split('').map((c) => M[c] || '').join(' '); }],
  ['leet', (t) => t.replace(/a/gi,'4').replace(/e/gi,'3').replace(/i/gi,'1').replace(/o/gi,'0').replace(/s/gi,'5').replace(/t/gi,'7')],
  ['gritar', (t) => t.toUpperCase() + '!!!'],
  ['susurrar', (t) => t.toLowerCase() + '...'],
  ['titulotexto', (t) => t.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())],
  ['oracion', (t) => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()],
  ['palindromo', (t) => { const s = t.toLowerCase().replace(/[^a-záéíóúñ0-9]/g, ''); return s === [...s].reverse().join('') ? '✅ Es palíndromo' : '❌ No es palíndromo'; }],
  ['iniciales', (t) => t.split(/\s+/).map((w) => w[0]?.toUpperCase()).join('.') + '.'],
  ['acronimo', (t) => t.split(/\s+/).map((w) => w[0]?.toUpperCase()).join('')],
  ['ordenarpalabras', (t) => t.split(/\s+/).sort().join(' ')],
  ['palabramaslarga', (t) => t.split(/\s+/).sort((a, b) => b.length - a.length)[0]],
  ['repetirtexto', (t) => t.repeat(3)],
  ['encuadrar', (t) => '┌' + '─'.repeat(t.length + 2) + '┐\n│ ' + t + ' │\n└' + '─'.repeat(t.length + 2) + '┘'],
  ['urlencode', (t) => encodeURIComponent(t)],
  ['urldecode', (t) => { try { return decodeURIComponent(t); } catch { return t; } }],
  ['slug', (t) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-')],
  ['sinacentos', (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')],
  ['emojificar', (t) => t.replace(/amor/gi,'❤️').replace(/fuego/gi,'🔥').replace(/gato/gi,'🐱').replace(/perro/gi,'🐶').replace(/sol/gi,'☀️').replace(/luna/gi,'🌙')],
  ['contarfrases', (t) => String(t.split(/[.!?]+/).filter((s) => s.trim()).length)],
  ['primerapalabra', (t) => t.trim().split(/\s+/)[0]],
  ['ultimapalabra', (t) => t.trim().split(/\s+/).at(-1)],
  ['mezclarletras', (t) => [...t].sort(() => Math.random() - 0.5).join('')],
  ['vocalespori', (t) => t.replace(/[aeouáéóú]/gi, 'i')],
  ['burbuja', (t) => '💬 ' + t],
  ['negrita', (t) => `*${t}*`], ['cursiva', (t) => `_${t}_`], ['tachado', (t) => `~${t}~`],
  ['monoespaciado', (t) => '\`\`\`' + t + '\`\`\`'],
];
for (const [nombre, fn] of TEXTO) {
  cmd([nombre], async ({ input, reply }) => {
    const t = need(input, `${nombre} hola mundo`);
    await reply({ text: String(fn(t)).slice(0, 3500) });
  });
}

// ---------------------------------------------------------------- generadores
const TEMAS = {
  amor: ['El amor es la energía más fuerte. ❤️', 'Contigo, hasta el lunes es viernes. 💘', 'Eres mi canción favorita. 🎵'],
  motivacion: ['Tú puedes, un paso a la vez. 💪', 'La disciplina vence al talento. 🔥', 'Hoy es un buen día para empezar. 🌅'],
  amistad: ['Un amigo es un tesoro. 🤝', 'La amistad duplica las alegrías. 🌸', 'Gracias por estar siempre. 💛'],
  anime: ['¡Nunca te rindas, ese es mi camino ninja! 🍥', 'La energía maldita crece protegiendo a otros. ⚔️', '¡Plus Ultra! 💥'],
  vida: ['La vida es corta, descarga buena música. 🎧', 'Respira, todo pasa. 🌙', 'Haz más de lo que te hace feliz. ✨'],
  exito: ['El éxito es constancia disfrazada. 🏆', 'Trabaja en silencio, que el resultado haga ruido. 🚀', 'Cree en ti primero. 🌟'],
  humor: ['No soy vago, estoy en modo ahorro de energía. 😴', 'Mi cama y yo nos amamos, pero la alarma nos separa. ⏰', 'Dieta: mañana empiezo. 🍕'],
  noche: ['Que la luna cuide tus sueños. 🌙', 'Descansa, guerrero. ⚔️', 'Buenas noches, mañana se lucha. ✨'],
  manana: ['¡Buenos días! Café y a conquistar. ☀️', 'Nuevo día, nueva energía. 🌸', 'Despierta, el mundo te espera. 🚀'],
  suerte: ['Hoy la suerte está de tu lado. 🍀', 'Un golpe de suerte viene en camino. 🎰', 'Confía, algo bueno pasa hoy. ✨'],
};
for (const [tema, frases] of Object.entries(TEMAS)) {
  cmd([`frase${tema}`], async ({ reply }) => reply({ text: pick(frases) }));
}
const DATOS = {
  espacio: ['Un día en Venus dura más que su año. 🪐', 'Hay más estrellas que granos de arena en la Tierra. ✨', 'La Luna se aleja 3,8 cm por año. 🌙'],
  animales: ['El pulpo tiene tres corazones. 🐙', 'Los flamencos nacen grises. 🦩', 'Un caracol puede dormir 3 años. 🐌'],
  cuerpo: ['Tu nariz recuerda 50.000 olores. 👃', 'El hueso más pequeño está en el oído. 🦴', 'Parpadeas unas 20.000 veces al día. 👀'],
  historia: ['Cleopatra vivió más cerca del iPhone que de las pirámides. 🏺', 'La primera computadora pesaba 27 toneladas. 💻', 'Oxford es más vieja que el Imperio azteca. 🎓'],
  tecnologia: ['El primer dominio fue symbolics.com en 1985. 🌐', 'Hay más de 5.000 millones de usuarios de internet. 📱', 'El primer emoji se creó en 1999. 😀'],
  comida: ['La miel nunca caduca. 🍯', 'Las zanahorias eran moradas. 🥕', 'El maní es ingrediente de la dinamita. 🥜'],
  deporte: ['El fútbol es el deporte más visto del mundo. ⚽', 'Un maratón son 42,195 km. 🏃', 'Los Juegos Olímpicos modernos empezaron en 1896. 🏅'],
  musica: ['La canción más larga dura 639 años. 🎵', 'Beethoven compuso sordo. 🎼', 'El reguetón nació en Panamá y Puerto Rico. 🎧'],
  geografia: ['Rusia tiene 11 husos horarios. 🌍', 'El Sahara es casi tan grande como EE. UU. 🏜️', 'Islandia no tiene mosquitos. 🦟'],
  ciencia: ['El agua caliente puede congelarse más rápido. 🧊', 'Tu cuerpo tiene más bacterias que células. 🦠', 'La luz del Sol tarda 8 minutos en llegar. ☀️'],
};
for (const [tema, datos] of Object.entries(DATOS)) {
  cmd([`dato${tema}`], async ({ reply }) => reply({ text: `💡 ${pick(datos)}` }));
}
const NOMBRES = {
  anime: ['Yuta', 'Sakura', 'Naruto', 'Hinata', 'Gojo', 'Megumi', 'Rika', 'Akira', 'Yuki', 'Ren'],
  mascota: ['Cocardo', 'Pelusa', 'Rocky', 'Luna', 'Simba', 'Nala', 'Toby', 'Michi', 'Coco', 'Rex'],
  bebe: ['Mateo', 'Sofía', 'Lucas', 'Valentina', 'Benjamín', 'Isabella', 'Thiago', 'Emma'],
  usuario: ['dark', 'shadow', 'xX', 'pro', 'king', 'queen', 'ghost', 'neo', 'zero', 'luna'],
  banda: ['Energía Maldita', 'Los Cocardo', 'Neón Rosa', 'Medianoche', 'Ecos del Sur'],
  equipo: ['Los Invencibles', 'Cocardo FC', 'Tigres del Barrio', 'Real WhatsApp', 'Atlético Bot'],
};
for (const [tema, lista] of Object.entries(NOMBRES)) {
  cmd([`nombre${tema}`], async ({ reply }) => reply({ text: `🏷️ Nombre ${tema}: *${pick(lista)}*` }));
}
for (const caras of [4, 6, 8, 10, 12, 20, 100]) {
  cmd([`dado${caras}`], async ({ reply }) => reply({ text: `🎲 Dado de ${caras}: *${1 + Math.floor(Math.random() * caras)}*` }));
}
const GEN = [
  ['numeroaleatorio', async ({ input, reply }) => { const max = Math.max(2, Math.min(1e9, parseInt(input) || 100)); await reply({ text: `🎲 Número entre 1 y ${max}: *${1 + Math.floor(Math.random() * max)}*` }); }],
  ['clavenumerica', async ({ reply }) => reply({ text: `🔢 PIN: *${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}*` })],
  ['clavesegura', async ({ reply }) => { const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789!#$%&*'; await reply({ text: `🔐 \`${Array.from({ length: 20 }, () => pick([...c])).join('')}\`` }); }],
  ['colorhex', async ({ reply }) => reply({ text: `🎨 #${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0')}` })],
  ['colorrgb', async ({ reply }) => reply({ text: `🎨 rgb(${[0,1,2].map(() => Math.floor(Math.random() * 256)).join(', ')})` })],
  ['emojialeatorio', async ({ reply }) => reply({ text: pick(['😀','😎','🔥','🌸','⚔️','💀','🤣','🥰','👻','🚀','🎧','🍕','🐱','⚽','🎮']) })],
  ['kaomojialeatorio', async ({ reply }) => reply({ text: pick(['(づ｡•́‿•̀｡)づ','(✿◠‿◠)','(╯°□°)╯︵ ┻━┻','¯\\_(ツ)_/¯','(¬‿¬)','ʕ•ᴥ•ʔ','(◕‿◕)','UwU']) })],
  ['cartas', async ({ reply }) => reply({ text: `🃏 ${pick(['A','2','3','4','5','6','7','8','9','10','J','Q','K'])} de ${pick(['♠️','♥️','♦️','♣️'])}` })],
  ['ruleta', async ({ reply }) => reply({ text: `🎡 Ruleta: *${Math.floor(Math.random() * 37)}* ${pick(['🔴','⚫','🟢'])}` })],
  ['moneda2', async ({ reply }) => reply({ text: pick(['🪙 Cara', '🪙 Cruz']) })],
  ['sino', async ({ reply }) => reply({ text: pick(['✅ Sí', '❌ No', '🤔 Quizás']) })],
  ['elegir', async ({ input, reply }) => { const ops = need(input, 'elegir pizza, sushi, tacos').split(',').map((s) => s.trim()).filter(Boolean); await reply({ text: `🎯 Elijo: *${pick(ops)}*` }); }],
  ['ordenarazar', async ({ input, reply }) => { const ops = need(input, 'ordenarazar ana, luis, eva').split(',').map((s) => s.trim()).filter(Boolean); await reply({ text: `🔀 ${ops.sort(() => Math.random() - 0.5).join(' → ')}` }); }],
];
for (const [nombre, fn] of GEN) cmd([nombre], fn);

// ---------------------------------------------------------------- fechas
const FECHAS = [
  ['hoy', () => new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
  ['horaactual', () => new Date().toLocaleTimeString('es-AR')],
  ['anoactual', () => String(new Date().getFullYear())],
  ['mesactual', () => new Date().toLocaleDateString('es-AR', { month: 'long' })],
  ['diaactual', () => new Date().toLocaleDateString('es-AR', { weekday: 'long' })],
  ['diasdelano', () => { const h = new Date(); return String(Math.floor((h - new Date(h.getFullYear(), 0, 0)) / 86400000)); }],
  ['diasrestantesano', () => { const h = new Date(); return String(Math.ceil((new Date(h.getFullYear() + 1, 0, 1) - h) / 86400000)); }],
  ['semanaactual', () => { const h = new Date(); const ini = new Date(h.getFullYear(), 0, 1); return String(Math.ceil((((h - ini) / 86400000) + ini.getDay() + 1) / 7)); }],
  ['esbisiesto', () => { const a = new Date().getFullYear(); return (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0 ? '✅ Este año es bisiesto' : '❌ Este año no es bisiesto'; }],
  ['timestamp', () => String(Math.floor(Date.now() / 1000))],
  ['fechaunix', () => new Date().toISOString()],
  ['diasparanavidad', () => { const h = new Date(); let nav = new Date(h.getFullYear(), 11, 25); if (nav < h) nav = new Date(h.getFullYear() + 1, 11, 25); return `${Math.ceil((nav - h) / 86400000)} días 🎄`; }],
  ['diasparaanoNuevo'.toLowerCase(), () => { const h = new Date(); return `${Math.ceil((new Date(h.getFullYear() + 1, 0, 1) - h) / 86400000)} días 🎆`; }],
  ['estacion', () => { const m = new Date().getMonth(); return ['☀️ Verano','☀️ Verano','🍂 Otoño','🍂 Otoño','🍂 Otoño','❄️ Invierno','❄️ Invierno','❄️ Invierno','🌸 Primavera','🌸 Primavera','🌸 Primavera','☀️ Verano'][m] + ' (hemisferio sur)'; }],
];
for (const [nombre, fn] of FECHAS) {
  cmd([nombre], async ({ reply }) => reply({ text: `📅 ${fn()}` }));
}
const FECHA_INPUT = [
  ['diadelasemana', (f) => f.toLocaleDateString('es-AR', { weekday: 'long' })],
  ['edadexacta', (f) => `${Math.floor((Date.now() - f) / 31557600000)} años`],
  ['diasvividos', (f) => `${Math.floor((Date.now() - f) / 86400000)} días`],
  ['horasvividas', (f) => `${Math.floor((Date.now() - f) / 3600000)} horas`],
  ['signozodiacal', (f) => { const s = [['Capricornio',19],['Acuario',18],['Piscis',20],['Aries',19],['Tauro',20],['Géminis',20],['Cáncer',22],['Leo',22],['Virgo',22],['Libra',22],['Escorpio',21],['Sagitario',21]]; const m = f.getMonth(); return f.getDate() <= s[m][1] ? s[m][0] : s[(m + 1) % 12][0]; }],
];
for (const [nombre, fn] of FECHA_INPUT) {
  cmd([nombre], async ({ input, reply }) => {
    const f = new Date(need(input, `${nombre} 2000-05-20`));
    if (isNaN(f)) throw new Error(`Ejemplo: *${p}${nombre}* 2000-05-20`);
    await reply({ text: `📅 ${fn(f)}` });
  });
}

// ---------------------------------------------------------------- extra
const GRUPOS2 = {
  angulo: { grado: 1, radian: 57.2958, gradian: 0.9, vuelta: 360 },
  frecuencia: { hz: 1, khz: 1000, mhz: 1e6, ghz: 1e9 },
  potencia: { watio: 1, kw: 1000, mw: 1e6, caballo: 745.7 },
  voltaje: { milivoltio: 0.001, voltio: 1, kilovoltio: 1000 },
  corriente: { miliamperio: 0.001, amperio: 1, kiloamperio: 1000 },
  resistencia: { ohmio: 1, kiloohmio: 1000, megaohmio: 1e6 },
  flujo: { lmin: 1, lhora: 1 / 60, m3hora: 16.6667 },
  densidad2: { kgm3: 1, gcm3: 1000, glitro: 1 },
};
for (const unidades of Object.values(GRUPOS2)) {
  for (const [desde, fDesde] of Object.entries(unidades)) {
    for (const [hasta, fHasta] of Object.entries(unidades)) {
      if (desde === hasta) continue;
      const nombre = `${desde}a${hasta}`;
      cmd([nombre], async ({ input, reply }) => {
        const v = num(input, `${nombre} 10`);
        await reply({ text: `🔄 ${fmt(v)} ${desde} = *${fmt(v * fDesde / fHasta)} ${hasta}*` });
      });
    }
  }
}
for (let n = 21; n <= 30; n++) {
  cmd([`tabla${n}`], async ({ reply }) => {
    const lineas = Array.from({ length: 10 }, (_, i) => `${n} × ${i + 1} = ${n * (i + 1)}`);
    await reply({ text: `✖️ *Tabla del ${n}*\n${lineas.join('\n')}` });
  });
}
const EXTRA_GEN = [
  ['frasecine', ['🎬 “Que la fuerza te acompañe.”', '🎬 “Hasta el infinito y más allá.”', '🎬 “Yo soy tu padre.”']],
  ['fraselibro', ['📚 “En un lugar de la Mancha…”', '📚 “Ser o no ser, esa es la cuestión.”']],
  ['datomar', ['🌊 El océano Pacífico es más grande que toda la tierra firme junta.', '🐙 El calamar gigante tiene ojos del tamaño de un plato.']],
  ['datomontana', ['🏔️ El Everest crece unos 4 mm por año.', '🏔️ La montaña más alta del sistema solar está en Marte.']],
  ['nombreciudad', ['🌆 Nueva Cocardo', '🌆 Villa Energía', '🌆 Puerto Rosa']],
  ['nombreplaneta', ['🪐 Cocardia', '🪐 Neón-9', '🪐 Rosa Prime']],
  ['superpoder', ['🦸 Teletransportación', '🦸 Leer mentes', '🦸 Volar', '🦸 Controlar el tiempo']],
  ['profesionazar', ['💼 Astronauta', '💼 Chef', '💼 Programador', '💼 Veterinario']],
  ['comidaazar', ['🍕 Pizza', '🍔 Hamburguesa', '🍣 Sushi', '🌮 Tacos', '🍝 Pasta']],
  ['bebidaazar', ['🧋 Bubble tea', '☕ Café', '🧃 Jugo de naranja', '🥤 Gaseosa']],
  ['colorazar', ['🔴 Rojo', '🔵 Azul', '🟢 Verde', '🟣 Violeta', '🟡 Amarillo', '⚫ Negro']],
  ['animalazar', ['🦁 León', '🐼 Panda', '🦊 Zorro', '🐺 Lobo', '🦉 Búho']],
  ['paisazar', ['🇦🇷 Argentina', '🇯🇵 Japón', '🇪🇸 España', '🇲🇽 México', '🇧🇷 Brasil']],
  ['instrumentoazar', ['🎸 Guitarra', '🎹 Piano', '🥁 Batería', '🎻 Violín']],
  ['deporteazar', ['⚽ Fútbol', '🏀 Básquet', '🎾 Tenis', '🏊 Natación']],
];
for (const [nombre, lista] of EXTRA_GEN) {
  cmd([nombre], async ({ reply }) => reply({ text: pick(lista) }));
}
