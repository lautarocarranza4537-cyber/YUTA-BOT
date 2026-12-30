// Juego HTML5 autocontenido (sin dependencias ni imágenes externas) para
// enviar como documento text/html por WhatsApp y jugar en el celular.
// El placeholder __DIFICULTAD__ se reemplaza al enviar (facil|normal|dificil).
// Ascensor estilo referencia: vista desde dentro, pasillo en perspectiva,
// una FILA de 3-5 personas espera y avanza hacia ti; entran de a una (a
// veces dos seguidas) si esperas. Las anomalías vienen mezcladas en la fila:
// hay que cerrar justo cuando a la anomalía le toca entrar, sin rechazar a
// los normales que van delante. Solo botón CLOSE, piso 48 -> rescata 15.
// Anomalías (14): boca, gatas, alto, fantasma, espiral, ojos, sincara,
// brazos, nina, doble, payaso, enfermera, sombra y anciano (de espaldas,
// gira la cabeza 180°). Zonas por tramo de pisos con paleta propia
// (Oficinas/Hotel/Hospital/Sótano/Infierno), eventos aleatorios que nunca
// aceleran la fila (apagón largo, alarma, terremoto, luz roja, susurros,
// puerta trabada con cierre en espera, corredor, anciano lento), combo con
// multiplicador, cierres perfectos encadenados, humano VIP que vale doble
// y logros al final. Props animados: extintor, cuadro torcido, planta
// muerta, silla de ruedas, goteras con charco, cables, grafitis, reloj
// detenido y cartel de piso; cámara que respira y viñeta pulsante.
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
#sub{position:absolute;left:0;right:0;bottom:8px;text-align:center;font-size:17px;color:#f0ead8;text-shadow:0 2px 6px #000,0 0 14px #000;pointer-events:none;padding:0 10px;transition:opacity .2s}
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
#btnClose.glow{box-shadow:0 5px 0 #6b4a12,0 0 22px #ffb347aa;animation:pulso 1.1s infinite}
#btnClose.urgente{animation:pulso .38s infinite;color:#7d0d14}
@keyframes pulso{50%{filter:brightness(1.18)}}
#stats{margin-top:8px;text-align:center;font-family:Verdana,sans-serif;font-size:14px;line-height:1.55;color:#cbbfa5;background:#101014;border:1px solid #2c2c34;border-radius:9px;padding:7px 4px}
#mult{color:#7df0ff}#zona{color:#ffb3ba;letter-spacing:1px}
#stats b{color:#ffd27a}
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
 <div id="stats">⭐ <b id="pts">0</b> pts &nbsp;·&nbsp; 🔥 racha <b id="racha">0</b> <b id="mult">×1</b> &nbsp;·&nbsp; 👁 rechazadas <b id="rech">0</b> &nbsp;·&nbsp; 👥 fila <b id="fila">0</b><br>🛗 <b id="zona">Piso 48 · Oficinas</b></div>
</div>
<div id="overlay"><div id="ovCard">
 <h1 id="ovTitle">🛗 EL ASCENSOR</h1>
 <div id="ovText">Estás en el <b>piso 48</b>. En cada piso hay una <b>fila de personas</b> esperando en el pasillo: si esperas, van entrando de a una (a veces dos seguidas).<br><br>
 Las <span class="rojo">anomalías</span> vienen <b>mezcladas en la fila</b>, a veces detrás de personas normales. Deja entrar a los normales y pulsa <b>CLOSE</b> justo cuando a la anomalía le toque entrar: bajarás varios pisos y la fila quedará a salvo. Cerrar demasiado pronto deja personas fuera y baja más pisos; cerrar en el último momento da puntos extra… si te animas.<br><br>
 Rescata a <b>15 personas</b> para llegar a planta baja. El descenso cruza <b>Oficinas, Hotel, Hospital, Sótano e Infierno</b>: cada tramo cambia el pasillo. Un humano <b>👑 VIP dorado</b> vale <b>doble rescate</b>. Tu racha sube el <b>multiplicador ×</b> y los cierres perfectos encadenados dan bonus. Habrá apagones largos, alarmas, terremotos, luz roja, susurros, la puerta puede trabarse (pulsa CLOSE y el cierre queda en espera), alguien puede correr al fondo y un anciano lento puede frenar la fila. Escucha: pasos, murmullos y latidos avisan. Si una anomalía entra… <span class="rojo">se acabó</span>.</div>
 <button id="ovBtn">▶ EMPEZAR</button>
</div></div>
<script>
var DIF='__DIFICULTAD__';
var cv=document.getElementById('cv'),ctx=cv.getContext('2d');
var W=480,H=600,VX=240,VY=252,BW=64,BH=64;
var btn=document.getElementById('btnClose'),sub=document.getElementById('sub');
var elFloor=document.getElementById('floor'),elSaved=document.getElementById('saved');
var elPts=document.getElementById('pts'),elRacha=document.getElementById('racha'),elRech=document.getElementById('rech'),elFila=document.getElementById('fila');
var elMult=document.getElementById('mult'),elZona=document.getElementById('zona');
// dist: [anomalía 1ª, tras 1 humano, tras 2, tras 3, sin anomalía en la fila]
var CFG={facil:{tiempo:7000,apagon:.10,baja:[2,4],gap:.30,cola:[3,4],dist:[.15,.25,.30,.20,.10],evento:.34,vip:.12},
 normal:{tiempo:5500,apagon:.18,baja:[2,4],gap:.26,cola:[3,5],dist:[.22,.28,.28,.14,.08],evento:.42,vip:.10},
 dificil:{tiempo:4300,apagon:.28,baja:[2,3],gap:.23,cola:[4,5],dist:[.30,.30,.24,.10,.06],evento:.50,vip:.09}}[DIF]
 ||{tiempo:5500,apagon:.18,baja:[2,4],gap:.26,cola:[3,5],dist:[.22,.28,.28,.14,.08],evento:.42,vip:.10};
// zonas por tramo: paleta, tinte de luz, grafiti y color de partículas
var ZONAS=[
 {min:40,nombre:'Oficinas',paredL:'#26221d',paredR:'#201b17',zocaloL:'#1c1713',zocaloR:'#181310',sueloA:'#38322a',sueloB:'#1c1a18',tinte:'255,190,110',grafiti:'NO ENTRES',particula:'255,232,195'},
 {min:30,nombre:'Hotel',paredL:'#2d1b22',paredR:'#26161d',zocaloL:'#201218',zocaloR:'#1b0f14',sueloA:'#3d2632',sueloB:'#1f1219',tinte:'255,120,150',grafiti:'NO DUERMAS',particula:'255,205,215'},
 {min:20,nombre:'Hospital',paredL:'#1e2a2a',paredR:'#1a2424',zocaloL:'#151f1f',zocaloR:'#121a1a',sueloA:'#314242',sueloB:'#161e1e',tinte:'140,230,220',grafiti:'SILENCIO',particula:'205,245,235'},
 {min:10,nombre:'Sótano',paredL:'#21241a',paredR:'#1b1e15',zocaloL:'#171a11',zocaloR:'#13160e',sueloA:'#2f3324',sueloB:'#14160f',tinte:'170,220,120',grafiti:'ABAJO NO',particula:'225,240,195'},
 {min:0,nombre:'Infierno',paredL:'#2e1310',paredR:'#240e0c',zocaloL:'#200c09',zocaloR:'#1a0907',sueloA:'#421c15',sueloB:'#1a0806',tinte:'255,70,40',grafiti:'YA ES TARDE',particula:'255,170,110'}];
