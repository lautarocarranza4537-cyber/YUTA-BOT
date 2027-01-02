// Menú interactivo HTML: documento .html que WhatsApp abre en su
// visor interno (mismo mecanismo que los juegos HTML). Un solo
// archivo, sin pedidos externos y SIN JavaScript: el visor de
// WhatsApp puede bloquear scripts (la barra de buscar no funcionaba,
// pedido de Jonathan 2027-01-02), así que todo es HTML/CSS puro:
// pills de categorías como anclas y cada comando es un <details>
// que al tocarlo muestra para qué funciona, alias y ejemplo.
// Diseño épico premium (pedido de Jonathan: "hazlo más épico"):
// hero grande con su foto B/N, dorado + verde WhatsApp, brillo en
// tarjetas y animaciones CSS suaves.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { CATEGORIAS } from './menu.js';
import { getBannerThumbnail } from './banner.js';

// Foto de Cocardo que pasó Jonathan (B/N, delantal, lentes, señalando),
// optimizada a 760px/~67 KB y guardada como .b64 igual que el resto
// de assets/banners, para que viaje en el repo.
const fotoPath = join(
  dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'banners',
  'menu-cocardo-foto.jpg.b64',
);
let fotoCache; // undefined = sin cargar, '' = no hay foto
function fotoCocardo() {
  if (fotoCache !== undefined) return fotoCache;
  fotoCache = '';
  try {
    if (existsSync(fotoPath)) {
      const b64 = readFileSync(fotoPath, 'utf8').replace(/\s+/g, '');
      const buf = Buffer.from(b64, 'base64');
      // JPEG válido y tamaño razonable para embeber en el HTML.
      if (buf.length > 1000 && buf.length < 250000
        && buf[0] === 0xff && buf[1] === 0xd8) {
        fotoCache = `data:image/jpeg;base64,${b64}`;
        return fotoCache;
      }
    }
    // Respaldo: miniatura del banner del menú de texto.
    const thumb = getBannerThumbnail();
    if (thumb && thumb.length > 100 && thumb.length < 180000) {
      fotoCache = `data:image/jpeg;base64,${thumb.toString('base64')}`;
    }
  } catch { /* sin foto: gradiente */ }
  return fotoCache;
}

const ICONOS = {
  'Info-Bot': '🤖', Buscadores: '🔎', Descargas: '⬇️', Stickers: '🩷',
  Herramientas: '🛠️', Perfil: '👤', Grupos: '👥', Juegos: '🎮',
  Anime: '🌸', 'Colección': '🃏',
};

// Miniatura JPEG chica (192px/~5 KB) de la misma foto, para el
// jpegThumbnail del documento: algunos WhatsApp muestran mejor la
// tarjeta del archivo con vista previa. No afecta cómo se abre el
// HTML (eso depende del visor/app del teléfono receptor).
const thumbPath = join(
  dirname(fileURLToPath(import.meta.url)), '..', 'assets', 'banners',
  'menu-cocardo-thumb.jpg.b64',
);
let thumbCache;
export function menuInteractivoThumbnail() {
  if (thumbCache !== undefined) return thumbCache;
  thumbCache = null;
  try {
    if (existsSync(thumbPath)) {
      const buf = Buffer.from(readFileSync(thumbPath, 'utf8').replace(/\s+/g, ''), 'base64');
      if (buf.length > 100 && buf.length < 30000 && buf[0] === 0xff && buf[1] === 0xd8) {
        thumbCache = buf;
      }
    }
  } catch { /* sin miniatura: documento común */ }
  return thumbCache;
}

let cache = { clave: '', html: '' };

