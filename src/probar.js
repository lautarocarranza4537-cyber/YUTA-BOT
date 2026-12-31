// Página de pruebas manuales de comandos: ejecuta handleCommand con un
// socket falso que captura lo que el bot respondería en WhatsApp.
// Protegida por API_KEY en api.js; comandos peligrosos bloqueados.
import { handleCommand, ALL_COMMANDS } from './commands.js';
import { setBotOn } from './chat-state.js';
import { config } from './config.js';

const BLOQUEADOS = new Set([
  'backup', 'restaurar', 'setprefix', 'setname', 'setbanner', 'reload',
  'reiniciar', 'tagall', 'close', 'open', 'kick', 'add', 'promote',
  'demote', 'limpiarcache', 'borrarrecordatorio',
]);
const JID_PRUEBA = '5493513157041@s.whatsapp.net';
let correlativo = 0;

function resumirContenido(content) {
  if (!content || typeof content !== 'object') return { tipo: 'texto', texto: String(content ?? '') };
  if (content.react) return { tipo: 'reaccion', texto: content.react.text || '' };
  const salida = { tipo: 'texto', texto: content.text || content.caption || '' };
  for (const [campo, tipo] of [['image', 'imagen'], ['video', 'video'], ['audio', 'audio'], ['document', 'documento'], ['sticker', 'sticker']]) {
    const valor = content[campo];
    if (!valor) continue;
    salida.tipo = tipo;
    if (Buffer.isBuffer(valor)) {
      salida.bytes = valor.length;
      if (valor.length <= 8 * 1024 * 1024) {
        const mime = content.mimetype || (tipo === 'imagen' ? 'image/jpeg' : tipo === 'video' ? 'video/mp4' : tipo === 'audio' ? 'audio/mpeg' : 'application/octet-stream');
        salida.dataUrl = `data:${mime};base64,${valor.toString('base64')}`;
      }
    } else if (valor?.url) salida.url = valor.url;
    if (content.fileName) salida.nombre = content.fileName;
  }
  if (content.poll) { salida.tipo = 'encuesta'; salida.texto = content.poll.name || ''; }
  return salida;
}

