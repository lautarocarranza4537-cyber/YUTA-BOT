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
*{box-sizing:border-box}body{margin:0;background:#102027;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden}
h1{margin:6px}canvas{display:block;margin:auto;background:#1b3a2a;width:100vw;max-width:640px;height:64vh;touch-action:none}
button{font-size:19px;padding:11px 28px;border:0;border-radius:26px;background:#69f0ae;font-weight:900;margin:8px}
#info{font-weight:800;font-size:18px}
#joy{position:fixed;left:18px;bottom:18px;width:132px;height:132px;border-radius:50%;background:#ffffff22;border:3px solid #69f0ae;touch-action:none}
#stick{position:absolute;left:41px;top:41px;width:50px;height:50px;border-radius:50%;background:#69f0ae;box-shadow:0 3px 8px #0009}
#turbo{position:fixed;right:18px;bottom:34px;width:92px;height:92px;border-radius:50%;background:#ff9100;color:#111;font-size:17px;touch-action:none}
</style></head><body><h1>🐍 Snake.io Cocardo</h1><div id="info">Joystick redondo: gira a cualquier lado · come bolitas y crece</div>
<canvas id="c" width="640" height="480"></canvas><button id="btn">▶ Jugar</button>
<div id="joy"><div id="stick"></div></div><button id="turbo">⚡ TURBO</button>
<script>
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=640,H=480;
var DIF='__DIFICULTAD__';var NBOTS=DIF==='facil'?2:DIF==='dificil'?5:3;
var jugando=false,serp,bots,comida,angulo,anguloMeta,puntos,frame,turbo=false;
var COLORES=['#69f0ae','#40c4ff','#ff80ab','#ffd740','#b388ff'];
function nuevaSerp(px,py,color,esBot){var s=[];for(var i=0;i<8;i++)s.push({x:px-i*12,y:py});
return{seg:s,color:color,bot:!!esBot,angulo:0,anguloMeta:0,largo:8}}
function ponerComida(){comida=[];for(var i=0;i<70;i++)comida.push({x:Math.random()*W,y:Math.random()*H,r:4+Math.random()*4,c:COLORES[i%5]})}
function empezar(){serp=nuevaSerp(160,240,COLORES[0]);angulo=0;anguloMeta=0;
bots=[];for(var bi=0;bi<NBOTS;bi++)bots.push(nuevaSerp(140+bi*110,80+(bi%3)*160,COLORES[1+bi%4],1));
ponerComida();puntos=0;frame=0;jugando=true;document.getElementById('btn').textContent='↻ Reiniciar';loop()}
function girar(s){var dif=s.anguloMeta-s.angulo;
while(dif>Math.PI)dif-=Math.PI*2;while(dif<-Math.PI)dif+=Math.PI*2;
s.angulo+=Math.max(-0.22,Math.min(0.22,dif))}
function mover(s,vel){girar(s);
var cab={x:s.seg[0].x+Math.cos(s.angulo)*vel,y:s.seg[0].y+Math.sin(s.angulo)*vel};
cab.x=(cab.x+W)%W;cab.y=(cab.y+H)%H;s.seg.unshift(cab);
while(s.seg.length>s.largo)s.seg.pop()}
function comer(s,esJugador){for(var i=comida.length-1;i>=0;i--){var f=comida[i],dx=s.seg[0].x-f.x,dy=s.seg[0].y-f.y;
if(dx*dx+dy*dy<400){comida.splice(i,1);s.largo+=2;if(esJugador)puntos+=10;
comida.push({x:Math.random()*W,y:Math.random()*H,r:4+Math.random()*4,c:COLORES[Math.floor(Math.random()*5)]})}}}
function choca(cab,seg,desde){for(var i=desde;i<seg.length;i++){var dx=cab.x-seg[i].x,dy=cab.y-seg[i].y;
if(dx*dx+dy*dy<110)return true}return false}
function dibujarSerp(s){for(var i=s.seg.length-1;i>=0;i--){x.fillStyle=s.color;
x.beginPath();x.arc(s.seg[i].x,s.seg[i].y,i===0?11:9,0,7);x.fill()}
x.fillStyle='#111';x.beginPath();x.arc(s.seg[0].x-4,s.seg[0].y-3,2.4,0,7);x.arc(s.seg[0].x+4,s.seg[0].y-3,2.4,0,7);x.fill()}
function dibujar(){x.clearRect(0,0,W,H);x.strokeStyle='#ffffff14';
for(var i=0;i<W;i+=40){x.beginPath();x.moveTo(i,0);x.lineTo(i,H);x.stroke()}
for(var j=0;j<H;j+=40){x.beginPath();x.moveTo(0,j);x.lineTo(W,j);x.stroke()}
comida.forEach(function(f){x.fillStyle=f.c;x.beginPath();x.arc(f.x,f.y,f.r,0,7);x.fill()});
bots.forEach(dibujarSerp);dibujarSerp(serp);
x.fillStyle='#fff';x.font='bold 22px sans-serif';x.fillText('⭐ '+puntos+'  📏 '+serp.largo,14,28)}
function loop(){if(!jugando)return;frame++;
serp.anguloMeta=anguloMeta;
if(frame%2===0){mover(serp,turbo?11:6);comer(serp,true);
bots.forEach(function(b){
if(DIF==='dificil'&&frame%10===0&&comida.length){var f=comida[0],bd=1e18;
comida.forEach(function(c){var dd=(c.x-b.seg[0].x)*(c.x-b.seg[0].x)+(c.y-b.seg[0].y)*(c.y-b.seg[0].y);if(dd<bd){bd=dd;f=c}});
b.anguloMeta=Math.atan2(f.y-b.seg[0].y,f.x-b.seg[0].x)}
else if(frame%36===0){b.anguloMeta=Math.random()*Math.PI*2}
if(DIF!=='facil'||frame%4===0){mover(b,6);comer(b,false)}});
var muere=choca(serp.seg[0],serp.seg,14)||bots.some(function(b){return choca(serp.seg[0],b.seg,0)});
if(muere){jugando=false;document.getElementById('info').textContent='💥 ¡Chocaste! Puntos: '+puntos+' · Largo: '+serp.largo;dibujar();return}
document.getElementById('info').textContent='⭐ '+puntos+' puntos · 📏 largo '+serp.largo}
dibujar();requestAnimationFrame(loop)}
var tx=0,ty=0;
cv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
cv.addEventListener('touchmove',function(e){e.preventDefault();
var dx=e.touches[0].clientX-tx,dy=e.touches[0].clientY-ty;
if(Math.abs(dx)+Math.abs(dy)>14){anguloMeta=Math.atan2(dy,dx);tx=e.touches[0].clientX;ty=e.touches[0].clientY}},{passive:false});
document.addEventListener('keydown',function(e){var m={ArrowUp:-Math.PI/2,ArrowDown:Math.PI/2,ArrowLeft:Math.PI,ArrowRight:0};
if(e.key in m){e.preventDefault();anguloMeta=m[e.key]}
if(e.code==='Space'){e.preventDefault();turbo=true}});
document.addEventListener('keyup',function(e){if(e.code==='Space')turbo=false});
var joy=document.getElementById('joy'),stick=document.getElementById('stick'),joyId=null;
function joyMover(t){var r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;
var dx=t.clientX-cx,dy=t.clientY-cy,d=Math.hypot(dx,dy),max=42;
if(d>6)anguloMeta=Math.atan2(dy,dx);
var k=d>max?max/d:1;stick.style.left=(41+dx*k)+'px';stick.style.top=(41+dy*k)+'px'}
joy.addEventListener('touchstart',function(e){e.preventDefault();joyId=e.changedTouches[0].identifier;joyMover(e.changedTouches[0])},{passive:false});
joy.addEventListener('touchmove',function(e){e.preventDefault();
for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===joyId)joyMover(e.changedTouches[i])},{passive:false});
function joyFin(e){for(var i=0;i<e.changedTouches.length;i++)if(e.changedTouches[i].identifier===joyId){joyId=null;stick.style.left='41px';stick.style.top='41px'}}
joy.addEventListener('touchend',joyFin);joy.addEventListener('touchcancel',joyFin);
joy.addEventListener('mousedown',function(e){joyMover(e);
var mv=function(ev){joyMover(ev)},up=function(){document.removeEventListener('mousemove',mv);document.removeEventListener('mouseup',up);stick.style.left='41px';stick.style.top='41px'};
document.addEventListener('mousemove',mv);document.addEventListener('mouseup',up)});
var tb=document.getElementById('turbo');
tb.addEventListener('touchstart',function(e){e.preventDefault();turbo=true},{passive:false});
tb.addEventListener('touchend',function(){turbo=false});
tb.addEventListener('mousedown',function(){turbo=true});tb.addEventListener('mouseup',function(){turbo=false});
document.getElementById('btn').onclick=empezar;
serp=nuevaSerp(160,240,COLORES[0]);bots=[];ponerComida();puntos=0;dibujar();
</script></body></html>` },
  viborita: { nombre: 'Viborita Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Viborita Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;background:#1a2e1a;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden}
h1{margin:6px}canvas{display:block;margin:auto;background:#244024;width:94vw;max-width:480px;height:94vw;max-height:480px;touch-action:none;border:4px solid #69f0ae;border-radius:12px}
button{font-size:19px;padding:11px 28px;border:0;border-radius:26px;background:#ff5252;color:#fff;font-weight:900;margin:8px}
#info{font-weight:800;font-size:18px}
#cruceta{display:grid;grid-template-columns:76px 76px 76px;grid-template-rows:64px 64px 64px;gap:6px;justify-content:center;margin:8px auto;touch-action:none}
#cruceta button{margin:0;padding:0;font-size:30px;border-radius:16px;background:#2e7d32}
#cruceta .pausa{font-size:24px;background:#ffb300;color:#111}
</style></head><body><h1>🍎 Viborita Cocardo</h1><div id="info">Botones, desliza el dedo o flechas · come manzanas</div>
<canvas id="c" width="480" height="480"></canvas><button id="btn">▶ Jugar</button>
<div id="cruceta"><span></span><button data-d="0,-1">⬆️</button><span></span>
<button data-d="-1,0">⬅️</button><button class="pausa" id="pausa">⏸️</button><button data-d="1,0">➡️</button>
<span></span><button data-d="0,1">⬇️</button><span></span></div>
<script>
var cv=document.getElementById('c'),x=cv.getContext('2d'),N=20,T=24;
var DIF='__DIFICULTAD__';var VEL0=DIF==='facil'?220:DIF==='dificil'?120:170;var VELMIN=DIF==='facil'?110:DIF==='dificil'?55:75;
var jugando=false,pausado=false,serp,dir,dirNueva,manzana,puntos,vel,ultimo,record=+localStorage.getItem('vibrecord')||0;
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
jugando=false;if(puntos>record){record=puntos;localStorage.setItem('vibrecord',record)}
document.getElementById('info').textContent='💥 Fin · 🍎 '+puntos+' · Récord: '+record;dibujar();return}
serp.unshift(cab);
if(cab.x===manzana.x&&cab.y===manzana.y){puntos++;vel=Math.max(VELMIN,vel-5);ponerManzana()}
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
var fijar=function(e){e.preventDefault();var p=b.dataset.d.split(',');dirNueva={x:+p[0],y:+p[1]}};
b.addEventListener('touchstart',fijar,{passive:false});b.addEventListener('mousedown',fijar)});
document.getElementById('pausa').onclick=function(){pausado=!pausado;
this.textContent=pausado?'▶️':'⏸️';
document.getElementById('info').textContent=pausado?'⏸️ Pausa':'🍎 '+puntos+' manzanas'};
document.getElementById('btn').onclick=empezar;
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
