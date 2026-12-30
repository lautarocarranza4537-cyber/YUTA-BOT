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
</style></head><body>
<canvas id="c"></canvas>
<div id="overlay"><h1>🐍 Snake.io Cocardo</h1>
<p>🌍 Mundo gigante de 3000×3000 · come bolitas y crece<br>
🕹️ Joystick redondo: gira a cualquier ángulo<br>
⚡ TURBO: corres más rápido pero gastas largo<br>
💀 Si tu cabeza choca el cuerpo de otra serpiente, mueres<br>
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
var NOMBRES=['Rayo','Luna','Turbo','Nube','Puma','Kiwi','Zafiro','Mango','Violeta','Rex','Estrella','Coco','Neon','Sombra'];
var jugando=false,jugador=null,bots=[],comida=[],anguloMeta=0,kills=0,zoom=0.7,tiempo=0,tiempoJugado=0;
var mensaje='',msgT=0,record=0,recordPrevio=0,recordSuperado=false,ultimo=0;
var turboBtn=false,turboTecla=false,turboMouse=false;
try{record=+localStorage.getItem('snakeiorecord')||0}catch(e){}
document.getElementById('difTxt').textContent=DIF==='facil'?'FÁCIL 😊':DIF==='dificil'?'DIFÍCIL 🔥':'NORMAL 🙂';
function esTurbo(){return turboBtn||turboTecla||turboMouse}
function radio(s){return 10+Math.min(21,Math.sqrt(Math.max(1,s.largo))*0.85)}
function crearSerp(px,py,idx,nombre,esBot,largo,ang){var seg=[],d;
for(d=5;d<largo*3.2;d+=5)seg.push({x:px-Math.cos(ang)*d,y:py-Math.sin(ang)*d});
return{x:px,y:py,seg:seg,color:COLORES[idx%COLORES.length][0],claro:COLORES[idx%COLORES.length][1],
nombre:nombre,bot:!!esBot,largo:largo,angulo:ang,anguloMeta:ang,piensa:Math.random()*0.3,
turboBot:0,suelta:0,muerta:false,marcada:false,respawn:0}}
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
kills=0;tiempoJugado=0;mensaje='';msgT=0;recordPrevio=record;recordSuperado=false;zoom=0.7}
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
if(activo){vel*=1.85;s.largo-=dt*(s.bot?11:15);s.suelta-=dt;
if(!s.bot)sTurbo();
if(s.suelta<=0){s.suelta=0.14;var cola=s.seg.length?s.seg[s.seg.length-1]:s;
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
if(!s.bot)sComer();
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
var deseado=s.angulo+(Math.random()-0.5)*1.1,i,f,dx,dy,dist,mejor=null,mejorP=1e18;
for(i=0;i<comida.length;i++){f=comida[i];dx=f.x-s.x;dy=f.y-s.y;
if(dx>760||dx<-760||dy>760||dy<-760)continue;
dist=Math.sqrt(dx*dx+dy*dy)-f.v*42;
if(dist<mejorP){mejorP=dist;mejor=f}}
if(mejor)deseado=Math.atan2(mejor.y-s.y,mejor.x-s.x);
var dj=Math.hypot(jugador.x-s.x,jugador.y-s.y);
if(!jugador.muerta&&dj<270&&jugador.largo>s.largo*1.15){
deseado=Math.atan2(s.y-jugador.y,s.x-jugador.x);
if(s.largo>70)s.turboBot=Math.max(s.turboBot,0.6)}
else if(!jugador.muerta&&DIF==='dificil'&&dj<400&&s.largo>jugador.largo*1.4){
deseado=Math.atan2(jugador.y+Math.sin(jugador.angulo)*130-s.y,
jugador.x+Math.cos(jugador.angulo)*130-s.x)}
if(s.x<420||s.y<420||s.x>MUNDO-420||s.y>MUNDO-420){
var alCentro=Math.atan2(MUNDO/2-s.y,MUNDO/2-s.x);
if(!mejor||mejorP>320)deseado=alCentro}
if(DIF==='facil'&&Math.random()<0.22){s.anguloMeta=deseado;return}
var sonda=radio(s)+(DIF==='dificil'?105:DIF==='facil'?62:84);
var opciones=[0,-0.5,0.5,-1,1,-1.6,1.6,2.4,-2.4],mejorAng=deseado,mejorCosto=1e18;
for(i=0;i<opciones.length;i++){var ang=deseado+opciones[i];
var px=s.x+Math.cos(ang)*sonda,py=s.y+Math.sin(ang)*sonda;
var costo=Math.abs(opciones[i])+(peligroEn(px,py,s)?10:0);
if(costo<mejorCosto){mejorCosto=costo;mejorAng=ang}}
s.anguloMeta=mejorAng;
if(DIF!=='facil'&&s.largo>95&&mejor&&mejorP>430&&Math.random()<0.3)s.turboBot=0.8}
function morir(s,por){if(s.muerta)return;s.muerta=true;s.marcada=false;
var paso=Math.max(3,Math.floor(s.seg.length/90)),i;
for(i=0;i<s.seg.length;i+=paso)
soltarComida(s.seg[i].x+(Math.random()-0.5)*16,s.seg[i].y+(Math.random()-0.5)*16,
s.claro,4+Math.random()*3,7+Math.random()*3);
s.seg=[];
if(s.bot){s.respawn=2.5;
if(por===jugador){kills++;decir('💀 ¡Eliminaste a '+s.nombre+'! Kills: '+kills)}}
else{jugando=false;var final=Math.floor(s.largo);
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
var rad=radio(s),i;
function trazo(ancho,color,alfa){ctx.globalAlpha=alfa;ctx.strokeStyle=color;
ctx.lineWidth=ancho;ctx.lineJoin='round';ctx.lineCap='round';ctx.beginPath();
ctx.moveTo(s.x,s.y);for(i=0;i<s.seg.length;i++)ctx.lineTo(s.seg[i].x,s.seg[i].y);ctx.stroke();
ctx.globalAlpha=1}
if(!s.bot&&esTurbo()&&s.largo>26&&jugando)trazo(rad*2.9,'#ffd740',0.30);
trazo(rad*2,s.color,1);trazo(rad*1.12,s.claro,0.85);
var fx=Math.cos(s.angulo),fy=Math.sin(s.angulo),px=-fy,py=fx;
ctx.fillStyle=s.color;ctx.beginPath();ctx.arc(s.x,s.y,rad*1.04,0,7);ctx.fill();
if(!s.bot&&(tiempo%2.4)<0.35){ctx.strokeStyle='#ff5252';ctx.lineWidth=3;ctx.beginPath();
ctx.moveTo(s.x+fx*rad,s.y+fy*rad);ctx.lineTo(s.x+fx*(rad+13),s.y+fy*(rad+13));
ctx.moveTo(s.x+fx*(rad+13),s.y+fy*(rad+13));
ctx.lineTo(s.x+fx*(rad+19)+px*5,s.y+fy*(rad+19)+py*5);
ctx.moveTo(s.x+fx*(rad+13),s.y+fy*(rad+13));
ctx.lineTo(s.x+fx*(rad+19)-px*5,s.y+fy*(rad+19)-py*5);ctx.stroke()}
[-1,1].forEach(function(lado){var ex=s.x+fx*rad*0.36+px*rad*0.44*lado;
var ey=s.y+fy*rad*0.36+py*rad*0.44*lado;
ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex,ey,rad*0.34,0,7);ctx.fill();
ctx.fillStyle='#111';ctx.beginPath();
ctx.arc(ex+fx*rad*0.15,ey+fy*rad*0.15,rad*0.18,0,7);ctx.fill()});
ctx.font='bold '+Math.min(30,Math.max(13,13/zoom))+'px sans-serif';
ctx.textAlign='center';ctx.fillStyle='rgba(255,255,255,0.88)';
ctx.fillText(s.bot?s.nombre:'TÚ 🌴',s.x,s.y-rad-9)}
function dibujar(){ctx.setTransform(DPR,0,0,DPR,0,0);
ctx.fillStyle='#07130d';ctx.fillRect(0,0,W,H);
var base=Math.max(0.55,Math.min(1.05,Math.min(W,H)/760));
var zoomMeta=Math.max(0.34,Math.min(1.1,
base*(1.12-Math.min(0.5,Math.sqrt(Math.max(1,jugador.largo))*0.016))));
zoom+=(zoomMeta-zoom)*Math.min(1,0.045);
var vx0=jugador.x-W/2/zoom,vy0=jugador.y-H/2/zoom,vw=W/zoom,vh=H/zoom;
ctx.save();ctx.translate(W/2,H/2);ctx.scale(zoom,zoom);ctx.translate(-jugador.x,-jugador.y);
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
comida.forEach(function(f){if(f.x<vx0-20||f.y<vy0-20||f.x>vx0+vw+20||f.y>vy0+vh+20)return;
var r=f.r*(1+0.16*Math.sin(tiempo*4+f.fase));
ctx.globalAlpha=0.18;ctx.fillStyle=f.c;ctx.beginPath();ctx.arc(f.x,f.y,r*1.9,0,7);ctx.fill();
ctx.globalAlpha=1;ctx.beginPath();ctx.arc(f.x,f.y,r,0,7);ctx.fill();
ctx.globalAlpha=0.9;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(f.x-r*0.25,f.y-r*0.25,r*0.36,0,7);ctx.fill();
ctx.globalAlpha=1});
bots.forEach(dibujarSerp);dibujarSerp(jugador);
ctx.restore();
ctx.strokeStyle='rgba(255,23,68,0.28)';ctx.lineWidth=30;ctx.strokeRect(0,0,MUNDO,MUNDO);
ctx.strokeStyle='#ff1744';ctx.lineWidth=9;ctx.strokeRect(0,0,MUNDO,MUNDO);
ctx.fillStyle='#ff5252';
[[0,0],[MUNDO,0],[0,MUNDO],[MUNDO,MUNDO]].forEach(function(p){
ctx.beginPath();ctx.arc(p[0],p[1],17,0,7);ctx.fill()});
ctx.restore();
// HUD
var largo=Math.floor(jugador.largo);
panel(12,12,152,76);ctx.textAlign='left';ctx.fillStyle='#fff';
ctx.font='bold 16px sans-serif';ctx.fillText('📏 Largo: '+largo,24,38);
ctx.font='bold 14px sans-serif';
ctx.fillText('🏆 Récord: '+Math.max(record,largo),24,60);
ctx.fillText('💀 Kills: '+kills+'  ·  '+(DIF==='facil'?'😊':DIF==='dificil'?'🔥':'🙂'),24,80);
// Minimapa + tabla
var mm=Math.min(104,W*0.30),tw=Math.max(128,mm+16),tx=W-tw-12,ty=12;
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
ctx.fillStyle=s===jugador?'#69f0ae':'#fff';
ctx.fillText(pos+'. '+s.nombre+'  '+Math.floor(s.largo),tx+9,ly+18+i*18)});
var distBorde=Math.min(jugador.x,jugador.y,MUNDO-jugador.x,MUNDO-jugador.y);
if(jugando&&distBorde<210){var alfa=0.45+0.4*Math.sin(tiempo*9);
ctx.strokeStyle='rgba(255,23,68,'+alfa+')';ctx.lineWidth=9;
ctx.strokeRect(5,5,W-10,H-10);
ctx.fillStyle='#ff5252';ctx.font='bold 21px sans-serif';ctx.textAlign='center';
ctx.fillText('⚠️ ¡BORDE! ⚠️',W/2,34)}
if(msgT>0){ctx.globalAlpha=Math.min(1,msgT);ctx.fillStyle='#ffd740';
ctx.font='bold 22px sans-serif';ctx.textAlign='center';
ctx.fillText(mensaje,W/2,66);ctx.globalAlpha=1}
if(jugando&&tiempoJugado<6){ctx.fillStyle='rgba(255,255,255,0.88)';
ctx.font='bold 13px sans-serif';ctx.textAlign='center';
ctx.fillText('🕹️ Joystick: girar · ⚡ Turbo gasta largo',W/2,H-14)}}
function loop(t){requestAnimationFrame(loop);
var dt=Math.min(0.033,Math.max(0,(t-ultimo)/1000||0.016));ultimo=t;tiempo+=dt;
if(msgT>0)msgT-=dt;
if(jugando)actualizar(dt);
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
tb.style.transform='scale(0.92)';tb.style.background='#ff6d00'}
function turboOff(){turboBtn=false;tb.style.transform='scale(1)';tb.style.background='#ff9100'}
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
  viborita: { nombre: 'Viborita Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Viborita Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;background:#1a2e1a;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden}
h1{margin:6px}canvas{display:block;margin:auto;background:#244024;width:94vw;max-width:480px;height:94vw;max-height:480px;touch-action:none;border:4px solid #69f0ae;border-radius:12px}
button{font-size:19px;padding:11px 28px;border:0;border-radius:26px;background:#ff5252;color:#fff;font-weight:900;margin:8px}
#info{font-weight:800;font-size:18px}
#cruceta{display:grid;grid-template-columns:76px 76px 76px;grid-template-rows:64px 64px 64px;gap:6px;justify-content:center;margin:8px auto;touch-action:none}
#cruceta button{margin:0;padding:0;font-size:30px;border-radius:16px;background:#2e7d32}
#cruceta .pausa{font-size:24px;background:#ffb300;color:#111}
#mute{position:fixed;top:8px;right:8px;width:46px;height:46px;border-radius:50%;padding:0;margin:0;font-size:21px;background:rgba(255,255,255,.18);z-index:5;cursor:pointer}
</style></head><body><h1>🍎 Viborita Cocardo</h1><button id="mute" type="button" title="Sonido">🔊</button><div id="info">Botones, desliza el dedo o flechas · come manzanas</div>
<canvas id="c" width="480" height="480"></canvas><button id="btn">▶ Jugar</button>
<div id="cruceta"><span></span><button data-d="0,-1">⬆️</button><span></span>
<button data-d="-1,0">⬅️</button><button class="pausa" id="pausa">⏸️</button><button data-d="1,0">➡️</button>
<span></span><button data-d="0,1">⬇️</button><span></span></div>
<script>
var cv=document.getElementById('c'),x=cv.getContext('2d'),N=20,T=24;
var DIF='__DIFICULTAD__';var VEL0=DIF==='facil'?220:DIF==='dificil'?120:170;var VELMIN=DIF==='facil'?110:DIF==='dificil'?55:75;
var jugando=false,pausado=false,serp,dir,dirNueva,manzana,puntos,vel,ultimo,record=+localStorage.getItem('vibrecord')||0;
// Sonido WebAudio (sin archivos)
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
function sComer(){sonido(620+Math.random()*260,0.09,'sine',0.10,0,1020)}
function sMuerte(){sonido(320,0.5,'sawtooth',0.12,0,55);sonido(165,0.65,'triangle',0.12,0.09,40)}
function sRecord(demora){[523,659,784,1047].forEach(function(f,i){sonido(f,0.17,'triangle',0.12,(demora||0)+i*0.09)})}
function sClic(){var a=performance.now();if(a-ultClic<70)return;ultClic=a;sonido(440,0.06,'square',0.045,0,660)}
var muteBtn=document.getElementById('mute');
function pintarMute(){muteBtn.textContent=mute?'🔇':'🔊'}
muteBtn.onclick=function(){mute=!mute;try{localStorage.setItem('cocardoMute',mute?'1':'0')}catch(e){}
pintarMute();if(!mute){despertarAudio();sClic()}};pintarMute();
function ponerManzana(){do{manzana={x:Math.floor(Math.random()*N),y:Math.floor(Math.random()*N)}}
while(serp.some(function(s){return s.x===manzana.x&&s.y===manzana.y}))}
function empezar(){serp=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];dir={x:1,y:0};dirNueva=dir;
puntos=0;vel=VEL0;ultimo=0;ponerManzana();jugando=true;pausado=false;
document.getElementById('btn').textContent='↻ Reiniciar';requestAnimationFrame(loop)}
function dibujar(){x.clearRect(0,0,480,480);
x.fillStyle='#2c4d2c';for(var i=0;i<N;i++)for(var j=0;j<N;j++)if((i+j)%2===0)x.fillRect(i*T,j*T,T,T);
x.font='21px serif';x.fillText('🍎',manzana.x*T+1,manzana.y*T+20);
serp.forEach(function(s,i){x.fillStyle=i===0?'#b9f6ca':'#00c853';
x.beginPath();x.roundRect(s.x*T+1,s.y*T+1,T-2,T-2,7);x.fill()});
x.fillStyle='#111';x.beginPath();x.arc(serp[0].x*T+8,serp[0].y*T+9,2.4,0,7);x.arc(serp[0].x*T+16,serp[0].y*T+9,2.4,0,7);x.fill()}
function paso(){if(dirNueva.x!==-dir.x||dirNueva.y!==-dir.y)dir=dirNueva;
var cab={x:serp[0].x+dir.x,y:serp[0].y+dir.y};
if(cab.x<0||cab.y<0||cab.x>=N||cab.y>=N||serp.some(function(s){return s.x===cab.x&&s.y===cab.y})){
jugando=false;var esRecord=puntos>record&&puntos>0;if(esRecord){record=puntos;try{localStorage.setItem('vibrecord',record)}catch(e){}}sMuerte();if(esRecord)sRecord(0.45);
document.getElementById('info').textContent='💥 Fin · 🍎 '+puntos+' · Récord: '+record;dibujar();return}
serp.unshift(cab);
if(cab.x===manzana.x&&cab.y===manzana.y){puntos++;vel=Math.max(VELMIN,vel-5);ponerManzana();sComer()}
else serp.pop();
document.getElementById('info').textContent='🍎 '+puntos+' manzanas · 📏 largo '+serp.length+' · 🏆 '+record;
dibujar()}
function loop(t){if(!jugando)return;if(!pausado&&t-ultimo>=vel){ultimo=t;paso()}if(jugando)requestAnimationFrame(loop)}
var tx=0,ty=0;
cv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
cv.addEventListener('touchmove',function(e){e.preventDefault();
var dx=e.touches[0].clientX-tx,dy=e.touches[0].clientY-ty;
if(Math.abs(dx)+Math.abs(dy)>24){dirNueva=Math.abs(dx)>Math.abs(dy)?{x:dx>0?1:-1,y:0}:{x:0,y:dy>0?1:-1};tx=e.touches[0].clientX;ty=e.touches[0].clientY}},{passive:false});
document.addEventListener('keydown',function(e){var m={ArrowUp:{x:0,y:-1},ArrowDown:{x:0,y:1},ArrowLeft:{x:-1,y:0},ArrowRight:{x:1,y:0}};
if(m[e.key]){e.preventDefault();dirNueva=m[e.key]}});
document.querySelectorAll('#cruceta button[data-d]').forEach(function(b){
var fijar=function(e){e.preventDefault();sClic();var p=b.dataset.d.split(',');dirNueva={x:+p[0],y:+p[1]}};
b.addEventListener('touchstart',fijar,{passive:false});b.addEventListener('mousedown',fijar)});
document.getElementById('pausa').onclick=function(){sClic();pausado=!pausado;
this.textContent=pausado?'▶️':'⏸️';
document.getElementById('info').textContent=pausado?'⏸️ Pausa':'🍎 '+puntos+' manzanas'};
document.getElementById('btn').onclick=function(){sClic();empezar()};
serp=[{x:10,y:10},{x:9,y:10},{x:8,y:10}];manzana={x:14,y:10};puntos=0;dibujar();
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
