// Juego HTML5 autocontenido (sin dependencias ni imágenes externas) para
// enviar como documento text/html por WhatsApp y jugar en el celular.
// El placeholder __DIFICULTAD__ se reemplaza al enviar (facil|normal|dificil).
// Ascensor estilo referencia: vista desde dentro, pasillo en perspectiva,
// personas/anomalías caminan hacia ti, solo botón CLOSE, piso 48 -> rescata 15.
export const JUEGOS_HTML5 = {
  ascensor: {
    nombre: 'El Ascensor — Piso 48',
    html: `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>El Ascensor — Piso 48</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;background:#000;color:#e8e3d8;font-family:Georgia,serif}
body{min-height:100vh;display:flex;justify-content:center;background:radial-gradient(ellipse at 50% 0%,#1c1a20,#000 70%)}
#wrap{width:min(100vw,520px);padding:6px}
#scene{position:relative;border:3px solid #2a2a30;border-radius:10px;overflow:hidden;background:#000;box-shadow:0 10px 34px #000}
canvas{display:block;width:100%;height:auto}
#sub{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:17px;color:#f0ead8;text-shadow:0 2px 6px #000,0 0 14px #000;pointer-events:none;padding:0 10px}
#mute{position:absolute;top:8px;right:8px;z-index:5;background:#141418cc;color:#eee;border:1px solid #444;border-radius:50%;width:38px;height:38px;font-size:17px;cursor:pointer}
#panel{display:flex;gap:10px;margin-top:10px;background:linear-gradient(#26262c,#101014);border:2px solid #33333c;border-radius:12px;padding:10px;box-shadow:inset 0 1px 0 #ffffff22,0 8px 20px #000}
#hud{flex:1;background:#050505;border:2px solid #3a3a42;border-radius:8px;display:flex;align-items:center;justify-content:center;gap:14px;font-family:Verdana,sans-serif;padding:8px 4px;box-shadow:inset 0 0 18px #000}
#floor{color:#ff9a2e;font-size:34px;font-weight:900;text-shadow:0 0 10px #ff9a2e66}
#arrow{color:#ff9a2e;font-size:20px}
#saved{color:#f2f2f2;font-size:26px;font-weight:700}
#saved small{color:#999;font-size:17px}
#btnClose{flex:1.25;font-family:Verdana,sans-serif;font-size:27px;font-weight:900;letter-spacing:2px;color:#1c1c20;background:linear-gradient(#f4f4f6,#b9bcc2 45%,#8f939c 55%,#d7dade);border:2px solid #555a63;border-radius:9px;cursor:pointer;box-shadow:0 5px 0 #33363d,0 10px 18px #000c;touch-action:manipulation;user-select:none;padding:16px 4px}
#btnClose:active:not(:disabled){transform:translateY(4px);box-shadow:0 1px 0 #33363d}
#btnClose:disabled{filter:grayscale(.8) brightness(.55)}
#btnClose.glow{box-shadow:0 5px 0 #6b4a12,0 0 22px #ffb347aa}
#overlay{position:fixed;inset:0;z-index:20;background:#000000e8;display:flex;align-items:center;justify-content:center;padding:16px}
#overlay.oculto{display:none}
#ovCard{max-width:460px;width:100%;background:#101014;border:1px solid #4a2430;border-radius:16px;padding:24px 20px;text-align:center;box-shadow:0 0 44px #7d162066}
#ovTitle{font-size:31px;letter-spacing:2px;margin:0 0 12px;color:#f2e9d0}
#ovTitle.rojo{color:#ff3b47;text-shadow:0 0 18px #ff3b4788}
#ovText{font-size:16px;line-height:1.7;color:#cfc7b4;text-align:left}
#ovText b{color:#fff}#ovText .rojo{color:#ff6b74;font-weight:700}
#ovBtn{margin-top:18px;padding:15px 36px;font-size:19px;font-weight:900;letter-spacing:2px;font-family:Verdana,sans-serif;color:#1c1c20;background:linear-gradient(#f4f4f6,#a9adb6);border:0;border-radius:10px;cursor:pointer;box-shadow:0 5px 0 #33363d;touch-action:manipulation}
</style></head><body>
<div id="wrap">
 <div id="scene"><canvas id="cv" width="480" height="600"></canvas>
  <button id="mute" title="Sonido">🔊</button>
  <div id="sub"></div>
 </div>
 <div id="panel">
  <div id="hud"><span id="arrow">▼</span><span id="floor">48</span><span style="font-size:24px">🧍</span><span id="saved">0<small>/15</small></span></div>
  <button id="btnClose" disabled>▶◀ CLOSE</button>
 </div>
</div>
<div id="overlay"><div id="ovCard">
 <h1 id="ovTitle">🛗 EL ASCENSOR</h1>
 <div id="ovText">Estás en el <b>piso 48</b>. Deja entrar a las <b>personas</b>: si esperas, entran solas.<br><br>
 Si lo que viene por el pasillo es una <span class="rojo">anomalía</span>, pulsa <b>CLOSE</b> antes de que entre y bajarás varios pisos.<br><br>
 Rescata a <b>15 personas</b> para llegar a planta baja. Si una anomalía entra… <span class="rojo">se acabó</span>.</div>
 <button id="ovBtn">▶ EMPEZAR</button>
</div></div>
<script>
var DIF='__DIFICULTAD__';
var cv=document.getElementById('cv'),ctx=cv.getContext('2d');
var W=480,H=600;
var btn=document.getElementById('btnClose'),sub=document.getElementById('sub');
var elFloor=document.getElementById('floor'),elSaved=document.getElementById('saved');
var CFG={facil:{tiempo:6800,anom:.34},normal:{tiempo:5400,anom:.42},dificil:{tiempo:4300,anom:.5}}[DIF]||{tiempo:5400,anom:.42};
var estado='inicio'; // inicio|abriendo|viene|entrando|cerrando|bajando|fin
var piso=48,salvadas=0,rechazadas=0,puerta=0; // puerta 0 cerrada 1 abierta
var ent=null,t0=0,dur=5000,flick=1,shake=0,susto=0,descenso=0,final=false;
var muted=false,AC=null,amb=null;
function rnd(a,b){return a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC}
function tono(f,d,tipo,vol,slide){if(muted||!audio())return;var o=AC.createOscillator(),g=AC.createGain();o.type=tipo||'sine';o.frequency.value=f;if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(30,slide),AC.currentTime+d);g.gain.setValueAtTime(vol||.12,AC.currentTime);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);o.connect(g);g.connect(AC.destination);o.start();o.stop(AC.currentTime+d)}
function ruido(d,vol,filtro){if(muted||!audio())return;var n=AC.createBufferSource(),buf=AC.createBuffer(1,AC.sampleRate*d,AC.sampleRate),ch=buf.getChannelData(0);for(var i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;n.buffer=buf;var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=filtro||500;var g=AC.createGain();g.gain.setValueAtTime(vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.0001,AC.currentTime+d);n.connect(f);f.connect(g);g.connect(AC.destination);n.start()}
function ambiente(){if(muted||!audio()||amb)return;var o=AC.createOscillator(),g=AC.createGain();o.type='sawtooth';o.frequency.value=52;g.gain.value=.012;o.connect(g);g.connect(AC.destination);o.start();amb={o:o,g:g}}
function ding(){tono(880,.5,'sine',.14);setTimeout(function(){tono(659,.7,'sine',.12)},160)}
function puertaSonido(){ruido(.8,.16,320);tono(70,.8,'triangle',.1,45)}
function rumble(){ruido(1.6,.2,140);tono(46,1.6,'sawtooth',.07,34)}
function screech(){ruido(1,.4,3200);tono(1400,1,'sawtooth',.22,180);tono(2100,.8,'square',.1,240)}
function paso(){ruido(.09,.05,240)}
document.getElementById('mute').onclick=function(){muted=!muted;this.textContent=muted?'🔇':'🔊';if(amb){amb.g.gain.value=muted?0:.012}};
var ROPA=['#3d4a3a','#4a3d33','#333d4d','#5a4a3a','#2f2f36','#6b5a44','#44503f'];
var PIEL=['#d9b48f','#c79a72','#a97a55','#e8c9a5'];
var ANOM=['boca','gatas','alto','fantasma','espiral','ojos'];
function nuevaEntidad(){
 var esAnom=Math.random()<CFG.anom;
 ent={anom:esAnom,tipo:esAnom?pick(ANOM):'humano',z:0,x:rnd(-14,14),
  ropa:pick(ROPA),piel:pick(PIEL),pelo:pick(['#1c1512','#3a2a1c','#555','#0d0d0d','#6e5636']),
  caja:Math.random()<.35,gorra:Math.random()<.3,fase:rnd(0,6),pasoT:0};
 dur=Math.max(2600,CFG.tiempo-(48-piso)*38)*rnd(.92,1.08);
 t0=performance.now();estado='viene';btn.disabled=false;btn.classList.add('glow');
 sub.textContent='Deja entrar a las personas. Pulsa CLOSE para bajar.';
}
function abrir(){estado='abriendo';puerta=0;btn.disabled=true;btn.classList.remove('glow');ding();puertaSonido();sub.textContent='';}
function cerrar(esFinal){
 if(estado!=='viene'&&!esFinal)return;
 btn.disabled=true;btn.classList.remove('glow');estado='cerrando';puertaSonido();
 var eraAnom=ent&&ent.anom,eraHum=ent&&!ent.anom;
 if(eraAnom)rechazadas++;
 setTimeout(function(){
  descenso=esFinal?piso:Math.floor(rnd(3,6));final=!!esFinal;estado='bajando';rumble();shake=1;
  sub.textContent=esFinal?'Bajando a planta baja…':(eraAnom?'Anomalía rechazada. Bajando…':'Cerraste a una persona. Bajando…');
 },520);
}
btn.onclick=function(){audio();cerrar(false)};
document.addEventListener('keydown',function(e){if(e.code==='Space'||e.code==='Enter'){e.preventDefault();if(estado==='viene')cerrar(false)}});
function entra(){
 btn.disabled=true;btn.classList.remove('glow');
 if(ent.anom){estado='fin';susto=1;screech();shake=2;sub.textContent='';
  setTimeout(function(){fin(false)},1500);return;}
 estado='entrando';t0=performance.now();salvadas++;actualizaHud();ding();
 sub.textContent='Persona rescatada ('+salvadas+'/15)';
 setTimeout(function(){if(salvadas>=15){ent=null;cerrar(true)}else{ent=null;cerrarSuave()}},950);
}
function cerrarSuave(){estado='cerrando';puertaSonido();
 setTimeout(function(){descenso=1;final=false;estado='bajando';rumble();shake=1;sub.textContent='Bajando…'},520);}
function actualizaHud(){elFloor.textContent=piso;elSaved.innerHTML=Math.min(salvadas,15)+'<small>/15</small>'}
function fin(gano){
 estado='fin';btn.disabled=true;
 var ov=document.getElementById('overlay');ov.classList.remove('oculto');
 var ti=document.getElementById('ovTitle'),tx=document.getElementById('ovText'),b=document.getElementById('ovBtn');
 if(gano){ti.textContent='🌅 PLANTA BAJA';ti.className='';
  tx.innerHTML='Rescataste a las <b>15 personas</b> y rechazaste <b>'+rechazadas+' anomalías</b>.<br><br>Las puertas se abren. Afuera amanece. No mires atrás.';}
 else if(susto>0){ti.textContent='💀 ENTRÓ';ti.className='rojo';
  tx.innerHTML='La anomalía entró al ascensor en el <b>piso '+piso+'</b>.<br><br>Personas rescatadas: <b>'+salvadas+'/15</b> · Anomalías rechazadas: <b>'+rechazadas+'</b>';}
 else{ti.textContent='🛗 PLANTA BAJA';ti.className='rojo';
  tx.innerHTML='Llegaste abajo pero solo rescataste <b>'+salvadas+'/15</b> personas.<br><br>Anomalías rechazadas: <b>'+rechazadas+'</b>. Deja entrar a más personas.';}
 b.textContent='↻ OTRA VEZ';
}
document.getElementById('ovBtn').onclick=function(){
 audio();ambiente();
 document.getElementById('overlay').classList.add('oculto');
 piso=48;salvadas=0;rechazadas=0;ent=null;susto=0;final=false;actualizaHud();abrir();
};
// ---------- dibujo ----------
function lerp(a,b,t){return a+(b-a)*t}
function pasillo(){
 var vx=W/2,vy=238; // punto de fuga
 var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#17161a');g.addColorStop(.45,'#0c0b0e');g.addColorStop(1,'#060607');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // techo y suelo en perspectiva
 ctx.fillStyle='#1b1a1f';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(W,0);ctx.lineTo(vx+66,vy-58);ctx.lineTo(vx-66,vy-58);ctx.closePath();ctx.fill();
 var gs=ctx.createLinearGradient(0,vy,0,H);gs.addColorStop(0,'#0a0a0c');gs.addColorStop(1,'#26221e');
 ctx.fillStyle=gs;ctx.beginPath();ctx.moveTo(0,H);ctx.lineTo(W,H);ctx.lineTo(vx+66,vy+58);ctx.lineTo(vx-66,vy+58);ctx.closePath();ctx.fill();
 // paredes
 ctx.fillStyle='#211e1c';ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(vx-66,vy-58);ctx.lineTo(vx-66,vy+58);ctx.lineTo(0,H);ctx.closePath();ctx.fill();
 ctx.fillStyle='#1d1a18';ctx.beginPath();ctx.moveTo(W,0);ctx.lineTo(vx+66,vy-58);ctx.lineTo(vx+66,vy+58);ctx.lineTo(W,H);ctx.closePath();ctx.fill();
 // fondo
 ctx.fillStyle='#030304';ctx.fillRect(vx-66,vy-58,132,116);
 // ventanales izquierda / puertas derecha, marcos en perspectiva
 for(var i=0;i<5;i++){var t=i/5,t2=(i+.72)/5;
  var x1=lerp(6,vx-66,t),x2=lerp(6,vx-66,t2),y1=lerp(70,vy-40,t),y2=lerp(70,vy-40,t2),y3=lerp(430,vy+40,t),y4=lerp(430,vy+40,t2);
  ctx.fillStyle='rgba(10,12,16,.92)';ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineTo(x2,y4);ctx.lineTo(x1,y3);ctx.closePath();ctx.fill();
  ctx.strokeStyle='rgba(120,105,85,.35)';ctx.stroke();
  var rx1=lerp(W-6,vx+66,t),rx2=lerp(W-6,vx+66,t2);
  ctx.fillStyle='rgba(28,24,20,.95)';ctx.beginPath();ctx.moveTo(rx1,y1);ctx.lineTo(rx2,y2);ctx.lineTo(rx2,y4);ctx.lineTo(rx1,y3);ctx.closePath();ctx.fill();ctx.stroke();}
 // baldosas suelo + reflejo central
 ctx.strokeStyle='rgba(140,120,95,.20)';ctx.lineWidth=1;
 for(var j=0;j<=6;j++){var tt=j/6;var yy=lerp(H,vy+58,tt*tt);ctx.beginPath();ctx.moveTo(lerp(0,vx-66,tt),yy);ctx.lineTo(lerp(W,vx+66,tt),yy);ctx.stroke();}
 for(var k=-3;k<=3;k++){ctx.beginPath();ctx.moveTo(vx+k*78,H);ctx.lineTo(vx+k*20,vy+58);ctx.stroke();}
 var ref=ctx.createLinearGradient(0,vy,0,H);ref.addColorStop(0,'rgba(255,170,80,0)');ref.addColorStop(1,'rgba(255,170,80,'+(.20*flick)+')');
 ctx.fillStyle=ref;ctx.beginPath();ctx.moveTo(vx-14,vy+58);ctx.lineTo(vx+14,vy+58);ctx.lineTo(vx+52,H);ctx.lineTo(vx-52,H);ctx.closePath();ctx.fill();
 // luces techo
 for(var L=0;L<4;L++){var lt=L/4;var lx=vx,ly=lerp(26,vy-52,lt),lw=lerp(120,26,lt),lh=lerp(16,5,lt);
  ctx.fillStyle='rgba(255,214,150,'+(.9*flick*(1-lt*.55))+')';ctx.fillRect(lx-lw/2,ly,lw,lh);
  ctx.fillStyle='rgba(255,190,110,'+(.16*flick)+')';ctx.beginPath();ctx.ellipse(lx,ly+lh,lw*.9,lh*3.4,0,0,7);ctx.fill();}
 // viñeta
 var vg=ctx.createRadialGradient(vx,H/2,140,vx,H/2,430);vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,.78)');
 ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
}
function persona(e,z,now){
 var esc=Math.pow(z,1.65);
 var alto=lerp(56,470,esc); if(e.tipo==='alto')alto*=1.34; if(e.tipo==='gatas')alto*=.52;
 var cx=W/2+e.x*(1-z*.6), suelo=lerp(300,632,esc);
 var bob=Math.abs(Math.sin(now/190+e.fase))*alto*.018;
 var y=suelo-bob, u=alto/100; // unidad
 var swing=Math.sin(now/190+e.fase);
 ctx.save();
 if(e.tipo==='fantasma')ctx.globalAlpha=.55+.3*Math.sin(now/300);
 // sombra
 ctx.fillStyle='rgba(0,0,0,.55)';ctx.beginPath();ctx.ellipse(cx,suelo+4*u,26*u,6*u,0,0,7);ctx.fill();
 var piel=e.tipo==='alto'||e.tipo==='fantasma'?'#e6e2d8':e.piel;
 var ropa=e.tipo==='fantasma'?'#cfd2d6':e.ropa;
 if(e.tipo==='gatas'){
  // cuerpo horizontal, cabeza baja, brazos largos
  ctx.strokeStyle='#151312';ctx.lineWidth=9*u;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(cx-16*u,y-16*u);ctx.lineTo(cx-26*u,y);ctx.moveTo(cx+16*u,y-16*u);ctx.lineTo(cx+27*u,y);ctx.stroke();
  ctx.fillStyle=ropa;ctx.beginPath();ctx.ellipse(cx,y-24*u,30*u,15*u,0,0,7);ctx.fill();
  ctx.fillStyle=piel;ctx.beginPath();ctx.arc(cx,y-34*u,12*u,0,7);ctx.fill();
  ctx.fillStyle='#0a0a0a';ctx.beginPath();ctx.arc(cx-4.5*u,y-36*u,2.2*u,0,7);ctx.arc(cx+4.5*u,y-36*u,2.2*u,0,7);ctx.fill();
  ctx.beginPath();ctx.ellipse(cx,y-28*u,5*u,3.4*u,0,0,7);ctx.fill();
  ctx.restore();return;
 }
 // piernas caminando
 ctx.strokeStyle=e.tipo==='fantasma'?'#b9bec6':'#2c2a28';ctx.lineWidth=8.5*u;ctx.lineCap='round';
 ctx.beginPath();
 ctx.moveTo(cx-7*u,y-42*u);ctx.lineTo(cx-7*u+swing*11*u,y-2*u);
 ctx.moveTo(cx+7*u,y-42*u);ctx.lineTo(cx+7*u-swing*11*u,y-2*u);ctx.stroke();
 // torso / abrigo
 ctx.fillStyle=ropa;
 ctx.beginPath();ctx.moveTo(cx-17*u,y-44*u);ctx.lineTo(cx-14*u,y-84*u);ctx.lineTo(cx+14*u,y-84*u);ctx.lineTo(cx+17*u,y-44*u);ctx.closePath();ctx.fill();
 ctx.fillStyle='rgba(0,0,0,.28)';ctx.fillRect(cx-1.4*u,y-84*u,2.8*u,40*u);
 // brazos (largos si ojos/alto)
 var brazo=(e.tipo==='ojos'||e.tipo==='alto')?52:38;
 ctx.strokeStyle=ropa;ctx.lineWidth=7.5*u;
 ctx.beginPath();
 ctx.moveTo(cx-14*u,y-80*u);ctx.lineTo(cx-21*u,y-(80-brazo)*u+swing*4*u);
 ctx.moveTo(cx+14*u,y-80*u);ctx.lineTo(cx+21*u,y-(80-brazo)*u-swing*4*u);ctx.stroke();
 ctx.fillStyle=piel;
 ctx.beginPath();ctx.arc(cx-21*u,y-(80-brazo)*u+swing*4*u,4*u,0,7);ctx.arc(cx+21*u,y-(80-brazo)*u-swing*4*u,4*u,0,7);ctx.fill();
 if(e.caja&&e.tipo==='humano'){ctx.fillStyle='#9a7a55';ctx.fillRect(cx-15*u,y-66*u,30*u,22*u);ctx.strokeStyle='#6e5636';ctx.lineWidth=1.6*u;ctx.strokeRect(cx-15*u,y-66*u,30*u,22*u);}
 // cabeza
 var hy=y-96*u,hr=12.5*u; if(e.tipo==='alto'){hy=y-104*u;hr=11*u}
 ctx.fillStyle=piel;ctx.beginPath();ctx.arc(cx,hy,hr,0,7);ctx.fill();
 if(e.tipo==='humano'){
  ctx.fillStyle=e.pelo;ctx.beginPath();ctx.arc(cx,hy-2*u,hr,Math.PI,0);ctx.fill();
  if(e.gorra){ctx.fillStyle='#3a4148';ctx.fillRect(cx-hr,hy-hr,hr*2,6*u);ctx.fillRect(cx-hr-3*u,hy-hr+5*u,hr*2+6*u,3*u);}
  ctx.fillStyle='#14100e';
  ctx.beginPath();ctx.arc(cx-4.4*u,hy+1*u,1.5*u,0,7);ctx.arc(cx+4.4*u,hy+1*u,1.5*u,0,7);ctx.fill();
  ctx.strokeStyle='#7a5a44';ctx.lineWidth=1.3*u;ctx.beginPath();ctx.arc(cx,hy+4.6*u,3.6*u,.25,Math.PI-.25);ctx.stroke();
 } else if(e.tipo==='boca'){
  ctx.fillStyle='#0d0505';ctx.beginPath();ctx.ellipse(cx,hy+4*u,9.5*u,8.5*u,0,0,7);ctx.fill();
  ctx.fillStyle='#e8e0cc';
  for(var d=-3;d<=3;d++){ctx.beginPath();ctx.moveTo(cx+d*2.6*u-1.2*u,hy-3.4*u);ctx.lineTo(cx+d*2.6*u+1.2*u,hy-3.4*u);ctx.lineTo(cx+d*2.6*u,hy+1.6*u);ctx.fill();
   ctx.beginPath();ctx.moveTo(cx+d*2.6*u-1.2*u,hy+11.4*u);ctx.lineTo(cx+d*2.6*u+1.2*u,hy+11.4*u);ctx.lineTo(cx+d*2.6*u,hy+6.6*u);ctx.fill();}
  ctx.fillStyle='#000';ctx.beginPath();ctx.arc(cx-4.6*u,hy-6*u,2*u,0,7);ctx.arc(cx+4.6*u,hy-6*u,2*u,0,7);ctx.fill();
 } else if(e.tipo==='espiral'){
  ctx.strokeStyle='#161212';ctx.lineWidth=1.7*u;
  [-4.6,4.6].forEach(function(off){ctx.beginPath();for(var a=0;a<12;a+=.35){var r=a*.42*u;var px=cx+off*u+Math.cos(a+now/240)*r,py=hy+Math.sin(a+now/240)*r;a===0?ctx.moveTo(px,py):ctx.lineTo(px,py)}ctx.stroke();});
  ctx.beginPath();ctx.arc(cx,hy+7*u,3.4*u,0,7);ctx.stroke();
 } else if(e.tipo==='ojos'){
  ctx.fillStyle='#050505';
  [[-4.6,-2],[4.6,-2],[-7,3],[7,3],[0,-7],[-3,7],[3.4,7]].forEach(function(o){ctx.beginPath();ctx.ellipse(cx+o[0]*u,hy+o[1]*u,2.1*u,3*u,0,0,7);ctx.fill();});
 } else if(e.tipo==='alto'||e.tipo==='fantasma'){
  ctx.fillStyle='#050505';
  ctx.beginPath();ctx.ellipse(cx-4.4*u,hy,2.2*u,3.6*u,0,0,7);ctx.ellipse(cx+4.4*u,hy,2.2*u,3.6*u,0,0,7);ctx.fill();
  ctx.beginPath();ctx.ellipse(cx,hy+7*u,2.6*u,4.4*u,0,0,7);ctx.fill();
 }
 ctx.restore();
}
function puertas(){
 var abierta=puerta; // 0..1
 var ancho=W/2*(1-abierta*.94);
 [0,1].forEach(function(lado){
  var x=lado===0?0:W-ancho;
  var g=ctx.createLinearGradient(x,0,x+ancho,0);
  g.addColorStop(0,'#17181c');g.addColorStop(.35,'#4b4e55');g.addColorStop(.62,'#2c2e34');g.addColorStop(1,'#101114');
  ctx.fillStyle=g;ctx.fillRect(x,0,ancho,H);
  // vetas / óxido
  ctx.fillStyle='rgba(140,80,40,.20)';
  for(var i=0;i<7;i++){var ox=x+((i*53+lado*29)%Math.max(20,ancho));ctx.fillRect(ox,H-90-((i*37)%130),3,60+((i*41)%90));}
  ctx.fillStyle='rgba(255,255,255,.06)';for(var j=0;j<5;j++)ctx.fillRect(x+6+j*(ancho/5),0,2,H);
  // ventanilla con marco
  if(ancho>54){var vw=Math.min(104,ancho-44),vx2=lado===0?ancho-vw-20:x+20;
   ctx.fillStyle='rgba(8,10,14,.42)';ctx.fillRect(vx2,54,vw,300);
   var wg=ctx.createLinearGradient(0,54,0,354);wg.addColorStop(0,'rgba(255,205,140,.16)');wg.addColorStop(.5,'rgba(20,22,28,.1)');wg.addColorStop(1,'rgba(255,170,90,.13)');
   ctx.fillStyle=wg;ctx.fillRect(vx2,54,vw,300);
   ctx.strokeStyle='#6a6e76';ctx.lineWidth=4;ctx.strokeRect(vx2,54,vw,300);
   ctx.strokeStyle='#22242a';ctx.lineWidth=2;ctx.strokeRect(vx2+5,59,vw-10,290);}
  ctx.fillStyle='rgba(0,0,0,.65)';ctx.fillRect(lado===0?ancho-3:x,0,3,H);
 });
 // marco interior ascensor
 ctx.strokeStyle='#0b0b0e';ctx.lineWidth=14;ctx.strokeRect(0,0,W,H);
 ctx.strokeStyle='rgba(160,150,130,.25)';ctx.lineWidth=2;ctx.strokeRect(8,8,W-16,H-16);
}
function dibujar(now){
 ctx.save();
 if(shake>0){ctx.translate(rnd(-3,3)*shake,rnd(-3,3)*shake)}
 pasillo();
 if(ent&&(estado==='viene'||estado==='entrando'||estado==='cerrando'))persona(ent,ent.z,now);
 if(susto>0&&ent){var e2=Object.assign({},ent);persona(e2,1.12,now);
  ctx.fillStyle='rgba(120,0,0,'+(.34*susto)+')';ctx.fillRect(0,0,W,H);}
 puertas();
 if(flick<.5){ctx.fillStyle='rgba(0,0,0,'+(.55-flick)+')';ctx.fillRect(0,0,W,H);}
 ctx.restore();
}
var last=performance.now(),bajT0=0,pisoDesde=48;
function loop(now){
 requestAnimationFrame(loop);
 var dt=Math.min(50,now-last);last=now;
 // parpadeo
 flick=Math.random()<.012?rnd(.08,.4):Math.min(1,flick+dt/90);
 if(estado==='abriendo'){puerta=Math.min(1,puerta+dt/950);if(puerta>=1)nuevaEntidad();}
 else if(estado==='viene'&&ent){
  ent.z=Math.min(1,(now-t0)/dur);
  if(now-ent.pasoT>430-ent.z*190){ent.pasoT=now;if(ent.z>.18)paso();}
  if(ent.z>=1)entra();
 }
 else if(estado==='entrando'&&ent){ent.z=Math.min(1.14,ent.z+dt/700);}
 else if(estado==='cerrando'){puerta=Math.max(0,puerta-dt/480);}
 else if(estado==='bajando'){
  if(!bajT0){bajT0=now;pisoDesde=piso;}
  var p=Math.min(1,(now-bajT0)/1500);
  piso=Math.max(0,Math.round(pisoDesde-descenso*p));actualizaHud();
  if(Math.random()<.3)tono(rnd(38,55),.12,'sawtooth',.03);
  if(p>=1){bajT0=0;shake=0;ent=null;
   if(final||piso<=0){piso=0;actualizaHud();fin(salvadas>=15);}
   else abrir();}
 }
 if(shake>0&&estado!=='bajando'&&estado!=='fin')shake=Math.max(0,shake-dt/700);
 dibujar(now);
}
actualizaHud();requestAnimationFrame(loop);
</script></body></html>`,
  },
};