export function menuInteractivoHtml({ total = 0, comandos = [], prefijo = '' } = {}) {
  const p = prefijo || config.prefix;
  const totalReal = total || comandos.length;
  const clave = [config.botName, p, totalReal].join('|');
  if (cache.clave === clave) return cache.html;

  const foto = fotoCocardo();
  const listados = CATEGORIAS.reduce((n, [, , cmds]) => n + cmds.length, 0);
  const nombreCorto = String(config.botName || 'Cocardo').split(/\s+/)[0].toUpperCase();

  const pills = CATEGORIAS.map(([nombre], i) =>
    `<a class="pill" href="#cat-${i}">${ICONOS[nombre] || '✦'} ${esc(nombre)}</a>`).join('');

  let ordenTarjeta = 0;
  const secciones = CATEGORIAS.map(([nombre, desc, cmds], i) => `
<section id="cat-${i}" style="--s:${i}">
<div class="cat-cab">
<span class="cat-num">${String(i + 1).padStart(2, '0')}</span>
<span class="cat-ico">${ICONOS[nombre] || '✦'}</span>
<div class="cat-txt"><h2>${esc(nombre)}</h2><p>${esc(desc)}</p></div>
<span class="cat-cant">${cmds.length}</span>
</div>
<div class="grid">${cmds.map(([nombres, d]) => tarjeta(nombres, d, p, ordenTarjeta++)).join('')}</div>
</section>`).join('');

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>Cocardo</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
html{scroll-behavior:smooth}
body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:#e9edef;min-height:100vh;
background:
radial-gradient(620px 420px at 110% -60px,rgba(37,211,102,.20),transparent 62%),
radial-gradient(560px 420px at -20% 34%,rgba(212,175,55,.13),transparent 60%),
radial-gradient(640px 460px at 115% 72%,rgba(0,168,132,.16),transparent 62%),
linear-gradient(180deg,#07130f,#0b141a 340px,#0a1016)}
/* ---------- HERO ---------- */
header{position:relative;overflow:hidden;background:linear-gradient(160deg,#04382f,#075e54 45%,#0b3d2e)}
header img.foto{display:block;width:100%;height:470px;object-fit:cover;object-position:50% 24%;
filter:grayscale(1) contrast(1.14) brightness(1.02);animation:heroZoom 9s ease-out both}
@keyframes heroZoom{from{transform:scale(1.09)}to{transform:scale(1)}}
header .tinte{position:absolute;inset:0;background:
linear-gradient(180deg,rgba(4,56,47,.30),transparent 34%,transparent 52%,rgba(7,19,15,.88) 84%,#07130f),
linear-gradient(115deg,rgba(212,175,55,.20),transparent 46%,rgba(37,211,102,.22))}
header .marco{position:absolute;inset:12px;border:1.5px solid rgba(212,175,55,.55);border-radius:22px;pointer-events:none;
box-shadow:inset 0 0 0 1px rgba(0,0,0,.35),0 0 26px rgba(212,175,55,.16)}
.flota{position:absolute;font-size:30px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.5));animation:flota 3.6s ease-in-out infinite}
.flota.a{top:34px;left:26px}.flota.b{top:96px;right:28px;font-size:24px;animation-delay:-1.2s}
.flota.c{top:190px;left:20px;font-size:20px;animation-delay:-2.1s}
@keyframes flota{0%,100%{transform:translateY(0) rotate(-5deg)}50%{transform:translateY(-13px) rotate(6deg)}}
.velo{position:absolute;left:0;right:0;bottom:0;padding:20px 22px 26px;text-align:center}
header.sin-foto .velo{position:relative;padding:64px 22px 34px}
.badge{display:inline-block;padding:5px 16px;border-radius:999px;font-size:12px;font-weight:800;letter-spacing:2.6px;
color:#1a1405;background:linear-gradient(92deg,#8a6d1f,#d4af37 32%,#ffe9a3 50%,#d4af37 68%,#8a6d1f);
background-size:220% 100%;animation:oro 3.4s linear infinite;box-shadow:0 6px 18px rgba(212,175,55,.35)}
@keyframes oro{from{background-position:0 0}to{background-position:220% 0}}
h1{margin-top:14px;font-size:52px;line-height:.98;font-weight:900;letter-spacing:1px;text-transform:uppercase;
color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.35),0 10px 30px rgba(0,0,0,.65)}
h1 .oro{display:block;font-size:34px;letter-spacing:7px;
background:linear-gradient(92deg,#b8912c,#ffe9a3 45%,#d4af37 70%,#fff3c4);
-webkit-background-clip:text;background-clip:text;-webkit-text-fill-color:transparent;color:#ffe9a3}
.sub{margin-top:10px;font-size:15px;font-weight:600;color:#eafff3;text-shadow:0 2px 8px rgba(0,0,0,.7)}
.sub b{color:#25d366}
.chips{margin-top:16px;display:flex;gap:8px;justify-content:center;flex-wrap:wrap}
.chip{display:inline-block;padding:7px 15px;border-radius:999px;font-size:13px;font-weight:700;
background:rgba(4,20,15,.66);border:1px solid rgba(212,175,55,.65);color:#ffe9a3;
box-shadow:0 6px 16px rgba(0,0,0,.35)}
.chip.verde{border-color:rgba(37,211,102,.7);color:#b9ffd2}
.linea{height:3px;margin:0;background:linear-gradient(90deg,transparent,#d4af37,#25d366,#d4af37,transparent)}
/* ---------- PILLS ---------- */
.pills{position:sticky;top:0;z-index:5;display:flex;gap:9px;overflow-x:auto;padding:13px 14px;
background:rgba(9,18,16,.94);border-bottom:1px solid rgba(212,175,55,.28);
box-shadow:0 10px 24px rgba(0,0,0,.45);scrollbar-width:none}
.pills::-webkit-scrollbar{display:none}
.pill{flex:0 0 auto;padding:9px 17px;border-radius:999px;font-size:14px;font-weight:700;text-decoration:none;color:#e9edef;
background:linear-gradient(180deg,#24363f,#16232b);border:1px solid rgba(212,175,55,.38);
box-shadow:inset 0 1px 0 rgba(255,255,255,.10),0 5px 12px rgba(0,0,0,.32)}
.pill:active{background:linear-gradient(180deg,#00c896,#008f6f);border-color:#25d366;color:#fff}
/* ---------- SECCIONES ---------- */
main{padding:4px 14px 10px}
section{scroll-margin-top:70px;padding-top:8px}
.cat-cab{position:relative;display:flex;align-items:center;gap:13px;margin:24px 2px 14px;padding:15px 16px;
border-radius:18px;overflow:hidden;
background:linear-gradient(115deg,rgba(7,94,84,.78),rgba(17,27,33,.92) 58%,rgba(58,45,10,.72));
border:1px solid rgba(212,175,55,.42);box-shadow:0 12px 26px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.12)}
.cat-cab:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;
background:linear-gradient(180deg,#ffe9a3,#d4af37,#25d366)}
.cat-num{position:absolute;right:8px;top:-14px;font-size:64px;font-weight:900;color:rgba(255,255,255,.07);letter-spacing:-2px}
.cat-ico{flex:0 0 auto;width:52px;height:52px;display:flex;align-items:center;justify-content:center;font-size:27px;
border-radius:16px;background:linear-gradient(145deg,#25d366,#075e54);border:1px solid rgba(255,233,163,.65);
box-shadow:0 8px 18px rgba(0,0,0,.4),inset 0 1px 0 rgba(255,255,255,.35)}
.cat-txt{position:relative;flex:1;min-width:0}
.cat-txt h2{font-size:21px;font-weight:900;letter-spacing:.4px;text-transform:uppercase;color:#fff;
text-shadow:0 2px 10px rgba(0,0,0,.5)}
.cat-txt p{color:#c8d6cf;font-size:13px;margin-top:2px;line-height:1.35}
.cat-cant{position:relative;flex:0 0 auto;min-width:38px;text-align:center;padding:6px 9px;border-radius:999px;
font-size:14px;font-weight:900;color:#1a1405;background:linear-gradient(180deg,#ffe9a3,#d4af37);
box-shadow:0 6px 14px rgba(212,175,55,.3)}
/* ---------- TARJETAS ---------- */
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(152px,1fr));gap:11px;align-items:start}
details.card{position:relative;border-radius:16px;overflow:hidden;
background:linear-gradient(165deg,#263842,#141f27 62%);
border:1px solid rgba(212,175,55,.30);
box-shadow:0 9px 20px rgba(0,0,0,.36),inset 0 1px 0 rgba(255,255,255,.09)}
details.card:before{content:"";position:absolute;inset:0;pointer-events:none;
background:linear-gradient(115deg,transparent 32%,rgba(255,255,255,.13) 48%,transparent 63%);
transform:translateX(-130%)}
details.card[open]{border-color:#25d366;grid-column:span 2;
box-shadow:0 14px 30px rgba(0,0,0,.45),0 0 0 1px rgba(37,211,102,.35),0 0 24px rgba(37,211,102,.16)}
details.card[open]:before{animation:brillo .85s ease-out}
@keyframes brillo{to{transform:translateX(130%)}}
@media(max-width:359px){details.card[open]{grid-column:span 1}h1{font-size:43px}h1 .oro{font-size:28px}}
summary{list-style:none;cursor:pointer;padding:14px 14px 12px;position:relative}
summary::-webkit-details-marker{display:none}
summary .cmd{font-weight:900;color:#2fe07c;font-size:16px;word-break:break-word;
text-shadow:0 0 14px rgba(37,211,102,.28)}
summary .alias{color:#93a7b1;font-size:12px;margin-top:3px;word-break:break-word;line-height:1.4}
summary .toca{display:flex;align-items:center;gap:6px;color:#d8c27a;font-size:11px;font-weight:700;
letter-spacing:.4px;margin-top:11px;text-transform:uppercase}
summary .flecha{display:inline-block;transition:transform .25s;color:#25d366;font-size:13px}
details.card[open] summary .flecha{transform:rotate(180deg)}
details.card[open] summary .toca .txt{display:none}
.detalle{position:relative;margin:0 10px 12px;padding:13px;border-radius:13px;
background:linear-gradient(180deg,rgba(0,168,132,.13),rgba(9,18,16,.72));
border:1px solid rgba(37,211,102,.30);animation:abre .28s ease-out both}
@keyframes abre{from{opacity:0;transform:translateY(-7px)}to{opacity:1;transform:none}}
.detalle .desc{color:#eef6f1;font-size:14.5px;line-height:1.5}
.detalle .alias2{color:#a9bcc4;font-size:13px;margin-top:9px;line-height:1.45;word-break:break-word}
.detalle .alias2 b{color:#ffe9a3}
.detalle .ej{color:#d8c27a;font-size:11px;font-weight:800;margin-top:13px;text-transform:uppercase;letter-spacing:1.4px}
.detalle code{display:block;margin-top:7px;padding:12px;border-radius:11px;font-size:15.5px;font-weight:700;
color:#b9ffd2;background:#07130f;border:1px solid rgba(212,175,55,.45);
box-shadow:inset 0 0 18px rgba(37,211,102,.10);word-break:break-all}
/* ---------- FOOTER ---------- */
footer{margin:30px 14px 38px;padding:24px 18px;text-align:center;border-radius:20px;
background:linear-gradient(150deg,rgba(7,94,84,.72),rgba(17,27,33,.94) 60%,rgba(58,45,10,.66));
border:1px solid rgba(212,175,55,.45);box-shadow:0 14px 30px rgba(0,0,0,.4);
color:#c8d6cf;font-size:13.5px;line-height:1.75}
footer .grande{font-size:19px;font-weight:900;color:#fff;letter-spacing:.5px}
footer b{color:#2fe07c}
footer .oro{color:#ffe9a3;font-weight:800}

/* ---------- ANIMACIONES FLUIDAS (CSS puro, sin JS) ---------- */
/* Barra de progreso de lectura + botón volver arriba */
.progreso{position:fixed;left:0;top:0;height:3px;width:100%;z-index:30;transform-origin:0 50%;
background:linear-gradient(90deg,#d4af37,#25d366,#ffe9a3);transform:scaleX(0)}
.arriba{position:fixed;right:16px;bottom:18px;z-index:30;width:48px;height:48px;border-radius:50%;
display:flex;align-items:center;justify-content:center;text-decoration:none;font-size:22px;font-weight:900;
color:#1a1405;background:linear-gradient(160deg,#ffe9a3,#d4af37);border:1px solid rgba(255,255,255,.5);
box-shadow:0 12px 26px rgba(0,0,0,.5),0 0 20px rgba(212,175,55,.35);animation:flota 3.2s ease-in-out infinite}
.arriba:active{transform:scale(.92)}
/* Hero: entrada escalonada del texto */
.badge{animation:oro 3.4s linear infinite,sube .8s .05s cubic-bezier(.2,.8,.2,1) both}
h1{animation:sube .9s .16s cubic-bezier(.2,.8,.2,1) both}
.sub{animation:sube .9s .30s cubic-bezier(.2,.8,.2,1) both}
.chips{animation:sube .9s .44s cubic-bezier(.2,.8,.2,1) both}
@keyframes sube{from{opacity:0;transform:translateY(26px)}to{opacity:1;transform:none}}
.linea{background-size:220% 100%;animation:oro 4.5s linear infinite}
/* Pills y tarjetas: transiciones al tocar */
.pill{transition:transform .18s ease,background .25s ease,border-color .25s ease,box-shadow .25s ease}
.pill:active{transform:scale(.94)}
details.card{transition:transform .2s ease,border-color .3s ease,box-shadow .3s ease}
details.card:active{transform:scale(.975)}
summary{transition:background .25s ease}
summary:active{background:rgba(37,211,102,.10)}
summary .cmd{transition:color .25s ease,text-shadow .25s ease}
details.card[open] summary .cmd{color:#7dffb0;text-shadow:0 0 20px rgba(37,211,102,.55)}
summary .flecha{animation:rebota 1.8s ease-in-out infinite}
details.card[open] summary .flecha{animation:none}
@keyframes rebota{0%,100%{transform:translateY(0)}50%{transform:translateY(3px)}}
/* Expansión suave del detalle */
.detalle{transform-origin:50% 0}
details.card[open] .detalle{animation:abre .38s cubic-bezier(.2,.9,.25,1.15) both}
@keyframes abre{from{opacity:0;transform:translateY(-10px) scaleY(.92)}to{opacity:1;transform:none}}
/* Brillo dorado recorriendo la cabecera de categoría */
.cat-cab:after{content:"";position:absolute;inset:0;pointer-events:none;
background:linear-gradient(115deg,transparent 35%,rgba(255,233,163,.16) 50%,transparent 65%);
background-size:240% 100%;animation:oro 5.5s linear infinite}
.cat-ico{animation:flota 4.4s ease-in-out infinite}
/* Entrada de secciones/tarjetas al desplazar (donde el visor lo soporta;
   si no, quedan visibles normales: mejora progresiva, nada se esconde) */
@supports (animation-timeline: view()){
  .cat-cab{animation:entraIzq .7s cubic-bezier(.2,.8,.2,1) both;animation-timeline:view();animation-range:entry 0% entry 55%}
  details.card{animation:entraCard .65s cubic-bezier(.2,.8,.2,1) both;animation-timeline:view();
    animation-range:entry 0% entry 60%;animation-delay:calc(var(--i,0)*28ms)}
  footer{animation:sube .8s ease-out both;animation-timeline:view();animation-range:entry 0% entry 60%}
  .progreso{animation:progreso linear both;animation-timeline:scroll(root)}
  header img.foto{animation:heroParallax linear both;animation-timeline:scroll(root)}
}
@keyframes entraIzq{from{opacity:0;transform:translateX(-34px)}to{opacity:1;transform:none}}
@keyframes entraCard{from{opacity:0;transform:translateY(30px) scale(.96)}to{opacity:1;transform:none}}
@keyframes progreso{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes heroParallax{from{transform:scale(1.10) translateY(0)}to{transform:scale(1.16) translateY(56px)}}
/* Respaldo para visores WebView viejos sin grid/sticky modernos:
   el menú se sigue viendo y tocando, solo más simple. */
@supports not (display:grid){
  .grid{display:block}
  details.card{margin:0 0 11px}
  details.card[open]{grid-column:auto}
}
@supports not (position:sticky){
  .pills{position:relative}
}
/* Respeto a quien prefiere menos movimiento */
@media (prefers-reduced-motion: reduce){
  *,*:before,*:after{animation-duration:.01ms!important;animation-iteration-count:1!important;
    transition-duration:.01ms!important;scroll-behavior:auto!important}
  html{scroll-behavior:auto}
}
</style></head><body>
<header id="top"${foto ? '' : ' class="sin-foto"'}>${foto ? `<img class="foto" src="${foto}" alt="Cocardo"><div class="tinte"></div><div class="marco"></div><span class="flota a">🍨</span><span class="flota b">🍦</span><span class="flota c">✦</span>` : ''}<div class="velo">
<span class="badge">✦ LA HELADERÍA OFICIAL ✦</span>
<h1>${esc(nombreCorto)}</h1>
<div class="sub">🍨 <b>${esc(config.botName)}</b> · todos los sabores, un solo lugar</div>
<div class="chips"><span class="chip">✧ ${totalReal} comandos</span><span class="chip verde">Prefijo&nbsp; ${esc(p)}</span><span class="chip">👆 Tocá y descubrí</span></div>
</div></header>
<div class="linea"></div><div class="progreso"></div><a class="arriba" href="#top" aria-label="Volver arriba">↑</a>
<nav class="pills">${pills}</nav>
<main>${secciones}
</main>
<footer><div class="grande">🍨 ${esc(config.botName)}</div>
Tocá cualquier comando para ver <span class="oro">para qué funciona</span>${totalReal > listados ? `<br>Y ${totalReal - listados} sabores más: buscalos con <b>${esc(p)}ayuda</b> &lt;comando&gt;` : ''}<br>Menú clásico: <b>${esc(p)}menu texto</b></footer>
</body></html>`;
  cache = { clave, html };
  return html;
}

// Una tarjeta <details>: cerrada muestra comando + alias; al tocarla
// se abre con la descripción (para qué funciona), alias con prefijo
// y ejemplo de uso. Sin JS: lo hace el navegador/visor solo.
function tarjeta(nombres, desc, p, orden = 0) {
  const partes = nombres.split(' • ').map((s) => s.trim()).filter(Boolean);
  const principal = partes[0] || nombres;
  const alias = partes.slice(1);
  const sinPrefijo = principal.startsWith('+') || principal.startsWith('bot ');
  const titulo = sinPrefijo ? principal : p + principal;
  const aliasTexto = alias
    .map((a) => (a.startsWith('bot ') ? a : p + a)).join(' · ');
  const ejemplo = sinPrefijo && principal.startsWith('+') ? '' : titulo;
  return `<details class="card" style="--i:${orden % 12}"><summary>`
    + `<div class="cmd">${esc(titulo)}</div>`
    + (aliasTexto ? `<div class="alias">${esc(aliasTexto)}</div>` : '')
    + `<div class="toca"><span class="flecha">▾</span><span class="txt">Tocá · para qué funciona</span></div></summary>`
    + `<div class="detalle"><div class="desc">${esc(desc)}</div>`
    + (aliasTexto ? `<div class="alias2"><b>También:</b> ${esc(aliasTexto)}</div>` : '')
    + (ejemplo ? `<div class="ej">✦ Ejemplo</div><code>${esc(ejemplo)}</code>` : '')
    + `</div></details>`;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
