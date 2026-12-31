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
<title>Probar comandos · ${config.botName}</title>
<style>
body{font-family:system-ui;background:#160a1e;color:#ffe4f1;margin:0;padding:16px}
main{max-width:760px;margin:auto}h1{font-size:22px}
input,button{font-size:16px;padding:12px;border-radius:12px;border:1px solid #6b3a7d}
input{width:100%;box-sizing:border-box;background:#24102f;color:#fff}
button{background:#ff5fa2;color:#fff;border:0;font-weight:700;cursor:pointer}
.fila{display:flex;gap:8px}.fila input{flex:1}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:12px 0}
.chip{background:#2e1540;color:#ffd7ea;padding:6px 10px;border-radius:999px;font-size:13px;cursor:pointer;border:1px solid #6b3a7d}
.card{background:#24102f;border:1px solid #6b3a7d;border-radius:14px;padding:12px;margin:10px 0;white-space:pre-wrap;word-break:break-word}
.ok{color:#7dffb0}.mal{color:#ff8fa3}img,video{max-width:100%;border-radius:10px}audio{width:100%}
small{opacity:.75}
</style></head><body><main>
<h1>🌴 Probar comandos de ${config.botName}</h1>
<p><small>Escribí un comando como en WhatsApp y mirá qué respondería el bot. No se manda nada a WhatsApp.</small></p>
<div class="fila"><input id="cmd" value="${config.prefix}ping" autocomplete="off"><button id="run">Probar</button></div>
<p><small id="total">Cargando comandos…</small></p>
<input id="buscar" placeholder="🔎 Buscar comando entre todos…" autocomplete="off">
<div class="chips" id="chips"></div>
<div class="fila"><button id="batch">▶ Batería segura</button><button id="todos">▶▶ Probar TODOS</button></div>
<p><small id="resumen"></small></p>
<div id="out"></div>
<script>
const $=id=>document.getElementById(id);
const clave=new URLSearchParams(location.search).get('key')||localStorage.getItem('cocardoKey')||'';
if(clave)localStorage.setItem('cocardoKey',clave);
async function api(ruta,opciones={}){const r=await fetch(ruta,{...opciones,headers:{'content-type':'application/json','x-api-key':clave}});return r.json()}
function pintar(cmd,d){
  const div=document.createElement('div');div.className='card';
  let html='<b>'+cmd+'</b> '+(d.ok?'<span class="ok">✅ funciona</span>':'<span class="mal">❌ no respondió bien</span>')+' <small>'+(d.ms?d.ms+' ms':'')+'</small>';
  if(d.error)html+='\\n⚠️ '+d.error;
  for(const r of d.respuestas||[]){
    if(r.tipo==='reaccion')continue;
    if(r.texto)html+='\\n'+r.texto.replace(/</g,'&lt;');
    if(r.dataUrl&&r.tipo==='imagen')html+='\\n<img src="'+r.dataUrl+'">';
    if(r.dataUrl&&r.tipo==='video')html+='\\n<video controls src="'+r.dataUrl+'"></video>';
    if(r.dataUrl&&r.tipo==='audio')html+='\\n<audio controls src="'+r.dataUrl+'"></audio>';
    if(r.bytes)html+='\\n<small>'+r.tipo+' · '+Math.round(r.bytes/1024)+' KB</small>';
  }
  div.innerHTML=html;$('out').prepend(div);
}
async function probar(cmd){
  $('run').disabled=true;
  try{pintar(cmd,await api('/api/probar',{method:'POST',body:JSON.stringify({texto:cmd})}))}
  catch(e){pintar(cmd,{ok:false,error:String(e)})}
  $('run').disabled=false;
}
$('run').onclick=()=>probar($('cmd').value);
$('cmd').onkeydown=e=>{if(e.key==='Enter')probar($('cmd').value)};
$('batch').onclick=async()=>{for(const c of ['${config.prefix}ping','${config.prefix}menu','${config.prefix}ayuda play','${config.prefix}dolar','${config.prefix}frase','${config.prefix}botinfo'])await probar(c)};
let TODOS=[],BLOQUEADOS=new Set();
function pintarChips(){
  const q=$('buscar').value.trim().toLowerCase();
  const lista=TODOS.filter(c=>!q||c.includes(q));
  $('total').textContent=TODOS.length+' comandos en total'+(q?' · '+lista.length+' coinciden':'')+' · tocá uno para cargarlo';
  $('chips').innerHTML=lista.map(c=>'<span class="chip" data-c="'+c+'">${config.prefix}'+c+(BLOQUEADOS.has(c)?' 🔒':'')+'</span>').join('');
  document.querySelectorAll('.chip').forEach(ch=>ch.onclick=()=>{$('cmd').value='${config.prefix}'+ch.dataset.c+' ';$('cmd').focus();window.scrollTo({top:0,behavior:'smooth'})});
}
$('buscar').oninput=pintarChips;
$('todos').onclick=async()=>{
  const lista=TODOS.filter(c=>!BLOQUEADOS.has(c));
  let ok=0,mal=0,hechos=0;const fallos=[];
  $('todos').disabled=true;
  const cola=[...lista];
  async function trabajador(){
    while(cola.length){
      const c=cola.shift();
      try{
        const d=await api('/api/probar',{method:'POST',body:JSON.stringify({texto:'${config.prefix}'+c})});
        if(d.ok)ok++;else{mal++;fallos.push(c)}
      }catch(e){mal++;fallos.push(c)}
      hechos++;
      $('resumen').textContent='Probando todos: '+hechos+'/'+lista.length+' · ✅ '+ok+' · ❌ '+mal+(fallos.length?' · fallan: '+fallos.slice(-20).join(', '):'');
    }
  }
  await Promise.all([trabajador(),trabajador(),trabajador()]);
  $('resumen').textContent='Listo: '+lista.length+' comandos probados · ✅ '+ok+' funcionan · ❌ '+mal+' sin respuesta útil'+(fallos.length?' · fallan: '+fallos.join(', '):'');
  $('todos').disabled=false;
};
api('/api/comandos').then(d=>{
  TODOS=d.comandos||[];BLOQUEADOS=new Set(d.bloqueados||[]);
  pintarChips();
}).catch(()=>{$('total').textContent='No pude cargar la lista. Revisá la clave en la URL (?key=…).'});
</script></main></body></html>`;
}