function zonaDe(p){for(var i=0;i<ZONAS.length;i++)if(p>=ZONAS[i].min)return ZONAS[i];return ZONAS[4]}
function multiplicador(){return racha>=20?2.5:racha>=14?2.1:racha>=9?1.75:racha>=5?1.45:racha>=3?1.2:1}
var estado='inicio'; // inicio|abriendo|viene|entrando|cerrando|bajando|susto|fin
var piso=48,salvadas=0,rechazadas=0,puerta=0,puntos=0,racha=0,mejorRacha=0,perfectas=0,ronda=0;
var cadenaPerfecta=0,mejorCadena=0,cierresTempranos=0,vipRescatados=0,paradas=0,pisoMin=48;
var eventosVistos=0,eventosTipos={},zonaAnterior='',bannerCombo=null,chispas=[];
var evento=null,eventoEn=0,cierrePendiente=false,corredorT0=0,corredorLado=1;
var ent=null,cola=[],entrados=[],velZ=0,t0=0,dur=5000,flick=1,shake=0,susto=0,descenso=0,final=false;
var apagonEn=0,apagonHasta=0,apagonActivo=false,caraHasta=0,latidoT=0,murmulloT=0;
var flotantes=[],particulas=[],grietas=[],manchas=[];
var muted=false,AC=null,master=null,amb=null;
function rnd(a,b){return a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function lerp(a,b,t){return a+(b-a)*t}
function pseudo(i){var x=Math.sin(i*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function luego(ms,fn){var r=ronda;setTimeout(function(){if(r===ronda)fn()},ms)}
for(var pi=0;pi<80;pi++)particulas.push({x:rnd(0,W),y:rnd(0,H),r:rnd(.6,2.4),vx:rnd(-4,4),vy:rnd(-7,-2),f:rnd(0,6.28)});
for(var gi=0;gi<9;gi++){var lado=gi%2,gt=rnd(.05,.8),gf=rnd(.05,.5),pts=[];for(var gj=0;gj<6;gj++){pts.push([lado,gt,gf]);gt+=rnd(.01,.05);gf+=rnd(.03,.09)}grietas.push(pts)}
for(var mi=0;mi<14;mi++)manchas.push({lado:mi%2,t:rnd(.03,.85),f:rnd(.05,.85),r:rnd(14,54)});
// niebla/humo bajo y polvo desenfocado en primer plano (sprite pre-renderizado)
function spriteNiebla(){try{var c=document.createElement('canvas');c.width=128;c.height=64;
 var g=c.getContext('2d'),gr=g.createRadialGradient(64,32,4,64,32,62);
 gr.addColorStop(0,'rgba(205,212,220,.85)');gr.addColorStop(.55,'rgba(180,190,200,.38)');gr.addColorStop(1,'rgba(170,180,195,0)');
 g.fillStyle=gr;g.save();g.scale(1,.5);g.beginPath();g.arc(64,64,62,0,7);g.fill();g.restore();return c}catch(e){return null}}
var nieblaSprite=spriteNiebla(),nieblas=[],polvoFrente=[];
for(var ni=0;ni<12;ni++)nieblas.push({x:rnd(-160,W),y:rnd(320,575),w:rnd(190,430),vx:rnd(5,15)*(ni%2?1:-1)*.7,f:rnd(0,6.28)});
for(var fi=0;fi<14;fi++)polvoFrente.push({x:rnd(0,W),y:rnd(0,H),r:rnd(7,22),vx:rnd(-6,6),vy:rnd(-3,5),f:rnd(0,6.28)});
// ---------- audio ----------
function audio(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=muted?0:.9;
 var comp=AC.createDynamicsCompressor();master.connect(comp);comp.connect(AC.destination)}catch(e){AC=null}}
 if(AC&&AC.state==='suspended')AC.resume();return AC}
function tono(f,d,tipo,vol,slide,cuando){if(muted||!audio())return;var t=AC.currentTime+(cuando||0);
 var o=AC.createOscillator(),g=AC.createGain();o.type=tipo||'sine';o.frequency.setValueAtTime(f,t);
 if(slide)o.frequency.exponentialRampToValueAtTime(Math.max(25,slide),t+d);
 g.gain.setValueAtTime(vol||.12,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 o.connect(g);g.connect(master);o.start(t);o.stop(t+d+.02)}
function ruido(d,vol,filtro,tipo,slide,cuando){if(muted||!audio())return;var t=AC.currentTime+(cuando||0);
 var n=AC.createBufferSource(),buf=AC.createBuffer(1,Math.max(1,AC.sampleRate*d),AC.sampleRate),ch=buf.getChannelData(0);
 for(var i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;n.buffer=buf;
 var f=AC.createBiquadFilter();f.type=tipo||'lowpass';f.frequency.setValueAtTime(filtro||500,t);
 if(slide)f.frequency.exponentialRampToValueAtTime(Math.max(40,slide),t+d);
 var g=AC.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+d);
 n.connect(f);f.connect(g);g.connect(master);n.start(t)}
function ambiente(){if(!audio()||amb)return;var o=AC.createOscillator(),o2=AC.createOscillator(),g=AC.createGain();
 o.type='sawtooth';o.frequency.value=52;o2.type='sine';o2.frequency.value=104;g.gain.value=muted?0:.011;
 o.connect(g);o2.connect(g);g.connect(master);o.start();o2.start();
 var n=AC.createBufferSource(),buf=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),ch=buf.getChannelData(0);
 for(var i=0;i<ch.length;i++)ch[i]=Math.random()*2-1;n.buffer=buf;n.loop=true;
 var f=AC.createBiquadFilter();f.type='lowpass';f.frequency.value=240;
 var g2=AC.createGain();g2.gain.value=.006;var lfo=AC.createOscillator(),lg=AC.createGain();
 lfo.frequency.value=.13;lg.gain.value=.003;lfo.connect(lg);lg.connect(g2.gain);
 n.connect(f);f.connect(g2);g2.connect(master);n.start();lfo.start();
 amb={g:g};goteo()}
function goteo(){setTimeout(function(){if(!muted&&estado!=='inicio'&&estado!=='fin'&&Math.random()<.8)
 tono(rnd(900,1300),.16,'sine',.028,420);goteo()},rnd(3500,9000))}
function ding(){tono(880,.55,'sine',.13);tono(1320,.4,'sine',.05);tono(659,.75,'sine',.11,null,.17);tono(988,.5,'sine',.04,null,.17)}
function puertaSonido(){ruido(.75,.13,900,'bandpass',260);ruido(.75,.10,180);tono(66,.75,'triangle',.09,44);
 ruido(.08,.16,2600,'highpass',null,.72);tono(196,.22,'square',.045,130,.72);tono(147,.3,'square',.035,98,.74)}
function rumble(){ruido(1.55,.20,135);tono(44,1.55,'sawtooth',.065,32);tono(88,1.2,'triangle',.03,60)}
function screech(corto){var d=corto?.55:1.15;ruido(d,.34,3400,'highpass',700);tono(1500,d,'sawtooth',.20,170);
 tono(2250,d*.85,'square',.09,260);tono(58,d,'sine',.30,34);if(!corto)tono(980,1.3,'sawtooth',.12,120,.08)}
function paso(vol,grave){ruido(.09,vol,grave?150:260);tono(grave?52:66,.10,'sine',vol*.9,40)}
function latido(vol){tono(56,.13,'sine',vol,42);tono(50,.11,'sine',vol*.75,38,.17)}
function golpeVentana(){tono(72,.28,'sine',.34,40);ruido(.14,.22,500);tono(3200,.18,'sine',.05,2400,.02);tono(4100,.12,'sine',.035,3000,.07)}
function zap(){ruido(.22,.20,4200,'highpass',900);tono(120,.2,'square',.07,60)}
function susurro(){ruido(.9,.07,1600,'bandpass',700);ruido(.7,.05,900,'bandpass',2100,.25)}
function murmullo(){ruido(.8,.016,700,'bandpass',420);ruido(.6,.012,1100,'bandpass',650,.22);
 tono(rnd(180,260),.35,'sine',.007,rnd(140,200),.1)}
function clang(){tono(rnd(320,520),.9,'triangle',.045,rnd(180,260));ruido(.25,.045,2400,'bandpass',700);
 tono(1240,.5,'sine',.018,900,.03)}
function chime(){[660,880,1175,1568].forEach(function(f,i){tono(f,.42,'sine',.075,null,i*.09)})}
function errorBuzz(){tono(150,.42,'sawtooth',.11,88);tono(75,.42,'square',.06,55)}
function perfectoSting(){[880,1175,1568,2093].forEach(function(f,i){tono(f,.5,'triangle',.09,null,i*.07)});ruido(.3,.06,5000,'highpass')}
function alarmaLejana(){for(var i=0;i<3;i++){tono(740,.34,'square',.020,720,i*.78);tono(988,.34,'square',.016,960,i*.78+.39)}
 ruido(2.3,.012,900,'bandpass',500)}
function comboSonido(n){var base=520+Math.min(10,n)*55;
 [1,1.25,1.5,2].forEach(function(m,i){tono(base*m,.34,'triangle',.075,null,i*.065)});
 ruido(.22,.045,5200,'highpass')}
function eventoSting(){tono(196,.9,'sawtooth',.045,185);tono(208,.9,'sawtooth',.04,196);
 tono(98,1.1,'sine',.09,70);ruido(.7,.035,700,'bandpass',300)}
function terremotoSonido(){ruido(1.9,.24,95);tono(36,1.9,'sine',.20,27);tono(54,1.5,'triangle',.07,40);
 ruido(.5,.06,1800,'bandpass',600,.5);ruido(.4,.05,2400,'bandpass',800,1.05)}
function trabadaSonido(){tono(150,.16,'square',.10,90);ruido(.14,.14,900);tono(118,.14,'square',.09,80,.17);
 ruido(.12,.11,700,null,null,.17);tono(660,.3,'sine',.025,520,.34)}
function corredorSonido(){for(var i=0;i<9;i++)paso(.028+i*.006,i%2===0);ruido(.9,.03,1200,'bandpass',2400)}
function bastonSonido(){tono(1180,.07,'sine',.030,760);ruido(.05,.035,2600,'bandpass',1200)}
function vipSonido(){[1047,1319,1568,2093,2637].forEach(function(f,i){tono(f,.5,'sine',.07,null,i*.08)});
 ruido(.5,.04,6500,'highpass')}
function zonaSonido(){tono(73,1.6,'sawtooth',.05,69);tono(110,1.6,'triangle',.04,104);
 tono(440,.8,'sine',.022,415,.25);ruido(1.2,.025,420,'bandpass',180)}
document.getElementById('mute').onclick=function(){muted=!muted;this.textContent=muted?'🔇':'🔊';
 if(master)master.gain.value=muted?0:.9;if(amb)amb.g.gain.value=muted?0:.011};
// ---------- entidades ----------
var ROPA=['#3d4a3a','#4a3d33','#333d4d','#5a4a3a','#2f2f36','#6b5a44','#44503f','#54383e','#2e4a4d','#66503a'];
var PIEL=['#d9b48f','#c79a72','#a97a55','#e8c9a5','#8a5f43'];
var ANOM=['boca','gatas','alto','fantasma','espiral','ojos','sincara','brazos','nina','doble','payaso','enfermera','sombra','anciano'];
var AVISOS=['Se escuchan pasos en el pasillo…','La fila avanza hacia el ascensor…','La luz del pasillo parpadea…','Pasos y murmullos. Cada vez más cerca…','Algo se mueve entre la fila…'];
function crearPersona(esAnom,tiposUsados){
 var tipo=esAnom?pick(ANOM):'humano';
 if(esAnom&&tiposUsados&&tiposUsados.indexOf(tipo)>=0)tipo=pick(ANOM);
 if(esAnom&&tiposUsados)tiposUsados.push(tipo);
 var e={anom:esAnom,tipo:tipo,z:0,x:rnd(-10,10),salida:0,ladoSalida:Math.random()<.5?-1:1,
  ropa:pick(ROPA),piel:pick(PIEL),pelo:pick(['#1c1512','#3a2a1c','#555','#0d0d0d','#6e5636','#8a8a8a']),
  caja:Math.random()<.28,gorra:Math.random()<.22,mochila:Math.random()<.25,corbata:Math.random()<.25,
  maletin:Math.random()<.2,vestido:Math.random()<.3,lentes:Math.random()<.2,barba:Math.random()<.25,
  peloEstilo:Math.floor(rnd(0,4)),fase:rnd(0,6),pasoT:0,avisado:false,semilla:rnd(0,100),vip:false,ancianoLento:false};
 if(e.caja){e.maletin=false;e.mochila=false}
 return e;
}
// Arma la fila del piso: 3-5 personas en profundidad. La primera anomalía va
// mezclada según CFG.dist; detrás puede haber otra (solo se ve: la parada
// termina cuando cerrás a la primera). La fila avanza continua: cada uno
// entra al llegar z=1, el siguiente viene a CFG.gap detrás.
function nuevaCola(){
 var ahora=performance.now();
 var n=Math.floor(rnd(CFG.cola[0],CFG.cola[1]+1));
 var r=Math.random(),acum=0,posAnom=-1;
 for(var i=0;i<4;i++){acum+=CFG.dist[i];if(r<acum){posAnom=i;break}}
 if(posAnom>=n)posAnom=n-1;
 cola=[];entrados=[];var tipos=[];
 for(var j=0;j<n;j++){
  var e=crearPersona(j===posAnom||(posAnom>=0&&j>posAnom&&Math.random()<.22),tipos);
  if(j===0)e.z=.30;
  else{
   var factor=rnd(.9,1.12);
   if(!e.anom&&!cola[j-1].anom&&Math.random()<.30)factor=rnd(.68,.8); // a veces dos seguidas
   if(e.anom&&!cola[j-1].anom)factor=Math.max(factor,.96); // ventana justa tras un humano
   e.z=cola[j-1].z-CFG.gap*factor;
   e.x=(j%2===0?1:-1)*rnd(13,32); // se asoma detrás del de adelante
  }
  cola.push(e);
 }
 ent=cola[0];
 paradas++;pisoMin=Math.min(pisoMin,piso);
 // humano VIP ocasional (máx. 1 por fila): vale doble rescate y puntos
 if(Math.random()<CFG.vip){var humanos=cola.filter(function(e){return !e.anom});
  if(humanos.length){var v=pick(humanos);v.vip=true;v.ropa='#8a6d1f';v.caja=false;v.maletin=true;
   v.gorra=false;v.corbata=true}}
 // evento aleatorio ocasional (nunca en las 2 primeras paradas); ningún
 // evento acelera la fila, así que un jugador perfecto siempre puede ganar
 evento=null;cierrePendiente=false;eventoEn=0;
 if(paradas>2&&Math.random()<CFG.evento)eventoEn=ahora+rnd(1500,3700);
 var factorPiso=Math.min(1.16,1+(48-piso)*.0045); // baja más rápido abajo, con tope
 velZ=factorPiso/CFG.tiempo;dur=CFG.tiempo/factorPiso;
 t0=ahora;estado='viene';btn.disabled=false;btn.classList.add('glow');btn.classList.remove('urgente');
 var tAnom=posAnom>=0?(1-cola[posAnom].z)/velZ:4200;
 apagonEn=(Math.random()<CFG.apagon)?ahora+Math.min(tAnom*rnd(.45,.85),5600):0;
 apagonActivo=false;latidoT=0;murmulloT=ahora+rnd(2000,3800);
 var zn=zonaDe(piso),cambioZona=zonaAnterior&&zn.nombre!==zonaAnterior;
 zonaAnterior=zn.nombre;
 if(cambioZona){zonaSonido();
  sub.textContent='🛗 Piso '+piso+' · '+zn.nombre.toUpperCase()+' — el pasillo cambió. Hay '+n+' en la fila.'}
 else sub.textContent=pick(AVISOS)+' Hay '+n+' en la fila · '+zn.nombre+'.';
 actualizaHud();
}
function nuevaEntidad(){nuevaCola()}
function abrir(){puerta=0;nuevaCola();estado='abriendo';btn.disabled=true;
 btn.classList.remove('glow');btn.classList.remove('urgente');ding();puertaSonido();}
function flotante(txt,color){flotantes.push({txt:txt,color:color||'#ffd27a',x:W/2+rnd(-30,30),y:250,t:performance.now()})}
function mostrarBanner(txt,color){bannerCombo={txt:txt,color:color||'#ffd27a',t:performance.now()}}
function rafaga(x,y,color,n){for(var i=0;i<(n||16)&&chispas.length<110;i++)
 chispas.push({x:x,y:y,vx:rnd(-95,95),vy:rnd(-150,-25),r:rnd(1.2,3.2),color:color,t:performance.now(),vida:rnd(480,950)})}
function sumaPuntos(n,txt){var total=n>0?Math.round(n*multiplicador()):n;
 puntos=Math.max(0,puntos+total);
 if(txt)flotante((total>=0?'+':'')+total+' '+txt,total>=0?'#ffd27a':'#ff6b74');actualizaHud()}
function hitoRacha(){if(racha>0&&racha%5===0){mostrarBanner('🔥 RACHA ×'+racha+' · MULTIPLICADOR ×'+multiplicador(),'#7df0ff');
  comboSonido(racha/5+2);rafaga(W/2,215,'#7df0ff',18)}}
function cerrar(esFinal){
 if(estado!=='viene'&&!esFinal)return;
 if(!esFinal&&!cola.length)return;
 if(!esFinal&&evento&&evento.tipo==='trabada'){ // queda en espera y la fila casi se detiene
  cierrePendiente=true;trabadaSonido();btn.textContent='⏳ CLOSE';
  sub.textContent='🔒 La puerta sigue trabada… tu cierre quedó en espera.';return}
 btn.disabled=true;btn.classList.remove('glow');btn.classList.remove('urgente');estado='cerrando';puertaSonido();
 var frente=cola[0]||ent;ent=frente;
 var eraAnom=frente&&frente.anom,z=frente?frente.z:0;
 if(esFinal){luego(560,function(){iniciarDescenso(piso,true,'Bajando a planta baja…')});return}
 if(eraAnom){rechazadas++;racha++;mejorRacha=Math.max(mejorRacha,racha);
  var perfecto=z>.82,base=100+Math.round(z*150)+(perfecto?150:0)+Math.min(100,racha*10);
  if(perfecto){perfectas++;cadenaPerfecta++;mejorCadena=Math.max(mejorCadena,cadenaPerfecta);
   base+=(cadenaPerfecta-1)*35;perfectoSting();comboSonido(cadenaPerfecta+2);
   rafaga(W/2,300,'#ffd27a',20);
   if(cadenaPerfecta>=2)mostrarBanner('😱 ¡PERFECTO ×'+cadenaPerfecta+' ENCADENADO!','#ffd27a');
   sub.textContent='😱 ¡POR POCO! Cierre perfecto'+(cadenaPerfecta>=2?' (cadena ×'+cadenaPerfecta+')':'')+' justo cuando le tocaba entrar.'}
  else{cadenaPerfecta=0;
   sub.textContent=racha>0&&racha%5===0?'🔥 ¡Racha de '+racha+'! Anomalía rechazada.'
    :'Anomalía rechazada'+(cola.length>1?'. La fila quedó a salvo detrás':'')+'. Bajando…'}
  sumaPuntos(base,perfecto?'¡PERFECTO!':'');hitoRacha();
  luego(520,function(){caraHasta=performance.now()+980;golpeVentana();screech(true);shake=Math.max(shake,.8)});
  var bajaAnom=perfecto?1:Math.floor(rnd(CFG.baja[0],CFG.baja[1]));
  luego(1560,function(){iniciarDescenso(bajaAnom,false,'Bajando…')});
 }else{racha=0;cadenaPerfecta=0;cierresTempranos++;errorBuzz();sumaPuntos(-50,'');
  sub.textContent='😬 Cerraste a la fila: '+cola.length+(cola.length===1?' persona quedó':' personas quedaron')+' fuera. Bajando…';
  luego(560,function(){iniciarDescenso(Math.floor(rnd(3,6)),false,'Bajando…')});}
 actualizaHud();
}
function iniciarDescenso(n,esFinal,msg){descenso=n;final=!!esFinal;estado='bajando';bajT0=0;
 cola=[];entrados=[];evento=null;eventoEn=0;cierrePendiente=false;btn.textContent='▶◀ CLOSE';
 actualizaHud();
 rumble();shake=Math.max(shake,.7);sub.textContent=msg}
btn.onclick=function(){audio();cerrar(false)};
document.addEventListener('keydown',function(e){
 if(e.code==='Space'||e.code==='Enter'){e.preventDefault();audio();if(estado==='viene')cerrar(false)}
 if(e.code==='KeyM')document.getElementById('mute').click()});
function entra(){
 var frente=cola.shift();if(!frente)return;ent=frente;
 if(frente.anom){btn.disabled=true;btn.classList.remove('glow');btn.classList.remove('urgente');
  estado='susto';susto=1;screech(false);shake=2.4;sub.textContent='';
  luego(1750,function(){fin(false)});return}
 var esVip=!!frente.vip;
 salvadas+=esVip?2:1;if(esVip)vipRescatados++;
 racha++;mejorRacha=Math.max(mejorRacha,racha);
 frente.salida=.001;entrados.push(frente);ent=cola[0]||null;
 if(esVip){vipSonido();rafaga(W/2,290,'#ffe27a',26);mostrarBanner('👑 ¡VIP RESCATADO! VALE DOBLE','#ffe27a')}
 else chime();
 sumaPuntos((120+Math.min(100,racha*10))*(esVip?2:1),esVip?'👑 VIP ×2':'🧍');hitoRacha();
 var quedan=cola.length;
 sub.textContent=salvadas>=15?'🎉 ¡Las 15 personas están a salvo!'
  :(esVip?'👑 ¡VIP rescatado! Cuenta doble ('+Math.min(salvadas,15)+'/15)'
   :'Persona rescatada ('+salvadas+'/15)')
  +(quedan?' · quedan '+quedan+' en la fila':' · ¡fila completa!')
  +(racha>0&&racha%5===0?' · 🔥 racha de '+racha:'');
 actualizaHud();
 if(salvadas>=15){estado='espera';btn.disabled=true;btn.classList.remove('glow');btn.classList.remove('urgente');
  luego(700,function(){cerrar(true)})}
 else if(!quedan){estado='espera';btn.disabled=true;btn.classList.remove('glow');btn.classList.remove('urgente');
  luego(950,function(){estado='cerrando';puertaSonido();
   luego(520,function(){iniciarDescenso(1,false,'Bajando…')})})}
 else if(ent&&ent.z>.82)btn.classList.add('urgente');else btn.classList.remove('urgente');
}
function actualizaHud(){elFloor.textContent=piso;elSaved.innerHTML=Math.min(salvadas,15)+'<small>/15</small>';
 elPts.textContent=puntos;elRacha.textContent=racha;elRech.textContent=rechazadas;
 if(elFila)elFila.textContent=cola.length;
 if(elMult)elMult.textContent='×'+multiplicador()+(cadenaPerfecta>=2?' · 😱×'+cadenaPerfecta:'');
 if(elZona)elZona.textContent='Piso '+piso+' · '+zonaDe(piso).nombre}
function fin(gano){
 estado='fin';btn.disabled=true;btn.classList.remove('glow');btn.classList.remove('urgente');
 var ov=document.getElementById('overlay');ov.classList.remove('oculto');
 var ti=document.getElementById('ovTitle'),tx=document.getElementById('ovText'),b=document.getElementById('ovBtn');
 var record=0;try{record=parseInt(localStorage.getItem('ascensor48_record')||'0',10)||0;
  if(puntos>record){record=puntos;localStorage.setItem('ascensor48_record',''+record)}}catch(e){}
 var rango=puntos>=9000?'S':puntos>=6000?'A':puntos>=3600?'B':puntos>=1800?'C':'D';
 var logros=[];
 if(gano)logros.push('🌅 Rescate total');
 if(cierresTempranos===0&&paradas>=4)logros.push('🎯 Mano firme: nunca cerraste a un humano');
 if(mejorCadena>=3)logros.push('😱 Cadena perfecta ×'+mejorCadena);
 else if(perfectas>=3)logros.push('😱 '+perfectas+' cierres perfectos');
 if(mejorRacha>=20)logros.push('🔥 Racha imparable ×'+mejorRacha);
 else if(mejorRacha>=10)logros.push('🔥 Racha ×'+mejorRacha);
 if(vipRescatados>0)logros.push('👑 VIP rescatado'+(vipRescatados>1?' ×'+vipRescatados:''));
 if(rechazadas>=10)logros.push('👁 Cazador de anomalías ('+rechazadas+')');
 if(eventosTipos.apagonLargo)logros.push('⚡ Sobreviviste al apagón largo');
 if(eventosTipos.terremoto)logros.push('🌍 Firme en el terremoto');
 if(eventosTipos.trabada)logros.push('🔒 Venciste la puerta trabada');
 if(pisoMin<=9)logros.push('🔥 Llegaste al Infierno');
 else if(pisoMin<=19)logros.push('🕳️ Bajaste al Sótano');
 if(eventosVistos>=5)logros.push('🎭 '+eventosVistos+' eventos sobrevividos');
 var stats='<br><br>⭐ Puntos: <b>'+puntos+'</b> · Rango <b>'+rango+'</b> · Récord: <b>'+record+'</b><br>🔥 Mejor racha: <b>'+mejorRacha+'</b> · 😱 Cierres perfectos: <b>'+perfectas+'</b> · ⛓ Mejor cadena: <b>×'+Math.max(1,mejorCadena)+'</b>'
  +(logros.length?'<br><br>🏆 <b>Logros:</b><br>'+logros.join('<br>'):'');
 if(gano){ti.textContent='🌅 PLANTA BAJA';ti.className='';chime();
  tx.innerHTML='Rescataste a las <b>15 personas</b> y rechazaste <b>'+rechazadas+' anomalías</b>.<br><br>Las puertas se abren. Afuera amanece. No mires atrás.'+stats}
 else if(susto>0){ti.textContent='💀 ENTRÓ';ti.className='rojo';
  tx.innerHTML='La anomalía entró al ascensor en el <b>piso '+piso+'</b>.<br><br>Personas rescatadas: <b>'+salvadas+'/15</b> · Anomalías rechazadas: <b>'+rechazadas+'</b>'+stats}
 else{ti.textContent='🛗 PLANTA BAJA';ti.className='rojo';
  tx.innerHTML='Llegaste abajo pero solo rescataste <b>'+salvadas+'/15</b> personas.<br><br>Anomalías rechazadas: <b>'+rechazadas+'</b>. Deja entrar a más personas.'+stats}
 b.textContent='↻ OTRA VEZ';
}
document.getElementById('ovBtn').onclick=function(){
 audio();ambiente();ronda++;
 document.getElementById('overlay').classList.add('oculto');
 piso=48;salvadas=0;rechazadas=0;ent=null;cola=[];entrados=[];susto=0;final=false;puntos=0;racha=0;mejorRacha=0;perfectas=0;
 cadenaPerfecta=0;mejorCadena=0;cierresTempranos=0;vipRescatados=0;paradas=0;pisoMin=48;
 eventosVistos=0;eventosTipos={};zonaAnterior='';bannerCombo=null;chispas=[];
 evento=null;eventoEn=0;cierrePendiente=false;corredorT0=0;btn.textContent='▶◀ CLOSE';
 flotantes=[];caraHasta=0;apagonActivo=false;apagonEn=0;actualizaHud();abrir();
};
// ---------- eventos aleatorios ----------
// Ningún evento acelera la fila: los que quitan visión o control la frenan,
// así un jugador perfecto puede ganar en las 3 dificultades.
var TIPOS_EVENTO=['apagonLargo','alarma','terremoto','luzRoja','susurros','trabada','corredor','anciano'];
function iniciarEvento(tipo,now){
 if(tipo==='anciano'&&!cola.some(function(e){return !e.anom}))tipo='susurros';
 var dur={apagonLargo:2600,alarma:3200,terremoto:1900,luzRoja:3600,susurros:2400,
  trabada:950,corredor:1300,anciano:14000}[tipo]||2000;
 evento={tipo:tipo,hasta:now+dur};eventosVistos++;eventosTipos[tipo]=1;
 if(tipo==='apagonLargo'){apagonActivo=true;apagonHasta=now+dur;apagonEn=0;zap();susurro();
  sub.textContent='⚡ ¡APAGÓN LARGO! La fila se detiene… busca los ojos en la oscuridad.'}
 else if(tipo==='alarma'){alarmaLejana();
  sub.textContent='🚨 Una alarma suena lejos, en otro piso…'}
 else if(tipo==='terremoto'){shake=Math.max(shake,.95);terremotoSonido();
  rafaga(W/2,90,'#cbbfa5',22);
  sub.textContent='🌍 ¡Terremoto leve! Todos se agarran de las paredes…'}
 else if(tipo==='luzRoja'){eventoSting();
  sub.textContent='🔴 Luz roja de emergencia. Sigue mirando la fila.'}
 else if(tipo==='susurros'){susurro();tono(392,1.1,'sine',.018,370);tono(415,1.1,'sine',.014,398,.12);
  sub.textContent='👂 Susurros desde el fondo del pasillo… no respondas.'}
 else if(tipo==='trabada'){trabadaSonido();btn.textContent='⚠ CLOSE';
  sub.textContent='🔒 ¡La puerta se trabó! Pulsa CLOSE y el cierre quedará en espera.'}
 else if(tipo==='corredor'){corredorT0=now;corredorLado=Math.random()<.5?-1:1;corredorSonido();
  sub.textContent='🏃 ¡Alguien corre al fondo del pasillo! La fila no se mueve más rápido.'}
 else if(tipo==='anciano'){var hs=cola.filter(function(e){return !e.anom});
  var a=hs[0];a.ancianoLento=true;a.pelo='#b8b8b8';a.gorra=false;a.caja=false;a.maletin=false;
  bastonSonido();sub.textContent='🧓 Un anciano avanza lento con su bastón y frena la fila. Es humano: déjalo entrar.'}
}
function terminarEvento(){
 if(!evento)return;var tipo=evento.tipo;evento=null;
 if(tipo==='trabada'){btn.textContent='▶◀ CLOSE';
  if(cierrePendiente&&estado==='viene'){cierrePendiente=false;
   sub.textContent='🔓 ¡La puerta se destrabó!';cerrar(false)}}
}
function factorVelocidad(){
 var f=1;
 if(apagonActivo)f=Math.min(f,evento&&evento.tipo==='apagonLargo'?.35:.45);
 if(evento&&evento.tipo==='trabada')f=Math.min(f,.12);
 if(evento&&evento.tipo==='terremoto')f=Math.min(f,.72);
 if(cola.some(function(e){return e.ancianoLento}))f=Math.min(f,.55);
 return f;
}
// ---------- dibujo: helpers ----------
function poligono(pts,fill,stroke,lw){ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
 for(var i=1;i<pts.length;i++)ctx.lineTo(pts[i][0],pts[i][1]);ctx.closePath();
 if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw||1;ctx.stroke()}}