export async function probarComando(textoCrudo, getState = () => 'prueba') {
  const texto = String(textoCrudo || '').trim().slice(0, 500);
  if (!texto) return { ok: false, error: 'Escribí un comando, ej: ¢ping' };
  const comando = texto.replace(/^[¢/!#.*]/, '').split(/\s+/)[0].toLowerCase();
  if (BLOQUEADOS.has(comando)) {
    return { ok: false, error: `¢${comando} está bloqueado en la página de pruebas por seguridad.` };
  }
  setBotOn(JID_PRUEBA, true);
  const respuestas = [];
  const sock = {
    user: { id: `${config.pairingNumber}:1@s.whatsapp.net` },
    sendMessage: async (_jid, content) => { respuestas.push(resumirContenido(content)); return { key: { id: `prueba-${++correlativo}` } }; },
    groupMetadata: async () => ({ subject: 'Grupo de prueba', participants: [{ id: JID_PRUEBA, admin: 'admin' }] }),
    profilePictureUrl: async () => { throw new Error('sin foto'); },
    onWhatsApp: async () => [{ exists: true, jid: JID_PRUEBA }],
  };
  const message = {
    key: { remoteJid: JID_PRUEBA, fromMe: true, id: `prueba-${Date.now()}`, participant: JID_PRUEBA },
    message: { conversation: texto },
    pushName: 'Jonathan (prueba)',
  };
  const inicio = Date.now();
  let resultado;
  try {
    resultado = await Promise.race([
      handleCommand(sock, message, getState),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout de 120 s')), 120_000)),
    ]);
  } catch (e) {
    return { ok: false, ms: Date.now() - inicio, error: String(e.message || e), respuestas };
  }
  return {
    ok: resultado !== false && respuestas.some((r) => r.tipo !== 'reaccion'),
    ms: Date.now() - inicio,
    reconocido: resultado !== false,
    respuestas,
  };
}

export function listaComandos() {
  return ALL_COMMANDS().sort();
}

export function comandosBloqueados() {
  return [...BLOQUEADOS];
}

export function paginaProbar() {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${config.botName}</title>
<style>
*{box-sizing:border-box}body{font-family:system-ui,-apple-system,sans-serif;margin:0;background:#0b141a;color:#e9edef;height:100dvh;display:flex;flex-direction:column}
header{background:#1f2c34;padding:10px 14px;display:flex;align-items:center;gap:12px}
.avatar{width:42px;height:42px;border-radius:50%;background:linear-gradient(135deg,#00a884,#7c4dff);display:grid;place-items:center;font-size:22px;flex:none}
header h1{font-size:17px;margin:0}header small{color:#8696a0}
header button{margin-left:auto;background:#00a884;color:#fff;border:0;border-radius:999px;padding:8px 14px;font-weight:700;cursor:pointer}
#chat{flex:1;overflow-y:auto;padding:16px 12px;background:#0b141a;background-image:radial-gradient(#ffffff08 1px,transparent 1px);background-size:22px 22px}
.burbuja{max-width:82%;padding:8px 10px 6px;border-radius:10px;margin:4px 0;white-space:pre-wrap;word-break:break-word;font-size:15px;line-height:1.35;position:relative;clear:both}
.yo{background:#005c4b;float:right;border-top-right-radius:0}
.bot{background:#1f2c34;float:left;border-top-left-radius:0}
.hora{display:block;text-align:right;font-size:11px;color:#ffffff99;margin-top:2px}
.estado{font-size:12px;color:#8696a0;text-align:center;clear:both;margin:8px 0}
img,video{max-width:100%;border-radius:8px;display:block}audio{width:240px;max-width:100%}
.doc{background:#111b21;border-radius:8px;padding:10px}
#escribiendo{display:none;color:#00a884;font-size:13px;padding:2px 16px}
footer{background:#1f2c34;padding:8px;display:flex;gap:8px;align-items:center}
footer input{flex:1;background:#2a3942;border:0;border-radius:999px;padding:13px 16px;color:#e9edef;font-size:16px;outline:none}
#enviar{width:48px;height:48px;border-radius:50%;background:#00a884;border:0;color:#fff;font-size:20px;cursor:pointer;flex:none}
#panel{display:none;background:#111b21;padding:10px;max-height:45dvh;overflow-y:auto}
#panel input{width:100%;background:#2a3942;border:0;border-radius:999px;padding:11px 14px;color:#e9edef;font-size:15px;outline:none;margin-bottom:8px}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{background:#2a3942;color:#e9edef;padding:6px 10px;border-radius:999px;font-size:13px;cursor:pointer}
.acciones{display:flex;gap:8px;margin:8px 0}
.acciones button{flex:1;background:#00a884;color:#fff;border:0;border-radius:999px;padding:10px;font-weight:700;cursor:pointer}
small.nota{color:#8696a0}
</style></head><body>
<header><div class="avatar">🌴</div><div><h1>${config.botName}</h1><small id="presencia">en línea · página de pruebas</small></div>
<button id="toggle">Comandos</button></header>
<div id="panel">
<input id="claveInput" placeholder="🔑 Pegá tu API_KEY de Cloady acá (una sola vez)">
<div class="acciones"><button id="guardarClave">Guardar clave</button></div>
<input id="buscar" placeholder="🔎 Buscar entre todos los comandos…">
<div class="acciones"><button id="batch">▶ Batería segura</button><button id="todos">▶▶ Probar TODOS</button></div>
<small class="nota" id="total">Cargando…</small>
<div class="chips" id="chips"></div>
</div>
<div id="chat"></div>
<div id="escribiendo">Cocardo está escribiendo…</div>
<footer><input id="cmd" placeholder="Escribí un comando, ej: ${config.prefix}play lofi" autocomplete="off"><button id="enviar">➤</button></footer>
<script>
const $=id=>document.getElementById(id);
let clave=new URLSearchParams(location.search).get('key')||localStorage.getItem('cocardoKey')||'';
if(clave)localStorage.setItem('cocardoKey',clave);
function pedirClave(){
  $('panel').style.display='block';
  $('claveInput').focus();
  estado('🔑 Falta la clave: pegá tu API_KEY de Cloady arriba y tocá Guardar clave');
}
async function api(ruta,opciones={}){
  const r=await fetch(ruta,{...opciones,headers:{'content-type':'application/json','x-api-key':clave}});
  const d=await r.json().catch(()=>({}));
  if(r.status===401){pedirClave();throw new Error('clave')}
  return d;
}
function cargarComandos(){
  api('/api/comandos').then(d=>{TODOS=d.comandos||[];BLOQUEADOS=new Set(d.bloqueados||[]);pintarChips()})
    .catch(()=>{$('total').textContent='Pegá tu API_KEY arriba para cargar los comandos.'});
}
function hora(){return new Date().toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit'})}
function burbuja(clase,html){
  const d=document.createElement('div');d.className='burbuja '+clase;d.innerHTML=html+'<span class="hora">'+hora()+(clase==='yo'?' ✓✓':'')+'</span>';
  $('chat').appendChild(d);$('chat').scrollTop=$('chat').scrollHeight;return d;
}
function estado(t){const d=document.createElement('div');d.className='estado';d.textContent=t;$('chat').appendChild(d);$('chat').scrollTop=$('chat').scrollHeight}
function escapar(t){return String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;')}
function formatoWA(t){
  return escapar(t)
    .replace(/\\*([^*\\n]+)\\*/g,'<b>$1</b>')
    .replace(/_([^_\\n]+)_/g,'<i>$1</i>')
    .replace(/~([^~\\n]+)~/g,'<s>$1</s>');
}
async function probar(texto){
  texto=texto.trim();if(!texto)return;
  burbuja('yo',escapar(texto));
  $('escribiendo').style.display='block';$('presencia').textContent='escribiendo…';
  try{
    const d=await api('/api/probar',{method:'POST',body:JSON.stringify({texto})});
    $('escribiendo').style.display='none';$('presencia').textContent='en línea · página de pruebas';
    if(d.error&&!(d.respuestas||[]).length){burbuja('bot','⚠️ '+escapar(d.error))}
    for(const r of d.respuestas||[]){
      if(r.tipo==='reaccion')continue;
      let html='';
      if(r.dataUrl&&r.tipo==='imagen')html+='<img src="'+r.dataUrl+'">';
      if(r.dataUrl&&r.tipo==='video')html+='<video controls autoplay muted loop src="'+r.dataUrl+'"></video>';
      if(r.dataUrl&&r.tipo==='audio')html+='<audio controls src="'+r.dataUrl+'"></audio>';
      if(r.tipo==='documento')html+='<div class="doc">📄 '+(r.nombre||'archivo')+(r.bytes?' · '+Math.round(r.bytes/1024)+' KB':'')+'</div>';
      if(r.tipo==='sticker')html+='<div class="doc">🩷 sticker'+(r.bytes?' · '+Math.round(r.bytes/1024)+' KB':'')+'</div>';
      if(r.texto)html+=formatoWA(r.texto);
      if(html)burbuja('bot',html);
    }
    estado((d.ok?'✅':'❌')+' '+texto+' · '+(d.ms??'?')+' ms');
  }catch(e){
    $('escribiendo').style.display='none';$('presencia').textContent='en línea · página de pruebas';
    burbuja('bot','⚠️ Falta tu clave. Tocá *Comandos* arriba, pegá tu API_KEY de Cloady y guardala.');
  }
}
$('enviar').onclick=()=>{probar($('cmd').value);$('cmd').value=''};
$('cmd').onkeydown=e=>{if(e.key==='Enter'){$('enviar').click()}};
$('toggle').onclick=()=>{$('panel').style.display=$('panel').style.display==='block'?'none':'block'};
$('batch').onclick=async()=>{$('panel').style.display='none';for(const c of ['${config.prefix}ping','${config.prefix}menu','${config.prefix}ayuda play','${config.prefix}dolar','${config.prefix}frase','${config.prefix}botinfo'])await probar(c)};
let TODOS=[],BLOQUEADOS=new Set();
function pintarChips(){
  const q=$('buscar').value.trim().toLowerCase();
  const lista=TODOS.filter(c=>!q||c.includes(q));
  $('total').textContent=TODOS.length+' comandos'+(q?' · '+lista.length+' coinciden':'')+' · tocá uno para escribirlo';
  $('chips').innerHTML=lista.map(c=>'<span class="chip" data-c="'+c+'">${config.prefix}'+c+(BLOQUEADOS.has(c)?' 🔒':'')+'</span>').join('');
  document.querySelectorAll('.chip').forEach(ch=>ch.onclick=()=>{$('cmd').value='${config.prefix}'+ch.dataset.c+' ';$('panel').style.display='none';$('cmd').focus()});
}
$('buscar').oninput=pintarChips;
$('todos').onclick=async()=>{
  $('panel').style.display='none';
  const lista=TODOS.filter(c=>!BLOQUEADOS.has(c));
  let ok=0,mal=0,hechos=0;const fallos=[];
  estado('Probando '+lista.length+' comandos…');
  const cola=[...lista];
  async function trabajador(){
    while(cola.length){
      const c=cola.shift();
      try{
        const d=await api('/api/probar',{method:'POST',body:JSON.stringify({texto:'${config.prefix}'+c})});
        if(d.ok)ok++;else{mal++;fallos.push(c)}
      }catch(e){mal++;fallos.push(c)}
      hechos++;
      if(hechos%100===0)estado('Probando todos: '+hechos+'/'+lista.length+' · ✅ '+ok+' · ❌ '+mal);
    }
  }
  await Promise.all([trabajador(),trabajador(),trabajador()]);
  burbuja('bot','📊 *Prueba completa*\\n'+lista.length+' comandos\\n✅ '+ok+' funcionan\\n❌ '+mal+' sin respuesta útil'+(fallos.length?'\\nFallan: '+fallos.join(', '):''));
};
$('guardarClave').onclick=()=>{
  clave=$('claveInput').value.trim();
  if(!clave)return;
  localStorage.setItem('cocardoKey',clave);
  $('claveInput').value='';
  estado('🔑 Clave guardada en este celular');
  cargarComandos();
};
cargarComandos();
burbuja('bot','🌴 ¡Hola, Jonathan! Soy *Cocardo Bot*.\\nEscribime un comando como en WhatsApp, por ejemplo *${config.prefix}menu* o *${config.prefix}play lofi*, y te respondo acá mismo. Nada se manda a WhatsApp de verdad.');
</script></body></html>`;
}
