// Juegos HTML autocontenidos (sin dependencias) para enviar como documento
// text/html por WhatsApp: se descargan y se juegan en el celular (touch+teclado).
// La dificultad se inyecta reemplazando el placeholder __DIFICULTAD__
// (facil | normal | dificil) antes de enviar cada html.
export const JUEGOS_HTML4 = {
  pinball: { nombre: 'Pinball Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Pinball Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:#160b2e;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden;user-select:none}
h1{margin:6px;font-size:24px}canvas{display:block;margin:auto;background:linear-gradient(#2b1055,#120826);width:100vw;max-width:420px;height:66vh;touch-action:none;border-radius:12px}
button{font-size:20px;padding:12px 26px;border:0;border-radius:26px;background:#ff4081;color:#fff;font-weight:900;margin:6px;touch-action:none}
#info{font-weight:800;font-size:18px;min-height:24px}.ayuda{opacity:.85;font-size:14px;padding:0 8px}
</style></head><body><h1>🎱 Pinball Cocardo</h1><div id="info">Toca ▶ para lanzar</div>
<canvas id="c" width="400" height="600"></canvas>
<div><button id="bl">◀ FLIPPER</button><button id="btn">▶ Lanzar</button><button id="br">FLIPPER ▶</button></div>
<div class="ayuda">Toca mitad izquierda/derecha de la mesa o teclas ← → (o A/D). Espacio lanza.</div>
<script>
const DIF='__DIFICULTAD__';
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=400,H=600;
var GRAV=DIF==='facil'?0.17:DIF==='dificil'?0.34:0.25,VELMAX=DIF==='facil'?13:DIF==='dificil'?19:16;
var BOLAS0=DIF==='facil'?5:3;
var jugando=false,esperando=true,bola,score,bolas,frame=0;
var bumpers=[{x:110,y:170,r:26,c:'#ff4081',p:100},{x:290,y:170,r:26,c:'#00e5ff',p:100},{x:200,y:260,r:30,c:'#ffea00',p:200},{x:95,y:340,r:20,c:'#69f0ae',p:50},{x:305,y:340,r:20,c:'#b388ff',p:50}];
var paredes=[{x1:20,y1:60,x2:20,y2:470},{x1:380,y1:60,x2:380,y2:470},{x1:20,y1:60,x2:380,y2:60},{x1:20,y1:470,x2:115,y2:540},{x1:380,y1:470,x2:285,y2:540}];
var fl={px:115,py:540,len:65,ang:0.45,rest:0.45,act:-0.55,on:false,izq:true};
var fr={px:285,py:540,len:65,ang:Math.PI-0.45,rest:Math.PI-0.45,act:Math.PI+0.55,on:false,izq:false};
function punta(f){return{x:f.px+Math.cos(f.ang)*f.len,y:f.py+Math.sin(f.ang)*f.len}}
function info(t){document.getElementById('info').textContent=t||('⭐ '+score+' · 🎱 Bolas: '+bolas+' · '+DIF)}
function nuevaBola(){bola={x:200+(Math.random()*80-40),y:90,vx:(Math.random()*4-2),vy:1,r:10};esperando=false;info()}
function empezar(){score=0;bolas=BOLAS0;jugando=true;document.getElementById('btn').textContent='↻ Reiniciar';nuevaBola();loop()}
function perder(){bolas--;if(bolas<=0){jugando=false;esperando=true;info('🏁 Fin · ⭐ '+score+' · Toca ▶ para otra');dibujar();return}info('💨 ¡Se fue! Quedan '+bolas);nuevaBola()}
function colSeg(s,esFlipper,f){var dx=s.x2-s.x1,dy=s.y2-s.y1,L2=dx*dx+dy*dy;
var t=L2?((bola.x-s.x1)*dx+(bola.y-s.y1)*dy)/L2:0;t=Math.max(0,Math.min(1,t));
var cx=s.x1+dx*t,cy=s.y1+dy*t,nx=bola.x-cx,ny=bola.y-cy,d=Math.hypot(nx,ny),min=bola.r+(esFlipper?7:4);
if(d>=min||d===0)return false;nx/=d;ny/=d;bola.x=cx+nx*min;bola.y=cy+ny*min;
var vn=bola.vx*nx+bola.vy*ny;if(vn<0){bola.vx-=1.75*vn*nx;bola.vy-=1.75*vn*ny}
if(esFlipper&&f.on){var fuerza=(DIF==='dificil'?13.5:12)*(0.55+t*0.7);
bola.vy=Math.min(bola.vy,-fuerza);bola.vx+=(f.izq?1:-1)*(1.5+t*2.5)}
return true}
function paso(){frame++;
[fl,fr].forEach(function(f){var meta=f.on?f.act:f.rest;f.ang+=(meta-f.ang)*0.55});
bola.vy+=GRAV;bola.vx*=0.999;bola.vy*=0.999;
var sp=Math.hypot(bola.vx,bola.vy);if(sp>VELMAX){bola.vx*=VELMAX/sp;bola.vy*=VELMAX/sp}
bola.x+=bola.vx;bola.y+=bola.vy;
paredes.forEach(function(p){colSeg(p,false,null)});
[fl,fr].forEach(function(f){var p=punta(f);colSeg({x1:f.px,y1:f.py,x2:p.x,y2:p.y},true,f)});
bumpers.forEach(function(b){var dx=bola.x-b.x,dy=bola.y-b.y,d=Math.hypot(dx,dy);
if(d<b.r+bola.r&&d>0){dx/=d;dy/=d;bola.x=b.x+dx*(b.r+bola.r);bola.y=b.y+dy*(b.r+bola.r);
var vn=bola.vx*dx+bola.vy*dy;bola.vx+=(dx*7-vn*dx*1.6);bola.vy+=(dy*7-vn*dy*1.6);
score+=b.p;b.flash=8;info()}});
if(bola.y>H+20)perder()}
function dibujar(){x.clearRect(0,0,W,H);
x.strokeStyle='#7c4dff';x.lineWidth=8;x.strokeRect(20,60,360,410);
x.beginPath();x.moveTo(20,470);x.lineTo(115,540);x.moveTo(380,470);x.lineTo(285,540);x.stroke();
bumpers.forEach(function(b){x.fillStyle=b.flash>0?'#fff':b.c;if(b.flash>0)b.flash--;
x.beginPath();x.arc(b.x,b.y,b.r,0,7);x.fill();x.strokeStyle='#fff';x.lineWidth=3;x.stroke();
x.fillStyle='#111';x.font='bold 13px sans-serif';x.textAlign='center';x.fillText(b.p,b.x,b.y+4)});
[fl,fr].forEach(function(f){var p=punta(f);x.strokeStyle=f.on?'#ffea00':'#ff4081';x.lineWidth=14;x.lineCap='round';
x.beginPath();x.moveTo(f.px,f.py);x.lineTo(p.x,p.y);x.stroke();
x.fillStyle='#fff';x.beginPath();x.arc(f.px,f.py,9,0,7);x.fill()});
if(bola){var g=x.createRadialGradient(bola.x-3,bola.y-3,2,bola.x,bola.y,11);
g.addColorStop(0,'#fff');g.addColorStop(1,'#90a4ae');x.fillStyle=g;
x.beginPath();x.arc(bola.x,bola.y,bola.r,0,7);x.fill()}
x.fillStyle='#fff';x.font='bold 22px sans-serif';x.textAlign='left';x.fillText('⭐ '+score,28,36);
x.textAlign='right';x.fillText('🎱 x'+Math.max(bolas,0),372,36);x.textAlign='left'}
function loop(){if(!jugando)return;paso();dibujar();if(jugando)requestAnimationFrame(loop)}
function setFlip(izq,on){(izq?fl:fr).on=on}
function bindBtn(id,izq){var b=document.getElementById(id);
b.addEventListener('pointerdown',function(e){e.preventDefault();setFlip(izq,true)});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){setFlip(izq,false)})})}
bindBtn('bl',true);bindBtn('br',false);
cv.addEventListener('pointerdown',function(e){e.preventDefault();var r=cv.getBoundingClientRect();
setFlip((e.clientX-r.left)<r.width/2,true)});
['pointerup','pointercancel'].forEach(function(ev){cv.addEventListener(ev,function(){fl.on=fr.on=false})});
document.addEventListener('keydown',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA')setFlip(true,true);
if(e.code==='ArrowRight'||e.code==='KeyD')setFlip(false,true);
if(e.code==='Space'){e.preventDefault();if(!jugando)empezar()}});
document.addEventListener('keyup',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA')setFlip(true,false);
if(e.code==='ArrowRight'||e.code==='KeyD')setFlip(false,false)});
document.getElementById('btn').onclick=empezar;
score=0;bolas=BOLAS0;bola={x:200,y:120,vx:0,vy:0,r:10};info();dibujar();
</script></body></html>` },
  carreras: { nombre: 'Carreras Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Carreras Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:#102027;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden;user-select:none}
h1{margin:6px;font-size:24px}canvas{display:block;margin:auto;background:#263238;width:100vw;max-width:420px;height:66vh;touch-action:none;border-radius:12px}
button{font-size:22px;padding:12px 28px;border:0;border-radius:26px;background:#ffb300;font-weight:900;margin:6px;touch-action:none}
#info{font-weight:800;font-size:18px;min-height:24px}.ayuda{opacity:.85;font-size:14px}
</style></head><body><h1>🏎️ Carreras Cocardo</h1><div id="info">Esquiva los autos y junta ⭐</div>
<canvas id="c" width="400" height="600"></canvas>
<div><button id="bl">◀</button><button id="btn">▶ Jugar</button><button id="br">▶</button></div>
<div class="ayuda">Arrastra el dedo, botones o teclas ← → / A D</div>
<script>
const DIF='__DIFICULTAD__';
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=400,H=600,LANES=[95,200,305];
var VEL0=DIF==='facil'?4.2:DIF==='dificil'?7.5:5.8,SPAWN=DIF==='facil'?78:DIF==='dificil'?44:60;
var jugando=false,px,autos,monedas,frame,score,vel,vidas,inmune,izq,der,destino;
var COLORES=['#ef5350','#42a5f5','#ab47bc','#26a69a','#ffa726','#ec407a'];
function info(t){document.getElementById('info').textContent=t||('🏁 '+score+' m · ❤️ '+vidas+' · '+DIF)}
function empezar(){px=200;autos=[];monedas=[];frame=0;score=0;vel=VEL0;
vidas=DIF==='dificil'?2:3;inmune=0;izq=der=false;destino=null;jugando=true;
document.getElementById('btn').textContent='↻ Reiniciar';info();loop()}
function auto(cx,cy,c,esJugador){x.fillStyle='rgba(0,0,0,.35)';x.fillRect(cx-20,cy-30,44,74);
x.fillStyle=c;x.beginPath();x.roundRect(cx-22,cy-36,44,72,10);x.fill();
x.fillStyle='#b3e5fc';x.fillRect(cx-16,cy-18,32,18);x.fillRect(cx-16,cy+10,32,12);
x.fillStyle='#111';[[-24,-26],[18,-26],[-24,18],[18,18]].forEach(function(r){x.fillRect(cx+r[0],cy+r[1],7,16)});
x.fillStyle=esJugador?'#ffea00':'#ff1744';x.fillRect(cx-18,cy+(esJugador?-38:32),10,5);x.fillRect(cx+8,cy+(esJugador?-38:32),10,5)}
function dibujar(){x.clearRect(0,0,W,H);x.fillStyle='#2e7d32';x.fillRect(0,0,W,H);
x.fillStyle='#37474f';x.fillRect(35,0,330,H);
x.fillStyle='#fff';x.fillRect(35,0,5,H);x.fillRect(360,0,5,H);
x.fillStyle='#ffea00';[147,252].forEach(function(lx){for(var y=-60;y<H;y+=70)x.fillRect(lx,((y+frame*vel)%(H+70))-60,6,38)});
monedas.forEach(function(m){x.font='26px sans-serif';x.fillText('⭐',m.x-13,m.y+9)});
autos.forEach(function(a){auto(a.x,a.y,a.c,false)});
if(!(inmune>0&&frame%8<4))auto(px,505,'#ffea00',true);
x.fillStyle='#fff';x.font='bold 22px sans-serif';x.fillText('🏁 '+score+' m',14,30);
x.fillText('❤️ '+vidas,320,30)}
function choca(a){return Math.abs(a.x-px)<40&&Math.abs(a.y-505)<66}
function loop(){if(!jugando)return;frame++;score=Math.floor(frame*vel/18);
vel=VEL0+score/(DIF==='dificil'?260:380);if(inmune>0)inmune--;
if(izq)px-=6.5;if(der)px+=6.5;
if(destino!=null)px+=(destino-px)*0.35;
px=Math.max(62,Math.min(338,px));
if(frame%SPAWN===0){var lane=LANES[Math.floor(Math.random()*3)];
if(!autos.some(function(a){return a.y<40&&Math.abs(a.x-lane)<60}))
autos.push({x:lane,y:-50,c:COLORES[Math.floor(Math.random()*COLORES.length)],v:vel*(0.32+Math.random()*0.25)})}
if(frame%170===0)monedas.push({x:LANES[Math.floor(Math.random()*3)],y:-30});
autos.forEach(function(a){a.y+=vel-a.v});monedas.forEach(function(m){m.y+=vel});
autos=autos.filter(function(a){return a.y<H+60});monedas=monedas.filter(function(m){return m.y<H+40});
monedas=monedas.filter(function(m){if(Math.abs(m.x-px)<36&&Math.abs(m.y-505)<48){score+=25;frame+=60;return false}return true});
for(var i=0;i<autos.length;i++){if(inmune===0&&choca(autos[i])){vidas--;autos.splice(i,1);inmune=110;
if(vidas<=0){jugando=false;info('💥 Fin · 🏁 '+score+' m · Toca ▶ para otra');dibujar();return}
info('💥 ¡Choque! Quedan ❤️ '+vidas);break}}
if(frame%20===0)info();
dibujar();requestAnimationFrame(loop)}
function bindBtn(id,esIzq){var b=document.getElementById(id);
b.addEventListener('pointerdown',function(e){e.preventDefault();if(esIzq)izq=true;else der=true;destino=null});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){if(esIzq)izq=false;else der=false})})}
bindBtn('bl',true);bindBtn('br',false);
function moverA(e){var r=cv.getBoundingClientRect();destino=(e.clientX-r.left)/r.width*W}
cv.addEventListener('pointerdown',function(e){e.preventDefault();moverA(e)});
cv.addEventListener('pointermove',function(e){if(e.buttons)moverA(e)});
document.addEventListener('keydown',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA'){izq=true;destino=null}
if(e.code==='ArrowRight'||e.code==='KeyD'){der=true;destino=null}
if(e.code==='Space'){e.preventDefault();if(!jugando)empezar()}});
document.addEventListener('keyup',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA')izq=false;
if(e.code==='ArrowRight'||e.code==='KeyD')der=false});
document.getElementById('btn').onclick=empezar;
px=200;autos=[];monedas=[];frame=0;score=0;vel=VEL0;vidas=3;inmune=0;dibujar();
</script></body></html>` },
  naves: { nombre: 'Naves Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Naves Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:#050510;color:#fff;font-family:sans-serif;text-align:center;overflow:hidden;user-select:none}
h1{margin:6px;font-size:24px}canvas{display:block;margin:auto;background:linear-gradient(#050510,#141433);width:100vw;max-width:420px;height:66vh;touch-action:none;border-radius:12px}
button{font-size:22px;padding:12px 28px;border:0;border-radius:26px;background:#00e5ff;font-weight:900;margin:6px;touch-action:none}
#info{font-weight:800;font-size:18px;min-height:24px}.ayuda{opacity:.85;font-size:14px}
</style></head><body><h1>🚀 Naves Cocardo</h1><div id="info">Dispara a los 👾 y esquiva sus tiros</div>
<canvas id="c" width="400" height="600"></canvas>
<div><button id="bl">◀</button><button id="btn">▶ Jugar</button><button id="br">▶</button></div>
<div class="ayuda">Arrastra el dedo o ← → / A D · disparo automático (o mantén ESPACIO)</div>
<script>
const DIF='__DIFICULTAD__';
var cv=document.getElementById('c'),x=cv.getContext('2d'),W=400,H=600;
var SPAWN=DIF==='facil'?72:DIF==='dificil'?38:54,EVEL=DIF==='facil'?1.7:DIF==='dificil'?3.1:2.3;
var ETIRO=DIF==='facil'?0.0015:DIF==='dificil'?0.008:0.004;
var jugando=false,px,balas,enemigos,tiros,particulas,estrellas,frame,score,vidas,inmune,izq,der,destino;
function info(t){document.getElementById('info').textContent=t||('⭐ '+score+' · ❤️ '+vidas+' · Oleada '+(1+Math.floor(score/500))+' · '+DIF)}
function empezar(){px=200;balas=[];enemigos=[];tiros=[];particulas=[];frame=0;score=0;
vidas=DIF==='dificil'?2:3;inmune=0;izq=der=false;destino=null;jugando=true;
document.getElementById('btn').textContent='↻ Reiniciar';info();loop()}
function explotar(ex,ey,c){for(var i=0;i<14;i++)particulas.push({x:ex,y:ey,vx:Math.random()*6-3,vy:Math.random()*6-3,vida:26,c:c})}
function dibujar(){x.clearRect(0,0,W,H);
estrellas.forEach(function(s){x.fillStyle='#fff';x.globalAlpha=s.a;x.fillRect(s.x,(s.y+frame*s.v)%H,2,2)});x.globalAlpha=1;
x.fillStyle='#ffea00';balas.forEach(function(b){x.fillRect(b.x-2,b.y-10,4,14)});
x.fillStyle='#ff5252';tiros.forEach(function(t){x.beginPath();x.arc(t.x,t.y,4,0,7);x.fill()});
enemigos.forEach(function(e){x.font=e.r*1.7+'px sans-serif';x.textAlign='center';x.fillText(e.emoji,e.x,e.y+e.r*0.6);
if(e.hp>1){x.fillStyle='#f44336';x.fillRect(e.x-16,e.y-e.r-9,32,5);x.fillStyle='#69f0ae';x.fillRect(e.x-16,e.y-e.r-9,32*e.hp/e.hp0,5)}});
particulas.forEach(function(p){x.globalAlpha=Math.max(p.vida/26,0);x.fillStyle=p.c;x.fillRect(p.x,p.y,4,4)});x.globalAlpha=1;
if(!(inmune>0&&frame%8<4)){x.font='44px sans-serif';x.textAlign='center';x.fillText('🚀',px,548);
if(frame%6<3){x.font='20px sans-serif';x.fillText('🔥',px,574)}}
x.fillStyle='#fff';x.font='bold 22px sans-serif';x.textAlign='left';x.fillText('⭐ '+score,14,30);
x.textAlign='right';x.fillText('❤️ '+vidas,386,30);x.textAlign='left'}
function dano(){if(inmune>0)return;vidas--;inmune=110;explotar(px,530,'#ff9800');
if(vidas<=0){jugando=false;info('💥 Fin · ⭐ '+score+' · Toca ▶ para otra')}else info('💥 ¡Te dieron! ❤️ '+vidas)}
function loop(){if(!jugando)return;frame++;if(inmune>0)inmune--;
if(izq)px-=6.5;if(der)px+=6.5;if(destino!=null)px+=(destino-px)*0.4;
px=Math.max(26,Math.min(374,px));
if(frame%11===0)balas.push({x:px,y:512});
var oleada=1+Math.floor(score/500);
if(frame%Math.max(24,SPAWN-oleada*3)===0){var hp=(DIF==='dificil'&&Math.random()<0.4)||(oleada>=3&&Math.random()<0.3)?2:1;
enemigos.push({x:34+Math.random()*332,y:-30,r:21,base:0,hp:hp,hp0:hp,
v:EVEL+Math.random()*0.9+oleada*0.12,fase:Math.random()*7,
emoji:['👾','🛸','👽','🤖'][Math.floor(Math.random()*4)]})}
balas.forEach(function(b){b.y-=10});tiros.forEach(function(t){t.y+=5.2;t.x+=t.vx});
enemigos.forEach(function(e){if(!e.base)e.base=e.x;e.y+=e.v;e.x=e.base+Math.sin(frame/26+e.fase)*26;
if(Math.random()<ETIRO)tiros.push({x:e.x,y:e.y+18,vx:(px-e.x)/160})});
particulas.forEach(function(p){p.x+=p.vx;p.y+=p.vy;p.vida--});
balas=balas.filter(function(b){return b.y>-20});tiros=tiros.filter(function(t){return t.y<H+20});
particulas=particulas.filter(function(p){return p.vida>0});
for(var i=enemigos.length-1;i>=0;i--){var e=enemigos[i],muerto=false;
for(var j=balas.length-1;j>=0;j--){if(Math.hypot(balas[j].x-e.x,balas[j].y-e.y)<e.r+6){
balas.splice(j,1);e.hp--;if(e.hp<=0){score+=100;explotar(e.x,e.y,'#69f0ae');muerto=true;info()}break}}
if(muerto){enemigos.splice(i,1);continue}
if(Math.hypot(px-e.x,530-e.y)<e.r+24){enemigos.splice(i,1);dano();if(!jugando){dibujar();return}}
else if(e.y>H+40){enemigos.splice(i,1);dano();if(!jugando){dibujar();return}}}
for(var k=tiros.length-1;k>=0;k--){if(Math.hypot(tiros[k].x-px,tiros[k].y-530)<24){
tiros.splice(k,1);dano();if(!jugando){dibujar();return}}}
dibujar();requestAnimationFrame(loop)}
function bindBtn(id,esIzq){var b=document.getElementById(id);
b.addEventListener('pointerdown',function(e){e.preventDefault();if(esIzq)izq=true;else der=true;destino=null});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){b.addEventListener(ev,function(){if(esIzq)izq=false;else der=false})})}
bindBtn('bl',true);bindBtn('br',false);
function moverA(e){var r=cv.getBoundingClientRect();destino=(e.clientX-r.left)/r.width*W}
cv.addEventListener('pointerdown',function(e){e.preventDefault();moverA(e)});
cv.addEventListener('pointermove',function(e){if(e.buttons)moverA(e)});
document.addEventListener('keydown',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA'){izq=true;destino=null}
if(e.code==='ArrowRight'||e.code==='KeyD'){der=true;destino=null}
if(e.code==='Space'){e.preventDefault();if(!jugando)empezar()}});
document.addEventListener('keyup',function(e){
if(e.code==='ArrowLeft'||e.code==='KeyA')izq=false;
if(e.code==='ArrowRight'||e.code==='KeyD')der=false});
document.getElementById('btn').onclick=empezar;
estrellas=[];for(var si=0;si<70;si++)estrellas.push({x:Math.random()*W,y:Math.random()*H,v:0.6+Math.random()*1.8,a:0.35+Math.random()*0.65});
px=200;balas=[];enemigos=[];tiros=[];particulas=[];frame=0;score=0;vidas=3;inmune=0;dibujar();
</script></body></html>` },
  sudoku: { nombre: 'Sudoku Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Sudoku Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:#eceff1;color:#263238;font-family:sans-serif;text-align:center;user-select:none;padding:8px}
h1{margin:4px;font-size:25px}#info{font-weight:800;font-size:17px;min-height:24px}
#tab{display:grid;grid-template-columns:repeat(9,1fr);width:min(94vw,440px);margin:8px auto;border:3px solid #263238;background:#fff}
.c{aspect-ratio:1;border:1px solid #b0bec5;background:#fff;font-size:clamp(18px,5.6vw,27px);font-weight:600;color:#1565c0;padding:0;cursor:pointer}
.c.fija{color:#263238;font-weight:900;background:#eceff1}.c.sel{background:#bbdefb}.c.misma{background:#e3f2fd}
.c.error{background:#ffcdd2;color:#b71c1c}.c.br{border-right:3px solid #263238}.c.bb{border-bottom:3px solid #263238}
.pad{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:460px;margin:auto}
.pad button{width:52px;height:52px;font-size:23px;font-weight:900;border:0;border-radius:12px;background:#37474f;color:#fff}
.acc button{font-size:17px;padding:11px 18px;border:0;border-radius:24px;background:#ffb300;font-weight:900;margin:6px 3px}
.ayuda{opacity:.8;font-size:14px}
</style></head><body><h1>🔢 Sudoku Cocardo</h1><div id="info">Generando…</div>
<div id="tab"></div>
<div class="pad" id="pad"></div>
<div class="acc"><button id="pista">💡 Pista</button><button id="revisar">✔ Revisar</button><button id="nuevo">↻ Nuevo</button></div>
<div class="ayuda">Toca una casilla y un número · teclado: flechas, 1-9, Borrar, H = pista</div>
<script>
const DIF='__DIFICULTAD__';
var PISTAS0=DIF==='facil'?5:DIF==='dificil'?1:3,CLAVES=DIF==='facil'?42:DIF==='dificil'?28:34;
var sol,tablero,fijas,sel=0,pistas,errores,fin;
function barajar(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function candidatos(g,i){var usados={},f=Math.floor(i/9),c=i%9,k;
for(k=0;k<9;k++){usados[g[f*9+k]]=1;usados[g[k*9+c]]=1}
var f0=f-f%3,c0=c-c%3;for(var a=0;a<3;a++)for(var b=0;b<3;b++)usados[g[(f0+a)*9+c0+b]]=1;
var r=[];for(k=1;k<=9;k++)if(!usados[k])r.push(k);return r}
function contar(g,lim){var mejor=-1,mejores=null;
for(var i=0;i<81;i++){if(g[i])continue;var cs=candidatos(g,i);
if(!cs.length)return 0;if(!mejores||cs.length<mejores.length){mejor=i;mejores=cs;if(cs.length===1)break}}
if(mejor<0)return 1;var total=0;
for(var j=0;j<mejores.length;j++){g[mejor]=mejores[j];total+=contar(g,lim);g[mejor]=0;
if(total>=lim)return total}return total}
function generarSolucion(){var g=new Array(81).fill(0);
function bt(i){if(i===81)return true;if(g[i])return bt(i+1);
var ns=barajar([1,2,3,4,5,6,7,8,9]);
for(var j=0;j<9;j++){if(candidatos(g,i).indexOf(ns[j])>=0){g[i]=ns[j];if(bt(i+1))return true;g[i]=0}}
return false}
bt(0);return g}
function generar(){sol=generarSolucion();tablero=sol.slice();
var orden=barajar(Array.from({length:81},function(_,i){return i})),quedan=81;
for(var k=0;k<81&&quedan>CLAVES;k++){var i=orden[k],v=tablero[i];tablero[i]=0;
if(contar(tablero.slice(),2)!==1)tablero[i]=v;else quedan--}
fijas=tablero.map(function(v){return v!==0});pistas=PISTAS0;errores=0;fin=false;sel=tablero.indexOf(0);
info();pintar()}
function info(t){document.getElementById('info').textContent=t||
('Nivel '+DIF+' · 💡 Pistas: '+pistas+' · ❌ Errores: '+errores)}
function pintar(){var t=document.getElementById('tab');t.innerHTML='';
for(var i=0;i<81;i++){(function(i){var b=document.createElement('button');
b.className='c'+(fijas[i]?' fija':'')+(i%9%3===2&&i%9!==8?' br':'')+(Math.floor(i/9)%3===2&&Math.floor(i/9)!==8?' bb':'');
if(i===sel)b.className+=' sel';
else if(tablero[sel]&&tablero[i]===tablero[sel])b.className+=' misma';
b.textContent=tablero[i]||'';b.onclick=function(){sel=i;pintar()};t.appendChild(b)})(i)}}
function poner(n){if(fin||fijas[sel])return;tablero[sel]=n;pintar();
if(tablero.every(function(v,i){return v===sol[i]})){fin=true;info('🏆 ¡SUDOKU COMPLETO! Errores: '+errores)}}
function revisar(){if(fin)return;var mal=0,vacias=0,cells=document.querySelectorAll('.c');
tablero.forEach(function(v,i){cells[i].classList.remove('error');
if(!v)vacias++;else if(v!==sol[i]){mal++;cells[i].classList.add('error')}});
errores+=mal;
if(!mal&&!vacias){fin=true;info('🏆 ¡SUDOKU COMPLETO!')}
else info(mal?('❌ '+mal+' número(s) mal · faltan '+vacias):('✔ Todo bien · faltan '+vacias))}
function pista(){if(fin||pistas<=0){if(pistas<=0)info('💡 Sin pistas (nivel '+DIF+')');return}
var mal=[];tablero.forEach(function(v,i){if(v!==sol[i])mal.push(i)});
if(!mal.length)return;var i=mal[Math.floor(Math.random()*mal.length)];
sel=i;tablero[i]=sol[i];pistas--;info();pintar();
if(tablero.every(function(v,k){return v===sol[k]})){fin=true;info('🏆 ¡SUDOKU COMPLETO!')}}
var pad=document.getElementById('pad');
for(var n=1;n<=9;n++){(function(n){var b=document.createElement('button');b.textContent=n;
b.onclick=function(){poner(n)};pad.appendChild(b)})(n)}
var borrar=document.createElement('button');borrar.textContent='⌫';borrar.onclick=function(){poner(0)};pad.appendChild(borrar);
document.getElementById('pista').onclick=pista;
document.getElementById('revisar').onclick=revisar;
document.getElementById('nuevo').onclick=function(){info('Generando…');setTimeout(generar,30)};
document.addEventListener('keydown',function(e){
if(e.key>='1'&&e.key<='9')poner(+e.key);
else if(e.key==='Backspace'||e.key==='Delete'||e.key==='0')poner(0);
else if(e.key==='ArrowLeft')sel=(sel+80)%81;
else if(e.key==='ArrowRight')sel=(sel+1)%81;
else if(e.key==='ArrowUp')sel=(sel+72)%81;
else if(e.key==='ArrowDown')sel=(sel+9)%81;
else if(e.key==='h'||e.key==='H')pista();
else return;e.preventDefault();pintar()});
setTimeout(generar,30);
</script></body></html>` },
  sopadeletras: { nombre: 'Sopa de Letras Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Sopa de Letras Cocardo</title><style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}body{margin:0;background:#fff8e1;color:#3e2723;font-family:sans-serif;text-align:center;user-select:none;padding:8px}
h1{margin:4px;font-size:25px}#info{font-weight:800;font-size:17px;min-height:24px}
#tab{display:grid;width:min(96vw,480px);margin:8px auto;gap:2px;touch-action:none}
.c{aspect-ratio:1;border:0;border-radius:6px;background:#ffe082;font-size:clamp(14px,4.6vw,22px);font-weight:900;color:#4e342e;padding:0;cursor:pointer}
.c.sel{background:#4fc3f7}.c.ok{background:#66bb6a;color:#fff}.c.cur{outline:3px solid #6d4c41}.c.pista{background:#ff4081;color:#fff}
#palabras{display:flex;flex-wrap:wrap;justify-content:center;gap:6px;max-width:520px;margin:8px auto}
#palabras span{background:#fff;border:2px solid #ffb300;border-radius:16px;padding:4px 12px;font-weight:800}
#palabras span.ok{background:#66bb6a;color:#fff;text-decoration:line-through;border-color:#66bb6a}
.acc button{font-size:17px;padding:11px 18px;border:0;border-radius:24px;background:#ffb300;font-weight:900;margin:5px 3px}
.ayuda{opacity:.85;font-size:14px}
</style></head><body><h1>🔤 Sopa de Letras Cocardo</h1><div id="info"></div>
<div id="tab"></div><div id="palabras"></div>
<div class="acc"><button id="pista">💡 Pista</button><button id="nuevo">↻ Nuevo</button></div>
<div class="ayuda">Arrastra sobre la palabra o toca inicio y fin · teclado: flechas + Enter</div>
<script>
const DIF='__DIFICULTAD__';
var N=DIF==='facil'?10:DIF==='dificil'?14:12,NPAL=DIF==='facil'?6:DIF==='dificil'?10:8;
var PISTAS0=DIF==='facil'?5:DIF==='dificil'?1:3;
var POOL=['COCARDO','BOT','JUEGO','MUSICA','VIDEO','STICKER','GRUPO','MENSAJE','CELULAR','INTERNET','TECLADO','PANTALLA','CAMARA','AUDIO','FOTO','CHAT','NUBE','CODIGO','MENU','RED'];
var DIRS=DIF==='facil'?[[0,1],[1,0]]:DIF==='dificil'?[[0,1],[1,0],[1,1],[1,-1],[0,-1],[-1,0],[-1,1],[-1,-1]]:[[0,1],[1,0],[1,1],[1,-1]];
var letras,puestas,inicio,arrastrando,cur,pistas,encontradas,segundos,reloj;
function barajar(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function generar(){letras=new Array(N*N).fill('');puestas=[];
var candidatas=barajar(POOL.filter(function(w){return w.length<=N}).slice());
for(var wi=0;wi<candidatas.length&&puestas.length<NPAL;wi++){var w=candidatas[wi],ok=false;
for(var intento=0;intento<300&&!ok;intento++){var d=DIRS[Math.floor(Math.random()*DIRS.length)];
var f=Math.floor(Math.random()*N),c=Math.floor(Math.random()*N);
var ff=f+d[0]*(w.length-1),cc=c+d[1]*(w.length-1);
if(ff<0||ff>=N||cc<0||cc>=N)continue;var celdas=[],vale=true;
for(var k=0;k<w.length;k++){var idx=(f+d[0]*k)*N+(c+d[1]*k);
if(letras[idx]&&letras[idx]!==w[k]){vale=false;break}celdas.push(idx)}
if(!vale)continue;
celdas.forEach(function(idx,k){letras[idx]=w[k]});
puestas.push({w:w,celdas:celdas,ok:false});ok=true}}
var ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
for(var i=0;i<N*N;i++)if(!letras[i])letras[i]=ABC[Math.floor(Math.random()*26)];
inicio=null;arrastrando=false;cur=0;pistas=PISTAS0;encontradas=0;segundos=0;
clearInterval(reloj);reloj=setInterval(function(){segundos++;info()},1000);
info();pintar()}
function info(t){document.getElementById('info').textContent=t||
('Nivel '+DIF+' · ✅ '+encontradas+'/'+puestas.length+' · 💡 '+pistas+' · ⏱ '+segundos+'s')}
function pintar(selCeldas){var t=document.getElementById('tab');t.innerHTML='';
t.style.gridTemplateColumns='repeat('+N+',1fr)';
var okSet={};puestas.forEach(function(p){if(p.ok)p.celdas.forEach(function(i){okSet[i]=1})});
for(var i=0;i<N*N;i++){(function(i){var b=document.createElement('button');
b.className='c'+(okSet[i]?' ok':'')+(selCeldas&&selCeldas.indexOf(i)>=0?' sel':'')+(i===cur?' cur':'');
b.textContent=letras[i];b.dataset.i=i;t.appendChild(b)})(i)}
var pw=document.getElementById('palabras');pw.innerHTML='';
puestas.forEach(function(p){var s=document.createElement('span');
s.textContent=(p.ok?'✅ ':'')+p.w;if(p.ok)s.className='ok';pw.appendChild(s)})}
function linea(a,b){var fa=Math.floor(a/N),ca=a%N,fb=Math.floor(b/N),cb=b%N;
var df=fb-fa,dc=cb-ca;if(!df&&!dc)return[a];
if(df&&dc&&Math.abs(df)!==Math.abs(dc))return null;
var pasos=Math.max(Math.abs(df),Math.abs(dc)),sf=Math.sign(df),sc=Math.sign(dc),r=[];
for(var k=0;k<=pasos;k++)r.push((fa+sf*k)*N+(ca+sc*k));return r}
function validar(a,b){var celdas=linea(a,b);inicio=null;
if(!celdas||celdas.length<2){pintar();return}
var texto=celdas.map(function(i){return letras[i]}).join('');
var rev=texto.split('').reverse().join('');
var p=puestas.find(function(p){return !p.ok&&(p.w===texto||p.w===rev)});
if(p){p.ok=true;encontradas++;pintar();
if(encontradas===puestas.length){clearInterval(reloj);
info('🏆 ¡COMPLETA en '+segundos+'s! Nivel '+DIF)}else info('✅ ¡'+p.w+'! ('+encontradas+'/'+puestas.length+')')}
else{pintar();info('❌ Esa no es · ✅ '+encontradas+'/'+puestas.length)}}
function tocar(i){cur=i;
if(inicio!=null&&inicio!==i){validar(inicio,i);return}
inicio=i;pintar([i]);info('👉 Ahora toca la última letra (o arrastra)')}
var tab=document.getElementById('tab');
tab.addEventListener('pointerdown',function(e){var i=e.target.dataset&&e.target.dataset.i;
if(i==null)return;e.preventDefault();arrastrando=true;tocar(+i)});
tab.addEventListener('pointermove',function(e){if(!arrastrando||inicio==null)return;
var el=document.elementFromPoint(e.clientX,e.clientY);
if(el&&el.dataset&&el.dataset.i!=null){cur=+el.dataset.i;var l=linea(inicio,cur);if(l)pintar(l)}});
tab.addEventListener('pointerup',function(e){if(!arrastrando)return;arrastrando=false;
var el=document.elementFromPoint(e.clientX,e.clientY);
var i=el&&el.dataset&&el.dataset.i!=null?+el.dataset.i:cur;
if(inicio!=null&&i!==inicio)validar(inicio,i)});
document.addEventListener('keydown',function(e){
if(e.key==='ArrowLeft')cur=(cur+N*N-1)%(N*N);
else if(e.key==='ArrowRight')cur=(cur+1)%(N*N);
else if(e.key==='ArrowUp')cur=(cur+N*N-N)%(N*N);
else if(e.key==='ArrowDown')cur=(cur+N)%(N*N);
else if(e.key==='Enter'||e.key===' '){e.preventDefault();tocar(cur);return}
else return;e.preventDefault();
pintar(inicio!=null?linea(inicio,cur):null)});
document.getElementById('pista').onclick=function(){
if(pistas<=0){info('💡 Sin pistas (nivel '+DIF+')');return}
var p=puestas.find(function(p){return !p.ok});if(!p)return;pistas--;info();
pintar();var cells=document.querySelectorAll('.c');
cells[p.celdas[0]].classList.add('pista');
setTimeout(function(){pintar()},1600)};
document.getElementById('nuevo').onclick=generar;
generar();
</script></body></html>` },
};