function rr(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);
 ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function elipse(x,y,rx,ry,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),0,0,7);ctx.fill()}
function linea(x1,y1,x2,y2,color,lw){ctx.strokeStyle=color;ctx.lineWidth=lw;ctx.lineCap='round';
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke()}
function miembro(x1,y1,x2,y2,flex,u,color,ancho){ctx.strokeStyle=color;ctx.lineWidth=ancho*u;ctx.lineCap='round';ctx.lineJoin='round';
 ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo((x1+x2)/2+flex*u,(y1+y2)/2);ctx.lineTo(x2,y2);ctx.stroke()}
// perspectiva: t=0 frente (ascensor), t=1 fondo del pasillo
function prof(t){return Math.pow(t,.62)}
function paredX(lado,t){return lerp(lado?W:0,VX+(lado?BW:-BW),prof(t))}
function paredY(t,f){var p=prof(t);return lerp(lerp(0,VY-BH,p),lerp(H,VY+BH,p),f)}
function quadPared(lado,t1,t2,f1,f2,fill,stroke,lw){
 poligono([[paredX(lado,t1),paredY(t1,f1)],[paredX(lado,t2),paredY(t2,f1)],
 [paredX(lado,t2),paredY(t2,f2)],[paredX(lado,t1),paredY(t1,f2)]],fill,stroke,lw)}
