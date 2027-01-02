// Menú interactivo HTML: documento .html que WhatsApp abre en su
// visor interno (mismo mecanismo que los juegos HTML). Un solo
// archivo, sin pedidos externos: CSS/JS/datos embebidos.
import { config } from './config.js';
import { CATEGORIAS } from './menu.js';
import { getBannerThumbnail } from './banner.js';

let cache = { clave: '', html: '' };

export function menuInteractivoHtml({ total = 0, comandos = [], prefijo = '' } = {}) {
  const p = prefijo || config.prefix;
  const clave = [config.botName, p, total, comandos.length].join('|');
  if (cache.clave === clave) return cache.html;

  let banner = '';
  try {
    const thumb = getBannerThumbnail();
    if (thumb && thumb.length > 100 && thumb.length < 180000) {
      banner = `data:image/jpeg;base64,${thumb.toString('base64')}`;
    }
  } catch { /* sin banner: gradiente */ }

  const datos = {
    bot: config.botName,
    prefijo: p,
    total: total || comandos.length,
    categorias: CATEGORIAS.map(([nombre, desc, cmds]) => ({
      nombre, desc,
      cmds: cmds.map(([nombres, d]) => ({ nombres, desc: d })),
    })),
    todos: comandos,
  };

  const html = `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>🎲 Menú ${esc(config.botName)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0;-webkit-tap-highlight-color:transparent}
body{font-family:system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;background:#0b141a;color:#e9edef;min-height:100vh}
header{position:relative;padding:22px 18px 16px;background:linear-gradient(160deg,#075e54,#128c7e 55%,#25d366);overflow:hidden}
header img.banner{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.35}
header .in{position:relative}
h1{font-size:26px;letter-spacing:.5px;text-shadow:0 2px 8px rgba(0,0,0,.45)}
.sub{opacity:.92;font-size:14px;margin-top:4px;text-shadow:0 1px 4px rgba(0,0,0,.4)}
.chip{display:inline-block;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.35);border-radius:999px;padding:3px 12px;font-size:13px;margin-top:10px}
.buscador{position:sticky;top:0;z-index:5;background:#111b21;padding:12px 14px 8px;box-shadow:0 4px 14px rgba(0,0,0,.35)}
.buscador input{width:100%;padding:13px 16px;border-radius:999px;border:1px solid #2a3942;background:#202c33;color:#e9edef;font-size:16px;outline:none}
.buscador input:focus{border-color:#25d366}
.pills{display:flex;gap:8px;overflow-x:auto;padding:12px 14px 4px;scrollbar-width:none}
.pills::-webkit-scrollbar{display:none}
.pill{flex:0 0 auto;padding:8px 16px;border-radius:999px;border:1px solid #2a3942;background:#202c33;color:#aebac1;font-size:14px;cursor:pointer}
.pill.activa{background:#00a884;border-color:#00a884;color:#fff;font-weight:600}
main{padding:14px}
.cat-titulo{font-size:18px;margin:14px 2px 2px}
.cat-desc{color:#8696a0;font-size:13px;margin:0 2px 12px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px}
.card{background:#1f2c34;border:1px solid #2a3942;border-radius:14px;padding:13px;cursor:pointer;transition:transform .08s,border-color .08s}
.card:active{transform:scale(.97);border-color:#25d366}
.card .cmd{font-weight:700;color:#25d366;font-size:15px;word-break:break-word}
.card .alias{color:#8696a0;font-size:12px;margin-top:2px;word-break:break-word}
.card .desc{color:#d1d7db;font-size:13px;margin-top:7px;line-height:1.35}
.vacio{text-align:center;color:#8696a0;padding:44px 20px;font-size:15px}
footer{text-align:center;color:#8696a0;font-size:13px;padding:22px 14px 34px}
.modal{position:fixed;inset:0;background:rgba(0,0,0,.65);display:none;align-items:flex-end;z-index:20}
.modal.abierto{display:flex}
.hoja{background:#1f2c34;width:100%;border-radius:20px 20px 0 0;padding:24px 20px 30px;animation:sube .18s ease-out}
@keyframes sube{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}
.hoja .cmd{font-size:22px;font-weight:800;color:#25d366;word-break:break-word}
.hoja .alias{color:#8696a0;margin-top:4px}
.hoja .desc{margin-top:12px;line-height:1.5;color:#d1d7db}
.hoja code{display:block;background:#111b21;border:1px solid #2a3942;border-radius:10px;padding:12px;margin-top:14px;font-size:15px;color:#e9edef;word-break:break-all}
.btn{display:block;width:100%;margin-top:16px;padding:14px;border:none;border-radius:999px;background:#00a884;color:#fff;font-size:16px;font-weight:700;cursor:pointer}
.btn.sec{background:#2a3942;color:#e9edef;margin-top:10px}
</style></head><body>
<header>${banner ? `<img class="banner" src="${banner}" alt="">` : ''}<div class="in">
<h1>🎲 MENÚ INTERACTIVO</h1>
<div class="sub">🍨 ${esc(config.botName)} · tu heladería de comandos</div>
<span class="chip">✧ ${datos.total} comandos · prefijo ${esc(p)}</span>
</div></header>
<div class="buscador"><input id="q" type="search" placeholder="🔎 Buscar comando..." autocomplete="off"></div>
<nav class="pills" id="pills"></nav>
<main id="main"></main>
<footer>🍨 ${esc(config.botName)} · Tocá un comando para ver cómo usarlo<br>También podés escribir <b>${esc(p)}menu texto</b> para el menú clásico</footer>
<div class="modal" id="modal"><div class="hoja" id="hoja"></div></div>
<script>
var D=${JSON.stringify(datos).replace(/</g, '\\u003c')};
var catActiva='Todas', q='';
var pills=document.getElementById('pills'), main=document.getElementById('main');
function norm(s){return s.toLowerCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g,'')}
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;')}
var nombres=['Todas'].concat(D.categorias.map(function(c){return c.nombre})).concat(['Todos']);
nombres.forEach(function(n){
  var b=document.createElement('button');b.className='pill'+(n===catActiva?' activa':'');b.textContent=n;
  b.onclick=function(){catActiva=n;render()};pills.appendChild(b);
});
document.getElementById('q').addEventListener('input',function(e){q=norm(e.target.value.trim());render()});
function tarjeta(cmd,alias,desc){
  var d=document.createElement('div');d.className='card';
  d.innerHTML='<div class="cmd">'+esc(D.prefijo+cmd)+'</div>'+(alias?'<div class="alias">'+esc(alias)+'</div>':'')+(desc?'<div class="desc">'+esc(desc)+'</div>':'');
  d.onclick=function(){detalle(cmd,alias,desc)};
  return d;
}
function render(){
  Array.prototype.forEach.call(pills.children,function(b){b.classList.toggle('activa',b.textContent===catActiva)});
  main.innerHTML='';var algo=false;
  if(catActiva==='Todos'||q){
    var lista=D.todos.filter(function(c){return !q||norm(c).indexOf(q)>-1});
    var descPor={};
    D.categorias.forEach(function(c){c.cmds.forEach(function(x){
      x.nombres.split(' • ').forEach(function(n){descPor[n.replace(/<[^>]*>/g,'').trim()]=x.desc});
    })});
    if(lista.length){algo=true;
      var t=document.createElement('div');t.className='cat-titulo';t.textContent=q?('🔎 '+lista.length+' resultado(s)'):'📋 Todos los comandos';main.appendChild(t);
      var g=document.createElement('div');g.className='grid';
      lista.slice(0,400).forEach(function(c){g.appendChild(tarjeta(c,'',descPor[c]||''))});
      main.appendChild(g);
      if(lista.length>400){var m=document.createElement('div');m.className='vacio';m.textContent='Mostrando 400 de '+lista.length+'. Buscá para filtrar.';main.appendChild(m)}
    }
  }else{
    D.categorias.forEach(function(c){
      if(catActiva!=='Todas'&&c.nombre!==catActiva)return;
      algo=true;
      var t=document.createElement('div');t.className='cat-titulo';t.textContent='『 '+c.nombre+' 』';main.appendChild(t);
      var ds=document.createElement('div');ds.className='cat-desc';ds.textContent=c.desc;main.appendChild(ds);
      var g=document.createElement('div');g.className='grid';
      c.cmds.forEach(function(x){
        var partes=x.nombres.split(' • ');
        g.appendChild(tarjeta(partes[0].replace(/<[^>]*>/g,'').trim(),partes.slice(1).join(' • '),x.desc));
      });
      main.appendChild(g);
    });
  }
  if(!algo)main.innerHTML='<div class="vacio">🍦 No encontré ese sabor...<br>Probá con otra búsqueda.</div>';
}
function detalle(cmd,alias,desc){
  var hoja=document.getElementById('hoja');
  hoja.innerHTML='<div class="cmd">'+esc(D.prefijo+cmd)+'</div>'
    +(alias?'<div class="alias">También: '+esc(alias.split(' • ').map(function(a){return D.prefijo+a}).join(' · '))+'</div>':'')
    +'<div class="desc">'+esc(desc||'Comando de '+D.bot+'. Escribilo en el chat y el bot te guía si necesita datos.')+'</div>'
    +'<code>'+esc(D.prefijo+cmd)+'</code>'
    +'<button class="btn" id="copiar">📋 Copiar comando</button>'
    +'<button class="btn sec" id="cerrar">Cerrar</button>';
  document.getElementById('modal').classList.add('abierto');
  document.getElementById('cerrar').onclick=cerrar;
  document.getElementById('copiar').onclick=function(){
    var txt=D.prefijo+cmd,b=this;
    function ok(){b.textContent='✅ ¡Copiado! Pegalo en el chat'}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(txt).then(ok).catch(ok)}
    else{var ta=document.createElement('textarea');ta.value=txt;document.body.appendChild(ta);ta.select();try{document.execCommand('copy')}catch(e){}ta.remove();ok()}
  };
}
function cerrar(){document.getElementById('modal').classList.remove('abierto')}
document.getElementById('modal').addEventListener('click',function(e){if(e.target===this)cerrar()});
render();
</script></body></html>`;
  cache = { clave, html };
  return html;
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
