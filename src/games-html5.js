// Juego HTML5 autocontenido (sin dependencias ni imágenes externas) para
// enviar como documento text/html por WhatsApp y jugar en el celular.
// El placeholder __DIFICULTAD__ se reemplaza al enviar (facil|normal|dificil).
export const JUEGOS_HTML5 = {
  ascensor: {
    nombre: 'El Ascensor — Piso 20',
    html: `<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no">
<title>El Ascensor — Piso 20</title>
<style>
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html,body{margin:0;padding:0;background:#050507;color:#e8e3d8;font-family:Georgia,'Times New Roman',serif}
body{min-height:100vh;background:radial-gradient(ellipse at 50% 0%,#23202b 0%,#0b0a10 55%,#030304 100%);padding:8px 10px 16px}
#wrap{max-width:520px;margin:0 auto;position:relative}
h1{margin:2px 0 0;text-align:center;font-size:24px;letter-spacing:3px;color:#cfc7b4;text-shadow:0 0 12px #000}
h1 span{color:#b3202c}
#hud{display:flex;justify-content:space-between;gap:6px;margin:8px 0;font-family:Verdana,sans-serif;font-size:12px}
#hud div{flex:1;background:#14121acc;border:1px solid #35313f;border-radius:8px;padding:6px 2px;text-align:center}
#hud b{display:block;font-size:17px;color:#f2e9d0}
#mute{position:absolute;top:0;right:0;background:#1a1822;color:#e8e3d8;border:1px solid #35313f;border-radius:50%;width:38px;height:38px;font-size:17px;cursor:pointer}
#scene{position:relative;height:340px;border:3px solid #2c2836;border-radius:10px;overflow:hidden;background:linear-gradient(#17141f,#0a0910 70%,#060509);box-shadow:inset 0 0 60px #000,0 8px 24px #000c}
#floorInd{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:6;background:#0a0a0c;border:1px solid #4a2430;border-radius:6px;color:#ff3b47;font-family:'Courier New',monospace;font-weight:900;font-size:22px;padding:1px 14px;text-shadow:0 0 9px #ff3b47;letter-spacing:2px}
#floorInd small{display:block;font-size:8px;letter-spacing:3px;color:#8a7f72;text-align:center}
#light{position:absolute;top:0;left:0;right:0;height:120px;z-index:5;pointer-events:none;background:radial-gradient(ellipse at 50% -10%,#fff3c455,transparent 70%);animation:flick 7s infinite}
@keyframes flick{0%,91%,94%,100%{opacity:1}92%{opacity:.25}93%{opacity:.8}96%{opacity:.4}97%{opacity:1}}
#scene.oscuro #light{opacity:.08}
#interior{position:absolute;inset:0;background:repeating-linear-gradient(90deg,#191622 0 46px,#100e18 46px 48px)}
#interior:before{content:'';position:absolute;left:0;right:0;bottom:0;height:64px;background:linear-gradient(#241d2b,#0c0a12);border-top:2px solid #332b40}
#empWrap{position:absolute;left:50%;bottom:8px;width:210px;height:292px;margin-left:-105px;z-index:2;transform-origin:50% 100%}
#empWrap svg{width:100%;height:100%;display:block;filter:drop-shadow(0 6px 8px #000)}
#empWrap.entra{transition:transform .65s ease-in,opacity .65s;transform:scale(2.4) translateY(46px)!important;opacity:0}
#empWrap.susto{transition:transform .38s ease-in;transform:scale(3.1) translateY(30px)!important}
.door{position:absolute;top:0;bottom:0;width:50.5%;z-index:4;transition:transform .95s cubic-bezier(.6,.05,.3,1);background:repeating-linear-gradient(90deg,#3a3644 0 3px,#2b2834 3px 26px,#211e29 26px 29px);box-shadow:inset 0 0 34px #000}
.door:before{content:'';position:absolute;top:70px;bottom:70px;width:34%;border:2px solid #17141f;border-radius:4px;background:#00000030}
#doorL{left:0;border-right:2px solid #0c0a10}#doorL:before{right:16%}
#doorR{right:0;border-left:2px solid #0c0a10}#doorR:before{left:16%}
#scene.abierto #doorL{transform:translateX(-94%)}
#scene.abierto #doorR{transform:translateX(94%)}
#scene.cerrando .door{transition:transform .26s ease-in}
#scene.bajando{animation:shake .12s infinite}
@keyframes shake{0%{transform:translate(0,0)}25%{transform:translate(1px,2px)}50%{transform:translate(-1px,-1px)}75%{transform:translate(1px,-2px)}100%{transform:translate(0,1px)}}
#flash{position:absolute;inset:0;z-index:7;background:#a00;opacity:0;pointer-events:none}
#flash.on{animation:flashA .55s}
@keyframes flashA{0%{opacity:0}18%{opacity:.75}100%{opacity:0}}
#timerBox{margin:8px 0 4px;font-family:Verdana,sans-serif}
#timerText{text-align:center;font-size:15px;font-weight:700;min-height:20px;color:#d8cfb8}
#timerText.urgente{color:#ff4753;animation:pulso .4s infinite alternate}
@keyframes pulso{from{transform:scale(1)}to{transform:scale(1.07)}}
#timerTrack{height:12px;background:#17141f;border:1px solid #35313f;border-radius:7px;overflow:hidden}
#timerBar{height:100%;width:100%;background:linear-gradient(90deg,#7d1620,#d9a441);transition:width .05s linear}
#bubble{background:#1c1926;border:1px solid #3a3548;border-radius:12px;padding:8px 12px;font-style:italic;text-align:center;min-height:42px;font-size:16px}
#panel{display:flex;gap:8px;margin-top:8px;align-items:stretch}
#cred{flex:1.25;background:linear-gradient(135deg,#e9e2cf,#cfc4a6);color:#241f16;border-radius:10px;padding:8px;display:flex;gap:8px;box-shadow:0 4px 12px #000a;position:relative;overflow:hidden;font-family:Verdana,sans-serif}
#cred .foto{width:52px;height:64px;flex:none;background:#8d99a8;border:2px solid #6d6250;border-radius:4px;overflow:hidden}
#cred .foto svg{width:100%;height:100%;display:block}
#cred .corp{font-size:9px;letter-spacing:2px;color:#7d1620;font-weight:900}
#cred .nom{font-size:15px;font-weight:900;line-height:1.15;margin:2px 0}
#cred .dat{font-size:11px;line-height:1.5}
#cred .sello{position:absolute;right:4px;bottom:5px;color:#b3202c;border:2px solid #b3202c;border-radius:4px;font-size:10px;font-weight:900;padding:1px 5px;transform:rotate(-11deg);opacity:.85}
#lista{flex:1;background:#12101a;border:1px solid #35313f;border-radius:10px;padding:8px;font-family:Verdana,sans-serif;font-size:12px}
#lista .tit{color:#d9a441;font-weight:900;font-size:11px;letter-spacing:1px;margin-bottom:5px}
#lista .chip{display:block;background:#1e1b29;border:1px solid #37324a;border-radius:6px;padding:3px 7px;margin:3px 0}
#lista .nota{color:#8a7f72;font-size:10px;margin-top:6px;line-height:1.45}
#msg{text-align:center;min-height:44px;font-size:16px;font-weight:700;padding:7px 4px 0;color:#f2e9d0}
#msg.mal{color:#ff6b74}#msg.bien{color:#9fd98a}
#btnCerrar{display:block;width:100%;margin-top:4px;padding:20px 10px;font-size:27px;font-weight:900;letter-spacing:4px;font-family:Verdana,sans-serif;color:#fff;background:linear-gradient(#c12735,#7d1620);border:3px solid #4d0d14;border-radius:16px;cursor:pointer;box-shadow:0 7px 0 #3d0a10,0 12px 22px #000c;touch-action:manipulation;user-select:none}
#btnCerrar:active:not(:disabled){transform:translateY(5px);box-shadow:0 2px 0 #3d0a10}
#btnCerrar:disabled{filter:grayscale(.85) brightness(.55);cursor:default}
#btnCerrar small{display:block;font-size:11px;letter-spacing:1px;font-weight:400;opacity:.85;margin-top:3px}
#overlay{position:fixed;inset:0;z-index:20;background:#030304e8;display:flex;align-items:center;justify-content:center;padding:16px}
#overlay.oculto{display:none}
#ovCard{max-width:460px;width:100%;background:#12101a;border:1px solid #4a2430;border-radius:16px;padding:22px 20px;text-align:center;box-shadow:0 0 44px #7d162066;max-height:92vh;overflow:auto}
#ovTitle{font-size:30px;letter-spacing:2px;margin:0 0 10px;color:#f2e9d0}
#ovTitle.rojo{color:#ff3b47;text-shadow:0 0 16px #ff3b4788}
#ovText{font-size:15px;line-height:1.65;color:#cfc7b4;text-align:left}
#ovText b{color:#f2e9d0}#ovText .rojo{color:#ff6b74;font-weight:700}
#ovBtn{margin-top:16px;padding:15px 34px;font-size:19px;font-weight:900;letter-spacing:2px;font-family:Verdana,sans-serif;color:#fff;background:linear-gradient(#c12735,#7d1620);border:0;border-radius:13px;cursor:pointer;box-shadow:0 5px 0 #3d0a10;touch-action:manipulation}
@media(max-width:400px){#scene{height:308px}#empWrap{width:188px;height:262px;margin-left:-94px}#panel{flex-direction:column}h1{font-size:20px}}
</style></head><body>
<div id="wrap">
<button id="mute" type="button" title="Sonido">🔊</button>
<h1>🛗 EL <span>ASCENSOR</span></h1>
<div id="hud">
<div>PISO<b id="hPiso">20</b></div>
<div>PUNTOS<b id="hPuntos">0</b></div>
<div>SALVADOS<b id="hSalv">0</b></div>
<div>RECHAZADAS<b id="hRech">0</b></div>
<div>NIVEL<b id="hDif">normal</b></div>
</div>
<div id="scene">
<div id="interior"></div>
<div id="empWrap"></div>
<div class="door" id="doorL"></div><div class="door" id="doorR"></div>
<div id="light"></div>
<div id="floorInd"><small>PISO</small><span id="floorNum">20</span></div>
<div id="flash"></div>
</div>
<div id="timerBox"><div id="timerText">…</div><div id="timerTrack"><div id="timerBar"></div></div></div>
<div id="bubble">La luz parpadea. Algo se acerca por el pasillo…</div>
<div id="panel">
<div id="cred"><div class="foto" id="credFoto"></div><div>
<div class="corp">● COCARDO CORP</div><div class="nom" id="credNom">—</div>
<div class="dat" id="credDat">Esperando empleado…</div></div><div class="sello" id="credSello" style="display:none">VENCIDA</div></div>
<div id="lista"><div class="tit">📋 TURNO AUTORIZADO</div><div id="listaChips"></div>
<div class="nota">Credencial válida: nombre en la lista, ID de 4 números y vence 2027.</div></div>
</div>
<div id="msg"></div>
<button id="btnCerrar" type="button" disabled>🚪 CERRAR<small>toca o pulsa ESPACIO solo si es una anomalía</small></button>
</div>
<div id="overlay"><div id="ovCard">
<h2 id="ovTitle">🛗 EL ASCENSOR</h2><div id="ovText"></div>
<button id="ovBtn" type="button">EMPEZAR EL DESCENSO</button>
</div></div>
<script>
const DIF='__DIFICULTAD__';
var NIVEL=(DIF==='facil'||DIF==='fácil'||DIF==='easy')?'facil':((DIF==='dificil'||DIF==='difícil'||DIF==='hard')?'dificil':'normal');
var BASE={facil:{t0:9.5,t1:5.5,sub:0,prob:.38},normal:{t0:8,t1:4.2,sub:.18,prob:.44},dificil:{t0:6.5,t1:3.2,sub:.38,prob:.5}}[NIVEL];
var NOMBRES=['Ana Torres','Luis Prado','Marta Ruiz','Diego Sosa','Lucía Vega','Marco Díaz','Elena Ríos','Pablo Luna','Sofía Marín','Hugo Bravo','Carmen Gil','Raúl Paredes','Nora Campos','Iván Soler','Rosa Medina','Tomás Aguirre','Valeria Cruz','Óscar Nieto','Inés Cabrera','Fabián Rojas','Clara Montes','Andrés Vidal','Beatriz León','César Fuentes','Marina Ortiz','Jorge Salinas','Paula Herrera','Renzo Castro','Alicia Ferrer','Bruno Navarro'];
var CARGOS=['Contabilidad','Archivo','Sistemas','Recepción','Mantenimiento','Ventas','Logística','Recursos Humanos','Seguridad','Limpieza'];
var PIELES=['#f2c9a0','#e0ac82','#c68863','#9c6644','#7a4a2b','#f7d7b5'];
var PELOS=['#241a12','#4a2f1a','#7a4a22','#b98a4a','#222','#8a8a8a','#5a2333','#1d3a5f'];
var ROPAS=['#2e3a52','#4a2430','#24382e','#3a3450','#54452a','#333','#5f2d3a','#274b5c'];
var TIPOS=['ojos','dientes','sombra','credencial','dedos','sonrisa','cuello','orejas'];
var PISTAS={ojos:'sus ojos no eran humanos',dientes:'tenía demasiados dientes, y muy afilados',sombra:'su sombra no coincidía con su cuerpo',credencial:'su credencial era falsa',dedos:'sus dedos eran demasiado largos',sonrisa:'su sonrisa llegaba hasta las orejas',cuello:'su cuello era imposiblemente largo',orejas:'sus orejas terminaban en punta'};
var piso,puntos,salvados,rechazadas,actual,esperando,restante,total,ultimo,raf,token=0,rachaH,rachaA,terminado;
var actx=null,master=null,muted=false,amb=null;
function $(id){return document.getElementById(id)}
function rnd(a,b){return a+Math.random()*(b-a)}
function pick(a){return a[Math.floor(Math.random()*a.length)]}
function barajar(a){a=a.slice();for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),t=a[i];a[i]=a[j];a[j]=t}return a}
function prog(){return (20-piso)/19}
function sutileza(){return Math.min(.92,BASE.sub+prog()*.62)}
/* ---------- sonido WebAudio, sin archivos ---------- */
function audio(){if(actx)return;try{actx=new (window.AudioContext||window.webkitAudioContext)();master=actx.createGain();master.gain.value=muted?0:.9;master.connect(actx.destination)}catch(e){}}
function tono(f,dur,tipo,vol,cuando,desliza){if(!actx||muted)return;var t=actx.currentTime+(cuando||0),o=actx.createOscillator(),g=actx.createGain();o.type=tipo||'sine';o.frequency.setValueAtTime(f,t);if(desliza)o.frequency.exponentialRampToValueAtTime(Math.max(20,desliza),t+dur);g.gain.setValueAtTime(vol||.15,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);o.connect(g);g.connect(master);o.start(t);o.stop(t+dur+.05)}
function ruido(dur,vol,frec,cuando){if(!actx||muted)return;var t=actx.currentTime+(cuando||0),n=Math.floor(actx.sampleRate*dur),buf=actx.createBuffer(1,n,actx.sampleRate),d=buf.getChannelData(0),i;for(i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);var s=actx.createBufferSource();s.buffer=buf;var f=actx.createBiquadFilter();f.type='lowpass';f.frequency.value=frec||600;var g=actx.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.001,t+dur);s.connect(f);f.connect(g);g.connect(master);s.start(t)}
function sDing(){tono(880,.5,'sine',.14);tono(659,.7,'sine',.12,.16)}
function sPuerta(){ruido(.32,.5,420);tono(68,.34,'sine',.4,0,42)}
function sBien(){tono(523,.18,'triangle',.14);tono(784,.3,'triangle',.14,.12)}
function sMal(){tono(160,.4,'square',.08,0,90)}
function sSusto(){ruido(.9,.7,2600);tono(1180,1,'sawtooth',.22,0,110);tono(1244,1,'sawtooth',.2,.05,98);tono(55,1.2,'sine',.5,0,30)}
function ambiente(){if(!actx||amb)return;var g=actx.createGain();g.gain.value=.016;var o1=actx.createOscillator(),o2=actx.createOscillator();o1.frequency.value=54;o2.frequency.value=57.5;o1.type=o2.type='sine';o1.connect(g);o2.connect(g);g.connect(master);o1.start();o2.start();amb={o1:o1,o2:o2,g:g}}
$('mute').onclick=function(){muted=!muted;this.textContent=muted?'🔇':'🔊';audio();if(master)master.gain.value=muted?0:.9};
/* ---------- generación de empleados ---------- */
function alterarNombre(nombre,sub){var p=nombre.split(' '),ap=p[1]||'';
if(sub<.45){var otros=NOMBRES.filter(function(n){return n!==nombre});return pick(otros)}
var vocales='aeiouáéíóú',idx=[];for(var i=0;i<ap.length;i++)if(vocales.indexOf(ap[i].toLowerCase())>=0)idx.push(i);
if(!idx.length)return p[0]+' '+ap+'s';var k=pick(idx),rep=pick(['a','e','i','o','u'].filter(function(v){return v!==ap[k].toLowerCase()}));
return p[0]+' '+ap.slice(0,k)+rep+ap.slice(k+1)}
function generar(){var sub=sutileza(),prob=Math.min(.58,BASE.prob+prog()*.08);
var anomalia=Math.random()<prob;
if(rachaA>=2)anomalia=false;if(rachaH>=3)anomalia=true;
var nombre=pick(NOMBRES),cargo=pick(CARGOS);
var e={nombre:nombre,cargo:cargo,piel:pick(PIELES),pelo:pick(PELOS),estilo:Math.floor(rnd(0,5)),ropa:pick(ROPAS),
gafas:Math.random()<.3,barba:Math.random()<.28,anomalia:anomalia,tipo:anomalia?pick(TIPOS):null,sub:sub,
variante:Math.floor(rnd(0,3)),cred:{nombre:nombre,cargo:cargo,id:''+Math.floor(rnd(1000,10000)),vence:'2027',pelo:null,sello:false}};
if(e.tipo==='credencial'){var v=pick(['nombre','cargo','id','vence','foto']);
if(v==='nombre')e.cred.nombre=alterarNombre(nombre,sub);
else if(v==='cargo')e.cred.cargo=sub<.45?pick(CARGOS.filter(function(c){return c!==cargo})):cargo.slice(0,-1)+(cargo.slice(-1)==='s'?'z':'s');
else if(v==='id')e.cred.id=sub<.45?e.cred.id.slice(0,2)+'X'+e.cred.id.slice(3):e.cred.id+'7';
else if(v==='vence'){e.cred.vence=sub<.45?'2019':'2021';e.cred.sello=sub<.45}
else e.cred.pelo=pick(PELOS.filter(function(c){return c!==e.pelo}))}
var lista=barajar([nombre].concat(barajar(NOMBRES.filter(function(n){return n!==nombre})).slice(0,2)));
e.lista=lista;return e}
/* ---------- retrato SVG dibujado ---------- */
function svgEmpleado(e){var s=e.sub,f=1-s,tipo=e.tipo;
var cuelloExtra=tipo==='cuello'?30*(.35+.65*f):0,cy=96-cuelloExtra,hombro=196;
var sombra=tipo==='sombra'
?'<path d="M52 268 L58 150 Q60 96 84 74 L74 '+(74-(36-20*s))+' L94 62 Q100 54 106 62 L126 '+(74-(36-20*s))+' L116 74 Q140 96 142 150 L148 268 Z" fill="#000" opacity="'+(.88-.42*s)+'"/><path d="M58 170 L'+(18+16*s)+' 226 M142 170 L'+(182-16*s)+' 226" stroke="#000" stroke-width="13" stroke-linecap="round" opacity="'+(.88-.42*s)+'"/>'
:'<ellipse cx="104" cy="262" rx="62" ry="9" fill="#000" opacity=".55"/>';
var peloAtras=e.estilo===1?'<path d="M58 '+(cy-28)+' Q52 '+(cy+78)+' 66 '+(cy+92)+' L134 '+(cy+92)+' Q148 '+(cy+78)+' 142 '+(cy-28)+' Q100 '+(cy-58)+' 58 '+(cy-28)+' Z" fill="'+e.pelo+'"/>':'';
var orejas=tipo==='orejas'
?'<path d="M64 '+(cy-4)+' L'+(34+16*s)+' '+(cy-26+12*s)+' L66 '+(cy+16)+' Z" fill="'+e.piel+'"/><path d="M136 '+(cy-4)+' L'+(166-16*s)+' '+(cy-26+12*s)+' L134 '+(cy+16)+' Z" fill="'+e.piel+'"/>'
:'<ellipse cx="63" cy="'+cy+'" rx="8" ry="12" fill="'+e.piel+'"/><ellipse cx="137" cy="'+cy+'" rx="8" ry="12" fill="'+e.piel+'"/>';
var cuello='<rect x="89" y="'+(cy+30)+'" width="22" height="'+(hombro-cy-24)+'" fill="'+e.piel+'"/><rect x="89" y="'+(cy+30)+'" width="22" height="10" fill="#000" opacity=".18"/>';
var cuerpo='<path d="M42 270 L52 '+hombro+' Q100 '+(hombro-18)+' 148 '+hombro+' L158 270 Z" fill="'+e.ropa+'"/>'
+'<path d="M84 '+(hombro-8)+' L100 '+(hombro+34)+' L116 '+(hombro-8)+' L106 '+(hombro-14)+' L94 '+(hombro-14)+' Z" fill="#ddd6c4"/>'
+'<path d="M97 '+(hombro-6)+' L103 '+(hombro-6)+' L101 '+(hombro+30)+' L99 '+(hombro+30)+' Z" fill="#7d1620"/>';
var dedos='',nDedos=tipo==='dedos'?6:4,largo=tipo==='dedos'?16+26*f:13;
for(var i=0;i<nDedos;i++){var dx=160+(i-(nDedos-1)/2)*6.4;dedos+='<line x1="'+dx+'" y1="232" x2="'+(dx+(i-(nDedos-1)/2)*2.2)+'" y2="'+(232+largo)+'" stroke="'+e.piel+'" stroke-width="4.4" stroke-linecap="round"/>'}
var brazo='<path d="M146 '+(hombro+4)+' Q168 200 164 228 L150 232 Q146 210 138 '+(hombro+16)+' Z" fill="'+e.ropa+'"/><circle cx="160" cy="230" r="10" fill="'+e.piel+'"/>'+dedos;
var cabeza='<ellipse cx="100" cy="'+cy+'" rx="38" ry="44" fill="'+e.piel+'"/>';
var pelo='';if(e.estilo===0)pelo='<path d="M62 '+(cy-14)+' Q64 '+(cy-52)+' 100 '+(cy-50)+' Q136 '+(cy-52)+' 138 '+(cy-14)+' Q122 '+(cy-34)+' 100 '+(cy-32)+' Q78 '+(cy-34)+' 62 '+(cy-14)+' Z" fill="'+e.pelo+'"/>';
else if(e.estilo===1)pelo='<path d="M60 '+(cy-8)+' Q62 '+(cy-54)+' 100 '+(cy-52)+' Q138 '+(cy-54)+' 140 '+(cy-8)+' Q128 '+(cy-36)+' 100 '+(cy-34)+' Q72 '+(cy-36)+' 60 '+(cy-8)+' Z" fill="'+e.pelo+'"/>';
else if(e.estilo===2)pelo='<circle cx="100" cy="'+(cy-52)+'" r="13" fill="'+e.pelo+'"/><path d="M63 '+(cy-18)+' Q68 '+(cy-50)+' 100 '+(cy-48)+' Q132 '+(cy-50)+' 137 '+(cy-18)+' Q118 '+(cy-36)+' 100 '+(cy-34)+' Q82 '+(cy-36)+' 63 '+(cy-18)+' Z" fill="'+e.pelo+'"/>';
else if(e.estilo===4){pelo='';for(var j=0;j<7;j++)pelo+='<circle cx="'+(70+j*10)+'" cy="'+(cy-40-Math.sin(j/6*Math.PI)*9)+'" r="11" fill="'+e.pelo+'"/>'}
var barba=e.barba?'<path d="M70 '+(cy+16)+' Q74 '+(cy+48)+' 100 '+(cy+50)+' Q126 '+(cy+48)+' 130 '+(cy+16)+' Q118 '+(cy+34)+' 100 '+(cy+34)+' Q82 '+(cy+34)+' 70 '+(cy+16)+' Z" fill="'+e.pelo+'" opacity=".92"/>':'';
function ojo(x){var blanco='<ellipse cx="'+x+'" cy="'+(cy-4)+'" rx="8" ry="5.6" fill="#f4efe2"/>';
if(tipo==='ojos'&&e.variante===1)return '<ellipse cx="'+x+'" cy="'+(cy-4)+'" rx="'+(5.4+3.4*f)+'" ry="'+(4.4+2.6*f)+'" fill="#050505"/>';
if(tipo==='ojos'&&e.variante===2)return blanco+'<ellipse cx="'+x+'" cy="'+(cy-4)+'" rx="'+(1.4+1.1*f)+'" ry="4.6" fill="#7d1620"/>';
return blanco+'<circle cx="'+x+'" cy="'+(cy-4)+'" r="3.1" fill="#2a1c10"/><circle cx="'+x+'" cy="'+(cy-4)+'" r="1.3" fill="#000"/>'}
var ojos=ojo(84)+ojo(116);
if(tipo==='ojos'&&e.variante===0){var r=3+5.4*f;ojos+='<ellipse cx="100" cy="'+(cy-26)+'" rx="'+r+'" ry="'+(r*.72)+'" fill="#f4efe2" opacity="'+(1-.3*s)+'"/><circle cx="100" cy="'+(cy-26)+'" r="'+(r*.45)+'" fill="#7d1620" opacity="'+(1-.3*s)+'"/>'}
var cejas='<path d="M75 '+(cy-15)+' Q84 '+(cy-19)+' 93 '+(cy-15)+'" stroke="'+e.pelo+'" stroke-width="3.4" fill="none" stroke-linecap="round"/><path d="M107 '+(cy-15)+' Q116 '+(cy-19)+' 125 '+(cy-15)+'" stroke="'+e.pelo+'" stroke-width="3.4" fill="none" stroke-linecap="round"/>';
var nariz='<path d="M100 '+(cy+2)+' L96 '+(cy+14)+' Q100 '+(cy+17)+' 104 '+(cy+14)+'" stroke="#00000055" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
var boca='';
if(tipo==='sonrisa'){var w=24+17*f;boca='<path d="M'+(100-w)+' '+(cy+20)+' Q100 '+(cy+34+8*f)+' '+(100+w)+' '+(cy+20)+'" stroke="#4d0d14" stroke-width="'+(3+2*f)+'" fill="none" stroke-linecap="round"/>'}
else if(tipo==='dientes'){var dw=17+7*f,dl=5+8*f,dt='';for(var k=0;k<6;k++){var tx=100-dw+ (k+.5)*(2*dw/6);dt+='<path d="M'+(tx-3)+' '+(cy+21)+' L'+tx+' '+(cy+21+dl)+' L'+(tx+3)+' '+(cy+21)+' Z" fill="#f4efe2"/>'}
boca='<path d="M'+(100-dw)+' '+(cy+20)+' Q100 '+(cy+30)+' '+(100+dw)+' '+(cy+20)+' Q100 '+(cy+25)+' '+(100-dw)+' '+(cy+20)+' Z" fill="#3d0a10"/>'+dt}
else boca='<path d="M86 '+(cy+23)+' Q100 '+(cy+30)+' 114 '+(cy+23)+'" stroke="#8a4a3a" stroke-width="3" fill="none" stroke-linecap="round"/>';
var gafas=e.gafas?'<g stroke="#1a1a1a" stroke-width="2.4" fill="none"><circle cx="84" cy="'+(cy-4)+'" r="12"/><circle cx="116" cy="'+(cy-4)+'" r="12"/><line x1="96" y1="'+(cy-6)+'" x2="104" y2="'+(cy-6)+'"/></g>':'';
return '<svg viewBox="0 0 200 272">'+sombra+peloAtras+cuello+cuerpo+brazo+orejas+cabeza+pelo+barba+cejas+ojos+nariz+boca+gafas+'</svg>'}
function miniFoto(e){var pelo=e.cred.pelo||e.pelo;
return '<svg viewBox="0 0 52 64"><rect width="52" height="64" fill="#aeb9c6"/><path d="M8 64 L14 46 Q26 40 38 46 L44 64 Z" fill="'+e.ropa+'"/><ellipse cx="26" cy="27" rx="13" ry="15" fill="'+e.piel+'"/>'+(e.estilo===3?'':'<path d="M13 24 Q15 9 26 9 Q37 9 39 24 Q33 15 26 15 Q19 15 13 24 Z" fill="'+pelo+'"/>')+'<circle cx="21" cy="27" r="1.7" fill="#222"/><circle cx="31" cy="27" r="1.7" fill="#222"/><path d="M21 35 Q26 38 31 35" stroke="#8a4a3a" stroke-width="1.8" fill="none"/></svg>'}
/* ---------- flujo del juego ---------- */
function hud(){$('hPiso').textContent=piso;$('floorNum').textContent=piso;$('hPuntos').textContent=puntos;$('hSalv').textContent=salvados;$('hRech').textContent=rechazadas;$('hDif').textContent=NIVEL}
function decir(t,clase){var m=$('msg');m.textContent=t;m.className=clase||''}
function pintarEmpleado(e){$('empWrap').className='';$('empWrap').style.transform='';$('empWrap').innerHTML=svgEmpleado(e);
$('bubble').textContent='«Soy '+e.nombre+', de '+e.cargo+'. Voy a planta baja, por favor.»';
$('credFoto').innerHTML=miniFoto(e);$('credNom').textContent=e.cred.nombre;
$('credDat').innerHTML=e.cred.cargo+'<br>ID '+e.cred.id+' · Vence '+e.cred.vence;
$('credSello').style.display=e.cred.sello?'block':'none';
$('listaChips').innerHTML=e.lista.map(function(n){return '<span class="chip">'+n+'</span>'}).join('')}
function llegar(){var tk=++token;esperando=false;$('btnCerrar').disabled=true;hud();
var sc=$('scene');sc.className='';actual=generar();
$('bubble').textContent='La luz parpadea. Algo se acerca por el pasillo…';
$('credFoto').innerHTML='';$('credNom').textContent='—';$('credDat').textContent='Esperando empleado…';
$('credSello').style.display='none';$('listaChips').innerHTML='<span class="chip">…</span>';
$('timerText').textContent='⬇ Bajando al piso '+piso+'…';$('timerBar').style.width='100%';
decir('Se escuchan pasos en el pasillo del piso '+piso+'…');
setTimeout(function(){if(tk!==token||terminado)return;sDing();pintarEmpleado(actual);sc.className='abierto';
if(Math.random()<.4){sc.classList.add('oscuro');setTimeout(function(){sc.classList.remove('oscuro')},140+Math.random()*260)}
$('timerText').textContent='Inspecciona retrato y credencial…';
setTimeout(function(){if(tk!==token||terminado)return;empezarEspera()},950)},650)}
function empezarEspera(){total=BASE.t0+(BASE.t1-BASE.t0)*prog();restante=total;esperando=true;ultimo=performance.now();
$('btnCerrar').disabled=false;decir('¿Humano o anomalía? Si es humano, deja que entre solo.');
cancelAnimationFrame(raf);raf=requestAnimationFrame(tick)}
function tick(ahora){if(!esperando)return;restante-=(ahora-ultimo)/1000;ultimo=ahora;
if(restante<=0){restante=0;pintarTimer();entra();return}
pintarTimer();raf=requestAnimationFrame(tick)}
function pintarTimer(){var p=Math.max(0,restante/total);
$('timerBar').style.width=(p*100)+'%';
var t=$('timerText');t.textContent='⏳ Entra en '+restante.toFixed(1)+' s';
t.className=restante<2?'urgente':'';
$('empWrap').style.transform='scale('+(1+(1-p)*.17)+') translateY('+((1-p)*13)+'px)'}
function bajarOSalir(){if(piso<=1){victoria();return}
piso--;hud();var sc=$('scene');sc.className='bajando';$('timerText').textContent='⬇ Bajando…';
tono(90,1,'sine',.12,0,60);ruido(.9,.12,300);
setTimeout(function(){if(!terminado)llegar()},1050)}
function cerrarPuertas(cb){var sc=$('scene');sc.className='cerrando';sPuerta();
setTimeout(function(){sc.className='';if(cb)cb()},430)}
function entra(){if(!esperando)return;esperando=false;$('btnCerrar').disabled=true;var e=actual;
if(e.anomalia){terminado=true;token++;
$('empWrap').className='susto';var fl=$('flash');fl.className='';void fl.offsetWidth;fl.className='on';
sSusto();$('timerText').textContent='☠ ¡ENTRÓ!';
decir('Era una anomalía: '+PISTAS[e.tipo]+'.','mal');
setTimeout(function(){fin(false,'Dejaste entrar a la anomalía del piso <b>'+piso+'</b>: '+PISTAS[e.tipo]+'.<br><br>La luz se apaga. El ascensor sigue bajando… contigo dentro.')},1150);return}
salvados++;rachaH++;rachaA=0;puntos+=100;hud();sBien();
$('empWrap').className='entra';$('timerText').textContent='✅ Entró a salvo';
decir('✅ '+e.nombre+' entró. +100 puntos.','bien');
setTimeout(function(){cerrarPuertas(bajarOSalir)},620)}
function cerrar(){if(!esperando||terminado)return;$('btnCerrar').blur();esperando=false;cancelAnimationFrame(raf);
$('btnCerrar').disabled=true;var e=actual;$('timerText').textContent='🚪 ¡CERRANDO!';
cerrarPuertas(function(){
if(e.anomalia){rechazadas++;rachaA++;rachaH=0;var bonus=150+Math.ceil(restante)*10;puntos+=bonus;hud();sBien();
decir('🚫 Anomalía rechazada: '+PISTAS[e.tipo]+'. +'+bonus+' puntos.','bien');bajarOSalir()}
else{puntos=Math.max(0,puntos-100);rachaH=0;rachaA=0;hud();sMal();
decir('😖 ¡Era humano! '+e.nombre+' quedó fuera. −100 puntos y repites el piso '+piso+'.','mal');
setTimeout(function(){if(!terminado)llegar()},900)}})}
$('btnCerrar').onclick=cerrar;
document.addEventListener('keydown',function(ev){
if(ev.code==='Space'||ev.code==='Enter'||ev.key==='c'||ev.key==='C'||ev.key==='ArrowDown'){ev.preventDefault();
if(!$('overlay').classList.contains('oculto'))empezar();else cerrar()}});
function stats(){return '<br><br>🏢 Piso alcanzado: <b>'+piso+'</b> · ⭐ Puntos: <b>'+puntos+'</b><br>🧑 Empleados salvados: <b>'+salvados+'</b> · 👹 Anomalías rechazadas: <b>'+rechazadas+'</b>'}
function fin(gano,texto){terminado=true;esperando=false;$('btnCerrar').disabled=true;
$('ovTitle').textContent=gano?'🌅 PLANTA BAJA':'☠ GAME OVER';$('ovTitle').className=gano?'':'rojo';
$('ovText').innerHTML=texto+stats();$('ovBtn').textContent='↻ VOLVER AL PISO 20';
$('overlay').classList.remove('oculto')}
function victoria(){$('scene').className='abierto';$('empWrap').innerHTML='';sDing();tono(523,.4,'triangle',.15,.2);tono(659,.4,'triangle',.15,.4);tono(784,.8,'triangle',.16,.6);
fin(true,'Las puertas se abren en la <b>planta baja</b>. Amaneció.<br><br>Descendiste los <b>20 pisos</b> sin dejar entrar a ninguna anomalía. Los empleados que salvaste no saben lo que casi sube con ellos…')}
function empezar(){audio();if(actx&&actx.state==='suspended')actx.resume();ambiente();
$('overlay').classList.add('oculto');$('ovBtn').blur();piso=20;puntos=0;salvados=0;rechazadas=0;rachaH=0;rachaA=0;terminado=false;token++;
hud();llegar()}
$('ovBtn').onclick=empezar;
$('ovText').innerHTML='Trabajas el turno de noche. Debes bajar del <b>piso 20 al 1</b> en un ascensor que no debería detenerse… pero se detiene.<br><br>'+
'En cada piso, un empleado espera para entrar. <b>Los humanos entran solos</b> cuando la cuenta regresiva llega a cero: no toques nada.<br><br>'+
'Si detectas una <span class="rojo">anomalía</span>, pulsa el único botón, <b>🚪 CERRAR</b> (o ESPACIO), antes de que entre. Si una anomalía entra, <span class="rojo">pierdes</span>. Si cierras a un humano, pierdes <b>100 puntos</b> y repites el piso.<br><br>'+
'Inspecciona el <b>retrato</b> (ojos, dientes, sombra, dedos, cuello…), la <b>credencial</b> y la <b>lista del turno</b>. Cada piso las señales son más sutiles y hay menos tiempo. Nivel: <b>'+NIVEL+'</b>.';
piso=20;puntos=0;salvados=0;rechazadas=0;hud();
</script></body></html>`,
  },
};