function dibujarProps(now){
 var Z=zonaDe(piso);
 // ---- cables colgando del techo (se balancean; uno chispea) ----
 [[70,-6,150,118,238,26],[238,26,322,104,414,-4],[150,44,240,132,330,40]].forEach(function(c,ci){
  var sway=Math.sin(now/1300+ci*2.1)*7;
  ctx.strokeStyle='rgba(8,8,10,.9)';ctx.lineWidth=3.4-ci*.6;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(c[0],c[1]);
  ctx.quadraticCurveTo(c[2]+sway,c[3],c[4],c[5]);ctx.stroke();
  ctx.strokeStyle='rgba(190,170,140,.20)';ctx.lineWidth=1;
  ctx.beginPath();ctx.moveTo(c[0],c[1]+2);
  ctx.quadraticCurveTo(c[2]+sway,c[3]+2,c[4],c[5]+2);ctx.stroke()});
 // cable pelado que cuelga y chispea
 var cxb=356+Math.sin(now/1100)*6;
 linea(348,30,cxb,112,'rgba(10,10,12,.92)',3);
 linea(cxb,112,cxb-5,126,'#8a4a2a',2);linea(cxb,112,cxb+6,124,'#2a4a8a',2);
 if(pseudo(Math.floor(now/170))>.80){ctx.strokeStyle='rgba(255,230,150,'+(.75*flick)+')';ctx.lineWidth=1.6;
  for(var sp=0;sp<5;sp++){var sa=sp*1.26+now/90;
   linea(cxb,118,cxb+Math.cos(sa)*13,118+Math.sin(sa)*13,'rgba(255,230,150,'+(.7*flick)+')',1.5)}
  elipse(cxb,118,4,4,'rgba(255,240,190,'+(.85*flick)+')')}
 // ---- cartel de piso colgante (se balancea) ----
 ctx.save();ctx.translate(86,66);ctx.rotate(Math.sin(now/1700)*.045);
 linea(-42,-66,-42,-16,'rgba(0,0,0,.8)',2.4);linea(42,-66,42,-16,'rgba(0,0,0,.8)',2.4);
 elipse(0,30,58,7,'rgba(0,0,0,.35)');
 var cg2=ctx.createLinearGradient(0,-16,0,28);cg2.addColorStop(0,'#2e2a24');cg2.addColorStop(1,'#171410');
 ctx.fillStyle=cg2;rr(-58,-16,116,44,5);ctx.fill();
 ctx.strokeStyle='rgba('+Z.tinte+',.65)';ctx.lineWidth=2;rr(-58,-16,116,44,5);ctx.stroke();
 ctx.fillStyle='rgba('+Z.tinte+','+(.92*flick)+')';ctx.font='bold 19px Verdana';ctx.textAlign='center';
 ctx.fillText('PISO '+piso,0,6);
 ctx.fillStyle='rgba(240,234,216,.85)';ctx.font='bold 11px Verdana';
 ctx.fillText(Z.nombre.toUpperCase(),0,22);ctx.restore();
 // ---- reloj detenido en la pared derecha (3:47, segundero que tirita) ----
 var rx=paredX(1,.34)-26,ry=paredY(.34,.20),rrad=31;
 elipse(rx+5,ry+7,rrad,rrad,'rgba(0,0,0,.45)');
 elipse(rx,ry,rrad,rrad,'#ddd6c4');elipse(rx,ry,rrad-4,rrad-4,'#efe9da');
 ctx.strokeStyle='#3a342c';ctx.lineWidth=3;ctx.beginPath();ctx.arc(rx,ry,rrad,0,7);ctx.stroke();
 for(var tk=0;tk<12;tk++){var ta=tk*Math.PI/6;
  linea(rx+Math.sin(ta)*(rrad-8),ry-Math.cos(ta)*(rrad-8),rx+Math.sin(ta)*(rrad-4),ry-Math.cos(ta)*(rrad-4),'#3a342c',tk%3?1.4:2.6)}
 linea(rx,ry,rx+13,ry+7,'#1c1a18',4);linea(rx,ry,rx-19,ry+13,'#1c1a18',2.8);
 var seg=Math.sin(now/90)*.05+(pseudo(Math.floor(now/1000))>.86?.22:0);
 linea(rx,ry,rx+Math.sin(seg)*22,ry-Math.cos(seg)*22,'#a31621',1.6);
 elipse(rx,ry,3.4,3.4,'#1c1a18');
 linea(rx-18,ry-20,rx+8,ry+16,'rgba(255,255,255,.30)',5);
 // ---- cuadro torcido al fondo izquierdo (retrato que mira) ----
 var qx=(paredX(0,.54)+paredX(0,.68))/2,qy=paredY(.61,.34),qw=Math.abs(paredX(0,.68)-paredX(0,.54))*.9;
 ctx.save();ctx.translate(qx,qy);ctx.rotate(.13+Math.sin(now/2600)*.008);
 ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(-qw/2+4,-qw*.62+5,qw,qw*1.24);
 ctx.fillStyle='#5a4630';ctx.fillRect(-qw/2,-qw*.62,qw,qw*1.24);
 ctx.fillStyle='#191512';ctx.fillRect(-qw/2+4,-qw*.62+4,qw-8,qw*1.24-8);
 elipse(0,-qw*.16,qw*.24,qw*.31,'#cfc4ae');
 elipse(-qw*.09,-qw*.20,2.2,3,'#0a0a0a');elipse(qw*.09,-qw*.20,2.2,3,'#0a0a0a');
 elipse(0,qw*.02,qw*.07,qw*.10,'#2a0d10');
 poligono([[-qw*.30,qw*.58],[-qw*.20,qw*.18],[qw*.20,qw*.18],[qw*.30,qw*.58]],'#26221e');
 linea(-qw/2+3,-qw*.62+3,qw*.1,qw*.2,'rgba(220,230,240,.35)',1.2);
 ctx.restore();
 // ---- grafitis con chorreo (texto según zona) ----
 ctx.save();ctx.translate(40,318);ctx.rotate(-.055);ctx.transform(1,.10,0,1,0,0);
 ctx.font='900 24px Verdana';ctx.textAlign='left';
 ctx.fillStyle='rgba('+Z.tinte+',.16)';ctx.fillText(Z.grafiti,3,3);
 ctx.fillStyle='rgba('+Z.tinte+','+(.52*flick)+')';ctx.fillText(Z.grafiti,0,0);
 for(var gd=0;gd<6;gd++){var gx2=8+gd*26+pseudo(gd*7+piso)*10;
  linea(gx2,4,gx2,14+pseudo(gd*13)*30,'rgba('+Z.tinte+',.35)',2.2)}
 ctx.restore();
 ctx.save();ctx.translate(W-34,300);ctx.rotate(.07);ctx.transform(1,-.10,0,1,0,0);
 ctx.font='900 22px Verdana';ctx.textAlign='right';
 ctx.fillStyle='rgba(220,225,235,'+(.34*flick)+')';ctx.fillText('48 ↓ ?',0,0);ctx.restore();
 // ---- extintor en la pared derecha + reflejo ----
 var ex=paredX(1,.15)-30,ey=paredY(.15,.80);
 elipse(ex+4,ey+8,30,8,'rgba(0,0,0,.5)');
 var eg2=ctx.createLinearGradient(ex-17,0,ex+17,0);
 eg2.addColorStop(0,'#6e1016');eg2.addColorStop(.4,'#c22330');eg2.addColorStop(.62,'#e0454f');eg2.addColorStop(1,'#5c0d12');
 ctx.fillStyle=eg2;rr(ex-17,ey-76,34,76,12);ctx.fill();
 ctx.fillStyle='#2c2c30';ctx.fillRect(ex-5,ey-88,10,14);
 linea(ex+3,ey-86,ex+22,ey-78,'#1c1c20',4);linea(ex+22,ey-78,ex+26,ey-52,'#1c1c20',4.6);
 elipse(ex+26,ey-48,4.4,6,'#3a3a40');
 elipse(ex-2,ey-90,6,6,'#ddd6c4');ctx.strokeStyle='#333';ctx.lineWidth=1.6;
 ctx.beginPath();ctx.arc(ex-2,ey-90,6,0,7);ctx.stroke();
 linea(ex-2,ey-90,ex+2,ey-94,'#a31621',1.6);
 ctx.fillStyle='rgba(240,236,224,.92)';ctx.fillRect(ex-12,ey-58,24,30);
 ctx.fillStyle='#a31621';ctx.font='bold 8px Verdana';ctx.textAlign='center';ctx.fillText('FUEGO',ex,ey-46);
 linea(ex-9,ey-40,ex+9,ey-40,'#555',1.6);linea(ex-9,ey-35,ex+9,ey-35,'#555',1.6);
 var er2=ctx.createLinearGradient(0,ey,0,ey+52);
 er2.addColorStop(0,'rgba(220,60,70,'+(.22*flick)+')');er2.addColorStop(1,'rgba(220,60,70,0)');
 ctx.fillStyle=er2;ctx.fillRect(ex-14,ey+3,28,52);
 // ---- planta muerta izquierda ----
 var px2=54,py2=556,swayP=Math.sin(now/1900)*2.2;
 elipse(px2+4,py2+4,42,9,'rgba(0,0,0,.55)');
 poligono([[px2-26,py2-34],[px2+26,py2-34],[px2+18,py2],[px2-18,py2]],'#4a3428');
 ctx.fillStyle='#5d4232';ctx.fillRect(px2-29,py2-42,58,10);
 elipse(px2,py2-42,26,5,'#241a12');
 [[0,-96],[-30,-78],[30,-82],[-16,-104],[18,-108]].forEach(function(br,bi){
  var bx3=px2+br[0]+swayP*(bi%2?1:-1),by3=py2-42+br[1];
  linea(px2,py2-42,bx3,by3,'#3d2f22',3.4);
  linea(bx3,by3,bx3+(bi%2?13:-13),by3-15,'#3d2f22',2);
  elipse(bx3+(bi%2?10:-10),by3-8,6,3,'rgba(120,96,58,.8)')});
 elipse(px2-34,py2+2,7,3,'rgba(120,96,58,.7)');elipse(px2+36,py2+5,8,3,'rgba(105,84,50,.7)');
 // ---- silla de ruedas derecha (rueda que gira apenas) ----
 var sx3=366,sy3=512;
 elipse(sx3+8,sy3+16,64,11,'rgba(0,0,0,.55)');
 var sref=ctx.createLinearGradient(0,sy3+14,0,sy3+58);
 sref.addColorStop(0,'rgba(190,205,225,'+(.13*flick)+')');sref.addColorStop(1,'rgba(190,205,225,0)');
 ctx.fillStyle=sref;ctx.fillRect(sx3-34,sy3+14,72,46);
 ctx.strokeStyle='#22242a';ctx.lineWidth=6;
 ctx.beginPath();ctx.arc(sx3,sy3-16,31,0,7);ctx.stroke();
 ctx.strokeStyle='rgba(200,208,220,.55)';ctx.lineWidth=2;
 ctx.beginPath();ctx.arc(sx3,sy3-16,24,0,7);ctx.stroke();
 for(var rd=0;rd<6;rd++){var ra=rd*Math.PI/3+Math.sin(now/2400)*.14;
  linea(sx3,sy3-16,sx3+Math.cos(ra)*29,sy3-16+Math.sin(ra)*29,'rgba(170,178,190,.6)',2)}
 elipse(sx3,sy3-16,5,5,'#3a3e46');
 ctx.strokeStyle='#22242a';ctx.lineWidth=4.4;
 ctx.beginPath();ctx.arc(sx3+52,sy3+4,11,0,7);ctx.stroke();
 linea(sx3-6,sy3-48,sx3+46,sy3-44,'#2c2e34',7);
 linea(sx3-14,sy3-96,sx3-8,sy3-46,'#2c2e34',8);
 linea(sx3-16,sy3-98,sx3-30,sy3-104,'#3a3e46',5);
 linea(sx3+8,sy3-70,sx3+42,sy3-66,'#3a3e46',5);
 linea(sx3+42,sy3-44,sx3+52,sy3+2,'#3a3e46',4.4);
 linea(sx3+44,sy3-6,sx3+62,sy3-6,'#22242a',4.6);
 ctx.fillStyle='rgba(20,20,24,.85)';ctx.fillRect(sx3-18,sy3-96,13,50);
 // ---- goteras + charco animado con ondas y reflejo ----
 var gx3=152,gy3=542;
 var pg2=ctx.createRadialGradient(gx3,gy3,4,gx3,gy3,64);
 pg2.addColorStop(0,'rgba(120,160,205,'+(.30*flick)+')');
 pg2.addColorStop(.7,'rgba(80,115,160,'+(.17*flick)+')');pg2.addColorStop(1,'rgba(70,100,145,0)');
 ctx.fillStyle=pg2;ctx.beginPath();ctx.ellipse(gx3,gy3,64,13,0,0,7);ctx.fill();
 elipse(gx3-12,gy3-3,30,5,'rgba('+Z.tinte+','+(.20*flick)+')');
 for(var on=0;on<3;on++){var of=((now/1500)+on/3)%1;
  ctx.strokeStyle='rgba(190,220,245,'+((1-of)*.5*flick)+')';ctx.lineWidth=1.6;
  ctx.beginPath();ctx.ellipse(gx3,gy3,6+of*46,1.6+of*9,0,0,7);ctx.stroke()}
 linea(gx3-16,34,gx3+4,52,'rgba(0,0,0,.6)',2.4);linea(gx3+4,52,gx3+20,40,'rgba(0,0,0,.5)',2);
 for(var gt2=0;gt2<3;gt2++){var gf2=((now/1350)+gt2*.37)%1;
  if(gf2<.82){var dy2=lerp(54,gy3-4,gf2*gf2);
   elipse(gx3+(gt2-1)*5,dy2,2.1,4.6,'rgba(190,220,250,'+(.75*flick)+')')}}
}
function pasillo(now){
 var Z=zonaDe(piso);
 var g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,'#17161a');g.addColorStop(.45,'#0c0b0e');g.addColorStop(1,'#060607');
 ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
 // techo con vigas
 poligono([[0,0],[W,0],[VX+BW,VY-BH],[VX-BW,VY-BH]],'#1b1a1f');
 for(var b=0;b<6;b++){var bt=b/6,by=lerp(0,VY-BH,prof(bt)),bx1=paredX(0,bt),bx2=paredX(1,bt),bh=lerp(15,3,prof(bt));
  ctx.fillStyle='rgba(0,0,0,.45)';ctx.fillRect(bx1,by,bx2-bx1,bh);
  ctx.fillStyle='rgba(255,220,170,'+(.05*flick)+')';ctx.fillRect(bx1,by+bh,bx2-bx1,2)}
 // caños en las esquinas del techo
 linea(14,10,VX-BW+8,VY-BH+8,'#33302c',7);linea(W-14,10,VX+BW-8,VY-BH+8,'#2c2a27',7);
 linea(14,7,VX-BW+8,VY-BH+6,'rgba(200,180,150,.25)',2);linea(W-14,7,VX+BW-8,VY-BH+6,'rgba(200,180,150,.18)',2);
 // paredes base + papel tapiz a rayas + zócalo
 [0,1].forEach(function(lado){
  quadPared(lado,0,1,0,1,lado?Z.paredR:Z.paredL);
  for(var s=0;s<=16;s++){var st=s/16;
   linea(paredX(lado,st),paredY(st,0),paredX(lado,st),paredY(st,.68),'rgba(160,135,100,'+(s%2?.10:.05)+')',Math.max(1,3*(1-st)))}
  quadPared(lado,0,1,.68,1,lado?Z.zocaloR:Z.zocaloL);
  linea(paredX(lado,0),paredY(0,.68),paredX(lado,1),paredY(1,.68),'rgba(190,160,115,.4)',3);
  linea(paredX(lado,0),paredY(0,.97),paredX(lado,1),paredY(1,.97),'rgba(0,0,0,.6)',5);
 });
 // manchas y grietas
 manchas.forEach(function(m){var mx=paredX(m.lado,m.t),my=paredY(m.t,m.f),mr=m.r*(1-prof(m.t)*.75);
  elipse(mx,my,mr*.45,mr,'rgba(20,14,8,.28)');elipse(mx,my,mr*.25,mr*.6,'rgba(30,20,10,.22)')});
 grietas.forEach(function(pts){ctx.strokeStyle='rgba(0,0,0,.55)';ctx.lineWidth=1.4;ctx.beginPath();
  pts.forEach(function(p,i){var x=paredX(p[0],p[1]),y=paredY(p[1],p[2]);i===0?ctx.moveTo(x,y):ctx.lineTo(x,y)});ctx.stroke()});
 // ventanales izquierda (noche, lluvia) y puertas derecha numeradas
 for(var i=0;i<4;i++){var t1=.04+i*.235,t2=t1+.155;
  quadPared(0,t1,t2,.13,.66,'#0b1420','rgba(140,120,90,.5)',2);
  quadPared(0,t1+.012,t2-.012,.16,.63,'rgba(35,60,90,.35)');
  linea((paredX(0,t1)+paredX(0,t2))/2,paredY((t1+t2)/2,.13),(paredX(0,t1)+paredX(0,t2))/2,paredY((t1+t2)/2,.66),'rgba(140,120,90,.45)',2);
  for(var r2=0;r2<7;r2++){var rt=lerp(t1+.02,t2-.02,pseudo(i*31+r2*7));
   var rf=.16+((now/900+pseudo(i*17+r2))%1)*.42;
   linea(paredX(0,rt),paredY(rt,rf),paredX(0,rt)-3,paredY(rt,rf+.05),'rgba(170,200,235,.35)',1.2)}
  if(i===1)elipse((paredX(0,t1)+paredX(0,t2))/2,paredY(.4,.24),9,9,'rgba(230,238,250,.85)');
  quadPared(1,t1,t2,.15,.97,'#2a211a','rgba(150,125,90,.45)',2);
  quadPared(1,t1+.018,t2-.018,.22,.55,'rgba(0,0,0,.28)','rgba(150,125,90,.3)',1.5);
  quadPared(1,t1+.018,t2-.018,.62,.9,'rgba(0,0,0,.22)','rgba(150,125,90,.25)',1.5);
  var dx=(paredX(1,t1)+paredX(1,t2))/2,dy=paredY((t1+t2)/2,.18),dw=Math.abs(paredX(1,t2)-paredX(1,t1));
  if(dw>26){ctx.fillStyle='rgba(220,200,160,.75)';ctx.font='bold '+Math.round(dw*.16)+'px Verdana';
   ctx.textAlign='center';ctx.fillText(''+(piso*100+i+1),dx,dy)}
  elipse(paredX(1,t2-.02),paredY(t2-.02,.56),Math.max(1.5,dw*.035),Math.max(1.5,dw*.035),'#c9a86a');
  if(i===2)quadPared(1,t1,t2,.955,.97,'rgba(255,190,110,'+(.5*flick*(.7+.3*Math.sin(now/130)))+')');
 }
 // afiche torcido izquierda
 quadPared(0,.30,.415,.20,.52,'#cfc4a8','rgba(0,0,0,.5)',1.5);
 elipse((paredX(0,.30)+paredX(0,.415))/2,paredY(.36,.30),13,15,'rgba(150,40,45,.8)');
 for(var af=0;af<3;af++)linea(paredX(0,.315),paredY(.34,.40+af*.045),paredX(0,.40),paredY(.34,.40+af*.045),'rgba(40,35,30,.7)',2);
 // telarañas esquinas
 [0,1].forEach(function(lado){var cx0=paredX(lado,0),cy0=0;
  for(var w2=1;w2<=3;w2++){ctx.strokeStyle='rgba(220,220,230,.16)';ctx.lineWidth=1;ctx.beginPath();
   ctx.arc(cx0,cy0,w2*22,lado?Math.PI/2:0,lado?Math.PI:Math.PI/2);ctx.stroke()}
  for(var w3=0;w3<4;w3++){var ang=(lado?Math.PI/2:0)+w3*Math.PI/6;
   linea(cx0,cy0,cx0+Math.cos(ang)*66,cy0+Math.sin(ang)*66,'rgba(220,220,230,.13)',1)}});
 // suelo ajedrezado en perspectiva
 for(var fila=0;fila<8;fila++){var s1=fila/8,s2=(fila+1)/8;
  var y1=lerp(H,VY+BH,prof(s1)),y2=lerp(H,VY+BH,prof(s2));
  var xl1=lerp(0,VX-BW,prof(s1)),xr1=lerp(W,VX+BW,prof(s1)),xl2=lerp(0,VX-BW,prof(s2)),xr2=lerp(W,VX+BW,prof(s2));
  for(var col=0;col<8;col++){var c1=col/8,c2=(col+1)/8;
   poligono([[lerp(xl1,xr1,c1),y1],[lerp(xl1,xr1,c2),y1],[lerp(xl2,xr2,c2),y2],[lerp(xl2,xr2,c1),y2]],
    (fila+col)%2?Z.sueloA:Z.sueloB,'rgba(140,120,95,.16)',1)}}
 // reflejo cálido central + charco
 var ref=ctx.createLinearGradient(0,VY,0,H);ref.addColorStop(0,'rgba(255,170,80,0)');
 ref.addColorStop(1,'rgba(255,170,80,'+(.20*flick)+')');ctx.fillStyle=ref;
 poligono([[VX-13,VY+BH],[VX+13,VY+BH],[VX+54,H],[VX-54,H]],ref);
 elipse(VX+96,520,58,11,'rgba(90,120,160,'+(.14*flick)+')');
 elipse(VX+96,518,40,6,'rgba(255,205,140,'+(.13*flick)+')');
 // vetas de luz de cada lámpara reflejadas en el suelo pulido
 [.10,.36,.60,.82].forEach(function(lt){
  var sy=lerp(H,VY+BH,prof(lt)),sw=lerp(105,20,prof(lt)),sh=lerp(150,34,prof(lt));
  var sg=ctx.createLinearGradient(0,sy,0,sy+sh);
  sg.addColorStop(0,'rgba(255,205,140,'+(.17*flick*(1-lt*.55))+')');
  sg.addColorStop(1,'rgba(255,205,140,0)');ctx.fillStyle=sg;
  poligono([[VX-sw*.32,sy],[VX+sw*.32,sy],[VX+sw*.55,sy+sh],[VX-sw*.55,sy+sh]],sg)});
 // pared del fondo: puerta oscura, cartel SALIDA, placa de piso
 var bg=ctx.createLinearGradient(0,VY-BH,0,VY+BH);bg.addColorStop(0,'#141216');bg.addColorStop(1,'#080709');
 ctx.fillStyle=bg;ctx.fillRect(VX-BW,VY-BH,BW*2,BH*2);
 ctx.strokeStyle='rgba(160,140,105,.35)';ctx.lineWidth=2;ctx.strokeRect(VX-BW,VY-BH,BW*2,BH*2);
 ctx.fillStyle='#020203';ctx.fillRect(VX-37,VY-38,74,102);
 ctx.strokeStyle='#3a342c';ctx.strokeRect(VX-37,VY-38,74,102);
 ctx.fillStyle='rgba(255,190,110,'+(.55*flick)+')';ctx.fillRect(VX-37,VY+61,74,3);
 ctx.fillStyle='rgba(255,220,170,'+(.10*flick)+')';ctx.fillRect(VX+34,VY-38,3,102);
 var salidaOn=flick>.35&&pseudo(Math.floor(now/700))>.12;
 ctx.fillStyle=salidaOn?'rgba(30,220,120,.92)':'rgba(30,90,60,.5)';rr(VX-30,VY-58,60,17,3);ctx.fill();
 ctx.fillStyle='#04140a';ctx.font='bold 12px Verdana';ctx.textAlign='center';ctx.fillText('SALIDA',VX,VY-45);
 elipse(VX-52,VY-44,11,11,'#191713');ctx.strokeStyle='rgba(200,170,120,.6)';ctx.stroke();
 ctx.fillStyle='#ff9a2e';ctx.font='bold 11px Verdana';ctx.fillText(''+piso,VX-52,VY-40);
 elipse(VX+52,VY-44,5,5,'rgba(255,205,140,'+(.9*flick)+')');
 // velo del fondo: más oscuro y azulado (profundidad de campo simulada)
 var hz=ctx.createLinearGradient(0,VY-BH,0,VY+BH);
 hz.addColorStop(0,'rgba(16,22,34,.34)');hz.addColorStop(.55,'rgba(16,22,34,.16)');hz.addColorStop(1,'rgba(10,12,18,.30)');
 ctx.fillStyle=hz;ctx.fillRect(VX-BW,VY-BH,BW*2,BH*2);
 // oclusión ambiental: esquinas, techo y zócalos
 var aoL=ctx.createLinearGradient(0,0,105,0);
 aoL.addColorStop(0,'rgba(0,0,0,.62)');aoL.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=aoL;ctx.fillRect(0,0,105,H);
 var aoR=ctx.createLinearGradient(W,0,W-105,0);
 aoR.addColorStop(0,'rgba(0,0,0,.62)');aoR.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=aoR;ctx.fillRect(W-105,0,105,H);
 var aoT=ctx.createLinearGradient(0,0,0,95);
 aoT.addColorStop(0,'rgba(0,0,0,.55)');aoT.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=aoT;ctx.fillRect(0,0,W,95);
 var aoB=ctx.createLinearGradient(0,H,0,H-120);
 aoB.addColorStop(0,'rgba(0,0,0,.5)');aoB.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=aoB;ctx.fillRect(0,H-120,W,120);
 dibujarProps(now);
 // lámparas colgantes con cono de luz
 [.10,.36,.60,.82].forEach(function(lt,li){
  var ly=lerp(0,VY-BH,prof(lt)),drop=lerp(46,12,prof(lt)),lw=lerp(96,24,prof(lt));
  var sway=Math.sin(now/1400+li*1.7)*lerp(5,1,prof(lt)),lx=VX+sway;
  linea(VX,ly,lx,ly+drop,'rgba(0,0,0,.8)',Math.max(1,3*(1-lt)));
  poligono([[lx-lw/2,ly+drop+lerp(20,6,prof(lt))],[lx-lw*.22,ly+drop],[lx+lw*.22,ly+drop],[lx+lw/2,ly+drop+lerp(20,6,prof(lt))]],'#242128','rgba(190,165,120,.4)',1.5);
  var inten=flick*(1-lt*.5),by=ly+drop+lerp(20,6,prof(lt));
  var glow=ctx.createRadialGradient(lx,by,2,lx,by,lw*1.5);
  glow.addColorStop(0,'rgba(255,220,160,'+(.75*inten)+')');glow.addColorStop(1,'rgba(255,190,110,0)');
  ctx.fillStyle=glow;ctx.beginPath();ctx.arc(lx,by,lw*1.5,0,7);ctx.fill();
  elipse(lx,by,lw*.16,lerp(6,2.4,prof(lt)),'rgba(255,236,190,'+(.95*inten)+')');
  var sueloLuz=lerp(H,VY+BH,prof(lt));
  var cg=ctx.createLinearGradient(0,by,0,sueloLuz);
  cg.addColorStop(0,'rgba(255,220,165,'+(.15*inten)+')');
  cg.addColorStop(.7,'rgba(255,205,140,'+(.05*inten)+')');
  cg.addColorStop(1,'rgba(255,205,140,0)');
  poligono([[lx-lw/2,by],[lx+lw/2,by],[lx+lw*1.18,sueloLuz],[lx-lw*1.18,sueloLuz]],cg);
  poligono([[lx-lw*.34,by],[lx+lw*.34,by],[lx+lw*.78,sueloLuz],[lx-lw*.78,sueloLuz]],
   'rgba(255,222,175,'+(.06*inten)+')');
  poligono([[lx-lw*.18,by],[lx+lw*.18,by],[lx+lw*.42,sueloLuz],[lx-lw*.42,sueloLuz]],
   'rgba(255,235,200,'+(.07*inten)+')');
  elipse(lx,sueloLuz,lw*1.05,lw*.16,'rgba(255,210,150,'+(.10*inten)+')');
 });
 // tinte ambiental de la zona + resplandor del fondo + suelo húmedo
 ctx.fillStyle='rgba('+Z.tinte+','+(.055*flick)+')';ctx.fillRect(0,0,W,H);
 var zg=ctx.createRadialGradient(VX,VY,8,VX,VY,190);
 zg.addColorStop(0,'rgba('+Z.tinte+','+(.15*flick)+')');zg.addColorStop(1,'rgba('+Z.tinte+',0)');
 ctx.fillStyle=zg;ctx.fillRect(VX-190,VY-190,380,380);
 var sheenX=VX+Math.sin(now/3200)*70;
 var shg=ctx.createLinearGradient(sheenX-90,0,sheenX+90,0);
 shg.addColorStop(0,'rgba(255,255,255,0)');
 shg.addColorStop(.5,'rgba(255,240,215,'+(.045*flick)+')');
 shg.addColorStop(1,'rgba(255,255,255,0)');
 ctx.fillStyle=shg;poligono([[sheenX-90,H],[sheenX+90,H],[VX+30,VY+BH],[VX-30,VY+BH]],shg);
}
// ---------- cabeza / cara ----------
function cabeza(e,cx,hy,hr,now,modo){
 var u=hr/12.5,tipo=e.tipo;
 var piel=(tipo==='alto'||tipo==='fantasma'||tipo==='nina'||tipo==='sincara'||tipo==='enfermera')?'#e6e2d8'
  :tipo==='payaso'?'#f4efe4':tipo==='sombra'?'#060607':e.piel;
 if(tipo==='humano'){elipse(cx-hr,hy+1*u,3*u,4.4*u,piel);elipse(cx+hr,hy+1*u,3*u,4.4*u,piel)}
 if(tipo==='alto')elipse(cx,hy,hr*.82,hr*1.28,piel);
 else if(tipo==='sombra')elipse(cx,hy,hr*.9,hr*1.18,piel);
 else elipse(cx,hy,hr,hr*1.06,piel);
 // sombra lateral de la cara
 elipse(cx+hr*.55,hy+hr*.2,hr*.5,hr*.8,'rgba(60,40,25,.14)');
 if(tipo==='humano'){
  if(e.peloEstilo===0){ctx.fillStyle=e.pelo;ctx.beginPath();ctx.arc(cx,hy-2.4*u,hr,Math.PI,0);ctx.fill();
   ctx.fillRect(cx-hr,hy-4.4*u,hr*2,3.4*u)}
  else if(e.peloEstilo===1){ctx.fillStyle=e.pelo;ctx.beginPath();ctx.arc(cx,hy-2*u,hr*1.02,Math.PI,0);ctx.fill()}
  else if(e.peloEstilo===3){elipse(cx,hy-hr-2.5*u,4.6*u,4.6*u,e.pelo);
   ctx.fillStyle=e.pelo;ctx.beginPath();ctx.arc(cx,hy-2.4*u,hr,Math.PI,0);ctx.fill()}
  if(e.gorra){ctx.fillStyle='#3a4148';ctx.beginPath();ctx.arc(cx,hy-3.4*u,hr,Math.PI,0);ctx.fill();
   rr(cx-hr-3.4*u,hy-4.6*u,hr*2+6.8*u,3.2*u,1.6*u);ctx.fill()}
  if(e.barba){ctx.fillStyle=e.pelo;ctx.beginPath();ctx.arc(cx,hy+3.4*u,hr*.92,.15,Math.PI-.15);ctx.fill();
   elipse(cx,hy+4.2*u,5.4*u,3.6*u,piel)}
  var parp=((now/1000+e.fase)%3.4)<.12;
  ctx.fillStyle='#14100e';
  if(parp){linea(cx-6*u,hy+1*u,cx-2.8*u,hy+1*u,'#14100e',1.4*u);linea(cx+2.8*u,hy+1*u,cx+6*u,hy+1*u,'#14100e',1.4*u)}
  else{elipse(cx-4.4*u,hy+1*u,1.6*u,1.9*u,'#14100e');elipse(cx+4.4*u,hy+1*u,1.6*u,1.9*u,'#14100e');
   elipse(cx-3.9*u,hy+.4*u,.55*u,.55*u,'#fff');elipse(cx+4.9*u,hy+.4*u,.55*u,.55*u,'#fff')}
  linea(cx-6.4*u,hy-2.6*u,cx-2.6*u,hy-3.1*u,e.pelo,1.5*u);linea(cx+2.6*u,hy-3.1*u,cx+6.4*u,hy-2.6*u,e.pelo,1.5*u);
  linea(cx,hy+2*u,cx-1*u,hy+5.4*u,'rgba(120,80,55,.8)',1.2*u);
  ctx.strokeStyle='#7a5a44';ctx.lineWidth=1.4*u;ctx.beginPath();
  if(e.semilla>50)ctx.arc(cx,hy+5.2*u,3.8*u,.3,Math.PI-.3);else{ctx.moveTo(cx-3*u,hy+8*u);ctx.lineTo(cx+3*u,hy+8*u)}
  ctx.stroke();
  if(e.ancianoLento){linea(cx-7*u,hy-5.4*u,cx+7*u,hy-5.4*u,'rgba(120,90,70,.55)',1.1*u);
   linea(cx-6*u,hy+6.4*u,cx-3.4*u,hy+9*u,'rgba(120,90,70,.5)',1.1*u);
   linea(cx+6*u,hy+6.4*u,cx+3.4*u,hy+9*u,'rgba(120,90,70,.5)',1.1*u)}
  if(e.lentes){ctx.strokeStyle='#22242a';ctx.lineWidth=1.3*u;
   ctx.beginPath();ctx.arc(cx-4.4*u,hy+1*u,3.6*u,0,7);ctx.stroke();
   ctx.beginPath();ctx.arc(cx+4.4*u,hy+1*u,3.6*u,0,7);ctx.stroke();
   linea(cx-.8*u,hy+1*u,cx+.8*u,hy+1*u,'#22242a',1.3*u)}
 }else if(tipo==='payaso'){
  // pelo de colores, nariz roja, sonrisa imposible
  elipse(cx-hr-1*u,hy-4*u,5.6*u,7*u,'#c22330');elipse(cx+hr+1*u,hy-4*u,5.6*u,7*u,'#e07b24');
  elipse(cx,hy-hr-1*u,6.4*u,4.6*u,'#e8b91f');
  poligono([[cx-7.4*u,hy-7*u],[cx-1.6*u,hy-7*u],[cx-4.5*u,hy+3.4*u]],'rgba(40,90,200,.75)');
  poligono([[cx+1.6*u,hy-7*u],[cx+7.4*u,hy-7*u],[cx+4.5*u,hy+3.4*u]],'rgba(40,90,200,.75)');
  elipse(cx-4.5*u,hy-1.6*u,1.9*u,2.6*u,'#0a0a0a');elipse(cx+4.5*u,hy-1.6*u,1.9*u,2.6*u,'#0a0a0a');
  elipse(cx,hy+2.6*u,3.6*u,3.6*u,'#c40f1c');elipse(cx-1.2*u,hy+1.4*u,1.2*u,1.2*u,'rgba(255,255,255,.75)');
  var abreP=.8+.2*Math.sin(now/300+e.fase);
  ctx.strokeStyle='#8f0f1c';ctx.lineWidth=2.2*u;ctx.beginPath();
  ctx.arc(cx,hy+3.4*u,9.2*u,.12,Math.PI-.12);ctx.stroke();
  elipse(cx,hy+8.8*u,6.8*u,3.8*u*abreP,'#2a0508');
  ctx.fillStyle='#e8e0cc';
  for(var dp=-3;dp<=3;dp++)poligono([[cx+dp*1.9*u-.85*u,hy+6.2*u],[cx+dp*1.9*u+.85*u,hy+6.2*u],[cx+dp*1.9*u,hy+8.8*u]],'#e8e0cc');
  linea(cx-8.6*u,hy+2*u,cx-8.2*u,hy+7*u,'rgba(40,90,200,.8)',1.8*u);
 }else if(tipo==='enfermera'){
  elipse(cx-hr-1*u,hy+3*u,4.4*u,9*u,'#17120e');elipse(cx+hr+1*u,hy+3*u,4.4*u,9*u,'#17120e');
  ctx.fillStyle='#17120e';ctx.beginPath();ctx.arc(cx,hy-3*u,hr,Math.PI,0);ctx.fill();
  // cofia blanca con cruz roja
  ctx.fillStyle='#eef0ea';rr(cx-8.6*u,hy-hr-5.6*u,17.2*u,8.6*u,3*u);ctx.fill();
  ctx.strokeStyle='rgba(0,0,0,.3)';ctx.lineWidth=1*u;rr(cx-8.6*u,hy-hr-5.6*u,17.2*u,8.6*u,3*u);ctx.stroke();
  ctx.fillStyle='#c40f1c';ctx.fillRect(cx-1.3*u,hy-hr-4.4*u,2.6*u,6.2*u);
  ctx.fillRect(cx-3.1*u,hy-hr-2.6*u,6.2*u,2.6*u);
  elipse(cx-4.6*u,hy+1*u,2.5*u,3.6*u,'#050505');elipse(cx+4.6*u,hy+1*u,2.5*u,3.6*u,'#050505');
  elipse(cx-4.6*u,hy+.2*u,.7*u,1*u,'#c8ccd4');elipse(cx+4.6*u,hy+.2*u,.7*u,1*u,'#c8ccd4');
  ctx.strokeStyle='#5c1220';ctx.lineWidth=1.7*u;ctx.beginPath();
  ctx.arc(cx,hy+5.4*u,5*u,.2,Math.PI-.2);ctx.stroke();
  for(var pu=-2;pu<=2;pu++)linea(cx+pu*2.2*u,hy+8.6*u-Math.abs(pu)*.7*u,cx+pu*2.2*u,hy+10.4*u-Math.abs(pu)*.7*u,'#2a2a2e',1.1*u);
 }else if(tipo==='sombra'){
  // sin cuerpo: solo dos ojos y una rendija que brilla
  var parpS=((now/1000+e.fase)%3.8)<.1;
  if(!parpS){elipse(cx-4.4*u,hy-.6*u,1.7*u,2.5*u,'#f2f4f8');elipse(cx+4.4*u,hy-.6*u,1.7*u,2.5*u,'#f2f4f8');
   elipse(cx-4.4*u,hy-.6*u,.7*u,1.1*u,'#c40f1c');elipse(cx+4.4*u,hy-.6*u,.7*u,1.1*u,'#c40f1c')}
  linea(cx-3.4*u,hy+7.6*u,cx+3.4*u,hy+7.6*u,'rgba(255,90,90,'+(.55+.35*Math.sin(now/240+e.fase))+')',1.8*u);
 }else if(tipo==='anciano'){
  // viene de espaldas: nuca canosa… y cada tanto gira la cabeza 180°
  var ciclo=((now/2700)+e.fase)%1,girando=ciclo>.76;
  elipse(cx-hr,hy+1*u,2.8*u,4.2*u,piel);elipse(cx+hr,hy+1*u,2.8*u,4.2*u,piel);
  if(!girando){
   elipse(cx,hy-1*u,hr*.96,hr*1.02,'#a8a8a8');
   elipse(cx,hy-hr*.55,hr*.52,hr*.42,piel); // calva
   for(var cn=-3;cn<=3;cn++)linea(cx+cn*3.2*u,hy-hr*.5,cx+cn*3.8*u,hy+hr*.8,'rgba(70,70,74,.55)',1.3*u);
  }else{
   // cara al revés: ojos y boca invertidos, mirándote
   elipse(cx,hy-1*u,hr*.96,hr*1.02,'#c9c2b2');
   elipse(cx-4.4*u,hy+4.6*u,2.1*u,2.9*u,'#050505');elipse(cx+4.4*u,hy+4.6*u,2.1*u,2.9*u,'#050505');
   elipse(cx-4.4*u,hy+5.4*u,.7*u,1*u,'#e8ecf2');elipse(cx+4.4*u,hy+5.4*u,.7*u,1*u,'#e8ecf2');
   ctx.strokeStyle='#4a3428';ctx.lineWidth=1.8*u;ctx.beginPath();
   ctx.arc(cx,hy-1.4*u,4.6*u,Math.PI+.25,-.25);ctx.stroke();
   linea(cx-7*u,hy-7.4*u,cx+7*u,hy-7.4*u,'rgba(90,80,70,.6)',1.4*u);
   linea(cx-6*u,hy+9.4*u,cx+6*u,hy+9.4*u,'rgba(90,80,70,.5)',1.4*u);
  }
 }else if(tipo==='boca'){
  var abre=.75+.25*Math.sin(now/260+e.fase);
  elipse(cx,hy+4.4*u,9.8*u,8.8*u*abre,'#0d0505');elipse(cx,hy+8.6*u*abre,5.4*u,3*u*abre,'#7d1f2a');
  ctx.fillStyle='#e8e0cc';
  for(var d=-3;d<=3;d++){poligono([[cx+d*2.6*u-1.25*u,hy-3.6*u*abre],[cx+d*2.6*u+1.25*u,hy-3.6*u*abre],[cx+d*2.6*u,hy+1.8*u*abre]],'#e8e0cc');
   poligono([[cx+d*2.6*u-1.25*u,hy+12.2*u*abre],[cx+d*2.6*u+1.25*u,hy+12.2*u*abre],[cx+d*2.6*u,hy+7*u*abre]],'#ded2b8')}
  elipse(cx-4.8*u,hy-6.4*u,2*u,2.6*u,'#000');elipse(cx+4.8*u,hy-6.4*u,2*u,2.6*u,'#000');
 }else if(tipo==='espiral'){
  ctx.strokeStyle='#161212';ctx.lineWidth=1.7*u;
  [-4.8,4.8].forEach(function(off){ctx.beginPath();
   for(var a=0;a<12.5;a+=.32){var r=a*.42*u,px=cx+off*u+Math.cos(a+now/230)*r,py=hy-.5*u+Math.sin(a+now/230)*r;
    a===0?ctx.moveTo(px,py):ctx.lineTo(px,py)}ctx.stroke()});
  elipse(cx,hy+7.6*u,3.2*u,4.2*u,'#161212');
 }else if(tipo==='ojos'){
  [[-4.6,-2],[4.6,-2],[-7.4,3],[7.4,3],[0,-7.4],[-3.2,7.4],[3.6,7.4],[0,2.6]].forEach(function(o,oi){
   var pr=((now/1000+oi*.7+e.fase)%4.2)<.14;
   if(pr)linea(cx+(o[0]-2)*u,hy+o[1]*u,cx+(o[0]+2)*u,hy+o[1]*u,'#050505',1.4*u);
   else{elipse(cx+o[0]*u,hy+o[1]*u,2.2*u,3.1*u,'#050505');
    elipse(cx+o[0]*u,hy+o[1]*u,.8*u,1.2*u,'#c8ccd4')}});
 }else if(tipo==='sincara'){
  linea(cx,hy-hr*.85,cx,hy+hr*.85,'rgba(120,110,95,.35)',1.2*u);
  elipse(cx-4.4*u,hy,2.6*u,1.4*u,'rgba(120,110,95,.18)');elipse(cx+4.4*u,hy,2.6*u,1.4*u,'rgba(120,110,95,.18)');
 }else if(tipo==='nina'){
  elipse(cx-hr-2.4*u,hy-3*u,4.8*u,7.5*u,'#14100e');elipse(cx+hr+2.4*u,hy-3*u,4.8*u,7.5*u,'#14100e');
  poligono([[cx,hy-hr-1*u],[cx-6*u,hy-hr-5*u],[cx-5.4*u,hy-hr+2.4*u]],'#a31621');
  poligono([[cx,hy-hr-1*u],[cx+6*u,hy-hr-5*u],[cx+5.4*u,hy-hr+2.4*u]],'#a31621');
  ctx.fillStyle='#14100e';ctx.beginPath();ctx.arc(cx,hy-3*u,hr,Math.PI,0);ctx.fill();
  elipse(cx-4.6*u,hy+1.4*u,2.7*u,3.6*u,'#000');elipse(cx+4.6*u,hy+1.4*u,2.7*u,3.6*u,'#000');
  elipse(cx,hy+7.8*u,2*u,2.8*u,'#3a0d12');
  elipse(cx-8*u,hy+5.4*u,2.8*u,1.8*u,'rgba(200,90,100,.35)');elipse(cx+8*u,hy+5.4*u,2.8*u,1.8*u,'rgba(200,90,100,.35)');
 }else if(tipo==='doble'){
  var mira=modo==='izq'?-1.6:1.6;
  elipse(cx-4.4*u,hy,2*u,2.7*u,'#0a0a0a');elipse(cx+4.4*u,hy,2*u,2.7*u,'#0a0a0a');
  elipse(cx-4.4*u+mira*u,hy,.8*u,1*u,'#d8dce2');elipse(cx+4.4*u+mira*u,hy,.8*u,1*u,'#d8dce2');
  if(modo==='izq')elipse(cx,hy+7.4*u,3*u,4*u,'#160608');
  else{ctx.strokeStyle='#4a3428';ctx.lineWidth=1.5*u;ctx.beginPath();ctx.arc(cx,hy+5*u,4.4*u,.15,Math.PI-.15);ctx.stroke()}
  ctx.fillStyle='#1c1512';ctx.beginPath();ctx.arc(cx,hy-2.6*u,hr*.96,Math.PI,0);ctx.fill();
 }else{ // alto, fantasma, gatas, brazos
  elipse(cx-4.4*u,hy,2.2*u,3.8*u,'#050505');elipse(cx+4.4*u,hy,2.2*u,3.8*u,'#050505');
  elipse(cx,hy+7.4*u,2.7*u,tipo==='gatas'?3.2*u:4.6*u,'#0a0506');
  if(tipo==='gatas'){ctx.fillStyle='#e8e0cc';
   for(var d2=-2;d2<=2;d2++)poligono([[cx+d2*2.2*u-1*u,hy+4.8*u],[cx+d2*2.2*u+1*u,hy+4.8*u],[cx+d2*2.2*u,hy+7.6*u]],'#e8e0cc')}
  if(tipo==='brazos'){linea(cx-7*u,hy+9.6*u,cx+7*u,hy+9.6*u,'rgba(60,40,30,.7)',1.4*u)}
 }
}
// ---------- persona / anomalía ----------
// z es el progreso en la fila; vz es la profundidad visual: detrás del
// primero la fila se comprime (se ven 3-5 en profundidad) y se estira al
// acercarse, como en perspectiva real.
function vz(z){return z<.30?.30-(.30-z)*.38:z}
function posEntidad(e,z){
 var zz=Math.max(0,Math.min(z,1.25)),esc=Math.pow(zz,1.65),alto=lerp(56,470,esc);
 if(e.tipo==='alto')alto*=1.36;if(e.tipo==='gatas')alto*=.5;if(e.tipo==='nina')alto*=.62;
 if(e.tipo==='sombra')alto*=.96;if(e.tipo==='anciano')alto*=.9;
 var sal=e.salida||0;
 return{cx:W/2+e.x*(1-zz*.55)+(sal?e.ladoSalida*sal*sal*305:0),
  suelo:lerp(300,636,esc)+sal*48,alto:alto*(1+sal*.22),esc:esc};
}
function persona(e,z,now){
 var zv=vz(z),p=posEntidad(e,zv),cx=p.cx,suelo=p.suelo,alto=p.alto,u=alto/100;
 var vel=e.ancianoLento?370:e.tipo==='gatas'?92:e.tipo==='alto'?300:e.tipo==='nina'?520
  :e.tipo==='payaso'?150:e.tipo==='sombra'?430:e.tipo==='anciano'?340:e.tipo==='enfermera'?215:190;
 var swing=Math.sin(now/vel+e.fase);
 var bob=e.tipo==='nina'||e.tipo==='payaso'?Math.abs(Math.sin(now/vel+e.fase))*alto*.007
  :e.tipo==='fantasma'||e.tipo==='sombra'?Math.sin(now/420+e.fase)*alto*.03
  :e.ancianoLento||e.tipo==='anciano'?Math.abs(Math.cos(now/vel+e.fase))*alto*.008
  :Math.abs(Math.cos(now/vel+e.fase))*alto*.018;
 if((e.tipo==='sincara'||e.tipo==='espiral'||e.tipo==='doble'||e.tipo==='sombra')&&pseudo(Math.floor(now/150)+e.semilla)>.88)
  cx+=(pseudo(Math.floor(now/150)+e.semilla*3)-.5)*22*u;
 cx+=Math.sin(now/vel+e.fase)*1.7*u; // balanceo del torso al caminar
 var y=suelo-bob;
 ctx.save();
 // lejos: menos contraste y velo azulado (profundidad de campo); al entrar, se corre y se desvanece
 var alfaBase=e.salida?Math.max(0,1-e.salida*.92):Math.min(1,.68+zv*.55);
 ctx.globalAlpha=alfaBase;
 if(zv<.34)elipse(cx,y-alto*.5,27*u,alto*.54,'rgba(125,155,195,'+(.10*(1-zv*2.2))+')');
 if(e.tipo==='fantasma'){ctx.globalAlpha=alfaBase*(.55+.28*Math.sin(now/300+e.fase));
  elipse(cx+Math.sin(now/500)*14*u,y-58*u,20*u,44*u,'rgba(205,215,228,.16)')}
 if(e.tipo==='sombra')ctx.globalAlpha=alfaBase*(.78+.20*Math.sin(now/210+e.fase));
 if(e.vip){var vg2=ctx.createRadialGradient(cx,y-56*u,4,cx,y-56*u,58*u);
  vg2.addColorStop(0,'rgba(255,220,110,'+(.34*flick)+')');vg2.addColorStop(1,'rgba(255,210,90,0)');
  ctx.fillStyle=vg2;ctx.beginPath();ctx.arc(cx,y-56*u,58*u,0,7);ctx.fill();
  for(var vs=0;vs<6;vs++){var va=now/620+vs*1.047;
   elipse(cx+Math.cos(va)*27*u,y-56*u+Math.sin(va)*40*u,1.9*u,1.9*u,'rgba(255,236,160,'+(.85*flick)+')')}}
 // sombra dinámica: se alarga hacia la cámara, se desplaza según la posición
 // en el pasillo y tiembla cuando la luz parpadea
 var sombraLargo=alto*(.30+.24*flick)*(e.tipo==='gatas'?.72:1);
 var sombraX=cx+(cx-VX)*.22+Math.sin(now/800+e.fase)*4.5*u*(1.2-flick);
 for(var si=3;si>=1;si--)
  elipse(lerp(cx,sombraX,si/3),suelo+4*u+sombraLargo*.17*si,
   (19+si*7.5)*u*(e.tipo==='gatas'?1.55:1),(4.2+si*2.3)*u,
   'rgba(0,0,0,'+(.10+.15*flick)+')');
 elipse(cx+6*u,suelo+3*u,24*u*(e.tipo==='gatas'?1.5:1),5.5*u,'rgba(0,0,0,.56)');
 // reflejo en el suelo pulido: silueta espejada que ondula
 var rg=ctx.createLinearGradient(0,suelo,0,suelo+52*u);
 rg.addColorStop(0,'rgba(255,205,150,'+(.16*flick)+')');rg.addColorStop(1,'rgba(255,205,150,0)');
 ctx.fillStyle=rg;ctx.beginPath();ctx.ellipse(cx,suelo+24*u,17*u,26*u,0,0,7);ctx.fill();
 ctx.save();ctx.globalAlpha*= .15*flick;
 var ond=Math.sin(now/520+e.fase)*2.2*u;
 elipse(cx+ond,suelo+alto*.17,15.5*u,alto*.16,e.tipo==='fantasma'?'#c9ced6':e.ropa);
 elipse(cx+ond,suelo+alto*.045,9.5*u,alto*.055,(e.tipo==='alto'||e.tipo==='nina'||e.tipo==='sincara')?'#e6e2d8':e.piel);
 ctx.restore();
 var piel=(e.tipo==='alto'||e.tipo==='fantasma'||e.tipo==='nina'||e.tipo==='sincara'||e.tipo==='enfermera')?'#e6e2d8'
  :e.tipo==='payaso'?'#f4efe4':e.tipo==='sombra'?'#0a0a0c':e.piel;
 var ropa=e.tipo==='fantasma'?'#c9ced6':e.tipo==='nina'?'#d8d2c4'
  :e.tipo==='payaso'?'#7d2430':e.tipo==='enfermera'?'#e8eae4':e.tipo==='sombra'?'#070708'
  :e.tipo==='anciano'?'#4d4438':e.vip?'#8a6d1f':e.ropa;
 var oscuro=e.tipo==='fantasma'?'#aab1bc':e.tipo==='sombra'?'#050506'
  :e.tipo==='payaso'?'#24407d':e.tipo==='enfermera'?'#c9cdc4':'#2c2a28';
 if(e.tipo==='gatas'){
  var sc=Math.sin(now/92+e.fase),sc2=Math.sin(now/92+e.fase+Math.PI);
  miembro(cx-20*u,y-20*u,cx-31*u+sc*9*u,y-1*u,-8,u,'#171412',8);
  miembro(cx+20*u,y-20*u,cx+31*u+sc2*9*u,y-1*u,8,u,'#171412',8);
  miembro(cx-13*u,y-26*u,cx-22*u+sc2*10*u,y-1*u,-9,u,ropa,7.5);
  miembro(cx+13*u,y-26*u,cx+22*u+sc*10*u,y-1*u,9,u,ropa,7.5);
  elipse(cx-22*u+sc2*10*u,y-1*u,5*u,2.4*u,piel);elipse(cx+22*u+sc*10*u,y-1*u,5*u,2.4*u,piel);
  elipse(cx,y-27*u,31*u,15.5*u,ropa);
  for(var vb=-2;vb<=2;vb++)elipse(cx+vb*11*u,y-41*u+Math.abs(vb)*2.4*u,3.4*u,4.6*u,'rgba(0,0,0,.35)');
  ctx.save();ctx.translate(cx,y-40*u);ctx.rotate(Math.sin(now/700+e.fase)*.22);
  for(var hl=-3;hl<=3;hl++)linea(hl*3.4*u,-8*u,hl*4.6*u,13*u+Math.abs(hl)*2*u,'#100c0a',2.6*u);
  cabeza(e,0,0,12.5*u,now);ctx.restore();
  ctx.restore();return;
 }
 var torsoTop=e.tipo==='alto'?y-76*u:y-84*u,torsoBot=y-42*u;
 var anchoT=e.tipo==='alto'?11.5:16.5;
 // pelo largo detrás
 if(e.tipo==='humano'&&e.peloEstilo===1){
  rr(cx-15*u,y-108*u,30*u,52*u,13*u);ctx.fillStyle=e.pelo;ctx.fill()}
 // piernas con rodilla + zapatos (fantasma flota sin piernas)
 if(e.tipo!=='fantasma'&&e.tipo!=='sombra'){
  var liftI=Math.max(0,swing)*6.5*u,liftD=Math.max(0,-swing)*6.5*u;
  var ampPaso=(e.ancianoLento||e.tipo==='anciano')?5.5:11.5;
  var pieIx=cx-7.5*u+swing*ampPaso*u,pieDx=cx+7.5*u-swing*ampPaso*u;
  miembro(cx-7*u,torsoBot+2*u,pieIx,y-2*u-liftI,4.5,u,oscuro,8.6);
  miembro(cx+7*u,torsoBot+2*u,pieDx,y-2*u-liftD,-4.5,u,oscuro,8.6);
  elipse(pieIx+1.5*u,y-1.6*u-liftI,5.6*u,2.7*u,'#17151a');
  elipse(pieDx+1.5*u,y-1.6*u-liftD,5.6*u,2.7*u,'#17151a');
 }
 // torso / vestido / túnica
 if(e.tipo==='anciano'||e.ancianoLento)elipse(cx+9*u,torsoTop+9*u,13*u,11*u,ropa); // joroba
 if(e.tipo==='fantasma'||e.tipo==='sombra'){
  ctx.beginPath();ctx.moveTo(cx-15*u,torsoTop);ctx.lineTo(cx+15*u,torsoTop);ctx.lineTo(cx+19*u,y-16*u);
  for(var ond=4;ond>=-4;ond--)ctx.lineTo(cx+ond*4.6*u,y-10*u+Math.abs(Math.sin(now/300+ond))*8*u);
  ctx.lineTo(cx-19*u,y-16*u);ctx.closePath();ctx.fillStyle=ropa;ctx.fill();
 }else if(e.tipo==='nina'||(e.tipo==='humano'&&e.vestido)){
  poligono([[cx-13*u,torsoTop],[cx+13*u,torsoTop],[cx+21*u,torsoBot+8*u],[cx-21*u,torsoBot+8*u]],ropa);
  linea(cx-21*u,torsoBot+8*u,cx+21*u,torsoBot+8*u,'rgba(0,0,0,.3)',2.4*u);
  if(e.tipo==='nina'){elipse(cx,torsoTop+13*u,4.4*u,4.4*u,'#a31621');
   poligono([[cx,torsoTop+13*u],[cx-8*u,torsoTop+8*u],[cx-7.4*u,torsoTop+18*u]],'#a31621');
   poligono([[cx,torsoTop+13*u],[cx+8*u,torsoTop+8*u],[cx+7.4*u,torsoTop+18*u]],'#a31621')}
 }else{
  poligono([[cx-anchoT*u,torsoBot],[cx-(anchoT-3)*u,torsoTop],[cx+(anchoT-3)*u,torsoTop],[cx+anchoT*u,torsoBot]],ropa);
  ctx.fillStyle='rgba(0,0,0,.26)';ctx.fillRect(cx-1.3*u,torsoTop,2.6*u,torsoBot-torsoTop);
  for(var ry=0;ry<3;ry++)linea(cx-(anchoT-2)*u,torsoTop+(12+ry*11)*u,cx+(anchoT-2)*u,torsoTop+(12+ry*11)*u,'rgba(255,255,255,.07)',3.4*u);
  elipse(cx-7*u,torsoTop+16*u,4.6*u,5.4*u,'rgba(0,0,0,.18)');
  if(e.tipo==='humano'&&e.corbata){poligono([[cx-3*u,torsoTop+2*u],[cx+3*u,torsoTop+2*u],[cx+2*u,torsoTop+24*u],[cx,torsoTop+29*u],[cx-2*u,torsoTop+24*u]],'#7d2430')}
  if(e.tipo==='humano'&&e.mochila){linea(cx-10*u,torsoTop+3*u,cx-12*u,torsoBot-4*u,'rgba(15,13,12,.75)',4.4*u);
   linea(cx+10*u,torsoTop+3*u,cx+12*u,torsoBot-4*u,'rgba(15,13,12,.75)',4.4*u)}
  if(e.tipo==='payaso'){ctx.fillStyle='#24407d';
   poligono([[cx,torsoBot],[cx,torsoTop],[cx+(anchoT-3)*u,torsoTop],[cx+anchoT*u,torsoBot]],'#24407d');
   elipse(cx-6*u,torsoTop+13*u,3.2*u,3.2*u,'#e8b91f');elipse(cx+6*u,torsoTop+24*u,3.2*u,3.2*u,'#e8b91f');
   elipse(cx-6*u,torsoTop+35*u,3.2*u,3.2*u,'#37b24d');
   poligono([[cx,torsoTop+4*u],[cx-9*u,torsoTop],[cx-8*u,torsoTop+9*u]],'#e8b91f');
   poligono([[cx,torsoTop+4*u],[cx+9*u,torsoTop],[cx+8*u,torsoTop+9*u]],'#e8b91f')}
  if(e.tipo==='enfermera'){ctx.fillStyle='#c40f1c';
   ctx.fillRect(cx-2*u,torsoTop+12*u,4*u,13*u);ctx.fillRect(cx-6.5*u,torsoTop+16.5*u,13*u,4*u);
   linea(cx-anchoT*u,torsoBot-6*u,cx+anchoT*u,torsoBot-6*u,'rgba(120,30,40,.55)',2.6*u)}
  if(e.vip){linea(cx-(anchoT-3)*u,torsoTop+3*u,cx+(anchoT-3)*u,torsoTop+3*u,'#ffe27a',2.6*u);
   elipse(cx,torsoTop+17*u,4.6*u,4.6*u,'#ffe27a');elipse(cx,torsoTop+17*u,2.6*u,2.6*u,'#c9971c')}
  if(e.tipo==='ojos'){[[-8,-66],[8,-62],[0,-52],[-6,-46],[7,-74]].forEach(function(o){
   elipse(cx+o[0]*u,y+o[1]*u,2.5*u,3.5*u,'#050505');elipse(cx+o[0]*u,y+o[1]*u,.9*u,1.4*u,'#c8ccd4')})}
 }
 // brazos con codo
 var hombroY=torsoTop+5*u,manoY,manoIx,manoDx;
 if(e.tipo==='brazos'||e.tipo==='sombra'){manoY=y-5*u;manoIx=cx-24*u+swing*3*u;manoDx=cx+24*u-swing*3*u}
 else if(e.tipo==='enfermera'){manoY=y-58*u;manoIx=cx-21*u;manoDx=cx+25*u}
 else if(e.tipo==='payaso'){manoY=y-66*u+Math.sin(now/300+e.fase)*4*u;manoIx=cx-26*u;manoDx=cx+26*u}
 else if(e.tipo==='anciano'||e.ancianoLento){manoY=y-52*u;manoIx=cx-20*u;manoDx=cx+22*u}
 else if(e.tipo==='humano'&&e.caja){manoY=y-56*u;manoIx=cx-16*u;manoDx=cx+16*u}
 else if(e.tipo==='fantasma'){manoY=y-52*u+Math.sin(now/420+e.fase)*4*u;manoIx=cx-25*u;manoDx=cx+25*u}
 else{var largoB=e.tipo==='alto'?50:37;manoY=hombroY+largoB*u;manoIx=cx-21*u;manoDx=cx+21*u}
 var balI=(e.tipo==='humano'&&e.caja)||e.tipo==='enfermera'||e.tipo==='payaso'?0:swing*4.5*u;
 var balD=(e.tipo==='humano'&&e.caja)||e.tipo==='enfermera'||e.tipo==='payaso'||e.tipo==='anciano'||e.ancianoLento?0:-swing*4.5*u;
 if(!(e.tipo==='humano'&&e.caja)){manoIx-=swing*5.2*u;manoDx+=swing*5.2*u}
 miembro(cx-(anchoT-2)*u,hombroY,manoIx,manoY+balI,-6,u,ropa,7.6);
 miembro(cx+(anchoT-2)*u,hombroY,manoDx,manoY+balD,6,u,ropa,7.6);
 elipse(manoIx,manoY+balI,4*u,4.6*u,piel);elipse(manoDx,manoY+balD,4*u,4.6*u,piel);
 if(e.tipo==='brazos'){for(var fd=-2;fd<=2;fd++){
  linea(manoIx+fd*2*u,manoY+balI,manoIx+fd*3.1*u,manoY+balI+8.5*u,piel,1.9*u);
  linea(manoDx+fd*2*u,manoY+balD,manoDx+fd*3.1*u,manoY+balD+8.5*u,piel,1.9*u)}
  linea(manoIx-7*u,suelo+2*u,manoIx+8*u,suelo+2*u,'rgba(255,220,170,.25)',1.4*u);
  linea(manoDx-8*u,suelo+2*u,manoDx+7*u,suelo+2*u,'rgba(255,220,170,.25)',1.4*u)}
 if(e.tipo==='payaso'){var glx=manoIx-6*u+Math.sin(now/800+e.fase)*5*u,gly=y-132*u+Math.sin(now/640+e.fase)*4*u;
  ctx.strokeStyle='rgba(230,230,235,.65)';ctx.lineWidth=1.2*u;ctx.beginPath();
  ctx.moveTo(manoIx,manoY+balI);ctx.quadraticCurveTo(manoIx-9*u,(manoY+gly)/2,glx,gly+17*u);ctx.stroke();
  elipse(glx,gly,14.5*u,17.5*u,'rgba(180,16,32,.92)');
  elipse(glx-5*u,gly-6*u,4.4*u,6.4*u,'rgba(255,255,255,.45)');
  poligono([[glx-3*u,gly+16*u],[glx+3*u,gly+16*u],[glx,gly+20*u]],'#8f0f1c')}
 if(e.tipo==='enfermera'){var jx=manoDx+3*u,jy=manoY+balD-4*u;
  linea(jx,jy,jx+13*u,jy-15*u,'rgba(215,225,235,.9)',2.6*u);
  linea(jx+13*u,jy-15*u,jx+19*u,jy-21*u,'rgba(230,238,248,.95)',1.3*u);
  ctx.fillStyle='rgba(160,20,35,.85)';ctx.fillRect(jx+2*u,jy-9*u,7*u,4.4*u);
  linea(jx-3*u,jy+3*u,jx+1*u,jy-1*u,'#9aa2ac',2.4*u)}
 if(e.tipo==='anciano'||e.ancianoLento){
  linea(manoDx,manoY+balD-3*u,manoDx+7*u,suelo-1*u,'#5d4630',3.4*u);
  ctx.strokeStyle='#5d4630';ctx.lineWidth=3*u;ctx.beginPath();
  ctx.arc(manoDx-2.6*u,manoY+balD-3*u,4.6*u,Math.PI*.1,Math.PI*1.15);ctx.stroke();
  elipse(manoDx+7*u,suelo-1*u,3*u,1.8*u,'#2c2016')}
 if(e.tipo==='humano'&&e.caja){ctx.fillStyle='#9a7a55';ctx.fillRect(cx-15.5*u,y-68*u,31*u,23*u);
  ctx.strokeStyle='#6e5636';ctx.lineWidth=1.7*u;ctx.strokeRect(cx-15.5*u,y-68*u,31*u,23*u);
  linea(cx-15.5*u,y-56.5*u,cx+15.5*u,y-56.5*u,'#6e5636',1.7*u);linea(cx,y-68*u,cx,y-45*u,'rgba(110,86,54,.6)',1.4*u)}
 if(e.tipo==='humano'&&e.maletin){ctx.fillStyle='#4a3421';rr(manoDx-11*u,manoY+balD+3*u,22*u,16*u,2.4*u);ctx.fill();
  ctx.strokeStyle='#2c1e12';ctx.lineWidth=1.8*u;ctx.stroke();
  linea(manoDx-5*u,manoY+balD+3*u,manoDx-5*u,manoY+balD-2*u,'#2c1e12',2*u);
  linea(manoDx+5*u,manoY+balD+3*u,manoDx+5*u,manoY+balD-2*u,'#2c1e12',2*u);
  elipse(manoDx,manoY+balD+11*u,2.6*u,1.8*u,'#c9a86a')}
 if(e.tipo==='nina'){var tx2=manoDx+3*u,ty2=manoY+balD+9*u; // osito
  elipse(tx2-5*u,ty2-9*u,3*u,3*u,'#5a4632');elipse(tx2+5*u,ty2-9*u,3*u,3*u,'#5a4632');
  elipse(tx2,ty2-6*u,6*u,5.6*u,'#6b543c');elipse(tx2,ty2+4*u,6.6*u,7.6*u,'#6b543c');
  elipse(tx2-2.2*u,ty2-7*u,1*u,1.2*u,'#000');elipse(tx2+2.2*u,ty2-7*u,1*u,1.2*u,'#000');
  elipse(tx2,ty2-4*u,2.2*u,1.7*u,'#c9b18c')}
 // cuello y cabeza(s)
 if(e.tipo==='doble'){
  linea(cx-5*u,torsoTop,cx-13*u,y-92*u,piel,7*u);linea(cx+5*u,torsoTop,cx+13*u,y-86*u,piel,7*u);
  ctx.save();ctx.translate(cx-14*u,y-99*u+Math.sin(now/380+e.fase)*2.4*u);ctx.rotate(-.14);
  cabeza(e,0,0,11.4*u,now,'izq');ctx.restore();
  ctx.save();ctx.translate(cx+14*u,y-93*u+Math.cos(now/340+e.fase)*2.4*u);ctx.rotate(.17);
  cabeza(e,0,0,11.4*u,now,'der');ctx.restore();
 }else{
  var hy=e.tipo==='alto'?y-103*u:(e.tipo==='anciano'||e.ancianoLento)?y-89*u:y-96*u;
  var hr=e.tipo==='nina'?15*u:e.tipo==='alto'?11*u:12.5*u;
  if(e.tipo==='anciano'||e.ancianoLento)cx+=5*u; // encorvado hacia adelante
  ctx.fillStyle=piel;ctx.fillRect(cx-4*u,hy+hr*.55,8*u,torsoTop-(hy+hr*.55)+3*u);
  ctx.fillStyle='rgba(60,40,25,.25)';ctx.fillRect(cx-4*u,hy+hr*.55,8*u,3.4*u);
  if(e.tipo==='sincara'||e.tipo==='nina'||e.tipo==='payaso'||e.tipo==='anciano'){
   ctx.save();ctx.translate(cx,hy);
   ctx.rotate(e.tipo==='nina'?.2+Math.sin(now/900+e.fase)*.05
    :e.tipo==='payaso'?Math.sin(now/520+e.fase)*.24
    :e.tipo==='anciano'?.16
    :(pseudo(Math.floor(now/420)+e.semilla)-.5)*.55);
   cabeza(e,0,0,hr,now);ctx.restore();
  }else cabeza(e,cx,hy,hr,now);
  if(e.vip){var cy2=hy-hr-7*u+Math.sin(now/500+e.fase)*1.6*u;
   poligono([[cx-10*u,cy2+6*u],[cx-10*u,cy2-4*u],[cx-5*u,cy2+1*u],[cx,cy2-7*u],
    [cx+5*u,cy2+1*u],[cx+10*u,cy2-4*u],[cx+10*u,cy2+6*u]],'#f2c93c');
   elipse(cx,cy2+2.6*u,2.2*u,2.2*u,'#c40f1c');
   elipse(cx-6.4*u,cy2+2.6*u,1.6*u,1.6*u,'#2456c8');elipse(cx+6.4*u,cy2+2.6*u,1.6*u,1.6*u,'#37b24d')}
 }
 // luz de borde cálida
 ctx.strokeStyle='rgba(255,205,150,'+(.20*flick)+')';ctx.lineWidth=Math.max(1,1.6*u);
 ctx.beginPath();ctx.moveTo(cx-anchoT*u,torsoBot);ctx.lineTo(cx-(anchoT-3)*u,torsoTop);ctx.stroke();
 ctx.restore();
}
// ---------- puertas metálicas ----------
function caraEnVentana(x,y,w,h,now){
 ctx.save();rr(x,y,w,h,9);ctx.clip();
 ctx.fillStyle='rgba(5,6,9,.88)';ctx.fillRect(x,y,w,h);
 var cx=x+w/2,cy=y+h*.44,temblor=Math.sin(now/47)*1.6;
 cabeza(ent,cx+temblor,cy,Math.min(w*.42,52),now);
 // manos pegadas al vidrio
 [x+13,x+w-13].forEach(function(hx){
  elipse(hx,y+h*.72,10,13,'rgba(222,214,198,.92)');
  for(var f2=-2;f2<=2;f2++)linea(hx+f2*4.4,y+h*.72-9,hx+f2*5.6,y+h*.72-24-Math.abs(f2)*-2,'rgba(222,214,198,.92)',3.6)});
 // grietas del vidrio
 ctx.strokeStyle='rgba(220,230,240,.5)';ctx.lineWidth=1.2;
 for(var cr=0;cr<7;cr++){var ang=cr*0.9+.4;ctx.beginPath();ctx.moveTo(cx,cy);
  ctx.lineTo(cx+Math.cos(ang)*w*.62,cy+Math.sin(ang)*h*.55);ctx.stroke()}
 ctx.restore();
}
function puertas(now){
 var ancho=W/2*(1-puerta*.94);
 [0,1].forEach(function(lado){
  var x=lado===0?0:W-ancho;
  var g=ctx.createLinearGradient(x,0,x+ancho,0);
  g.addColorStop(0,'#17181c');g.addColorStop(.32,'#53565e');g.addColorStop(.58,'#2e3036');g.addColorStop(.85,'#45484f');g.addColorStop(1,'#101114');
  ctx.fillStyle=g;ctx.fillRect(x,0,ancho,H);
  // metal cepillado + rayones
  for(var i=0;i<ancho;i+=6){ctx.fillStyle='rgba(255,255,255,'+(.02+pseudo(i+lado*99)*.05)+')';ctx.fillRect(x+i,0,1.6,H)}
  for(var sc2=0;sc2<6;sc2++){var sx=x+pseudo(sc2*13+lado*7)*Math.max(10,ancho-14),sy=pseudo(sc2*29+lado)*H;
   linea(sx,sy,sx+10+pseudo(sc2)*22,sy+26+pseudo(sc2*3)*40,'rgba(210,215,225,.13)',1.1)}
  // bandas horizontales, zócalo y óxido
  [118,468].forEach(function(by){ctx.fillStyle='rgba(0,0,0,.4)';ctx.fillRect(x,by,ancho,3);
   ctx.fillStyle='rgba(255,255,255,.10)';ctx.fillRect(x,by+3,ancho,1.6)});
  var og=ctx.createLinearGradient(0,H-120,0,H);og.addColorStop(0,'rgba(140,80,40,0)');og.addColorStop(1,'rgba(140,80,40,.34)');
  ctx.fillStyle=og;ctx.fillRect(x,H-120,ancho,120);
  for(var ox=0;ox<8;ox++){var oxx=x+pseudo(ox*41+lado*17)*Math.max(12,ancho-8);
   ctx.fillStyle='rgba(150,84,42,.28)';ctx.fillRect(oxx,H-70-pseudo(ox*7+lado)*110,3,58+pseudo(ox*11)*90)}
  ctx.fillStyle='rgba(12,12,15,.55)';ctx.fillRect(x,H-44,ancho,44);
  ctx.fillStyle='rgba(255,255,255,.09)';ctx.fillRect(x,H-44,ancho,2);
  // remaches
  for(var rv=0;rv<8;rv++){var ry2=34+rv*76;
   elipse(x+9,ry2,2.6,2.6,'#7c8089');elipse(x+ancho-9,ry2,2.6,2.6,'#7c8089');
   elipse(x+8.2,ry2-.8,1,1,'#c9ccd4');elipse(x+ancho-9.8,ry2-.8,1,1,'#c9ccd4')}
  // ventanilla animada
  if(ancho>66){var vw=Math.min(112,ancho-50),vx2=lado===0?ancho-vw-23:x+23,vy2=56,vh=302;
   ctx.fillStyle='#0a0b0e';rr(vx2-5,vy2-5,vw+10,vh+10,12);ctx.fill();
   var wg=ctx.createLinearGradient(0,vy2,0,vy2+vh);
   wg.addColorStop(0,'#1c2027');wg.addColorStop(.45,'#0d0f13');wg.addColorStop(1,'#191512');
   ctx.fillStyle=wg;rr(vx2,vy2,vw,vh,9);ctx.fill();
   ctx.save();rr(vx2,vy2,vw,vh,9);ctx.clip();
   if(estado==='bajando'){ // luces de pisos pasando
    for(var pf=0;pf<5;pf++){var py=vy2+((now/2.6+pf*86)%(vh+90))-45;
     ctx.fillStyle='rgba(255,196,120,'+(.34*flick)+')';ctx.fillRect(vx2,py,vw,15);
     ctx.fillStyle='rgba(255,230,190,'+(.5*flick)+')';ctx.fillRect(vx2,py+5,vw,3)}}
   else{ctx.fillStyle='rgba(255,205,140,'+(.07*flick)+')';ctx.fillRect(vx2,vy2,vw,64);
    ctx.fillStyle='rgba(255,170,90,'+(.08*flick)+')';ctx.fillRect(vx2,vy2+vh-70,vw,70)}
   // brillo diagonal que se mueve
   var shx=vx2+((now/16)%(vw+190))-95;
   poligono([[shx,vy2+vh],[shx+42,vy2+vh],[shx+118,vy2],[shx+76,vy2]],'rgba(255,255,255,.10)');
   poligono([[shx+52,vy2+vh],[shx+64,vy2+vh],[shx+140,vy2],[shx+128,vy2]],'rgba(255,255,255,.06)');
   // condensación / huellas
   for(var hd=0;hd<16;hd++)elipse(vx2+pseudo(hd*19+lado)*vw,vy2+pseudo(hd*23+lado*3)*vh,2.4,3.6,'rgba(200,215,230,.10)');
   ctx.restore();
   if(lado===1&&ent&&ent.anom&&now<caraHasta)caraEnVentana(vx2,vy2,vw,vh,now);
   ctx.strokeStyle='#767b85';ctx.lineWidth=3.4;rr(vx2,vy2,vw,vh,9);ctx.stroke();
   ctx.strokeStyle='#22242a';ctx.lineWidth=1.6;rr(vx2+4.5,vy2+4.5,vw-9,vh-9,7);ctx.stroke();}
  // sello central de goma
  ctx.fillStyle='rgba(0,0,0,.72)';ctx.fillRect(lado===0?ancho-3.4:x,0,3.4,H);
  ctx.fillStyle='rgba(255,220,170,'+(puerta<.04?.20*flick:.05)+')';
  ctx.fillRect(lado===0?ancho-1.2:x,0,1.2,H);
 });
 // oclusión ambiental en los bordes de la abertura
 if(puerta>.02){
  var abertura=W/2*(1-puerta*.94);
  var aoDI=ctx.createLinearGradient(abertura,0,abertura+48,0);
  aoDI.addColorStop(0,'rgba(0,0,0,.52)');aoDI.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=aoDI;ctx.fillRect(abertura,36,48,H-36);
  var aoDD=ctx.createLinearGradient(W-abertura,0,W-abertura-48,0);
  aoDD.addColorStop(0,'rgba(0,0,0,.52)');aoDD.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=aoDD;ctx.fillRect(W-abertura-48,36,48,H-36);
  var aoDS=ctx.createLinearGradient(0,36,0,92);
  aoDS.addColorStop(0,'rgba(0,0,0,.5)');aoDS.addColorStop(1,'rgba(0,0,0,0)');
  ctx.fillStyle=aoDS;ctx.fillRect(abertura,36,W-abertura*2,56);
 }
 // marco interior + indicador superior
 ctx.fillStyle='#101014';ctx.fillRect(0,0,W,36);ctx.fillRect(0,0,13,H);ctx.fillRect(W-13,0,13,H);
 var fg=ctx.createLinearGradient(0,0,0,36);fg.addColorStop(0,'#2c2d33');fg.addColorStop(1,'#101014');
 ctx.fillStyle=fg;ctx.fillRect(0,0,W,36);
 ctx.fillStyle='#050505';rr(W/2-52,5,104,26,6);ctx.fill();
 ctx.strokeStyle='#3c3e46';ctx.lineWidth=1.6;rr(W/2-52,5,104,26,6);ctx.stroke();
 var flechaOn=estado==='bajando'?(Math.floor(now/260)%2===0):true;
 ctx.fillStyle=flechaOn?'#ff9a2e':'#6b3d10';ctx.font='bold 17px Verdana';ctx.textAlign='center';
 ctx.fillText('▼ '+piso,W/2,24);
 elipse(W/2-76,18,4.5,4.5,estado==='viene'?'#ffb347':'#4a3a22');
 elipse(W/2+76,18,4.5,4.5,estado==='bajando'?'#ff9a2e':'#4a3a22');
 ctx.strokeStyle='rgba(170,158,135,.28)';ctx.lineWidth=2;ctx.strokeRect(13,36,W-26,H-49);
}
function polvo(now,dt){
 particulas.forEach(function(pt){
  pt.x+=pt.vx*dt/1000+Math.sin(now/900+pt.f)*.14;pt.y+=pt.vy*dt/1000;
  if(pt.y<-4){pt.y=H+4;pt.x=rnd(0,W)}if(pt.x<-4)pt.x=W+4;if(pt.x>W+4)pt.x=-4;
  var a=(.10+.22*Math.abs(Math.sin(now/700+pt.f)))*flick;
  elipse(pt.x,pt.y,pt.r,pt.r,'rgba('+zonaDe(piso).particula+','+a+')')});
}
function nieblaCapa(now,dt,frente){
 if(!nieblaSprite)return;
 nieblas.forEach(function(nb,i){
  if(dt){nb.x+=nb.vx*dt/1000;
   if(nb.x-nb.w>W)nb.x=-nb.w;if(nb.x+nb.w<0)nb.x=W}
  if((i%3===0)!==frente)return;
  var a=(frente?.045:.095)*flick*(.7+.3*Math.sin(now/1600+nb.f));
  if(apagonActivo)a*=.22;
  ctx.globalAlpha=Math.max(0,a);
  ctx.drawImage(nieblaSprite,nb.x,nb.y+Math.sin(now/2100+nb.f)*6,nb.w,nb.w*.32);
 });
 ctx.globalAlpha=1;
}
function polvoFrenteCapa(now,dt){
 polvoFrente.forEach(function(pt){
  pt.x+=pt.vx*dt/1000+Math.sin(now/1100+pt.f)*.25;pt.y+=pt.vy*dt/1000;
  if(pt.y<-30){pt.y=H+30;pt.x=rnd(0,W)}if(pt.y>H+30)pt.y=-30;
  if(pt.x<-30)pt.x=W+30;if(pt.x>W+30)pt.x=-30;
  var a=(.035+.05*Math.abs(Math.sin(now/900+pt.f)))*flick;
  if(apagonActivo)a*=.2;
  if(nieblaSprite){ctx.globalAlpha=a;
   ctx.drawImage(nieblaSprite,pt.x-pt.r,pt.y-pt.r*.5,pt.r*2,pt.r)}
  else elipse(pt.x,pt.y,pt.r,pt.r*.6,'rgba(255,232,195,'+a+')');
 });
 ctx.globalAlpha=1;
}
function dibujarCorredor(now){
 if(!corredorT0)return;var pr=(now-corredorT0)/1250;
 if(pr<0||pr>1)return;
 var dir=corredorLado,x=lerp(dir<0?W-120:120,dir<0?120:W-120,pr),y=322;
 var sw=Math.sin(now/58)*13;
 ctx.save();ctx.globalAlpha=.5*Math.sin(Math.PI*Math.min(1,pr));
 elipse(x,y+3,26,5,'rgba(0,0,0,.6)');
 for(var bl=1;bl<=3;bl++)elipse(x-dir*bl*17,y-34,11,25,'rgba(10,10,14,'+(.16-bl*.04)+')');
 miembro(x,y-38,x+sw,y-2,5,1,'#101014',7);miembro(x,y-38,x-sw,y-2,-5,1,'#101014',7);
 poligono([[x-11,y-38],[x-8,y-66],[x+8,y-66],[x+11,y-38]],'#14141a');
 miembro(x-7,y-62,x+dir*17-sw*.5,y-44,-4,1,'#14141a',6);
 miembro(x+7,y-62,x+dir*17+sw*.5,y-44,4,1,'#14141a',6);
 elipse(x+dir*3,y-74,9.5,10.5,'#1a1a20');
 elipse(x+dir*7,y-76,1.7,2.3,'#e8ecf2');
 ctx.restore();
}
function dibujar(now,dt){
 ctx.save();
 // cámara viva: respiración lenta, deriva mínima y temblor si hay anomalía cerca
 var anomFrenteD=(estado==='viene'&&cola.length&&cola[0].anom)?cola[0].z:0;
 var temblor=anomFrenteD>.6?.55:anomFrenteD>.35?.28:.1;
 ctx.translate(W/2,H/2);
 var escCam=1.02+Math.sin(now/2400)*.0045;
 ctx.scale(escCam,escCam);ctx.translate(-W/2,-H/2);
 ctx.translate(Math.sin(now/2700)*1.7+rnd(-temblor,temblor),
  Math.sin(now/1900)*2.3+rnd(-temblor,temblor));
 if(shake>0)ctx.translate(rnd(-3.4,3.4)*shake,rnd(-3.4,3.4)*shake);
 pasillo(now);
 dibujarCorredor(now);
 if(evento&&evento.tipo==='susurros'){ // silueta alta en la puerta del fondo
  var sa=.30+.22*Math.sin(now/300);
  elipse(VX,VY+8,17,52,'rgba(4,4,8,'+sa+')');
  elipse(VX,VY-46,10,13,'rgba(4,4,8,'+(sa+.12)+')');
  elipse(VX-4,VY-48,1.6,2.4,'rgba(232,236,242,'+(sa+.3)+')');
  elipse(VX+4,VY-48,1.6,2.4,'rgba(232,236,242,'+(sa+.3)+')')}
 nieblaCapa(now,dt,false);
 if(estado==='abriendo'||estado==='viene'||estado==='espera'||estado==='cerrando'||estado==='susto')
  for(var qi=cola.length-1;qi>=0;qi--)
   if(vz(cola[qi].z)>.012)persona(cola[qi],cola[qi].z,now);
 entrados.forEach(function(e){persona(e,Math.min(1.12,e.z+e.salida*.10),now)});
 nieblaCapa(now,0,true);
 polvo(now,dt);
 if(Math.random()<dt/2600&&pseudo(Math.floor(now/170))>.80)
  rafaga(356+Math.sin(now/1100)*6,120,'#ffe9a8',5);
 // luz dinámica + viñeta + pulso rojo si la anomalía está cerca
 var lg=ctx.createRadialGradient(VX,120,40,VX,300,470);
 lg.addColorStop(0,'rgba(255,214,150,'+(.13*flick)+')');lg.addColorStop(1,'rgba(0,0,0,0)');
 ctx.fillStyle=lg;ctx.fillRect(0,0,W,H);
 var anomCercaD=null;
 for(var ai=0;ai<cola.length;ai++)if(cola[ai].anom){anomCercaD=cola[ai];break}
 if(anomCercaD&&estado==='viene'&&anomCercaD.z>.55){
  var pulso=.10+.10*Math.sin(now/150);
  var rvg=ctx.createRadialGradient(VX,H/2,150,VX,H/2,440);
  rvg.addColorStop(0,'rgba(140,0,10,0)');rvg.addColorStop(1,'rgba(140,0,10,'+pulso+')');
  ctx.fillStyle=rvg;ctx.fillRect(0,0,W,H)}
 if(evento&&(evento.tipo==='luzRoja'||evento.tipo==='alarma')){
  var rp=evento.tipo==='luzRoja'?.16+.10*Math.sin(now/260):.05+.04*Math.sin(now/390);
  var rrg=ctx.createRadialGradient(VX,110,30,VX,300,480);
  rrg.addColorStop(0,'rgba(255,30,40,'+rp+')');rrg.addColorStop(1,'rgba(160,0,16,'+(rp*.75)+')');
  ctx.fillStyle=rrg;ctx.fillRect(0,0,W,H);
  if(evento.tipo==='luzRoja'){elipse(VX,64,17,10,'rgba(255,60,70,'+(.55+.35*Math.sin(now/260))+')');
   elipse(VX,64,7,4.4,'rgba(255,200,205,.9)')}}
 var vgA=.74+.09*Math.sin(now/1650)+(piso<=9?.07:0)+(anomCercaD&&anomCercaD.z>.7?.06:0);
 var vg=ctx.createRadialGradient(VX,H/2,145,VX,H/2,435);
 vg.addColorStop(0,'rgba(0,0,0,0)');vg.addColorStop(1,'rgba(0,0,0,'+Math.min(.92,vgA)+')');
 ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
 if(apagonActivo){
  ctx.fillStyle='rgba(0,0,0,.94)';ctx.fillRect(0,0,W,H);
  ctx.fillStyle='rgba(30,220,120,.35)';rr(VX-30,VY-58,60,17,3);ctx.fill();
  ctx.fillStyle='#04140a';ctx.font='bold 12px Verdana';ctx.textAlign='center';ctx.fillText('SALIDA',VX,VY-45);
  if(estado==='viene'||estado==='abriendo')cola.forEach(function(e,idx){
   if(vz(e.z)<=.03)return;
   var pp=posEntidad(e,vz(e.z)),hy2=pp.suelo-pp.alto*.94;
   if(e.anom){var eg=ctx.createRadialGradient(pp.cx,hy2,2,pp.cx,hy2,54);
    eg.addColorStop(0,'rgba(255,60,60,.5)');eg.addColorStop(1,'rgba(255,60,60,0)');
    ctx.fillStyle=eg;ctx.beginPath();ctx.arc(pp.cx,hy2,54,0,7);ctx.fill();
    var eo=Math.max(3.5,pp.alto*.032),er=Math.max(1.6,pp.alto*.011);
    elipse(pp.cx-eo,hy2,er*1.5,er*2,'#ffdfd8');elipse(pp.cx+eo,hy2,er*1.5,er*2,'#ffdfd8');
    elipse(pp.cx-eo,hy2,er*.7,er,'#c40f1c');elipse(pp.cx+eo,hy2,er*.7,er,'#c40f1c')}
   else if(idx===0){var pg=ctx.createRadialGradient(pp.cx,pp.suelo-pp.alto*.55,2,pp.cx,pp.suelo-pp.alto*.55,66);
    pg.addColorStop(0,'rgba(150,190,255,.4)');pg.addColorStop(1,'rgba(150,190,255,0)');
    ctx.fillStyle=pg;ctx.beginPath();ctx.arc(pp.cx,pp.suelo-pp.alto*.55,66,0,7);ctx.fill()}});
 }
 puertas(now);
 polvoFrenteCapa(now,dt);
 if(apagonActivo){ctx.fillStyle='rgba(0,0,0,.38)';ctx.fillRect(0,0,W,H)}
 else if(flick<.55){ctx.fillStyle='rgba(0,0,0,'+(.55-flick)+')';ctx.fillRect(0,0,W,H)}
 // textos flotantes de puntaje
 flotantes=flotantes.filter(function(fl){return now-fl.t<1400});
 flotantes.forEach(function(fl){var p2=(now-fl.t)/1400;
  ctx.globalAlpha=1-p2;ctx.fillStyle=fl.color;ctx.font='bold 25px Verdana';ctx.textAlign='center';
  ctx.shadowColor='#000';ctx.shadowBlur=7;ctx.fillText(fl.txt,fl.x,fl.y-p2*64);
  ctx.shadowBlur=0;ctx.globalAlpha=1});
 // partículas de ráfaga (combo, VIP, terremoto, chispas)
 if(chispas.length){ctx.save();ctx.globalCompositeOperation='lighter';
  chispas=chispas.filter(function(c){return now-c.t<c.vida});
  chispas.forEach(function(c){var cp=(now-c.t)/1000;
   var cxx=c.x+c.vx*cp,cyy=c.y+c.vy*cp+190*cp*cp;
   ctx.globalAlpha=Math.max(0,1-(now-c.t)/c.vida);
   elipse(cxx,cyy,c.r,c.r,c.color)});
  ctx.restore();ctx.globalAlpha=1}
 // banner de combo / VIP / cadena perfecta
 if(bannerCombo&&now-bannerCombo.t<1500){var bp=(now-bannerCombo.t)/1500;
  var bEsc=bp<.16?.7+bp/.16*.42:1.12-Math.min(.12,(bp-.16)*.14);
  ctx.save();ctx.translate(W/2,150);ctx.scale(bEsc,bEsc);
  ctx.globalAlpha=bp>.72?1-(bp-.72)/.28:1;
  ctx.font='900 24px Verdana';ctx.textAlign='center';
  ctx.shadowColor='#000';ctx.shadowBlur=12;
  ctx.fillStyle=bannerCombo.color;ctx.fillText(bannerCombo.txt,0,0);
  ctx.restore();ctx.globalAlpha=1}
 // jumpscare
 if(susto>0&&ent){
  persona(ent,1.16,now);
  ctx.fillStyle='rgba(120,0,0,'+(.26+.16*Math.sin(now/60))+')';ctx.fillRect(0,0,W,H);
  ctx.save();ctx.translate(W/2+rnd(-9,9),292+rnd(-9,9));ctx.rotate(rnd(-.05,.05));
  cabeza(ent,0,0,148,now);ctx.restore();
  var jvg=ctx.createRadialGradient(VX,H/2,120,VX,H/2,430);
  jvg.addColorStop(0,'rgba(0,0,0,0)');jvg.addColorStop(1,'rgba(0,0,0,.92)');
  ctx.fillStyle=jvg;ctx.fillRect(0,0,W,H);
 }
 ctx.restore();
}
// ---------- bucle ----------
var last=performance.now(),bajT0=0,pisoDesde=48;
function loop(now){
 requestAnimationFrame(loop);
 var dt=Math.min(50,now-last);last=now;
 var anomFrente=(estado==='viene'&&cola.length&&cola[0].anom)?cola[0].z:0;
 flick=Math.random()<(anomFrente>.62?.055:.014)?rnd(.06,.42):Math.min(1,flick+dt/85);
 // los rescatados se corren a un costado y se desvanecen
 entrados=entrados.filter(function(e){e.salida+=dt/680;return e.salida<1});
 // evento aleatorio programado / fin de evento
 if(eventoEn&&now>=eventoEn&&estado==='viene'){eventoEn=0;
  iniciarEvento(pick(TIPOS_EVENTO),now)}
 if(evento&&now>=evento.hasta)terminarEvento();
 if(evento&&estado!=='viene'&&estado!=='abriendo'){evento=null;cierrePendiente=false;
  btn.textContent='▶◀ CLOSE'}
 if(evento&&evento.tipo==='terremoto')shake=Math.max(shake,.72);
 // apagón breve programado
 if(apagonEn&&!apagonActivo&&now>=apagonEn&&(estado==='viene'||estado==='abriendo')){
  apagonActivo=true;apagonHasta=now+rnd(380,880);zap();susurro();sub.textContent='⚡ ¡Se fue la luz!'}
 if(apagonActivo&&now>=apagonHasta){apagonActivo=false;apagonEn=0;zap();
  if(estado==='viene'||estado==='abriendo')sub.textContent='La luz volvió… ¿sigue ahí en la fila?'}
 if(estado==='abriendo'){puerta=Math.min(1,puerta+dt/950);
  if(puerta>=1){estado='viene';btn.disabled=false;btn.classList.add('glow')}}
 else if(estado==='viene'&&cola.length){
  var avance=velZ*dt*factorVelocidad(); // los eventos nunca aceleran la fila
  for(var ci=0;ci<cola.length;ci++)cola[ci].z+=avance;
  ent=cola[0];
  // pasos del primero y, más suaves, del segundo de la fila
  var intervalo=ent.tipo==='gatas'?215-ent.z*95:ent.tipo==='alto'?560-ent.z*190:430-ent.z*195;
  if(now-ent.pasoT>intervalo){ent.pasoT=now;
   if(ent.z>.14&&ent.tipo!=='fantasma'&&ent.tipo!=='sombra')paso(.015+ent.z*.075,ent.tipo==='alto'||ent.tipo==='gatas');
   if(ent.ancianoLento&&ent.z>.2)bastonSonido();
   if(ent.tipo==='fantasma'&&ent.z>.4&&Math.random()<.4)susurro()}
  if(cola[1]&&now-cola[1].pasoT>intervalo*1.13){cola[1].pasoT=now;
   if(cola[1].z>.1&&cola[1].tipo!=='fantasma')paso(.008+Math.max(0,cola[1].z)*.035,cola[1].tipo==='alto')}
  // latido según la anomalía más cercana, aunque venga detrás de normales
  var anomCerca=null;
  for(var ai2=0;ai2<cola.length;ai2++)if(cola[ai2].anom){anomCerca=cola[ai2];break}
  if(anomCerca&&anomCerca.z>.48&&now>latidoT){
   latido(.04+anomCerca.z*.16);latidoT=now+lerp(980,430,Math.min(1,anomCerca.z))}
  if(now>murmulloT){murmulloT=now+rnd(2800,5600);
   if(cola.some(function(e){return !e.anom}))murmullo()}
  if(Math.random()<dt/28000){clang();flick=Math.min(flick,.3)} // golpe lejano raro
  if(ent.z>.82){btn.classList.add('urgente');
   if(!ent.avisado){ent.avisado=true;
    sub.textContent='⚠️ ¡Está llegando a la puerta!'}}
  else btn.classList.remove('urgente');
  if(ent.z>=1)entra();
 }
 else if(estado==='cerrando'){puerta=Math.max(0,puerta-dt/470);
  if(ent&&cola.length){ // el de adelante retrocede… o se abalanza
   if(ent.anom)ent.z=Math.min(1.02,ent.z+dt*.00005);
   else ent.z=Math.max(.08,ent.z-dt*.00010)}}
 else if(estado==='bajando'){
  if(!bajT0){bajT0=now;pisoDesde=piso}
  var p=Math.min(1,(now-bajT0)/1500);
  piso=Math.max(0,Math.round(pisoDesde-descenso*p));actualizaHud();
  if(Math.random()<.28)tono(rnd(36,56),.13,'sawtooth',.028);
  if(Math.random()<.05)tono(rnd(300,700),.34,'sine',.016,rnd(140,260)); // crujidos del cable
  if(p>=1){bajT0=0;shake=0;ent=null;ding();
   if(final||piso<=0){piso=0;actualizaHud();fin(salvadas>=15)}
   else abrir()}
 }
 if(shake>0&&estado!=='bajando'&&estado!=='susto')shake=Math.max(0,shake-dt/650);
 dibujar(now,dt);
}
actualizaHud();requestAnimationFrame(loop);
</script></body></html>`,
  },
};
