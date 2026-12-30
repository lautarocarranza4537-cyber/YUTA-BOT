// Juegos HTML autocontenidos (sin dependencias) para enviar como documento
// text/html por WhatsApp: se descargan y se juegan en el celular (touch).
export const JUEGOS_HTML = {
  uno: { nombre: 'UNO Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>UNO Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#0b5d2e;color:#fff;text-align:center;min-height:100vh;padding:10px}
h1{margin:4px}.mesa{background:#083f20;border-radius:16px;padding:14px;margin:10px auto;max-width:520px}
.carta{display:inline-flex;flex-direction:column;justify-content:center;width:58px;height:84px;border-radius:10px;border:3px solid #fff;margin:3px;font-weight:900;font-size:22px;color:#fff;cursor:pointer;vertical-align:top;box-shadow:0 3px 6px #0008}
.carta small{font-size:10px}.rojo{background:#d32f2f}.verde{background:#2e9e44}.azul{background:#1565c0}.amarillo{background:#f9a825;color:#222}.negro{background:#222}
.carta:disabled{opacity:.45;cursor:default}.grande{width:78px;height:112px;font-size:34px}
button{font-size:18px;padding:10px 22px;border:0;border-radius:24px;background:#ffb300;font-weight:800;margin:6px}
#msg{font-size:19px;font-weight:700;min-height:28px}#mano{min-height:96px}
</style></head><body><h1>🃏 UNO Cocardo</h1><div id="msg"></div>
<div class="mesa"><div>🤖 Bot: <b id="botn"></b> cartas</div><div id="bot"></div>
<div style="margin:12px">Carta en mesa<br><span id="mesa"></span></div>
<button id="robar">📥 Robar</button><button id="nuevo">↻ Nuevo</button></div>
<div>Tu mano (toca una carta válida)</div><div id="mano"></div>
<script>
var DIF='__DIFICULTAD__';var COL=['rojo','verde','azul','amarillo'],EM={rojo:'🔴',verde:'🟢',azul:'🔵',amarillo:'🟡',negro:'⚫'};
var mazo,mano,bot,mesa,turno,fin;
function barajar(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function crearMazo(){var d=[];COL.forEach(function(c){for(var n=0;n<=9;n++){d.push({c:c,v:''+n});if(n)d.push({c:c,v:''+n})}
['+2','Salta','Rev'].forEach(function(v){d.push({c:c,v:v});d.push({c:c,v:v})})});
for(var i=0;i<4;i++){d.push({c:'negro',v:'Color'});d.push({c:'negro',v:'+4'})}return barajar(d)}
function robarCarta(quien){if(!mazo.length){mazo=crearMazo()}quien.push(mazo.pop())}
function valida(x){return x.c==='negro'||x.c===mesa.c||x.v===mesa.v}
function htmlCarta(x,grande,idx){return '<button class="carta '+x.c+(grande?' grande':'')+'" '+(idx!=null?'onclick="jugar('+idx+')"':'disabled')+'><small>'+EM[x.c]+'</small>'+x.v+'</button>'}
function pintar(){document.getElementById('botn').textContent=bot.length;
document.getElementById('bot').innerHTML=bot.map(function(){return '<span class="carta negro" style="width:34px;height:50px;font-size:12px">UNO</span>'}).join('');
document.getElementById('mesa').innerHTML=htmlCarta(mesa,true);
document.getElementById('mano').innerHTML=mano.map(function(x,i){return htmlCarta(x,false,turno&&!fin&&valida(x)?i:null)}).join('');
document.getElementById('robar').disabled=!turno||fin}
function decir(t){document.getElementById('msg').textContent=t}
function efecto(x,esBot){var rival=esBot?mano:bot;
if(x.v==='+2'){robarCarta(rival);robarCarta(rival);decir((esBot?'Bot':'Tú')+' jugó +2')}
if(x.v==='+4'){for(var i=0;i<4;i++)robarCarta(rival);decir((esBot?'Bot':'Tú')+' jugó +4 😱')}
if(x.c==='negro'){var c=esBot&&DIF==='dificil'?COL.slice().sort(function(a,b){return bot.filter(function(k){return k.c===b}).length-bot.filter(function(k){return k.c===a}).length})[0]:COL[Math.floor(Math.random()*4)];mesa={c:c,v:x.v};decir('Color elegido: '+EM[c]+' '+c)}
if(x.v==='Salta'||x.v==='Rev'){decir('¡Turno saltado!');return true}
return false}
function revisar(){if(!mano.length){fin=true;decir('🏆 ¡GANASTE!');pintar();return true}
if(!bot.length){fin=true;decir('🤖 Ganó el bot');pintar();return true}return false}
function jugar(i){if(!turno||fin)return;var x=mano[i];if(!valida(x))return;mano.splice(i,1);mesa=x;
var salta=efecto(x,false);if(revisar())return;
if(mano.length===1)decir('¡UNO! Te queda 1 carta');
turno=salta;pintar();if(!salta)setTimeout(turnoBot,800)}
function turnoBot(){if(fin)return;var validas=bot.map(function(x,i){return i}).filter(function(i){return valida(bot[i])});
var i=-1;
if(validas.length){
if(DIF==='facil'&&Math.random()<0.35)i=-1;
else if(DIF==='dificil'){var orden=['+4','+2','Salta','Rev','Color'];
validas.sort(function(a,b){var pa=orden.indexOf(bot[a].v),pb=orden.indexOf(bot[b].v);
return (pa<0?9:pa)-(pb<0?9:pb)});i=validas[0]}
else i=DIF==='facil'?validas[Math.floor(Math.random()*validas.length)]:validas[0]}
if(i<0){robarCarta(bot);decir('Bot robó una carta');turno=true;pintar();return}
var x=bot.splice(i,1)[0];mesa=x;var salta=efecto(x,true);
if(bot.length===1)decir('🤖 ¡UNO! Al bot le queda 1');
if(revisar())return;turno=!salta;pintar();if(salta)setTimeout(turnoBot,900)}
document.getElementById('robar').onclick=function(){if(!turno||fin)return;robarCarta(mano);decir('Robaste una carta');turno=false;pintar();setTimeout(turnoBot,700)};
function nuevo(){mazo=crearMazo();mano=[];bot=[];fin=false;turno=true;
for(var i=0;i<7;i++){robarCarta(mano);robarCarta(bot)}
do{mesa=mazo.pop()}while(mesa.c==='negro');decir('👉 ¡Tu turno! ('+DIF+') '+EM[mesa.c]+' '+mesa.c.toUpperCase());pintar()}
document.getElementById('nuevo').onclick=nuevo;nuevo();
</script></body></html>` },
  gd: { nombre: 'GD Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>GD Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;background:#111;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden}
h1{margin:8px}canvas{display:block;margin:auto;background:linear-gradient(#1a237e,#4a148c);width:100vw;max-width:720px;height:62vh;touch-action:none}
button{font-size:20px;padding:12px 30px;border:0;border-radius:26px;background:#00e5ff;font-weight:900;margin:10px}
#info{font-size:20px;font-weight:800}
</style></head><body><h1>🟪 GD Cocardo</h1><div id="info">Toca la pantalla o ESPACIO para saltar</div>
<canvas id="c" width="720" height="420"></canvas><button id="btn">▶ Jugar</button>
<script>
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=720,H=420,SUELO=350;
var DIF='__DIFICULTAD__';var VEL0=DIF==='facil'?4.5:DIF==='dificil'?8:6;var SPAWN=DIF==='facil'?95:DIF==='dificil'?58:75;
var jugando=false,y,vy,obs,puntos,vel,frame,record=+localStorage.getItem('gdrecord')||0;
function reset(){y=SUELO-40;vy=0;obs=[];puntos=0;vel=VEL0;frame=0}
function saltar(){if(!jugando){empezar();return}if(y>=SUELO-41)vy=-15}
function empezar(){reset();jugando=true;document.getElementById('btn').textContent='↻ Reiniciar';loop()}
function morir(){jugando=false;if(puntos>record){record=puntos;localStorage.setItem('gdrecord',record)}
document.getElementById('info').textContent='💥 ¡Chocaste! Puntos: '+puntos+' · Récord: '+record;dibujar()}
function dibujar(){x.clearRect(0,0,W,H);
x.fillStyle='#ffffff33';for(var i=0;i<8;i++)x.fillRect((i*120-frame*2%120),40+(i%3)*50,50,8);
x.fillStyle='#00e676';x.fillRect(0,SUELO,W,H-SUELO);x.fillStyle='#fff';x.fillRect(0,SUELO,W,4);
x.save();x.translate(110,y+20);if(y<SUELO-40)x.rotate(frame*.12);
x.fillStyle='#ffea00';x.fillRect(-20,-20,40,40);x.fillStyle='#111';x.fillRect(-12,-10,8,8);x.fillRect(6,-10,8,8);x.fillRect(-10,8,20,5);x.restore();
obs.forEach(function(o){x.fillStyle='#ff1744';x.beginPath();x.moveTo(o.x,SUELO);x.lineTo(o.x+22,SUELO-o.h);x.lineTo(o.x+44,SUELO);x.fill();
x.strokeStyle='#fff';x.stroke()});
x.fillStyle='#fff';x.font='bold 26px sans-serif';x.fillText('⭐ '+puntos+'  🏆 '+record,16,34)}
function loop(){if(!jugando)return;frame++;vy+=0.8;y+=vy;if(y>SUELO-40){y=SUELO-40;vy=0}
if(frame%SPAWN===0)obs.push({x:W+20,h:38+Math.random()*42});
obs.forEach(function(o){o.x-=vel});obs=obs.filter(function(o){return o.x>-60});
puntos=Math.floor(frame/6);vel=VEL0+puntos/(DIF==='dificil'?150:220);
for(var i=0;i<obs.length;i++){var o=obs[i];
if(110+16>o.x+8&&110-16<o.x+36&&y+38>SUELO-o.h+8){morir();return}}
document.getElementById('info').textContent='⭐ '+puntos+' puntos';
dibujar();requestAnimationFrame(loop)}
cv.addEventListener('touchstart',function(e){e.preventDefault();saltar()},{passive:false});
cv.addEventListener('mousedown',saltar);
document.addEventListener('keydown',function(e){if(e.code==='Space'){e.preventDefault();saltar()}});
document.getElementById('btn').onclick=empezar;reset();dibujar();
</script></body></html>` },
  snakeio: { nombre: 'Snake.io Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Snake.io Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}html,body{margin:0;height:100%;overflow:hidden;background:#07130d;color:#fff;font-family:sans-serif;user-select:none;-webkit-user-select:none}
#c{position:fixed;inset:0;display:block;width:100%;height:100%;touch-action:none}
#overlay{position:fixed;inset:0;z-index:4;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(4,20,12,.74);text-align:center;padding:16px}
#overlay h1{margin:0 0 6px;font-size:42px;text-shadow:0 3px 0 #0009}
#overlay p{margin:5px 0;font-size:17px;line-height:1.45}
#final{font-weight:900;color:#ffd740;font-size:20px}
#btn{font-size:24px;padding:15px 46px;border:0;border-radius:32px;background:#69f0ae;color:#06281a;font-weight:900;margin:16px;box-shadow:0 5px 0 #2e9e66;cursor:pointer}
#btn:active{transform:translateY(3px);box-shadow:0 2px 0 #2e9e66}
#joy{position:fixed;left:18px;bottom:22px;width:136px;height:136px;border-radius:50%;background:rgba(255,255,255,.08);border:3px solid rgba(105,240,174,.65);touch-action:none;z-index:3}
#stick{position:absolute;left:41px;top:41px;width:54px;height:54px;border-radius:50%;background:#69f0ae;box-shadow:0 3px 9px #000a;pointer-events:none}
#turbo{position:fixed;right:20px;bottom:38px;width:98px;height:98px;border-radius:50%;border:3px solid #ffe082;background:#ff9100;color:#2b1600;font-size:17px;font-weight:900;touch-action:none;z-index:3;box-shadow:0 4px 0 #b25f00;cursor:pointer}
#mute{position:fixed;left:14px;top:98px;width:46px;height:46px;border-radius:50%;border:2px solid rgba(255,255,255,.4);background:rgba(0,0,0,.45);font-size:21px;z-index:6;cursor:pointer;padding:0}
@keyframes entrar{from{opacity:0}to{opacity:1}}
@keyframes latir{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}
@keyframes flotar{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
#overlay{animation:entrar .35s ease}
#overlay h1{animation:flotar 2.6s ease-in-out infinite}
#btn{animation:latir 1.5s ease-in-out infinite;transition:transform .08s}
#turbo{transition:transform .08s,background .12s,box-shadow .12s}
#joy{backdrop-filter:blur(2px);box-shadow:inset 0 0 22px rgba(105,240,174,.25)}
#stick{background:radial-gradient(circle at 35% 30%,#ccffdd,#69f0ae 55%,#1fae62)}
</style></head><body>
<canvas id="c"></canvas>
<div id="overlay"><h1>🐍 Snake.io Cocardo</h1>
<p>🌍 Mundo gigante de 3000×3000 · come bolitas y crece<br>
🕹️ Joystick redondo: gira a cualquier ángulo<br>
⚡ TURBO: corres más rápido pero gastas largo<br>
💀 Si tu cabeza choca el cuerpo de otra serpiente, mueres<br>
⚔️ Agresivos te encierran · 🛡️ Cobardes huyen · 🌾 Farmeadores comen sin parar<br>
🔴 ¡El borde rojo del mundo mata! · Dificultad: <b id="difTxt"></b></p>
<p id="final"></p><button id="btn" type="button">▶ JUGAR</button>
<p style="font-size:14px;opacity:.85">Teclado: flechas/WASD giran · ESPACIO turbo · M silencio</p></div>
<div id="joy"><div id="stick"></div></div>
<button id="turbo" type="button">⚡<br>TURBO</button>
<button id="mute" type="button" title="Sonido">🔊</button>
<script>
var cv=document.getElementById('c'),ctx=cv.getContext('2d');
var DIF='__DIFICULTAD__';
var MUNDO=3000,COMIDA_BASE=650;
var NBOTS=DIF==='facil'?6:DIF==='dificil'?14:10;
var VBOT=DIF==='facil'?158:DIF==='dificil'?198:178;
var REACCION=DIF==='facil'?0.38:DIF==='dificil'?0.17:0.26;
var W=0,H=0,DPR=1;
function resize(){DPR=Math.min(1.5,window.devicePixelRatio||1);W=window.innerWidth;H=window.innerHeight;cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR)}
window.addEventListener('resize',resize);resize();
// ---- Sonido WebAudio (sin archivos) ----
var audioCtx=null,mute=false,ultClic=0,ultComerSnd=0,ultTurboSnd=0;
try{mute=localStorage.getItem('cocardoMute')==='1'}catch(e){}
function despertarAudio(){try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
if(audioCtx.state==='suspended')audioCtx.resume()}catch(e){}}
document.addEventListener('pointerdown',despertarAudio);
document.addEventListener('touchstart',despertarAudio,{passive:true});
function sonido(frec,dur,tipo,vol,cuando,desliza){if(mute)return;despertarAudio();if(!audioCtx)return;
try{var t=audioCtx.currentTime+(cuando||0),o=audioCtx.createOscillator(),g=audioCtx.createGain();
o.type=tipo||'sine';o.frequency.setValueAtTime(frec,t);
if(desliza)o.frequency.exponentialRampToValueAtTime(Math.max(30,desliza),t+dur);
g.gain.setValueAtTime(vol||0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur+0.03)}catch(e){}}
function sComer(){var a=performance.now();if(a-ultComerSnd<75)return;ultComerSnd=a;
sonido(620+Math.random()*260,0.09,'sine',0.10,0,1020)}
function sTurbo(){var a=performance.now();if(a-ultTurboSnd<190)return;ultTurboSnd=a;
sonido(170,0.17,'sawtooth',0.032,0,430)}
function sMuerte(){sonido(320,0.5,'sawtooth',0.12,0,55);sonido(165,0.65,'triangle',0.12,0.09,40)}
function sRecord(demora){[523,659,784,1047].forEach(function(f,i){sonido(f,0.17,'triangle',0.12,(demora||0)+i*0.09)})}
function sClic(){var a=performance.now();if(a-ultClic<70)return;ultClic=a;sonido(440,0.06,'square',0.045,0,660)}
var muteBtn=document.getElementById('mute');
function pintarMute(){muteBtn.textContent=mute?'🔇':'🔊'}
function alternarMute(){mute=!mute;try{localStorage.setItem('cocardoMute',mute?'1':'0')}catch(e){}
pintarMute();if(!mute){despertarAudio();sClic()}}
muteBtn.addEventListener('click',alternarMute);pintarMute();
// ---- Estado ----
var COLORES=[['#00c853','#69f0ae'],['#2979ff','#82b1ff'],['#ff4081','#ff80ab'],['#ffab00','#ffd740'],
['#7c4dff','#b388ff'],['#00bfa5','#64ffda'],['#ff3d00','#ff9e80'],['#c51162','#ff80ab'],
['#304ffe','#8c9eff'],['#64dd17','#ccff90'],['#00b0ff','#84ffff'],['#aa00ff','#ea80fc'],
['#ffd600','#ffff8d'],['#ff6d00','#ffcc80'],['#00e5ff','#a7ffeb']];
var COMIDA_COL=['#69f0ae','#40c4ff','#ff80ab','#ffd740','#b388ff','#ff8a65','#84ffff','#ccff90','#ffff8d','#ea80fc'];
var NOMBRES=['xX_Rayo_Xx','Luna_Pro','TurboMax','NubeGris','Puma_ARG','KiwiKun','Zafiro_07','MangoLoco','Violeta','RexDestructor','Estrella','CocoLoco','NeonFox','Sombra_Ninja','CapitanPan','LaViborita','DonCocardo','PixelQueen'];
var PERS_EMO=['⚔️','🛡️','🌾','😎']; // 0 agresivo, 1 cobarde, 2 farmeador, 3 equilibrado
var jugando=false,jugador=null,bots=[],comida=[],anguloMeta=0,kills=0,zoom=0.7,tiempo=0,tiempoJugado=0;
var mensaje='',msgT=0,record=0,recordPrevio=0,recordSuperado=false,ultimo=0;
var particulas=[],camX=1500,camY=1500,sacudida=0,vista={x:0,y:0,w:3000,h:3000};
var turboBtn=false,turboTecla=false,turboMouse=false;
try{record=+localStorage.getItem('snakeiorecord')||0}catch(e){}
document.getElementById('difTxt').textContent=DIF==='facil'?'FÁCIL 😊':DIF==='dificil'?'DIFÍCIL 🔥':'NORMAL 🙂';
function esTurbo(){return turboBtn||turboTecla||turboMouse}
function radio(s){return 10+Math.min(21,Math.sqrt(Math.max(1,s.largo))*0.85)}
function crearSerp(px,py,idx,nombre,esBot,largo,ang){var seg=[],d;
for(d=5;d<largo*3.2;d+=5)seg.push({x:px-Math.cos(ang)*d,y:py-Math.sin(ang)*d});
return{x:px,y:py,seg:seg,color:COLORES[idx%COLORES.length][0],claro:COLORES[idx%COLORES.length][1],
nombre:nombre,bot:!!esBot,largo:largo,angulo:ang,anguloMeta:ang,piensa:Math.random()*0.3,
turboBot:0,suelta:0,muerta:false,marcada:false,respawn:0,fase:Math.random()*10,
patron:esBot?idx%4:4,pers:esBot?(idx-1)%4:3,pulso:0,estelaT:0,tono:(idx*53)%360}}
function comidaRandom(){var v=Math.random()<0.18?2:1;
return{x:30+Math.random()*(MUNDO-60),y:30+Math.random()*(MUNDO-60),r:4+v*1.6+Math.random()*2,
c:COMIDA_COL[Math.floor(Math.random()*COMIDA_COL.length)],v:v,fase:Math.random()*7,suelta:false}}
function soltarComida(px,py,color,v,r){if(comida.length>1500)comida.splice(0,60);
comida.push({x:Math.max(14,Math.min(MUNDO-14,px)),y:Math.max(14,Math.min(MUNDO-14,py)),
r:r,c:color,v:v,fase:Math.random()*7,suelta:true})}
function posicionLibre(minJugador){var px=1500,py=1500,i,ok;
for(i=0;i<30;i++){px=260+Math.random()*(MUNDO-520);py=260+Math.random()*(MUNDO-520);ok=true;
if(jugador&&Math.hypot(px-jugador.x,py-jugador.y)<minJugador)ok=false;
bots.forEach(function(b){if(!b.muerta&&Math.hypot(px-b.x,py-b.y)<300)ok=false});
if(ok)break}return{x:px,y:py}}
function largoBot(){return DIF==='facil'?30+Math.random()*40:DIF==='dificil'?45+Math.random()*85:35+Math.random()*60}
function crearMundo(){comida=[];var i;for(i=0;i<COMIDA_BASE;i++)comida.push(comidaRandom());
jugador=crearSerp(MUNDO/2,MUNDO/2,0,'TÚ',false,40,0);anguloMeta=0;bots=[];
for(i=0;i<NBOTS;i++){var p=posicionLibre(680);
bots.push(crearSerp(p.x,p.y,i+1,NOMBRES[i%NOMBRES.length],true,largoBot(),Math.random()*Math.PI*2))}
kills=0;tiempoJugado=0;mensaje='';msgT=0;particulas=[];camX=MUNDO/2;camY=MUNDO/2;sacudida=0;recordPrevio=record;recordSuperado=false;zoom=0.7}
// ---- Partículas: estela turbo, chispas al comer, explosión al morir ----
function agregarParticula(px,py,vx,vy,vida,r,color,anillo){
if(particulas.length>460)particulas.splice(0,50);
particulas.push({x:px,y:py,vx:vx,vy:vy,vida:vida,max:vida,r:r,c:color,anillo:!!anillo})}
function chispas(px,py,color,n,potencia){var i,a,v;
for(i=0;i<n;i++){a=Math.random()*Math.PI*2;v=(0.3+Math.random())*(potencia||150);
agregarParticula(px,py,Math.cos(a)*v,Math.sin(a)*v,0.35+Math.random()*0.4,
2+Math.random()*3.6,i%4===0?'#ffffff':color)}}
function estela(s,cola){var r=radio(s),i,px2=-Math.sin(s.angulo),py2=Math.cos(s.angulo);
for(i=0;i<3;i++){var lado=(Math.random()-0.5)*r*1.5;
var tono=(tiempo*300+s.tono+i*55)%360;
agregarParticula(cola.x+px2*lado,cola.y+py2*lado,
-Math.cos(s.angulo)*(45+Math.random()*75)+(Math.random()-0.5)*52,
-Math.sin(s.angulo)*(45+Math.random()*75)+(Math.random()-0.5)*52,
0.45+Math.random()*0.35,2.8+Math.random()*5.0,
i===2?s.claro:'hsl('+tono+',95%,64%)')}}
function explosionSerp(s){var dist=jugador?Math.hypot(s.x-jugador.x,s.y-jugador.y):0;
agregarParticula(s.x,s.y,0,0,0.55,radio(s),s.claro,true);
if(dist>1050)return;
var pasoP=Math.max(2,Math.floor(s.seg.length/(dist>620?22:46))),i,j;
for(i=0;i<s.seg.length;i+=pasoP)for(j=0;j<3;j++){
var a=Math.random()*Math.PI*2,v=40+Math.random()*230;
agregarParticula(s.seg[i].x,s.seg[i].y,Math.cos(a)*v,Math.sin(a)*v,
0.65+Math.random()*0.65,3.4+Math.random()*5.6,
j===0?s.claro:j===1?s.color:'hsl('+((s.tono+i*11)%360)+',95%,66%)')}
chispas(s.x,s.y,'#ffffff',18,320)}
function actualizarParticulas(dt){var i,p;
for(i=particulas.length-1;i>=0;i--){p=particulas[i];p.vida-=dt;
if(p.vida<=0){particulas.splice(i,1);continue}
var freno=Math.max(0,1-2.4*dt);p.vx*=freno;p.vy*=freno;
p.x+=p.vx*dt;p.y+=p.vy*dt}}
function dibujarParticulas(){var i,p,alfa;
for(i=0;i<particulas.length;i++){p=particulas[i];
if(p.x<vista.x-40||p.y<vista.y-40||p.x>vista.x+vista.w+40||p.y>vista.y+vista.h+40)continue;
alfa=Math.max(0,p.vida/p.max);
if(p.anillo){ctx.globalAlpha=alfa*0.85;ctx.strokeStyle=p.c;
ctx.lineWidth=3+7*alfa;ctx.beginPath();
ctx.arc(p.x,p.y,p.r+(1-alfa)*130,0,7);ctx.stroke()}
else{ctx.globalAlpha=alfa*0.30;ctx.fillStyle=p.c;ctx.beginPath();
ctx.arc(p.x,p.y,p.r*2.1,0,7);ctx.fill();
ctx.globalAlpha=alfa;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,7);ctx.fill();
ctx.globalAlpha=alfa*0.8;ctx.fillStyle='#fff';ctx.beginPath();
ctx.arc(p.x-p.r*0.3,p.y-p.r*0.3,p.r*0.38,0,7);ctx.fill()}}
ctx.globalAlpha=1}
function empezar(){crearMundo();jugando=true;
document.getElementById('overlay').style.display='none';
try{if(document.activeElement)document.activeElement.blur()}catch(e){}}
function decir(t){mensaje=t;msgT=2.2}
function girar(s,dt){var dif=s.anguloMeta-s.angulo;
while(dif>Math.PI)dif-=Math.PI*2;while(dif<-Math.PI)dif+=Math.PI*2;
var tasa=(s.bot?(DIF==='facil'?2.6:DIF==='dificil'?3.6:3.1):3.8)/(1+Math.sqrt(s.largo)/95);
var max=tasa*dt;s.angulo+=Math.max(-max,Math.min(max,dif))}
function mover(s,dt){girar(s,dt);
var activo=(s.bot?s.turboBot>0:esTurbo())&&s.largo>26;
var vel=s.bot?VBOT:190;
if(s.pulso>0)s.pulso=Math.max(0,s.pulso-dt*3.0);
if(activo){vel*=1.85;s.largo-=dt*(s.bot?11:15);s.suelta-=dt;s.estelaT-=dt;
if(!s.bot)sTurbo();
var cola=s.seg.length?s.seg[s.seg.length-1]:s;
if(s.estelaT<=0){s.estelaT=0.055;estela(s,cola)}
if(s.suelta<=0){s.suelta=0.14;
soltarComida(cola.x,cola.y,s.claro,1,5)}}
if(s.bot&&s.turboBot>0)s.turboBot-=dt;
s.x+=Math.cos(s.angulo)*vel*dt;s.y+=Math.sin(s.angulo)*vel*dt;
if(!s.seg.length||Math.hypot(s.x-s.seg[0].x,s.y-s.seg[0].y)>=5)s.seg.unshift({x:s.x,y:s.y});
var maxL=s.largo*3.2,acum=0,i,dx,dy;
for(i=1;i<s.seg.length;i++){dx=s.seg[i].x-s.seg[i-1].x;dy=s.seg[i].y-s.seg[i-1].y;
acum+=Math.sqrt(dx*dx+dy*dy);if(acum>maxL){s.seg.length=i+1;break}}}
function comer(s,dt){var rad=radio(s),i,f,dx,dy,d2;
for(i=comida.length-1;i>=0;i--){f=comida[i];dx=f.x-s.x;if(dx>60||dx<-60)continue;
dy=f.y-s.y;if(dy>60||dy<-60)continue;d2=dx*dx+dy*dy;
if(d2<(rad+f.r+2)*(rad+f.r+2)){s.largo=Math.min(s.bot?700:1200,s.largo+f.v*1.6);
s.pulso=1;
if(!s.bot){sComer();chispas(f.x,f.y,f.c,7,150);
agregarParticula(s.x,s.y,0,0,0.34,radio(s),f.c,true)}
else if(jugador&&Math.hypot(f.x-jugador.x,f.y-jugador.y)<620){
chispas(f.x,f.y,f.c,3,120);
agregarParticula(s.x,s.y,0,0,0.34,radio(s),f.c,true)}
if(f.suelta)comida.splice(i,1);else comida[i]=comidaRandom()}
else if(!s.bot&&d2<(rad+34)*(rad+34)){var d=Math.sqrt(d2)||1;
f.x-=dx/d*dt*300;f.y-=dy/d*dt*300}}}
function chocaCuerpo(px,py,rad,otra){var lim=rad*0.72+radio(otra)*0.88;lim*=lim;
for(var i=0;i<otra.seg.length;i+=2){var dx=px-otra.seg[i].x,dy=py-otra.seg[i].y;
if(dx*dx+dy*dy<lim)return true}return false}
function peligroEn(px,py,propia){if(px<55||py<55||px>MUNDO-55||py>MUNDO-55)return true;
var todas=[jugador].concat(bots),i,j,o,lim,dx,dy;
for(i=0;i<todas.length;i++){o=todas[i];if(o===propia||o.muerta)continue;
lim=radio(o)+17;lim*=lim;
for(j=0;j<o.seg.length;j+=3){dx=px-o.seg[j].x;dy=py-o.seg[j].y;
if(dx*dx+dy*dy<lim)return true}}return false}
function pensarBot(s,dt){s.piensa-=dt;if(s.piensa>0)return;
s.piensa=REACCION*(0.7+Math.random()*0.6);
var pers=s.pers; // 0 agresivo, 1 cobarde, 2 farmeador, 3 equilibrado
var deseado=s.angulo+(Math.random()-0.5)*1.1,i,f,dx,dy,dist,mejor=null,mejorP=1e18;
var alcance=pers===2?960:760;
for(i=0;i<comida.length;i++){f=comida[i];dx=f.x-s.x;dy=f.y-s.y;
if(dx>alcance||dx<-alcance||dy>alcance||dy<-alcance)continue;
dist=Math.sqrt(dx*dx+dy*dy)-f.v*(pers===2?88:42)-(f.suelta&&pers===2?70:0);
if(dist<mejorP){mejorP=dist;mejor=f}}
if(mejor)deseado=Math.atan2(mejor.y-s.y,mejor.x-s.x);
var dj=Math.hypot(jugador.x-s.x,jugador.y-s.y);
var vivo=!jugador.muerta;
// Rival bot más cercano (los agresivos también cazan bots; los cobardes les huyen)
var rival=null,distRival=1e18;
for(i=0;i<bots.length;i++){var o=bots[i];
if(o===s||o.muerta)continue;
var dO=Math.hypot(o.x-s.x,o.y-s.y);
if(dO<distRival){distRival=dO;rival=o}}
var umbralHuida=pers===1?450:pers===2?350:270;
var debeHuir=vivo&&dj<umbralHuida&&
(pers===1?jugador.largo>s.largo*0.72:jugador.largo>s.largo*1.15);
if(!debeHuir&&pers===1&&rival&&distRival<340&&rival.largo>s.largo*1.2)debeHuir=true;
if(debeHuir){var amenaza=(vivo&&dj<umbralHuida)?jugador:rival;
deseado=Math.atan2(s.y-amenaza.y,s.x-amenaza.x)+
Math.sin(tiempo*3.1+s.fase)*0.38;
if(s.largo>(pers===1?42:70))s.turboBot=Math.max(s.turboBot,0.7)}
else if(pers===0&&DIF!=='facil'){
// ⚔️ AGRESIVO: corta el camino y encierra en círculo a quien sea más chico
var presa=null,distPresa=1e18;
if(vivo&&dj<580&&s.largo>jugador.largo*0.85){presa=jugador;distPresa=dj}
else if(rival&&distRival<470&&s.largo>rival.largo*1.15){presa=rival;distPresa=distRival}
if(presa){
if(s.largo>presa.largo*1.25&&distPresa<350){
// Encierro: orbita alrededor de la presa cerrando el círculo
var sentido=(Math.floor(s.fase)%2===0)?1:-1;
var angP=Math.atan2(s.y-presa.y,s.x-presa.x);
var radioOrb=165+Math.min(95,s.largo*0.35);
var ox=presa.x+Math.cos(angP+sentido*1.08)*radioOrb;
var oy=presa.y+Math.sin(angP+sentido*1.08)*radioOrb;
deseado=Math.atan2(oy-s.y,ox-s.x);
if(s.largo>80&&Math.random()<0.55)s.turboBot=Math.max(s.turboBot,0.65)}
else{
// Corte: intercepta por delante de la presa
var adel=120+distPresa*0.38;
deseado=Math.atan2(presa.y+Math.sin(presa.angulo)*adel-s.y,
presa.x+Math.cos(presa.angulo)*adel-s.x);
if(distPresa<390&&s.largo>68)s.turboBot=Math.max(s.turboBot,0.6)}}}
else if(DIF==='dificil'&&vivo&&dj<400&&s.largo>jugador.largo*1.4){
deseado=Math.atan2(jugador.y+Math.sin(jugador.angulo)*130-s.y,
jugador.x+Math.cos(jugador.angulo)*130-s.x)}
var margenBorde=(pers===1||pers===2)?540:420;
if(s.x<margenBorde||s.y<margenBorde||s.x>MUNDO-margenBorde||s.y>MUNDO-margenBorde){
var alCentro=Math.atan2(MUNDO/2-s.y,MUNDO/2-s.x);
if(!mejor||mejorP>(pers===2?460:320)||pers===1)deseado=alCentro}
if(DIF==='facil'&&Math.random()<(pers===0?0.10:0.22)){s.anguloMeta=deseado;return}
var sonda=radio(s)+(DIF==='dificil'?105:DIF==='facil'?62:84)+
(pers===1?34:pers===0?-14:0);
var opciones=[0,-0.5,0.5,-1,1,-1.6,1.6,2.4,-2.4],mejorAng=deseado,mejorCosto=1e18;
for(i=0;i<opciones.length;i++){var ang=deseado+opciones[i];
var px=s.x+Math.cos(ang)*sonda,py=s.y+Math.sin(ang)*sonda;
var costo=Math.abs(opciones[i])+(peligroEn(px,py,s)?10:0);
if(pers===1&&vivo){var dP=Math.hypot(px-jugador.x,py-jugador.y);
if(dP<280)costo+=(280-dP)/38}
if(costo<mejorCosto){mejorCosto=costo;mejorAng=ang}}
s.anguloMeta=mejorAng;
if(pers===2&&s.largo>80&&mejor&&mejorP>290&&Math.random()<0.45)
s.turboBot=Math.max(s.turboBot,0.75);
else if(DIF!=='facil'&&pers!==1&&s.largo>95&&mejor&&mejorP>430&&Math.random()<0.3)
s.turboBot=0.8}
function morir(s,por){if(s.muerta)return;s.muerta=true;s.marcada=false;
var paso=Math.max(3,Math.floor(s.seg.length/90)),i;
for(i=0;i<s.seg.length;i+=paso)
soltarComida(s.seg[i].x+(Math.random()-0.5)*16,s.seg[i].y+(Math.random()-0.5)*16,
s.claro,4+Math.random()*3,7+Math.random()*3);
explosionSerp(s);s.seg=[];
if(s.bot){s.respawn=2.5;
if(por===jugador){kills++;sacudida=Math.max(sacudida,7);decir('💀 ¡Eliminaste a '+s.nombre+'! Kills: '+kills)}}
else{jugando=false;sacudida=16;var final=Math.floor(s.largo);
var puesto=1+bots.filter(function(b){return b.largo>s.largo}).length;
var esRecord=final>record;
if(esRecord){record=final;try{localStorage.setItem('snakeiorecord',record)}catch(e){}}
sMuerte();if(esRecord&&recordPrevio>=40&&!recordSuperado)sRecord(0.5);
document.getElementById('final').textContent='💥 ¡Moriste! 📏 Largo: '+final+
' · 🏆 Puesto #'+puesto+' de '+(NBOTS+1)+' · 💀 Kills: '+kills+
(esRecord?' · 🌟 ¡RÉCORD NUEVO!':' · Récord: '+record);
document.getElementById('btn').textContent='↻ JUGAR OTRA VEZ';
document.getElementById('overlay').style.display='flex'}}
function actualizar(dt){tiempoJugado+=dt;
jugador.anguloMeta=anguloMeta;mover(jugador,dt);
bots.forEach(function(b){if(b.muerta){b.respawn-=dt;
if(b.respawn<=0){var p=posicionLibre(720),idx=bots.indexOf(b);
bots[idx]=crearSerp(p.x,p.y,idx+1,NOMBRES[idx%NOMBRES.length],true,largoBot(),Math.random()*Math.PI*2)}
return}pensarBot(b,dt);mover(b,dt)});
comer(jugador,dt);bots.forEach(function(b){if(!b.muerta)comer(b,dt)});
if(!recordSuperado&&recordPrevio>=40&&jugador.largo>recordPrevio){
recordSuperado=true;sRecord(0);decir('🌟 ¡RÉCORD NUEVO!')}
var todas=[jugador].concat(bots).filter(function(s){return !s.muerta});
var muertes=[];
function marcar(s,por){if(!s.marcada){s.marcada=true;muertes.push({s:s,por:por})}}
todas.forEach(function(s){var r=radio(s);
if(s.x<r||s.y<r||s.x>MUNDO-r||s.y>MUNDO-r)marcar(s,null)});
var i,j,a,b;
for(i=0;i<todas.length;i++)for(j=i+1;j<todas.length;j++){a=todas[i];b=todas[j];
var dh=Math.hypot(a.x-b.x,a.y-b.y);
if(dh<(radio(a)+radio(b))*0.85){
if(a.largo>b.largo*1.05)marcar(b,a);
else if(b.largo>a.largo*1.05)marcar(a,b);
else{marcar(a,b);marcar(b,a)}}
else{if(chocaCuerpo(a.x,a.y,radio(a),b))marcar(a,b);
if(chocaCuerpo(b.x,b.y,radio(b),a))marcar(b,a)}}
muertes.sort(function(p,q){return (p.s.bot?0:1)-(q.s.bot?0:1)});
muertes.forEach(function(m){morir(m.s,m.por)})}
// ---- Dibujo ----
function panel(px,py,pw,ph){ctx.fillStyle='rgba(0,0,0,0.45)';
if(ctx.roundRect){ctx.beginPath();ctx.roundRect(px,py,pw,ph,12);ctx.fill()}
else ctx.fillRect(px,py,pw,ph)}
function dibujarSerp(s){if(s.muerta||!s.seg.length)return;
var rad=radio(s),i,cola=s.seg[s.seg.length-1];
function trazo(ancho,color,alfa,ox,oy){ctx.globalAlpha=alfa;ctx.strokeStyle=color;
ctx.lineWidth=ancho;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
ctx.moveTo(s.x+ox,s.y+oy);
for(i=0;i<s.seg.length;i++)ctx.lineTo(s.seg[i].x+ox,s.seg[i].y+oy);
ctx.stroke();ctx.globalAlpha=1}
var enTurbo=(s.bot?s.turboBot>0:esTurbo())&&s.largo>26&&jugando;
// Sombra proyectada + aura turbo
trazo(rad*1.9,'#000000',0.24,7,11);
if(enTurbo)trazo(rad*3.0,'hsl('+((tiempo*300+s.tono)%360)+',95%,64%)',
0.26+0.10*Math.sin(tiempo*16),0,0);
// Cuerpo con degradado cabeza->cola y franja de luz
var grad=ctx.createLinearGradient(s.x,s.y,cola.x,cola.y);
grad.addColorStop(0,s.claro);grad.addColorStop(0.35,s.color);
grad.addColorStop(0.75,s.claro);grad.addColorStop(1,s.color);
trazo(rad*2,grad,1,0,0);
trazo(rad*0.95,s.claro,0.50,-rad*0.20,-rad*0.24);
// Segmentos esféricos con brillo (solo los visibles)
var pasoSeg=Math.max(2,Math.round(rad/4.5)),nSeg=s.seg.length;
for(i=nSeg-1;i>=0;i-=pasoSeg){var p=s.seg[i];
if(p.x<vista.x-rad*2||p.y<vista.y-rad*2||p.x>vista.x+vista.w+rad*2||p.y>vista.y+vista.h+rad*2)continue;
var rr2=rad*(1-0.42*(i/Math.max(1,nSeg-1)));
var banda=Math.floor(i/pasoSeg);
ctx.globalAlpha=0.88;
if(s.patron===0) // rayas
ctx.fillStyle=(banda%2===0)?s.color:s.claro;
else if(s.patron===1) // puntos (base lisa, puntos abajo)
ctx.fillStyle=s.color;
else if(s.patron===2){ // degradado: deja ver el degradado de abajo
ctx.globalAlpha=0.52;ctx.fillStyle=s.claro}
else if(s.patron===3) // arcoíris
ctx.fillStyle='hsl('+((s.tono+banda*16+tiempo*45)%360)+',90%,60%)';
else // jugador: verde con franja dorada cada 5
ctx.fillStyle=(banda%5===0)?'#ffd740':(banda%2===0?s.color:s.claro);
ctx.beginPath();ctx.arc(p.x,p.y,rr2,0,7);ctx.fill();
if(s.patron===0&&banda%4===0){ctx.globalAlpha=0.85;ctx.fillStyle='#ffffff';
ctx.beginPath();ctx.arc(p.x,p.y,rr2*0.42,0,7);ctx.fill()}
if(s.patron===1){ctx.globalAlpha=0.9;ctx.fillStyle=s.claro;
var aP=i*2.4;
ctx.beginPath();ctx.arc(p.x+Math.cos(aP)*rr2*0.45,p.y+Math.sin(aP)*rr2*0.45,rr2*0.24,0,7);ctx.fill();
ctx.beginPath();ctx.arc(p.x-Math.cos(aP)*rr2*0.45,p.y-Math.sin(aP)*rr2*0.45,rr2*0.19,0,7);ctx.fill();
ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(p.x,p.y,rr2*0.16,0,7);ctx.fill()}
ctx.globalAlpha=0.30;ctx.fillStyle='#ffffff';ctx.beginPath();
ctx.arc(p.x-rr2*0.34,p.y-rr2*0.40,rr2*0.30,0,7);ctx.fill();
ctx.globalAlpha=0.14;ctx.fillStyle='#000000';ctx.beginPath();
ctx.arc(p.x+rr2*0.30,p.y+rr2*0.42,rr2*0.42,0,7);ctx.fill()}
ctx.globalAlpha=1;
// Cabeza esférica con degradado radial
var fx=Math.cos(s.angulo),fy=Math.sin(s.angulo),px2=-fy,py2=fx;
if(s.pulso>0){ctx.globalAlpha=s.pulso*0.45;ctx.fillStyle=s.claro;
ctx.beginPath();ctx.arc(s.x,s.y,rad*(1.25+0.55*(1-s.pulso)),0,7);ctx.fill();
ctx.globalAlpha=1}
var hg=ctx.createRadialGradient(s.x-rad*0.38,s.y-rad*0.44,rad*0.15,s.x,s.y,rad*1.18);
var colCabeza=s.patron===3?'hsl('+((s.tono+tiempo*45)%360)+',90%,58%)':s.color;
hg.addColorStop(0,s.claro);hg.addColorStop(0.6,colCabeza);hg.addColorStop(1,colCabeza);
ctx.fillStyle=hg;ctx.beginPath();
ctx.arc(s.x,s.y,rad*1.06*(1+0.15*s.pulso),0,7);ctx.fill();
ctx.strokeStyle='rgba(0,0,0,0.20)';ctx.lineWidth=2;ctx.stroke();
ctx.fillStyle='rgba(255,255,255,0.50)';ctx.beginPath();
ctx.arc(s.x-rad*0.40,s.y-rad*0.48,rad*0.26,0,7);ctx.fill();
// Lengua bífida (todas, cada una a su ritmo)
var ciclo=(tiempo+s.fase)%2.6;
if(ciclo<0.42){var largoL=rad*(0.5+0.85*Math.sin(ciclo/0.42*Math.PI));
var bx=s.x+fx*rad*0.95,by=s.y+fy*rad*0.95,tx2=bx+fx*largoL,ty2=by+fy*largoL;
ctx.strokeStyle='#ff4081';ctx.lineWidth=Math.max(2,rad*0.13);ctx.lineCap='round';
ctx.beginPath();ctx.moveTo(bx,by);ctx.lineTo(tx2,ty2);
ctx.moveTo(tx2,ty2);ctx.lineTo(tx2+fx*rad*0.36+px2*rad*0.24,ty2+fy*rad*0.36+py2*rad*0.24);
ctx.moveTo(tx2,ty2);ctx.lineTo(tx2+fx*rad*0.36-px2*rad*0.24,ty2+fy*rad*0.36-py2*rad*0.24);
ctx.stroke()}
// Cachetes
ctx.fillStyle='rgba(255,105,150,0.45)';
[-1,1].forEach(function(lado){ctx.beginPath();
ctx.arc(s.x+fx*rad*0.22+px2*rad*0.70*lado,
s.y+fy*rad*0.22+py2*rad*0.70*lado,rad*0.20,0,7);ctx.fill()});
// Ojos que miran hacia donde va a girar (con parpadeo)
var difM=s.anguloMeta-s.angulo;
while(difM>Math.PI)difM-=Math.PI*2;while(difM<-Math.PI)difM+=Math.PI*2;
var mirada=s.angulo+Math.max(-0.65,Math.min(0.65,difM));
var mx=Math.cos(mirada),my=Math.sin(mirada);
var parpadea=((tiempo+s.fase)%3.9)<0.13;
[-1,1].forEach(function(lado){
var ex=s.x+fx*rad*0.36+px2*rad*0.44*lado;
var ey=s.y+fy*rad*0.36+py2*rad*0.44*lado;
ctx.fillStyle='#fff';ctx.beginPath();
if(ctx.ellipse)ctx.ellipse(ex,ey,rad*0.32,parpadea?rad*0.06:rad*0.36,0,0,7);
else ctx.arc(ex,ey,rad*0.34,0,7);
ctx.fill();ctx.strokeStyle='rgba(0,0,0,0.25)';ctx.lineWidth=1.5;ctx.stroke();
if(!parpadea){ctx.fillStyle='#111';ctx.beginPath();
ctx.arc(ex+mx*rad*0.15,ey+my*rad*0.15,rad*0.175,0,7);ctx.fill();
ctx.fillStyle='#fff';ctx.beginPath();
ctx.arc(ex+mx*rad*0.15-rad*0.06,ey+my*rad*0.15-rad*0.06,rad*0.055,0,7);ctx.fill()}});
// Nombre con pastilla
var txt=s.bot?(PERS_EMO[s.pers]+' '+s.nombre+' · '+Math.floor(s.largo)):'🌴 TÚ · '+Math.floor(s.largo);
var fs=Math.min(30,Math.max(13,13/zoom));
ctx.font='bold '+fs+'px sans-serif';ctx.textAlign='center';
var tw=ctx.measureText(txt).width,ny=s.y-rad-10;
ctx.fillStyle='rgba(0,0,0,0.38)';
if(ctx.roundRect){ctx.beginPath();ctx.roundRect(s.x-tw/2-8,ny-fs,tw+16,fs+9,9);ctx.fill()}
else ctx.fillRect(s.x-tw/2-8,ny-fs,tw+16,fs+9);
ctx.fillStyle=s.bot?'rgba(255,255,255,0.92)':'#a7ffcb';
ctx.fillText(txt,s.x,ny)}
function dibujar(){ctx.setTransform(DPR,0,0,DPR,0,0);
ctx.fillStyle='#07130d';ctx.fillRect(0,0,W,H);
var base=Math.max(0.55,Math.min(1.05,Math.min(W,H)/760));
var zoomMeta=Math.max(0.34,Math.min(1.1,
base*(1.12-Math.min(0.5,Math.sqrt(Math.max(1,jugador.largo))*0.016))));
if(jugando&&esTurbo()&&jugador.largo>26)zoomMeta*=0.93;
zoom+=(zoomMeta-zoom)*Math.min(1,0.06);
camX+=(jugador.x-camX)*Math.min(1,0.16);
camY+=(jugador.y-camY)*Math.min(1,0.16);
var shX=sacudida?(Math.random()-0.5)*sacudida:0;
var shY=sacudida?(Math.random()-0.5)*sacudida:0;
var vx0=camX-W/2/zoom,vy0=camY-H/2/zoom,vw=W/zoom,vh=H/zoom;
vista={x:vx0,y:vy0,w:vw,h:vh};
ctx.save();ctx.translate(W/2+shX,H/2+shY);ctx.scale(zoom,zoom);ctx.translate(-camX,-camY);
ctx.fillStyle='#2a0d12';ctx.fillRect(vx0,vy0,vw,vh);
ctx.fillStyle='#123d24';ctx.fillRect(0,0,MUNDO,MUNDO);
ctx.save();ctx.beginPath();ctx.rect(0,0,MUNDO,MUNDO);ctx.clip();
var gx,gy;
ctx.fillStyle='rgba(255,255,255,0.035)';
for(gx=Math.max(0,Math.floor(vx0/300)*300);gx<Math.min(MUNDO,vx0+vw);gx+=300)
for(gy=Math.max(0,Math.floor(vy0/300)*300);gy<Math.min(MUNDO,vy0+vh);gy+=300)
if(((gx+gy)/300)%2===0)ctx.fillRect(gx,gy,300,300);
ctx.strokeStyle='rgba(255,255,255,0.07)';ctx.lineWidth=1;
for(gx=Math.max(0,Math.floor(vx0/150)*150);gx<=Math.min(MUNDO,vx0+vw);gx+=150){
ctx.beginPath();ctx.moveTo(gx,Math.max(0,vy0));ctx.lineTo(gx,Math.min(MUNDO,vy0+vh));ctx.stroke()}
for(gy=Math.max(0,Math.floor(vy0/150)*150);gy<=Math.min(MUNDO,vy0+vh);gy+=150){
ctx.beginPath();ctx.moveTo(Math.max(0,vx0),gy);ctx.lineTo(Math.min(MUNDO,vx0+vw),gy);ctx.stroke()}
// Matitas de césped deterministas (sin guardar estado)
var cx0=Math.max(0,Math.floor(vx0/150)*150),cy0=Math.max(0,Math.floor(vy0/150)*150),hx,hy,hs;
ctx.strokeStyle='rgba(105,240,174,0.20)';ctx.lineWidth=2.4;ctx.lineCap='round';
for(hx=cx0;hx<Math.min(MUNDO,vx0+vw);hx+=150)
for(hy=cy0;hy<Math.min(MUNDO,vy0+vh);hy+=150){
hs=Math.sin(hx*0.37+hy*0.91)*43758.5;hs=hs-Math.floor(hs);
var gxp=hx+30+hs*90,gyp=hy+30+((hs*7)%1)*90;
ctx.beginPath();ctx.moveTo(gxp,gyp);ctx.lineTo(gxp-5,gyp-13);
ctx.moveTo(gxp+6,gyp);ctx.lineTo(gxp+8,gyp-15);
ctx.moveTo(gxp+12,gyp);ctx.lineTo(gxp+17,gyp-11);ctx.stroke();
if(hs>0.82){ctx.fillStyle=hs>0.91?'rgba(255,128,171,0.8)':'rgba(255,240,150,0.8)';
ctx.beginPath();ctx.arc(gxp+6,gyp-17,3.4,0,7);ctx.fill()}}
comida.forEach(function(f){if(f.x<vx0-24||f.y<vy0-24||f.x>vx0+vw+24||f.y>vy0+vh+24)return;
var pulso=1+0.20*Math.sin(tiempo*4.4+f.fase);
var r=f.r*pulso;
// Anillo que se expande y se apaga (latido)
var onda=((tiempo*0.9+f.fase)%1);
ctx.globalAlpha=(1-onda)*0.35;ctx.strokeStyle=f.c;ctx.lineWidth=2.2;
ctx.beginPath();ctx.arc(f.x,f.y,r+onda*13,0,7);ctx.stroke();
// Halo + esfera con degradado y brillo
ctx.globalAlpha=0.20;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(f.x,f.y,r*2.0,0,7);ctx.fill();
ctx.globalAlpha=1;
var fg=ctx.createRadialGradient(f.x-r*0.38,f.y-r*0.42,r*0.15,f.x,f.y,r*1.15);
fg.addColorStop(0,'#ffffff');fg.addColorStop(0.35,f.c);fg.addColorStop(1,f.c);
ctx.fillStyle=fg;ctx.beginPath();ctx.arc(f.x,f.y,r,0,7);ctx.fill();
ctx.globalAlpha=0.95;ctx.fillStyle='#fff';ctx.beginPath();
ctx.arc(f.x-r*0.30,f.y-r*0.34,r*0.30,0,7);ctx.fill();
ctx.globalAlpha=1});
bots.forEach(dibujarSerp);dibujarSerp(jugador);dibujarParticulas();
ctx.restore();
ctx.strokeStyle='rgba(255,23,68,0.28)';ctx.lineWidth=30;ctx.strokeRect(0,0,MUNDO,MUNDO);
ctx.strokeStyle='#ff1744';ctx.lineWidth=9;ctx.strokeRect(0,0,MUNDO,MUNDO);
ctx.fillStyle='#ff5252';
[[0,0],[MUNDO,0],[0,MUNDO],[MUNDO,MUNDO]].forEach(function(p){
ctx.beginPath();ctx.arc(p[0],p[1],17,0,7);ctx.fill()});
ctx.restore();
// Viñeta suave sobre el mundo
var vin=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*0.42,W/2,H/2,Math.max(W,H)*0.78);
vin.addColorStop(0,'rgba(0,0,0,0)');vin.addColorStop(1,'rgba(0,0,0,0.34)');
ctx.fillStyle=vin;ctx.fillRect(0,0,W,H);
// HUD
var largo=Math.floor(jugador.largo);
panel(12,12,152,76);ctx.textAlign='left';ctx.fillStyle='#fff';
ctx.font='bold 16px sans-serif';ctx.fillText('📏 Largo: '+largo,24,38);
ctx.font='bold 14px sans-serif';
ctx.fillText('🏆 Récord: '+Math.max(record,largo),24,60);
ctx.fillText('💀 Kills: '+kills+'  ·  '+(DIF==='facil'?'😊':DIF==='dificil'?'🔥':'🙂'),24,80);
// Minimapa + tabla
var mm=Math.min(104,W*0.30),tw=Math.max(158,mm+16),tx=W-tw-12,ty=12;
panel(tx,ty,tw,mm+30);
var mx=tx+(tw-mm)/2,my=ty+20,esc=mm/MUNDO;
ctx.fillStyle='rgba(18,61,36,0.9)';ctx.fillRect(mx,my,mm,mm);
ctx.strokeStyle='#ff1744';ctx.lineWidth=2;ctx.strokeRect(mx,my,mm,mm);
ctx.strokeStyle='rgba(255,255,255,0.5)';ctx.lineWidth=1;
ctx.strokeRect(mx+Math.max(0,vx0)*esc,my+Math.max(0,vy0)*esc,
Math.min(vw,MUNDO)*esc,Math.min(vh,MUNDO)*esc);
bots.forEach(function(b){if(b.muerta)return;ctx.fillStyle=b.claro;
ctx.beginPath();ctx.arc(mx+b.x*esc,my+b.y*esc,3,0,7);ctx.fill()});
ctx.fillStyle='#69f0ae';ctx.strokeStyle='#fff';ctx.lineWidth=2;
ctx.beginPath();ctx.arc(mx+jugador.x*esc,my+jugador.y*esc,4.5,0,7);ctx.fill();ctx.stroke();
ctx.globalAlpha=0.55+0.35*Math.sin(tiempo*5);ctx.strokeStyle='#69f0ae';ctx.lineWidth=2;
ctx.beginPath();ctx.arc(mx+jugador.x*esc,my+jugador.y*esc,7+2.6*Math.sin(tiempo*5),0,7);
ctx.stroke();ctx.globalAlpha=1;
ctx.fillStyle='#fff';ctx.font='bold 11px sans-serif';ctx.textAlign='center';
ctx.fillText('🗺️ MAPA',tx+tw/2,ty+14);
var orden=[jugador].concat(bots.filter(function(b){return !b.muerta}))
.sort(function(p,q){return q.largo-p.largo});
var puesto=orden.indexOf(jugador)+1;
var filas=orden.slice(0,5);if(puesto>5)filas.push(jugador);
var ly=ty+mm+38;panel(tx,ly-16,tw,filas.length*18+26);
ctx.textAlign='left';ctx.font='bold 12px sans-serif';ctx.fillStyle='#ffd740';
ctx.fillText('🏆 TOP · vas #'+puesto,tx+9,ly);
filas.forEach(function(s,i){var pos=orden.indexOf(s)+1;
ctx.fillStyle=s.claro;ctx.beginPath();
ctx.arc(tx+14,ly+14+i*18,5,0,7);ctx.fill();
ctx.strokeStyle='rgba(255,255,255,0.7)';ctx.lineWidth=1.2;ctx.stroke();
ctx.fillStyle=s===jugador?'#69f0ae':'#fff';
ctx.fillText(pos+'. '+(s.bot?PERS_EMO[s.pers]+' ':'🌴 ')+s.nombre+'  '+Math.floor(s.largo),
tx+24,ly+18+i*18)});
var distBorde=Math.min(jugador.x,jugador.y,MUNDO-jugador.x,MUNDO-jugador.y);
if(jugando&&distBorde<210){var alfa=0.45+0.4*Math.sin(tiempo*9);
ctx.strokeStyle='rgba(255,23,68,'+alfa+')';ctx.lineWidth=9;
ctx.strokeRect(5,5,W-10,H-10);
ctx.fillStyle='#ff5252';ctx.font='bold 21px sans-serif';ctx.textAlign='center';
ctx.fillText('⚠️ ¡BORDE! ⚠️',W/2,34)}
if(msgT>0){ctx.globalAlpha=Math.min(1,msgT);
var pop=22+11*Math.max(0,Math.min(1,(msgT-1.85)/0.35));
ctx.font='bold '+pop+'px sans-serif';ctx.textAlign='center';
ctx.lineWidth=5;ctx.strokeStyle='rgba(0,0,0,0.55)';
ctx.strokeText(mensaje,W/2,66);
ctx.fillStyle='#ffd740';ctx.fillText(mensaje,W/2,66);ctx.globalAlpha=1}
if(jugando&&tiempoJugado<6){ctx.fillStyle='rgba(255,255,255,0.88)';
ctx.font='bold 13px sans-serif';ctx.textAlign='center';
ctx.fillText('🕹️ Joystick: girar · ⚡ Turbo gasta largo',W/2,H-14)}}
function loop(t){requestAnimationFrame(loop);
var dt=Math.min(0.033,Math.max(0,(t-ultimo)/1000||0.016));ultimo=t;tiempo+=dt;
if(msgT>0)msgT-=dt;
if(jugando)actualizar(dt);
actualizarParticulas(dt);
if(sacudida>0)sacudida=Math.max(0,sacudida-dt*30);
dibujar()}
// ---- Controles ----
var joy=document.getElementById('joy'),stick=document.getElementById('stick'),joyId=null;
function joyMover(cx,cy){var r=joy.getBoundingClientRect();
var dx=cx-(r.left+r.width/2),dy=cy-(r.top+r.height/2),d=Math.hypot(dx,dy);
if(d>8)anguloMeta=Math.atan2(dy,dx);
var k=d>44?44/d:1;
stick.style.transform='translate('+(dx*k)+'px,'+(dy*k)+'px)'}
function joySoltar(){joyId=null;stick.style.transform='translate(0px,0px)'}
joy.addEventListener('pointerdown',function(e){e.preventDefault();joyId=e.pointerId;
try{joy.setPointerCapture(e.pointerId)}catch(err){}joyMover(e.clientX,e.clientY)});
joy.addEventListener('pointermove',function(e){if(e.pointerId===joyId)joyMover(e.clientX,e.clientY)});
joy.addEventListener('pointerup',function(e){if(e.pointerId===joyId)joySoltar()});
joy.addEventListener('pointercancel',joySoltar);
joy.addEventListener('touchstart',function(e){e.preventDefault();joyMover(e.changedTouches[0].clientX,e.changedTouches[0].clientY)},{passive:false});
joy.addEventListener('touchmove',function(e){e.preventDefault();joyMover(e.changedTouches[0].clientX,e.changedTouches[0].clientY)},{passive:false});
joy.addEventListener('touchend',joySoltar);joy.addEventListener('touchcancel',joySoltar);
var tb=document.getElementById('turbo');
function turboOn(e){if(e)e.preventDefault();despertarAudio();turboBtn=true;
tb.style.transform='scale(0.92)';tb.style.background='#ff6d00';
tb.style.boxShadow='0 0 26px #ffd740,0 4px 0 #b25f00'}
function turboOff(){turboBtn=false;tb.style.transform='scale(1)';tb.style.background='#ff9100';
tb.style.boxShadow='0 4px 0 #b25f00'}
tb.addEventListener('pointerdown',turboOn);
tb.addEventListener('pointerup',turboOff);tb.addEventListener('pointerleave',turboOff);
tb.addEventListener('pointercancel',turboOff);
tb.addEventListener('touchstart',turboOn,{passive:false});
tb.addEventListener('touchend',turboOff);tb.addEventListener('touchcancel',turboOff);
cv.addEventListener('pointermove',function(e){if(e.pointerType==='mouse'&&jugando)
anguloMeta=Math.atan2(e.clientY-H/2,e.clientX-W/2)});
cv.addEventListener('pointerdown',function(e){if(e.pointerType==='mouse')turboMouse=true});
window.addEventListener('pointerup',function(e){if(e.pointerType==='mouse')turboMouse=false});
var teclas={};
function anguloTeclas(){var vx=(teclas.ArrowRight||teclas.d?1:0)-(teclas.ArrowLeft||teclas.a?1:0);
var vy=(teclas.ArrowDown||teclas.s?1:0)-(teclas.ArrowUp||teclas.w?1:0);
if(vx||vy)anguloMeta=Math.atan2(vy,vx)}
document.addEventListener('keydown',function(e){
if(e.code==='Space'||e.key==='Shift'){e.preventDefault();turboTecla=true;return}
if(e.key==='m'||e.key==='M'){alternarMute();return}
var k=e.key.length===1?e.key.toLowerCase():e.key;
if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].indexOf(k)>=0){
e.preventDefault();teclas[k]=true;anguloTeclas()}});
document.addEventListener('keyup',function(e){
if(e.code==='Space'||e.key==='Shift'){turboTecla=false;return}
var k=e.key.length===1?e.key.toLowerCase():e.key;teclas[k]=false;anguloTeclas()});
document.addEventListener('contextmenu',function(e){e.preventDefault()});
document.getElementById('btn').addEventListener('click',function(){sClic();empezar()});
crearMundo();requestAnimationFrame(loop);
</script></body></html>` },
  viborita: { nombre: 'Viborita Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Viborita Cocardo 3D</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;overflow:hidden}
body{min-height:100vh;background:linear-gradient(180deg,#12351f 0%,#0a2415 55%,#06170d 100%);color:#fff;font-family:sans-serif;text-align:center;user-select:none;-webkit-user-select:none;touch-action:none}
h1{margin:6px 0 2px;font-size:25px;text-shadow:0 2px 0 #0009;letter-spacing:.5px}
#hud{display:flex;gap:7px;justify-content:center;flex-wrap:wrap;margin:4px 6px}
.pill{background:rgba(0,0,0,.42);border:2px solid rgba(105,240,174,.55);border-radius:999px;padding:4px 13px;font-weight:900;font-size:16px;box-shadow:0 2px 6px #0008}
#info{font-weight:800;font-size:15px;min-height:20px;margin:2px 8px;color:#d7ffd7;text-shadow:0 1px 2px #000}
canvas{display:block;margin:2px auto;background:#79c7e3;width:min(95vw,54vh,540px);aspect-ratio:1/1;touch-action:none;border:4px solid #69f0ae;border-radius:18px;box-shadow:0 10px 28px #000c,0 0 0 3px #0b3d22}
#btn{font-size:20px;padding:11px 34px;border:0;border-radius:28px;background:linear-gradient(180deg,#ff8a65,#e53935);color:#fff;font-weight:900;margin:7px;box-shadow:0 5px 0 #8e1414;cursor:pointer}
#btn:active{transform:translateY(3px);box-shadow:0 2px 0 #8e1414}
#cruceta{display:grid;grid-template-columns:72px 72px 72px;grid-template-rows:60px 60px 60px;gap:6px;justify-content:center;margin:4px auto 10px;touch-action:none}
#cruceta button{margin:0;padding:0;font-size:30px;border:0;border-radius:16px;background:linear-gradient(180deg,#43a047,#1b5e20);color:#fff;box-shadow:0 4px 0 #0d3312;cursor:pointer}
#cruceta button:active{transform:translateY(3px) scale(.96);box-shadow:0 1px 0 #0d3312}
#cruceta .pausa{font-size:24px;background:linear-gradient(180deg,#ffd54f,#fb8c00);color:#231300;box-shadow:0 4px 0 #8d5a00}
#mute{position:fixed;top:8px;right:8px;width:46px;height:46px;border-radius:50%;border:2px solid rgba(255,255,255,.45);padding:0;margin:0;font-size:21px;background:rgba(0,0,0,.45);z-index:5;cursor:pointer}
</style></head><body><h1>🍎 Viborita Cocardo 3D 🌴</h1><button id="mute" type="button" title="Sonido">🔊</button>
<div id="hud"><span class="pill">🍎 <span id="puntos">0</span></span><span class="pill">📏 <span id="largo">3</span></span><span class="pill">🏆 <span id="record">0</span></span><span class="pill" id="difPill"></span></div>
<div id="info">Cruceta, desliza el dedo o flechas · ¡come manzanas!</div>
<canvas id="c" width="640" height="640"></canvas><button id="btn" type="button">▶ Jugar</button>
<div id="cruceta"><span></span><button type="button" data-d="0,-1" aria-label="Arriba">⬆️</button><span></span>
<button type="button" data-d="-1,0" aria-label="Izquierda">⬅️</button><button type="button" class="pausa" id="pausa" aria-label="Pausa">⏸️</button><button type="button" data-d="1,0" aria-label="Derecha">➡️</button>
<span></span><button type="button" data-d="0,1" aria-label="Abajo">⬇️</button><span></span></div>
<script>
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=640,H=640,N=18,DPR=1;
var DIF='__DIFICULTAD__';
var VEL0=DIF==='facil'?235:DIF==='dificil'?128:178;
var VELMIN=DIF==='facil'?118:DIF==='dificil'?58:82;
var estado='menu',serp=[],prev=[],dir={x:1,y:0},colaDir=[],manzana={x:13,y:9,dorada:false};
var puntos=0,vel=VEL0,ultimoPaso=0,fraccionPausa=0,tiempo=0,sacudida=0;
var particulas=[],flotantes=[],record=0,recordPrevio=0,recordAvisado=false,comidas=0;
try{record=+localStorage.getItem('vibrecord')||0}catch(e){}
document.getElementById('difPill').textContent=DIF==='facil'?'😊 FÁCIL':DIF==='dificil'?'🔥 DIFÍCIL':'🙂 NORMAL';
function ajustar(){DPR=Math.min(2,window.devicePixelRatio||1);cv.width=W*DPR;cv.height=H*DPR}
window.addEventListener('resize',ajustar);ajustar();
// ---- Sonido WebAudio (sin archivos) ----
var audioCtx=null,mute=false,ultClic=0;
try{mute=localStorage.getItem('cocardoMute')==='1'}catch(e){}
function despertarAudio(){try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();
if(audioCtx.state==='suspended')audioCtx.resume()}catch(e){}}
document.addEventListener('pointerdown',despertarAudio);
document.addEventListener('touchstart',despertarAudio,{passive:true});
function sonido(frec,dur,tipo,vol,cuando,desliza){if(mute)return;despertarAudio();if(!audioCtx)return;
try{var t=audioCtx.currentTime+(cuando||0),o=audioCtx.createOscillator(),g=audioCtx.createGain();
o.type=tipo||'sine';o.frequency.setValueAtTime(frec,t);
if(desliza)o.frequency.exponentialRampToValueAtTime(Math.max(30,desliza),t+dur);
g.gain.setValueAtTime(vol||0.12,t);g.gain.exponentialRampToValueAtTime(0.001,t+dur);
o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+dur+0.03)}catch(e){}}
function sComer(dorada){var b=560+Math.random()*180;sonido(b,0.10,'sine',0.11,0,b*1.7);
sonido(b*1.5,0.12,'triangle',0.09,0.06,b*2.1);
if(dorada){sonido(1047,0.16,'triangle',0.11,0.13);sonido(1319,0.20,'triangle',0.11,0.22)}}
function sMuerte(){sonido(330,0.5,'sawtooth',0.12,0,52);sonido(165,0.7,'triangle',0.12,0.10,38)}
function sRecord(demora){[523,659,784,1047,1319].forEach(function(f,i){sonido(f,0.18,'triangle',0.12,(demora||0)+i*0.09)})}
function sClic(){var a=performance.now();if(a-ultClic<70)return;ultClic=a;sonido(440,0.06,'square',0.045,0,660)}
var muteBtn=document.getElementById('mute');
function pintarMute(){muteBtn.textContent=mute?'🔇':'🔊'}
function alternarMute(){mute=!mute;try{localStorage.setItem('cocardoMute',mute?'1':'0')}catch(e){}
pintarMute();if(!mute){despertarAudio();sClic()}}
muteBtn.onclick=alternarMute;pintarMute();
// ---- Proyección pseudo-3D: tablero en perspectiva (lejos = arriba, chico) ----
function proyectar(gx,gy){var t=gy/N;
return{x:320+(gx/N-0.5)*2*(202+90*t),y:158+442*Math.pow(t,1.22),t:t,mitad:202+90*t}}
function centro(gx,gy){return proyectar(gx+0.5,gy+0.5)}
function celdaW(gy){return 2*(202+90*(gy/N))/N}
function azar(i){var v=Math.sin(i*127.1+311.7)*43758.5453;return v-Math.floor(v)}
function rr(px,py,pw,ph,r){x.beginPath();
if(x.roundRect)x.roundRect(px,py,pw,ph,r);
else{x.moveTo(px+r,py);x.arcTo(px+pw,py,px+pw,py+ph,r);x.arcTo(px+pw,py+ph,px,py+ph,r);
x.arcTo(px,py+ph,px,py,r);x.arcTo(px,py,px+pw,py,r);x.closePath()}}
function elipse(px,py,rx,ry,rot){x.beginPath();
if(x.ellipse)x.ellipse(px,py,rx,ry,rot||0,0,7);
else x.arc(px,py,Math.max(rx,ry),0,7)}
// ---- Partículas y textos flotantes ----
function estallar(px,py,colores,n,potencia){var i,a,v;
for(i=0;i<n;i++){a=Math.random()*Math.PI*2;v=(0.25+Math.random()*0.95)*(potencia||190);
particulas.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v-95,vida:0.45+Math.random()*0.55,
max:1,r:2.2+Math.random()*4.2,c:colores[i%colores.length],grav:430,estrella:Math.random()<0.3})}
if(particulas.length>340)particulas.splice(0,particulas.length-340)}
function flotante(px,py,texto,color){flotantes.push({x:px,y:py,texto:texto,color:color||'#fff',vida:1})}
function actualizarFx(dt){var i,p;
for(i=particulas.length-1;i>=0;i--){p=particulas[i];p.vida-=dt;
if(p.vida<=0){particulas.splice(i,1);continue}
p.vy+=p.grav*dt;p.vx*=(1-1.6*dt);p.x+=p.vx*dt;p.y+=p.vy*dt;
if(p.y>622){p.y=622;p.vy*=-0.42;p.vx*=0.7}}
for(i=flotantes.length-1;i>=0;i--){p=flotantes[i];p.vida-=dt*0.85;p.y-=44*dt;
if(p.vida<=0)flotantes.splice(i,1)}
if(sacudida>0)sacudida=Math.max(0,sacudida-dt*30)}
function dibujarFx(){var i,p;
for(i=0;i<particulas.length;i++){p=particulas[i];
x.globalAlpha=Math.max(0,Math.min(1,p.vida*1.7));x.fillStyle=p.c;
if(p.estrella){x.save();x.translate(p.x,p.y);x.rotate(tiempo*7+i);
x.fillRect(-p.r*1.5,-p.r*0.42,p.r*3,p.r*0.84);x.fillRect(-p.r*0.42,-p.r*1.5,p.r*0.84,p.r*3);x.restore()}
else{x.beginPath();x.arc(p.x,p.y,p.r,0,7);x.fill();
x.globalAlpha*=0.55;x.fillStyle='#fff';x.beginPath();
x.arc(p.x-p.r*0.3,p.y-p.r*0.3,p.r*0.4,0,7);x.fill()}}
x.globalAlpha=1;x.textAlign='center';
for(i=0;i<flotantes.length;i++){p=flotantes[i];
x.globalAlpha=Math.max(0,Math.min(1,p.vida*1.6));
x.font='900 27px sans-serif';x.lineWidth=5;x.strokeStyle='rgba(0,0,0,0.55)';
x.strokeText(p.texto,p.x,p.y);x.fillStyle=p.color;x.fillText(p.texto,p.x,p.y)}
x.globalAlpha=1}
// ---- Lógica ----
function ponerManzana(){var libre=[],i,j;
for(i=0;i<N;i++)for(j=0;j<N;j++)
if(!serp.some(function(s){return s.x===i&&s.y===j}))libre.push({x:i,y:j});
var c=libre[Math.floor(Math.random()*libre.length)]||{x:2,y:2};
manzana={x:c.x,y:c.y,dorada:comidas>=3&&Math.random()<0.16}}
function hud(){document.getElementById('puntos').textContent=puntos;
document.getElementById('largo').textContent=serp.length;
document.getElementById('record').textContent=Math.max(record,puntos)}
function decir(t){document.getElementById('info').textContent=t}
function empezar(){serp=[{x:9,y:9},{x:8,y:9},{x:7,y:9}];
prev=serp.map(function(s){return{x:s.x,y:s.y}});
dir={x:1,y:0};colaDir=[];puntos=0;comidas=0;vel=VEL0;
recordPrevio=record;recordAvisado=false;particulas=[];flotantes=[];sacudida=0;
ponerManzana();estado='jugando';ultimoPaso=performance.now();
document.getElementById('btn').textContent='↻ Reiniciar';
document.getElementById('pausa').textContent='⏸️';
decir('🍎 ¡A comer! La dorada ⭐ vale 3');hud()}
function morir(cab){estado='fin';sacudida=13;
var p=centro(Math.max(0,Math.min(N-1,cab.x)),Math.max(0,Math.min(N-1,cab.y)));
estallar(p.x,p.y,['#69f0ae','#00c853','#ffffff','#ffd740'],52,260);
var esRecord=puntos>record&&puntos>0;
if(esRecord){record=puntos;try{localStorage.setItem('vibrecord',record)}catch(e){}}
sMuerte();if(esRecord)sRecord(0.5);
document.getElementById('btn').textContent='▶ Jugar otra vez';
decir('💥 ¡Fin! 🍎 '+puntos+' · 📏 '+serp.length+' · 🏆 Récord: '+record);hud()}
function paso(){while(colaDir.length){var d=colaDir.shift();
if(!(d.x===-dir.x&&d.y===-dir.y)&&!(d.x===dir.x&&d.y===dir.y)){dir=d;break}}
prev=serp.map(function(s){return{x:s.x,y:s.y}});
var cab={x:serp[0].x+dir.x,y:serp[0].y+dir.y};
var come=cab.x===manzana.x&&cab.y===manzana.y;
var cuerpo=come?serp:serp.slice(0,serp.length-1);
if(cab.x<0||cab.y<0||cab.x>=N||cab.y>=N||
cuerpo.some(function(s){return s.x===cab.x&&s.y===cab.y})){morir(cab);return}
serp.unshift(cab);
if(come){comidas++;var gana=manzana.dorada?3:1;puntos+=gana;
vel=Math.max(VELMIN,vel-(manzana.dorada?7:4));
var p=centro(manzana.x,manzana.y);
estallar(p.x,p.y-8,manzana.dorada?['#ffd740','#fff59d','#ffffff','#ff9100']:
['#ff5252','#ff8a80','#ffffff','#69f0ae'],manzana.dorada?38:24,manzana.dorada?250:195);
flotante(p.x,p.y-26,manzana.dorada?'⭐ +3':'+1',manzana.dorada?'#ffd740':'#ffffff');
sComer(manzana.dorada);ponerManzana();
if(!recordAvisado&&recordPrevio>0&&puntos>recordPrevio){recordAvisado=true;
flotante(320,120,'🌟 ¡RÉCORD NUEVO!','#ffd740');sRecord(0.15)}
decir(manzana.dorada?'⭐ ¡Manzana DORADA a la vista! Vale 3':
'🍎 '+puntos+' puntos · 📏 largo '+serp.length)}
else serp.pop();
hud()}
function girar(nx,ny){if(estado!=='jugando')return;
var ult=colaDir.length?colaDir[colaDir.length-1]:dir;
if((nx===-ult.x&&ny===-ult.y)||(nx===ult.x&&ny===ult.y))return;
if(colaDir.length<3)colaDir.push({x:nx,y:ny})}
function alternarPausa(){if(estado==='jugando'){estado='pausa';
fraccionPausa=Math.min(1,(performance.now()-ultimoPaso)/vel);
document.getElementById('pausa').textContent='▶️';decir('⏸️ Pausa · toca ▶️ para seguir')}
else if(estado==='pausa'){estado='jugando';
ultimoPaso=performance.now()-fraccionPausa*vel;
document.getElementById('pausa').textContent='⏸️';decir('🍎 ¡Seguimos!')}}
// ---- Dibujo del escenario ----
function dibujarFondo(){var g=x.createLinearGradient(0,0,0,640);
g.addColorStop(0,'#6ec6f5');g.addColorStop(0.30,'#b8e6ff');
g.addColorStop(0.42,'#8fd07a');g.addColorStop(1,'#2e6b24');
x.fillStyle=g;x.fillRect(0,0,640,640);
// Sol con brillo
var sol=x.createRadialGradient(552,64,6,552,64,86);
sol.addColorStop(0,'rgba(255,246,170,0.95)');sol.addColorStop(0.35,'rgba(255,224,102,0.55)');
sol.addColorStop(1,'rgba(255,224,102,0)');
x.fillStyle=sol;x.beginPath();x.arc(552,64,86,0,7);x.fill();
x.fillStyle='#fff59d';x.beginPath();x.arc(552,64,31,0,7);x.fill();
x.fillStyle='#ffee58';x.beginPath();x.arc(552,64,25,0,7);x.fill();
// Nubes a la deriva
var i,cx,cy,esc;
for(i=0;i<6;i++){cx=((azar(i+3)*760+tiempo*(7+i*2.2))%780)-70;
cy=34+azar(i+20)*105;esc=0.65+azar(i+40)*0.8;
x.fillStyle='rgba(255,255,255,0.88)';
[[0,0,34],[30,5,26],[-31,6,24],[8,-13,25]].forEach(function(b){
x.beginPath();x.arc(cx+b[0]*esc,cy+b[1]*esc,b[2]*esc,0,7);x.fill()});
x.fillStyle='rgba(190,220,245,0.5)';
elipse(cx,cy+13*esc,44*esc,11*esc);x.fill()}
// Colinas y árboles lejanos
x.fillStyle='#5da34c';x.beginPath();x.moveTo(0,196);
x.quadraticCurveTo(130,120,285,178);x.quadraticCurveTo(430,112,640,182);
x.lineTo(640,240);x.lineTo(0,240);x.closePath();x.fill();
x.fillStyle='#4c8f3e';x.beginPath();x.moveTo(0,222);
x.quadraticCurveTo(190,152,360,206);x.quadraticCurveTo(510,158,640,214);
x.lineTo(640,260);x.lineTo(0,260);x.closePath();x.fill();
for(i=0;i<9;i++){cx=18+i*76+azar(i+60)*26;cy=196+azar(i+80)*30;
if(cx>95&&cx<545&&cy<215)continue;
x.fillStyle='#5d4037';x.fillRect(cx-3,cy,6,17);
x.fillStyle=i%2?'#2e7d32':'#388e3c';
x.beginPath();x.arc(cx,cy-12,17,0,7);x.arc(cx-13,cy-3,12,0,7);x.arc(cx+13,cy-3,12,0,7);x.fill();
x.fillStyle='rgba(255,255,255,0.20)';x.beginPath();x.arc(cx-6,cy-19,6,0,7);x.fill()}
// Césped de los costados con florecitas
for(i=0;i<70;i++){cx=azar(i+120)*640;cy=250+azar(i+220)*382;
var enTablero=cx>proyectar(0,(cy-158)/442*N).x-8&&cx<proyectar(N,(cy-158)/442*N).x+8&&cy<606;
if(enTablero)continue;
x.strokeStyle='rgba(20,80,25,0.55)';x.lineWidth=2;x.beginPath();
x.moveTo(cx,cy);x.lineTo(cx-3,cy-8);x.moveTo(cx+3,cy);x.lineTo(cx+5,cy-9);x.stroke();
if(i%6===0){x.fillStyle=['#ff80ab','#ffd740','#ffffff'][i%3];
x.beginPath();x.arc(cx,cy-10,3.2,0,7);x.fill()}}}
function quad(a,b,c,d){x.beginPath();x.moveTo(a.x,a.y);x.lineTo(b.x,b.y);
x.lineTo(c.x,c.y);x.lineTo(d.x,d.y);x.closePath()}
function dibujarTablero(){var tl=proyectar(0,0),tr=proyectar(N,0),
br=proyectar(N,N),bl=proyectar(0,N),i,j;
// Sombra y grosor de tierra (efecto 3D)
x.fillStyle='rgba(0,0,0,0.30)';
elipse(320,614,308,24);x.fill();
var tierra=x.createLinearGradient(0,560,0,628);
tierra.addColorStop(0,'#8d5a2b');tierra.addColorStop(1,'#5d3a17');
x.fillStyle=tierra;
quad(bl,br,{x:br.x,y:br.y+24},{x:bl.x,y:bl.y+24});x.fill();
x.fillStyle='#6d451f';
quad(tl,bl,{x:bl.x,y:bl.y+24},{x:tl.x,y:tl.y+24});x.fill();
x.fillStyle='#7a4e22';
quad(tr,br,{x:br.x,y:br.y+24},{x:tr.x,y:tr.y+24});x.fill();
x.fillStyle='rgba(0,0,0,0.18)';
for(i=0;i<26;i++){var px=bl.x+azar(i+300)*(br.x-bl.x);
x.beginPath();x.arc(px,br.y+7+azar(i+340)*13,2.4+azar(i+380)*2.6,0,7);x.fill()}
// Baldosas de césped en perspectiva
for(j=0;j<N;j++)for(i=0;i<N;i++){
var a=proyectar(i,j),b=proyectar(i+1,j),c=proyectar(i+1,j+1),d=proyectar(i,j+1);
var luz=30+((i+j)%2?5:0)+a.t*8;
x.fillStyle='hsl(104,52%,'+luz+'%)';quad(a,b,c,d);x.fill();
x.strokeStyle='rgba(10,50,15,0.16)';x.lineWidth=1;x.stroke();
var sem=azar(i*31+j*57+7),cc=centro(i,j);
if(sem>0.80){x.strokeStyle='rgba(18,90,28,0.65)';x.lineWidth=1.8;
var s2=0.5+a.t*0.9;x.beginPath();
x.moveTo(cc.x-5*s2,cc.y+5*s2);x.lineTo(cc.x-7*s2,cc.y-4*s2);
x.moveTo(cc.x,cc.y+5*s2);x.lineTo(cc.x+1,cc.y-6*s2);
x.moveTo(cc.x+5*s2,cc.y+5*s2);x.lineTo(cc.x+8*s2,cc.y-3*s2);x.stroke()}
else if(sem>0.75){x.fillStyle=sem>0.775?'#ff80ab':'#fff59d';
x.beginPath();x.arc(cc.x,cc.y,2.4+a.t*1.8,0,7);x.fill()}}
// Borde del tablero
x.strokeStyle='#1e4d14';x.lineWidth=6;quad(tl,tr,br,bl);x.stroke();
x.strokeStyle='rgba(255,255,255,0.35)';x.lineWidth=2;
x.beginPath();x.moveTo(tl.x,tl.y);x.lineTo(tr.x,tr.y);x.stroke();
// Postes de cerca en las esquinas y lados
[0,4.5,9,13.5,18].forEach(function(gx){[0,18].forEach(function(gy){
var p=proyectar(gx,gy),h=13+p.t*15;
x.fillStyle='#795548';x.fillRect(p.x-3,p.y-h,6,h);
x.fillStyle='#a1887f';x.beginPath();x.arc(p.x,p.y-h,4.4,0,7);x.fill()})});
[4.5,9,13.5].forEach(function(gy){[0,18].forEach(function(gx){
var p=proyectar(gx,gy),h=13+p.t*15;
x.fillStyle='#795548';x.fillRect(p.x-3,p.y-h,6,h);
x.fillStyle='#a1887f';x.beginPath();x.arc(p.x,p.y-h,4.4,0,7);x.fill()})})}
function dibujarManzana(){var p=centro(manzana.x,manzana.y);
var cw=celdaW(manzana.y),pulso=1+0.07*Math.sin(tiempo*4.2);
var r=cw*0.42*pulso*(manzana.dorada?1.10:1);
var salto=Math.abs(Math.sin(tiempo*3.1))*cw*0.13;
var cy=p.y-r*0.62-salto;
// Sombra en el suelo
x.fillStyle='rgba(0,0,0,0.30)';
elipse(p.x,p.y+cw*0.30,r*0.95,r*0.34);x.fill();
if(manzana.dorada){var halo=x.createRadialGradient(p.x,cy,2,p.x,cy,r*2.5);
halo.addColorStop(0,'rgba(255,215,64,0.55)');halo.addColorStop(1,'rgba(255,215,64,0)');
x.fillStyle=halo;x.beginPath();x.arc(p.x,cy,r*2.5,0,7);x.fill();
if(Math.random()<0.25)particulas.push({x:p.x+(Math.random()-0.5)*r*2.4,
y:cy+(Math.random()-0.5)*r*1.6,vx:0,vy:-26,vida:0.5,max:0.5,r:2.6,c:'#fff59d',grav:-30,estrella:true})}
// Cuerpo esférico brillante
var g=x.createRadialGradient(p.x-r*0.38,cy-r*0.45,r*0.12,p.x,cy,r*1.18);
if(manzana.dorada){g.addColorStop(0,'#fff9c4');g.addColorStop(0.45,'#ffd740');g.addColorStop(1,'#e65100')}
else{g.addColorStop(0,'#ffcdd2');g.addColorStop(0.38,'#ef5350');g.addColorStop(1,'#8e0000')}
x.fillStyle=g;x.beginPath();x.arc(p.x,cy,r,0,7);x.fill();
x.strokeStyle=manzana.dorada?'rgba(230,81,0,0.5)':'rgba(120,0,0,0.45)';
x.lineWidth=2;x.stroke();
// Hoyuelo, tallo y hoja
x.fillStyle=manzana.dorada?'rgba(230,81,0,0.55)':'rgba(140,0,0,0.55)';
elipse(p.x,cy-r*0.86,r*0.34,r*0.15);x.fill();
x.strokeStyle='#5d4037';x.lineWidth=Math.max(2.4,r*0.14);x.lineCap='round';
x.beginPath();x.moveTo(p.x,cy-r*0.84);
x.quadraticCurveTo(p.x+r*0.10,cy-r*1.22,p.x+r*0.30,cy-r*1.34);x.stroke();
x.save();x.translate(p.x+r*0.34,cy-r*1.22);x.rotate(-0.55+0.10*Math.sin(tiempo*3));
var hoja=x.createLinearGradient(0,0,r*0.85,0);
hoja.addColorStop(0,'#66bb6a');hoja.addColorStop(1,'#1b5e20');
x.fillStyle=hoja;elipse(r*0.42,0,r*0.46,r*0.20);x.fill();
x.strokeStyle='rgba(255,255,255,0.55)';x.lineWidth=1.6;
x.beginPath();x.moveTo(0,0);x.lineTo(r*0.84,0);x.stroke();x.restore();
// Brillo especular
x.fillStyle='rgba(255,255,255,0.92)';
elipse(p.x-r*0.40,cy-r*0.46,r*0.24,r*0.14,-0.6);x.fill();
x.fillStyle='rgba(255,255,255,0.45)';
x.beginPath();x.arc(p.x+r*0.34,cy+r*0.42,r*0.13,0,7);x.fill()}
function puntosSerpiente(ahora){var p=1;
if(estado==='jugando')p=Math.max(0,Math.min(1,(ahora-ultimoPaso)/vel));
else if(estado==='pausa')p=fraccionPausa;
var pe=p*0.62+0.38*(p*p*(3-2*p));
return serp.map(function(s,i){var a=prev[i]||prev[prev.length-1]||s;
var gx=a.x+(s.x-a.x)*pe,gy=a.y+(s.y-a.y)*pe;
var c=centro(gx,gy);
var ondula=estado==='menu'?Math.sin(tiempo*2.6-i*0.8)*3:
Math.sin(tiempo*11-i*0.75)*1.6;
return{x:c.x,y:c.y+ondula*0.4,gy:gy,cw:celdaW(gy),gx:gx}})}
function esfera(px,py,r,c1,c2){var g=x.createRadialGradient(px-r*0.38,py-r*0.44,r*0.14,px,py,r*1.16);
g.addColorStop(0,c1);g.addColorStop(0.55,c2);g.addColorStop(1,'#0d5c2a');
x.fillStyle=g;x.beginPath();x.arc(px,py,r,0,7);x.fill();
x.fillStyle='rgba(255,255,255,0.55)';
elipse(px-r*0.38,py-r*0.48,r*0.26,r*0.15,-0.6);x.fill()}
function dibujarSerpiente(ahora){var pts=puntosSerpiente(ahora),i,p,r;
if(!pts.length)return;
// Sombras primero (todas en el suelo)
for(i=pts.length-1;i>=0;i--){p=pts[i];
r=p.cw*0.54*(i===0?1.14:1-0.52*Math.pow(i/Math.max(1,pts.length-1),1.4));
x.fillStyle='rgba(0,0,0,0.26)';
elipse(p.x+3,p.y+r*0.78,r*0.98,r*0.36);x.fill()}
// Cuerpo de la cola a la cabeza: esferas con brillo
for(i=pts.length-1;i>=1;i--){p=pts[i];
var frac=i/Math.max(1,pts.length-1);
r=p.cw*0.54*(1-0.52*Math.pow(frac,1.4));
var cy=p.y-r*0.55;
if(i%2===0)esfera(p.x,cy,r,'#a7f3c5','#22b45e');
else esfera(p.x,cy,r,'#7fe6a8','#149a4b');
// Escamas: arcos suaves
x.strokeStyle='rgba(255,255,255,0.20)';x.lineWidth=Math.max(1.2,r*0.10);
x.beginPath();x.arc(p.x,cy+r*0.10,r*0.62,0.25*Math.PI,0.78*Math.PI);x.stroke();
x.strokeStyle='rgba(0,60,25,0.22)';
x.beginPath();x.arc(p.x,cy-r*0.06,r*0.80,0.15*Math.PI,0.85*Math.PI);x.stroke()}
// Cabeza
p=pts[0];r=p.cw*0.62;var hy=p.y-r*0.62;
var fx=dir.x,fy=dir.y*0.62,fl=Math.hypot(fx,fy)||1;fx/=fl;fy/=fl;
var px2=-fy,py2=fx;
// Lengua bífida que sale y entra
var ciclo=tiempo%2.3;
if(ciclo<0.48&&(estado==='jugando'||estado==='menu')){
var largoL=r*(0.55+0.75*Math.sin(ciclo/0.48*Math.PI));
var bx=p.x+fx*r*0.92,by=hy+fy*r*0.92;
var tx=bx+fx*largoL,ty=by+fy*largoL;
x.strokeStyle='#e91e63';x.lineWidth=Math.max(2.2,r*0.13);x.lineCap='round';
x.beginPath();x.moveTo(bx,by);x.lineTo(tx,ty);
x.moveTo(tx,ty);x.lineTo(tx+fx*r*0.34+px2*r*0.22,ty+fy*r*0.34+py2*r*0.22);
x.moveTo(tx,ty);x.lineTo(tx+fx*r*0.34-px2*r*0.22,ty+fy*r*0.34-py2*r*0.22);x.stroke()}
esfera(p.x,hy,r,'#c8ffd9','#2ecc71');
// Hocico y sonrisa
x.fillStyle='rgba(255,255,255,0.30)';
elipse(p.x+fx*r*0.42,hy+fy*r*0.42+r*0.16,r*0.46,r*0.32,Math.atan2(fy,fx));x.fill();
x.strokeStyle='rgba(6,70,32,0.75)';x.lineWidth=Math.max(1.8,r*0.09);x.lineCap='round';
x.beginPath();x.arc(p.x+fx*r*0.40,hy+fy*r*0.40+r*0.05,r*0.34,
Math.atan2(fy,fx)+0.45,Math.atan2(fy,fx)+Math.PI-0.45);x.stroke();
x.fillStyle='rgba(6,70,32,0.8)';
[-1,1].forEach(function(lado){x.beginPath();
x.arc(p.x+fx*r*0.78+px2*r*0.20*lado,hy+fy*r*0.78+py2*r*0.20*lado,
Math.max(1.3,r*0.055),0,7);x.fill()});
// Cachetes
x.fillStyle='rgba(255,105,150,0.55)';
[-1,1].forEach(function(lado){
elipse(p.x+fx*r*0.18+px2*r*0.68*lado,hy+fy*r*0.18+py2*r*0.68*lado+r*0.22,
r*0.22,r*0.14);x.fill()});
// Ojos grandes que miran hacia donde va (con parpadeo)
var parpadea=(tiempo%3.8)<0.13;
[-1,1].forEach(function(lado){
var ex=p.x+fx*r*0.30+px2*r*0.44*lado;
var ey=hy+fy*r*0.30+py2*r*0.44*lado-r*0.30;
x.fillStyle='#ffffff';
elipse(ex,ey,r*0.30,parpadea?r*0.05:r*0.36);x.fill();
x.strokeStyle='rgba(6,70,32,0.35)';x.lineWidth=1.6;x.stroke();
if(!parpadea){x.fillStyle='#10231a';x.beginPath();
x.arc(ex+fx*r*0.13,ey+fy*r*0.13,r*0.165,0,7);x.fill();
x.fillStyle='#fff';x.beginPath();
x.arc(ex+fx*r*0.13-r*0.055,ey+fy*r*0.13-r*0.06,r*0.055,0,7);x.fill()}})}
function panelEstado(titulo,lineas){x.fillStyle='rgba(4,26,12,0.45)';
x.fillRect(0,0,640,640);
var pw=452,ph=196+lineas.length*30,px3=(640-pw)/2,py3=(640-ph)/2-26;
var g=x.createLinearGradient(0,py3,0,py3+ph);
g.addColorStop(0,'rgba(16,74,38,0.96)');g.addColorStop(1,'rgba(7,42,22,0.96)');
rr(px3,py3,pw,ph,26);x.fillStyle=g;x.fill();
x.strokeStyle='#69f0ae';x.lineWidth=3.5;x.stroke();
x.textAlign='center';x.fillStyle='#fff';
x.font='900 40px sans-serif';x.fillText(titulo,320,py3+58);
x.font='700 21px sans-serif';x.fillStyle='#d7ffd7';
lineas.forEach(function(l,i){x.fillText(l,320,py3+100+i*30)});
var pulso=1+0.05*Math.sin(tiempo*5);
x.save();x.translate(320,py3+ph-36);x.scale(pulso,pulso);
x.font='900 24px sans-serif';x.fillStyle='#ffd740';
x.fillText(estado==='pausa'?'▶ TOCA ▶️ PARA SEGUIR':'▶ TOCA JUGAR',0,0);x.restore()}
function dibujar(ahora){x.setTransform(DPR,0,0,DPR,0,0);
if(sacudida>0)x.translate((Math.random()-0.5)*sacudida,(Math.random()-0.5)*sacudida);
dibujarFondo();dibujarTablero();dibujarManzana();dibujarSerpiente(ahora);dibujarFx();
// Viñeta suave
var v=x.createRadialGradient(320,320,240,320,320,470);
v.addColorStop(0,'rgba(0,0,0,0)');v.addColorStop(1,'rgba(0,0,0,0.30)');
x.fillStyle=v;x.fillRect(-20,-20,680,680);
if(estado==='menu')panelEstado('🐍 Viborita 3D',
['🍎 Come manzanas y crece','⭐ La dorada vale 3 puntos',
'🕹️ Cruceta · swipe · flechas','🏆 Récord: '+record+' · '+
(DIF==='facil'?'FÁCIL 😊':DIF==='dificil'?'DIFÍCIL 🔥':'NORMAL 🙂')]);
else if(estado==='pausa')panelEstado('⏸️ PAUSA',['🍎 Puntos: '+puntos+' · 📏 Largo: '+serp.length]);
else if(estado==='fin')panelEstado('💥 ¡FIN DEL JUEGO!',
['🍎 Puntos: '+puntos+' · 📏 Largo: '+serp.length,
(puntos>=record&&puntos>0?'🌟 ¡RÉCORD NUEVO! ':'🏆 Récord: ')+record])}
// ---- Bucle principal (siempre animando: nubes, manzana, lengua) ----
var ultimoFrame=0;
function loop(t){requestAnimationFrame(loop);
var dt=Math.min(0.05,Math.max(0,(t-ultimoFrame)/1000||0.016));ultimoFrame=t;
if(estado!=='pausa'){tiempo+=dt;actualizarFx(dt)}
if(estado==='jugando'){var guard=0;
while(t-ultimoPaso>=vel&&guard<3&&estado==='jugando'){
ultimoPaso+=vel;guard++;paso()}
if(t-ultimoPaso>=vel)ultimoPaso=t}
dibujar(t)}
// ---- Controles: cruceta, swipe, teclado ----
document.querySelectorAll('#cruceta button[data-d]').forEach(function(b){
var fijar=function(e){e.preventDefault();despertarAudio();sClic();
var p=b.dataset.d.split(',');girar(+p[0],+p[1])};
b.addEventListener('pointerdown',fijar);
b.addEventListener('touchstart',fijar,{passive:false})});
var tx0=0,ty0=0;
cv.addEventListener('touchstart',function(e){tx0=e.touches[0].clientX;ty0=e.touches[0].clientY},{passive:true});
cv.addEventListener('touchmove',function(e){e.preventDefault();
var dx=e.touches[0].clientX-tx0,dy=e.touches[0].clientY-ty0;
if(Math.abs(dx)+Math.abs(dy)>22){
if(Math.abs(dx)>Math.abs(dy))girar(dx>0?1:-1,0);else girar(0,dy>0?1:-1);
tx0=e.touches[0].clientX;ty0=e.touches[0].clientY}},{passive:false});
cv.addEventListener('pointerdown',function(){
if(estado==='menu'||estado==='fin'){sClic();empezar()}});
document.addEventListener('keydown',function(e){
var m={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0],
w:[0,-1],s:[0,1],a:[-1,0],d:[1,0],W:[0,-1],S:[0,1],A:[-1,0],D:[1,0]};
if(m[e.key]){e.preventDefault();girar(m[e.key][0],m[e.key][1]);return}
if(e.code==='Space'||e.key==='Enter'){e.preventDefault();
if(estado==='menu'||estado==='fin'){sClic();empezar()}else alternarPausa()}
if(e.key==='p'||e.key==='P')alternarPausa();
if(e.key==='m'||e.key==='M')alternarMute()});
document.getElementById('pausa').onclick=function(){sClic();alternarPausa()};
document.getElementById('btn').onclick=function(){sClic();empezar()};
document.addEventListener('contextmenu',function(e){e.preventDefault()});
serp=[{x:9,y:9},{x:8,y:9},{x:7,y:9}];
prev=serp.map(function(s){return{x:s.x,y:s.y}});
manzana={x:13,y:9,dorada:false};hud();
requestAnimationFrame(loop);
</script></body></html>` },
};

export const DIFICULTADES = ['facil', 'normal', 'dificil'];
export function normalizarDificultad(input = '') {
  const t = String(input).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/\bfacil\b/.test(t)) return 'facil';
  if (/\bdificil\b/.test(t)) return 'dificil';
  return 'normal';
}
export function juegoConDificultad(clave, dificultad = 'normal') {
  const juego = JUEGOS_HTML[clave];
  const dif = DIFICULTADES.includes(dificultad) ? dificultad : 'normal';
  return { ...juego, dificultad: dif, html: juego.html.replaceAll('__DIFICULTAD__', dif) };
}
