// Juegos HTML autocontenidos (sin dependencias) para enviar como documento
// text/html por WhatsApp: se descargan y se juegan en el celular (touch + teclado).
// La dificultad llega por el placeholder __DIFICULTAD__ (facil|normal|dificil),
// que el bot reemplaza antes de enviar; afecta la fuerza del bot o el tamano.

const BASE = `*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;font-family:system-ui,sans-serif;background:#17212b;color:#fff;text-align:center;padding:10px;touch-action:manipulation}
h1{margin:6px;font-size:26px}#msg{min-height:26px;font-weight:700;font-size:18px;margin:4px}
#info{min-height:22px;opacity:.9}.ayuda{opacity:.75;font-size:14px;max-width:460px;margin:10px auto}
.btn{font-size:17px;padding:9px 20px;border:0;border-radius:22px;background:#ffb300;color:#222;font-weight:800;margin:6px;cursor:pointer}
#tablero{display:grid;margin:10px auto;width:min(94vw,440px);user-select:none}
.cur{outline:3px solid #ffd54f;outline-offset:-3px;z-index:2}
.sel{box-shadow:inset 0 0 0 4px #00e5ff}.dest{position:relative}
.dest::after{content:"";position:absolute;inset:36%;border-radius:50%;background:#00e676cc;pointer-events:none}
`;

const pagina = (titulo, css, cuerpo, js) => `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>${titulo}</title><style>${BASE}${css}</style></head><body><h1>${titulo}</h1><div id="msg" aria-live="polite"></div><div id="info"></div>${cuerpo}<script>${js}</script></body></html>`;

const AJEDREZ = pagina('♟️ Ajedrez Cocardo', `
#tablero{grid-template-columns:repeat(8,1fr);border:4px solid #5d4037;border-radius:8px;overflow:hidden}
.sq{aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:clamp(26px,9vw,44px);cursor:pointer;line-height:1}
.clara{background:#f0d9b5}.oscura{background:#b58863}
.blanca{color:#fff;text-shadow:0 1px 3px #000,0 0 2px #000}.negra{color:#111;text-shadow:0 1px 2px #fff8}
.jaque{box-shadow:inset 0 0 0 4px #e53935}
`, `<div id="tablero"></div><button class="btn" onclick="inicio();this.blur()">↻ Nuevo</button><button class="btn" onclick="deshacer();this.blur()">↩ Deshacer</button>
<p class="ayuda">Toca una pieza blanca y luego su destino. Sin enroque ni captura al paso; el peón corona a dama. Teclado: flechas + Enter.</p>`, `
const DIF='__DIFICULTAD__';
var B,sel,legales,turno,fin,cur=[6,4],hist=[],gen=0;
var GL={K:'♔',Q:'♕',R:'♖',B:'♗',N:'♘',P:'♙',k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟'};
var VAL={p:100,n:320,b:330,r:500,q:900,k:20000};
function $(id){return document.getElementById(id)}
function decir(t){$('msg').textContent=t}
function esB(p){return p&&p===p.toUpperCase()}
function color(p){return esB(p)?'w':'b'}
function dentro(r,c){return r>=0&&r<8&&c>=0&&c<8}
function inicio(){gen++;var f=['rnbqkbnr','pppppppp','........','........','........','........','PPPPPPPP','RNBQKBNR'];
B=f.map(function(s){return s.split('').map(function(ch){return ch==='.'?'':ch})});
sel=null;legales=[];turno='w';fin=false;hist=[];cur=[6,4];pintar();decir('👉 Tu turno (blancas) · '+DIF)}
function atacada(bd,r,c,por){var pr=por==='w'?r+1:r-1,pc,p=por==='w'?'P':'p',i,j,dr,dc,rr,cc,q;
for(i=-1;i<=1;i+=2)if(dentro(pr,c+i)&&bd[pr][c+i]===p)return true;
var saltos=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
for(i=0;i<8;i++){rr=r+saltos[i][0];cc=c+saltos[i][1];if(dentro(rr,cc)&&bd[rr][cc]===(por==='w'?'N':'n'))return true}
for(dr=-1;dr<=1;dr++)for(dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;rr=r+dr;cc=c+dc;
if(dentro(rr,cc)&&bd[rr][cc]===(por==='w'?'K':'k'))return true}
var dirs=[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
for(i=0;i<8;i++){dr=dirs[i][0];dc=dirs[i][1];rr=r+dr;cc=c+dc;
while(dentro(rr,cc)){q=bd[rr][cc];if(q){if(color(q)===por){var t=q.toLowerCase();
if(i<4&&(t==='b'||t==='q'))return true;if(i>=4&&(t==='r'||t==='q'))return true}break}rr+=dr;cc+=dc}}
return false}
function pseudo(bd,r,c){var p=bd[r][c];if(!p)return[];var t=p.toLowerCase(),col=color(p),ms=[],i,dr,dc,rr,cc;
function add(r2,c2){if(dentro(r2,c2)&&(!bd[r2][c2]||color(bd[r2][c2])!==col))ms.push([r,c,r2,c2])}
if(t==='p'){dr=col==='w'?-1:1;var ini=col==='w'?6:1;
if(dentro(r+dr,c)&&!bd[r+dr][c]){ms.push([r,c,r+dr,c]);
if(r===ini&&!bd[r+2*dr][c])ms.push([r,c,r+2*dr,c])}
for(i=-1;i<=1;i+=2){rr=r+dr;cc=c+i;if(dentro(rr,cc)&&bd[rr][cc]&&color(bd[rr][cc])!==col)ms.push([r,c,rr,cc])}}
else if(t==='n'||t==='k'){var off=t==='n'?[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]
:[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
for(i=0;i<off.length;i++)add(r+off[i][0],c+off[i][1])}
else{var dirs=t==='b'?[[1,1],[1,-1],[-1,1],[-1,-1]]:t==='r'?[[1,0],[-1,0],[0,1],[0,-1]]
:[[1,1],[1,-1],[-1,1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
for(i=0;i<dirs.length;i++){rr=r+dirs[i][0];cc=c+dirs[i][1];
while(dentro(rr,cc)){if(!bd[rr][cc])ms.push([r,c,rr,cc]);
else{if(color(bd[rr][cc])!==col)ms.push([r,c,rr,cc]);break}rr+=dirs[i][0];cc+=dirs[i][1]}}}
return ms}
function aplicar(bd,m){var nb=bd.map(function(f){return f.slice()}),p=nb[m[0]][m[1]];
nb[m[2]][m[3]]=(p==='P'&&m[2]===0)?'Q':(p==='p'&&m[2]===7)?'q':p;nb[m[0]][m[1]]='';return nb}
function enJaque(bd,col){for(var r=0;r<8;r++)for(var c=0;c<8;c++)
if(bd[r][c]===(col==='w'?'K':'k'))return atacada(bd,r,c,col==='w'?'b':'w');return false}
function movsLegales(bd,col){var res=[],r,c,i,ms;
for(r=0;r<8;r++)for(c=0;c<8;c++)if(bd[r][c]&&color(bd[r][c])===col){ms=pseudo(bd,r,c);
for(i=0;i<ms.length;i++)if(!enJaque(aplicar(bd,ms[i]),col))res.push(ms[i])}
res.sort(function(a,b){return (bd[b[2]][b[3]]?VAL[bd[b[2]][b[3]].toLowerCase()]:0)-(bd[a[2]][a[3]]?VAL[bd[a[2]][a[3]].toLowerCase()]:0)});
return res}
function evaluar(bd){var s=0,r,c,p,t,sign,bonus;
for(r=0;r<8;r++)for(c=0;c<8;c++){p=bd[r][c];if(!p)continue;t=p.toLowerCase();sign=esB(p)?1:-1;
bonus=t==='p'?(esB(p)?6-r:r-1)*6:(t==='n'||t==='b')?(3.5-Math.abs(3.5-r)-Math.abs(3.5-c))*4:0;
s+=sign*(VAL[t]+bonus)}return s}
function buscar(bd,prof,turn,alfa,beta){if(prof===0)return evaluar(bd);
var ms=movsLegales(bd,turn),i,v;
if(!ms.length)return enJaque(bd,turn)?(turn==='w'?-99999-prof:99999+prof):0;
if(turn==='w'){v=-1e9;for(i=0;i<ms.length;i++){v=Math.max(v,buscar(aplicar(bd,ms[i]),prof-1,'b',alfa,beta));
alfa=Math.max(alfa,v);if(beta<=alfa)break}return v}
v=1e9;for(i=0;i<ms.length;i++){v=Math.min(v,buscar(aplicar(bd,ms[i]),prof-1,'w',alfa,beta));
beta=Math.min(beta,v);if(beta<=alfa)break}return v}
function pintar(){var h='',r,c,p,cls,jaqW=!fin&&turno==='w'&&enJaque(B,'w'),jaqB=!fin&&turno==='b'&&enJaque(B,'b');
for(r=0;r<8;r++)for(c=0;c<8;c++){p=B[r][c];
cls='sq '+((r+c)%2?'oscura':'clara')+(sel&&sel[0]===r&&sel[1]===c?' sel':'')
+(legales.some(function(m){return m[2]===r&&m[3]===c})?' dest':'')
+(cur[0]===r&&cur[1]===c?' cur':'')+(((jaqW&&p==='K')||(jaqB&&p==='k'))?' jaque':'');
h+='<div class="'+cls+'" onclick="tocar('+r+','+c+')">'+(p?'<span class="'+(esB(p)?'blanca':'negra')+'">'+GL[p]+'</span>':'')+'</div>'}
$('tablero').innerHTML=h;
var cap={w:0,b:0};B.forEach(function(f){f.forEach(function(p){if(p&&p.toLowerCase()!=='k')cap[color(p)]+=VAL[p.toLowerCase()]})});
$('info').textContent='Material: tú '+cap.w+' · bot '+cap.b}
function hacer(m,esBot){if(!esBot)hist.push(B.map(function(f){return f.slice()}));
B=aplicar(B,m);sel=null;legales=[];var rival=esBot?'w':'b',ms=movsLegales(B,rival);
if(!ms.length){fin=true;pintar();
decir(enJaque(B,rival)?(esBot?'♚ ¡Jaque mate! Ganó el bot':'🏆 ¡Jaque mate! ¡GANASTE!'):'🤝 Tablas (rey ahogado)');return}
turno=rival;pintar();
if(esBot)decir(enJaque(B,'w')?'⚠️ ¡Jaque! Tu turno':'👉 Tu turno');
else{decir(enJaque(B,'b')?'⚔️ ¡Jaque al bot! Pensando…':'🤖 Bot pensando…');
var g=gen;setTimeout(function(){if(g===gen&&!fin)bot()},350)}}
function bot(){var ms=movsLegales(B,'b');if(!ms.length)return;
var prof=DIF==='dificil'?3:DIF==='normal'?2:1,m;
if(DIF==='facil'&&Math.random()<0.65)m=ms[Math.floor(Math.random()*ms.length)];
else{var mejor=1e9,i,v;for(i=0;i<ms.length;i++){v=buscar(aplicar(B,ms[i]),prof-1,'w',-1e9,1e9);
if(v<mejor){mejor=v;m=ms[i]}}}
cur=[m[2],m[3]];hacer(m,true)}
function tocar(r,c){cur=[r,c];if(fin||turno!=='w'){pintar();return}
var m=legales.filter(function(x){return x[2]===r&&x[3]===c})[0];
if(m){hacer(m,false);return}
if(B[r][c]&&esB(B[r][c])){sel=[r,c];
legales=movsLegales(B,'w').filter(function(x){return x[0]===r&&x[1]===c})}
else{sel=null;legales=[]}pintar()}
function deshacer(){if(!hist.length||(turno!=='w'&&!fin))return;
gen++;B=hist.pop();turno='w';fin=false;sel=null;legales=[];pintar();decir('↩ Deshecho. Tu turno')}
document.addEventListener('keydown',function(e){var k=e.key;
if(k.indexOf('Arrow')===0){e.preventDefault();
if(k==='ArrowUp')cur[0]=Math.max(0,cur[0]-1);if(k==='ArrowDown')cur[0]=Math.min(7,cur[0]+1);
if(k==='ArrowLeft')cur[1]=Math.max(0,cur[1]-1);if(k==='ArrowRight')cur[1]=Math.min(7,cur[1]+1);pintar()}
else if((k==='Enter'||k===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();tocar(cur[0],cur[1])}});
inicio();
`);

const DAMAS = pagina('🔴 Damas Cocardo', `
#tablero{grid-template-columns:repeat(8,1fr);border:4px solid #5d4037;border-radius:8px;overflow:hidden}
.sq{aspect-ratio:1;display:flex;align-items:center;justify-content:center;cursor:pointer}
.clara{background:#f0d9b5}.oscura{background:#8d6e63}
.ficha{width:80%;height:80%;border-radius:50%;display:flex;align-items:center;justify-content:center;
font-size:clamp(18px,6vw,30px);color:#ffd54f;box-shadow:0 3px 5px #0009,inset 0 0 0 3px #fff5}
.roja{background:radial-gradient(circle at 35% 30%,#ef5350,#b71c1c)}
.negra{background:radial-gradient(circle at 35% 30%,#616161,#111)}
`, `<div id="tablero"></div><button class="btn" onclick="inicio();this.blur()">↻ Nuevo</button><button class="btn" onclick="deshacer();this.blur()">↩ Deshacer</button>
<p class="ayuda">Eres las rojas. Capturar es obligatorio y puedes encadenar saltos; al llegar al fondo coronas 👑. Teclado: flechas + Enter.</p>`, `
const DIF='__DIFICULTAD__';
var B,sel,legales,turno,fin,forzada,cur=[5,0],hist=[],gen=0;
function $(id){return document.getElementById(id)}
function decir(t){$('msg').textContent=t}
function esJug(p){return p==='r'||p==='R'}
function lado(p){return esJug(p)?'r':'b'}
function dentro(r,c){return r>=0&&r<8&&c>=0&&c<8}
function inicio(){gen++;B=[];var r,c;
for(r=0;r<8;r++){B.push([]);for(c=0;c<8;c++)
B[r].push((r+c)%2===1?(r<3?'b':r>4?'r':''):'')}
sel=null;legales=[];turno='r';fin=false;forzada=null;hist=[];cur=[5,0];pintar();
decir('👉 Tu turno (rojas) · '+DIF)}
function movsPieza(bd,r,c,soloCap){var p=bd[r][c];if(!p)return[];
var dirs=(p==='R'||p==='B')?[[-1,-1],[-1,1],[1,-1],[1,1]]:(p==='r'?[[-1,-1],[-1,1]]:[[1,-1],[1,1]]);
var ms=[],i,dr,dc,r2,c2,q;
for(i=0;i<dirs.length;i++){dr=dirs[i][0];dc=dirs[i][1];r2=r+dr;c2=c+dc;
if(!soloCap&&dentro(r2,c2)&&!bd[r2][c2])ms.push([r,c,r2,c2,-1,-1]);
q=dentro(r2,c2)?bd[r2][c2]:'';
if(q&&lado(q)!==lado(p)&&dentro(r+2*dr,c+2*dc)&&!bd[r+2*dr][c+2*dc])
ms.push([r,c,r+2*dr,c+2*dc,r2,c2])}
return ms}
function movs(bd,turn,forz){var caps=[],norm=[],r,c,ms,i;
for(r=0;r<8;r++)for(c=0;c<8;c++){if(!bd[r][c]||lado(bd[r][c])!==turn)continue;
if(forz&&(forz[0]!==r||forz[1]!==c))continue;
ms=movsPieza(bd,r,c,!!forz);
for(i=0;i<ms.length;i++)(ms[i][4]>=0?caps:norm).push(ms[i])}
return caps.length?caps:norm}
function tras(bd,m,turn){var nb=bd.map(function(f){return f.slice()}),p=nb[m[0]][m[1]],corono=false;
nb[m[0]][m[1]]='';if(m[4]>=0)nb[m[4]][m[5]]='';
if(p==='r'&&m[2]===0){p='R';corono=true}if(p==='b'&&m[2]===7){p='B';corono=true}
nb[m[2]][m[3]]=p;
if(m[4]>=0&&!corono&&movsPieza(nb,m[2],m[3],true).length)
return{bd:nb,turno:turn,forzada:[m[2],m[3]]};
return{bd:nb,turno:turn==='r'?'b':'r',forzada:null}}
function evaluar(bd){var s=0,r,c,p;
for(r=0;r<8;r++)for(c=0;c<8;c++){p=bd[r][c];if(!p)continue;
var v=(p==='R'||p==='B')?300:100+(p==='r'?(6-r)*5:(r-1)*5);
s+=esJug(p)?v:-v}return s}
function buscar(bd,prof,turn,forz,alfa,beta){if(prof===0)return evaluar(bd);
var ms=movs(bd,turn,forz),i,v,e;
if(!ms.length)return turn==='r'?-9999-prof:9999+prof;
ms.sort(function(a,b){return (b[4]>=0)-(a[4]>=0)});
if(turn==='r'){v=-1e9;for(i=0;i<ms.length;i++){e=tras(bd,ms[i],turn);
v=Math.max(v,buscar(e.bd,prof-1,e.turno,e.forzada,alfa,beta));alfa=Math.max(alfa,v);
if(beta<=alfa)break}return v}
v=1e9;for(i=0;i<ms.length;i++){e=tras(bd,ms[i],turn);
v=Math.min(v,buscar(e.bd,prof-1,e.turno,e.forzada,alfa,beta));beta=Math.min(beta,v);
if(beta<=alfa)break}return v}
function pintar(){var h='',r,c,p,cls,nr=0,nb=0;
for(r=0;r<8;r++)for(c=0;c<8;c++){p=B[r][c];if(p)esJug(p)?nr++:nb++;
cls='sq '+((r+c)%2?'oscura':'clara')+(sel&&sel[0]===r&&sel[1]===c?' sel':'')
+(legales.some(function(m){return m[2]===r&&m[3]===c})?' dest':'')
+(cur[0]===r&&cur[1]===c?' cur':'');
h+='<div class="'+cls+'" onclick="tocar('+r+','+c+')">'
+(p?'<span class="ficha '+(esJug(p)?'roja':'negra')+'">'+((p==='R'||p==='B')?'👑':'')+'</span>':'')+'</div>'}
$('tablero').innerHTML=h;$('info').textContent='🔴 Tú: '+nr+' · ⚫ Bot: '+nb}
function hacer(m,esBot){if(!esBot&&!forzada)hist.push(B.map(function(f){return f.slice()}));
var e=tras(B,m,turno);B=e.bd;turno=e.turno;forzada=e.forzada;sel=null;legales=[];
if(!movs(B,turno,forzada).length){fin=true;pintar();
decir(turno==='b'?'🏆 ¡GANASTE! El bot no puede mover':'🤖 Ganó el bot');return}
if(turno==='r'&&forzada){sel=forzada;legales=movs(B,'r',forzada)}
pintar();
if(turno==='r')decir(forzada?'🔥 ¡Sigue capturando con esa ficha!':'👉 Tu turno');
else{decir(forzada?'🤖 El bot sigue capturando…':'🤖 Bot pensando…');
var g=gen;setTimeout(function(){if(g===gen&&!fin)bot()},380)}}
function bot(){var ms=movs(B,'b',forzada);if(!ms.length)return;
var prof=DIF==='dificil'?5:DIF==='normal'?3:1,m;
if(DIF==='facil'&&Math.random()<0.7)m=ms[Math.floor(Math.random()*ms.length)];
else{var mejor=1e9,i,v,e;for(i=0;i<ms.length;i++){e=tras(B,ms[i],'b');
v=buscar(e.bd,prof-1,e.turno,e.forzada,-1e9,1e9);
if(v<mejor){mejor=v;m=ms[i]}}}
cur=[m[2],m[3]];hacer(m,true)}
function tocar(r,c){cur=[r,c];if(fin||turno!=='r'){pintar();return}
var m=legales.filter(function(x){return x[2]===r&&x[3]===c})[0];
if(m){hacer(m,false);return}
if(B[r][c]&&esJug(B[r][c])){var ms=movs(B,'r',forzada)
.filter(function(x){return x[0]===r&&x[1]===c});
if(ms.length){sel=[r,c];legales=ms}else{sel=null;legales=[];
decir(forzada?'⚠️ Debes seguir con esa ficha':'⚠️ Esa ficha no puede mover (¿captura obligatoria?)')}}
else{sel=null;legales=[]}pintar()}
function deshacer(){if(!hist.length||(turno!=='r'&&!fin))return;
gen++;B=hist.pop();turno='r';fin=false;forzada=null;sel=null;legales=[];pintar();decir('↩ Deshecho. Tu turno')}
document.addEventListener('keydown',function(e){var k=e.key;
if(k.indexOf('Arrow')===0){e.preventDefault();
if(k==='ArrowUp')cur[0]=Math.max(0,cur[0]-1);if(k==='ArrowDown')cur[0]=Math.min(7,cur[0]+1);
if(k==='ArrowLeft')cur[1]=Math.max(0,cur[1]-1);if(k==='ArrowRight')cur[1]=Math.min(7,cur[1]+1);pintar()}
else if((k==='Enter'||k===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();tocar(cur[0],cur[1])}});
inicio();
`);

const TRESENRAYA = pagina('❌ Tres en Raya Cocardo', `
#tablero{grid-template-columns:repeat(3,1fr);gap:8px;width:min(92vw,360px)}
.celda{aspect-ratio:1;background:#263746;border-radius:16px;display:flex;align-items:center;justify-content:center;
font-size:clamp(44px,16vw,72px);font-weight:900;cursor:pointer}
.x{color:#4fc3f7}.o{color:#ff8a65}.gana{background:#2e7d32}
`, `<div id="tablero"></div><button class="btn" onclick="inicio();this.blur()">↻ Otra ronda</button>
<p class="ayuda">Eres ❌. Toca una casilla, o usa flechas + Enter, o las teclas 1-9.</p>`, `
const DIF='__DIFICULTAD__';
var B,turno,fin,cur=4,ronda=0,puntos={x:0,o:0,e:0},linea=null,gen=0;
var LINEAS=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function $(id){return document.getElementById(id)}
function decir(t){$('msg').textContent=t}
function ganador(b){for(var i=0;i<8;i++){var L=LINEAS[i];
if(b[L[0]]&&b[L[0]]===b[L[1]]&&b[L[1]]===b[L[2]])return{q:b[L[0]],linea:L}}return null}
function libres(b){var r=[];for(var i=0;i<9;i++)if(!b[i])r.push(i);return r}
function minimax(b,esBot,prof,limite){var g=ganador(b);
if(g)return g.q==='O'?10-prof:prof-10;
var lib=libres(b);if(!lib.length||prof>=limite)return 0;
var mejor=esBot?-99:99,i,v;
for(i=0;i<lib.length;i++){b[lib[i]]=esBot?'O':'X';
v=minimax(b,!esBot,prof+1,limite);b[lib[i]]='';
mejor=esBot?Math.max(mejor,v):Math.min(mejor,v)}return mejor}
function inicio(){gen++;ronda++;B=['','','','','','','','',''];fin=false;linea=null;cur=4;
turno=ronda%2===1?'X':'O';pintar();
if(turno==='X')decir('👉 Tu turno ❌ · '+DIF);
else{decir('🤖 Empieza el bot ⭕');var g=gen;
setTimeout(function(){if(g===gen&&!fin)bot()},450)}}
function pintar(){var h='',i;
for(i=0;i<9;i++)h+='<div class="celda '+(B[i]==='X'?'x':'o')
+(linea&&linea.indexOf(i)>=0?' gana':'')+(cur===i?' cur':'')
+'" onclick="tocar('+i+')">'+(B[i]==='X'?'✕':B[i]==='O'?'○':'')+'</div>';
$('tablero').innerHTML=h;
$('info').textContent='🏆 Tú '+puntos.x+' · Bot '+puntos.o+' · Empates '+puntos.e+' · Ronda '+ronda}
function revisar(){var g=ganador(B);
if(g){fin=true;linea=g.linea;
if(g.q==='X'){puntos.x++;decir('🏆 ¡GANASTE!')}else{puntos.o++;decir('🤖 Ganó el bot')}
pintar();return true}
if(!libres(B).length){fin=true;puntos.e++;decir('🤝 Empate');pintar();return true}
return false}
function bot(){var lib=libres(B);if(!lib.length)return;var m;
if(DIF==='facil'&&Math.random()<0.8)m=lib[Math.floor(Math.random()*lib.length)];
else{var limite=DIF==='dificil'?9:3,mejor=-99,i,v;
for(i=0;i<lib.length;i++){B[lib[i]]='O';v=minimax(B,false,1,limite);B[lib[i]]='';
if(v>mejor){mejor=v;m=lib[i]}}}
B[m]='O';cur=m;turno='X';pintar();
if(!revisar())decir('👉 Tu turno ❌')}
function tocar(i){cur=i;if(fin||turno!=='X'||B[i]){pintar();return}
B[i]='X';turno='O';pintar();if(revisar())return;
decir('🤖 Bot pensando…');var g=gen;
setTimeout(function(){if(g===gen&&!fin)bot()},350)}
document.addEventListener('keydown',function(e){var k=e.key,r=Math.floor(cur/3),c=cur%3;
if(k.indexOf('Arrow')===0){e.preventDefault();
if(k==='ArrowUp')r=Math.max(0,r-1);if(k==='ArrowDown')r=Math.min(2,r+1);
if(k==='ArrowLeft')c=Math.max(0,c-1);if(k==='ArrowRight')c=Math.min(2,c+1);
cur=r*3+c;pintar()}
else if(k>='1'&&k<='9')tocar(+k-1);
else if((k==='Enter'||k===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();tocar(cur)}});
inicio();
`);

const MEMORIA = pagina('🧠 Memoria Cocardo', `
#tablero{grid-template-columns:repeat(4,1fr);gap:8px;width:min(94vw,420px)}
.carta{aspect-ratio:3/4;border-radius:12px;background:linear-gradient(145deg,#6a1b9a,#4527a0);
display:flex;align-items:center;justify-content:center;font-size:clamp(30px,11vw,48px);cursor:pointer;
box-shadow:0 3px 6px #0008}
.carta.abierta{background:#fff}.carta.hecha{background:#2e7d32;opacity:.85}
`, `<div id="tablero"></div><button class="btn" onclick="inicio();this.blur()">↻ Nuevo</button>
<p class="ayuda">Encuentra todos los pares. Toca las cartas, o muévete con flechas + Enter.</p>`, `
const DIF='__DIFICULTAD__';
var NPARES=DIF==='facil'?6:DIF==='dificil'?12:8;
var EMOJIS=['🦁','🐼','🦊','🐸','🦉','🐙','🦋','🍓','🍕','🚀','⚽','🎸'];
var cartas,primera,bloqueo,movimientos,parejas,cur=0,t0,reloj,gen=0;
function $(id){return document.getElementById(id)}
function decir(t){$('msg').textContent=t}
function segundos(){return t0?Math.floor((Date.now()-t0)/1000):0}
function inicio(){gen++;clearInterval(reloj);
var mazo=EMOJIS.slice(0,NPARES).concat(EMOJIS.slice(0,NPARES)),i,j,t;
for(i=mazo.length-1;i>0;i--){j=Math.floor(Math.random()*(i+1));t=mazo[i];mazo[i]=mazo[j];mazo[j]=t}
cartas=mazo.map(function(e){return{e:e,abierta:false,hecha:false}});
primera=null;bloqueo=false;movimientos=0;parejas=0;cur=0;t0=0;pintar();
decir('🧠 Encuentra los '+NPARES+' pares · '+DIF)}
function pintar(){var h='',i,c;
for(i=0;i<cartas.length;i++){c=cartas[i];
h+='<div class="carta'+(c.hecha?' hecha':c.abierta?' abierta':'')
+(cur===i?' cur':'')+'" onclick="tocar('+i+')">'
+((c.abierta||c.hecha)?c.e:'🌴')+'</div>'}
$('tablero').innerHTML=h;
$('info').textContent='Pares '+parejas+'/'+NPARES+' · Movimientos '+movimientos+' · ⏱ '+segundos()+'s'}
function tocar(i){cur=i;var c=cartas[i];
if(bloqueo||c.abierta||c.hecha){pintar();return}
if(!t0){t0=Date.now();reloj=setInterval(pintar,1000)}
c.abierta=true;
if(primera===null){primera=i;pintar();return}
movimientos++;var a=cartas[primera],g=gen;
if(a.e===c.e){a.hecha=c.hecha=true;parejas++;primera=null;pintar();
if(parejas===NPARES){clearInterval(reloj);
decir('🏆 ¡GANASTE en '+movimientos+' movimientos y '+segundos()+'s!')}
else decir('✅ ¡Par! '+a.e)}
else{bloqueo=true;pintar();decir('❌ No coinciden…');
setTimeout(function(){if(g!==gen)return;
a.abierta=c.abierta=false;primera=null;bloqueo=false;pintar();decir('👉 Sigue buscando')},800)}}
document.addEventListener('keydown',function(e){var k=e.key,n=cartas.length;
if(k.indexOf('Arrow')===0){e.preventDefault();
if(k==='ArrowLeft')cur=Math.max(0,cur-1);
if(k==='ArrowRight')cur=Math.min(n-1,cur+1);
if(k==='ArrowUp')cur=Math.max(0,cur-4);
if(k==='ArrowDown')cur=Math.min(n-1,cur+4);pintar()}
else if((k==='Enter'||k===' ')&&e.target.tagName!=='BUTTON'){e.preventDefault();tocar(cur)}});
inicio();
`);

const ROMPECABEZAS = pagina('🧩 Rompecabezas Cocardo', `
#tablero{gap:6px;width:min(94vw,420px)}
.pieza{aspect-ratio:1;border-radius:12px;display:flex;align-items:center;justify-content:center;
font-weight:900;color:#fff;text-shadow:0 2px 3px #0009;cursor:pointer;box-shadow:0 3px 6px #0008}
.vacia{background:transparent;box-shadow:inset 0 0 0 2px #ffffff33;cursor:default}
`, `<div id="tablero"></div><button class="btn" onclick="inicio();this.blur()">↻ Mezclar</button>
<p class="ayuda">Ordena los números deslizando fichas al hueco. Toca una ficha vecina, o usa flechas/WASD para deslizar en esa dirección.</p>`, `
const DIF='__DIFICULTAD__';
var N=DIF==='dificil'?4:3;
var B,movimientos,t0,reloj,fin;
function $(id){return document.getElementById(id)}
function decir(t){$('msg').textContent=t}
function segundos(){return t0?Math.floor((Date.now()-t0)/1000):0}
function vecinos(i){var r=Math.floor(i/N),c=i%N,res=[];
if(r>0)res.push(i-N);if(r<N-1)res.push(i+N);
if(c>0)res.push(i-1);if(c<N-1)res.push(i+1);return res}
function inicio(){clearInterval(reloj);
B=[];for(var i=1;i<N*N;i++)B.push(i);B.push(0);
var hueco=N*N-1,previo=-1,pasos=DIF==='facil'?60:DIF==='dificil'?260:140,s,op,j;
for(s=0;s<pasos;s++){op=vecinos(hueco).filter(function(x){return x!==previo});
j=op[Math.floor(Math.random()*op.length)];
B[hueco]=B[j];B[j]=0;previo=hueco;hueco=j}
movimientos=0;t0=0;fin=false;pintar();
decir('🧩 Ordena del 1 al '+(N*N-1)+' · '+N+'×'+N+' · '+DIF)}
function pintar(){var tab=$('tablero');tab.style.gridTemplateColumns='repeat('+N+',1fr)';
var h='',i,v;
for(i=0;i<B.length;i++){v=B[i];
h+=v?'<div class="pieza" style="font-size:'+(N===3?44:34)+'px;background:hsl('
+Math.round(v*360/(N*N))+',70%,45%)" onclick="tocar('+i+')">'+v+'</div>'
:'<div class="pieza vacia"></div>'}
tab.innerHTML=h;
$('info').textContent='Movimientos '+movimientos+' · ⏱ '+segundos()+'s'}
function tocar(i){if(fin)return;var hueco=B.indexOf(0);
if(vecinos(hueco).indexOf(i)<0)return;
if(!t0){t0=Date.now();reloj=setInterval(pintar,1000)}
B[hueco]=B[i];B[i]=0;movimientos++;pintar();
var ok=true;for(var k=0;k<B.length-1;k++)if(B[k]!==k+1)ok=false;
if(ok){fin=true;clearInterval(reloj);
decir('🏆 ¡RESUELTO en '+movimientos+' movimientos y '+segundos()+'s!');pintar()}}
document.addEventListener('keydown',function(e){var k=e.key.toLowerCase(),hueco=B.indexOf(0),
r=Math.floor(hueco/N),c=hueco%N,dest=-1;
// La flecha indica hacia donde se desliza la ficha (entra al hueco).
if(k==='arrowup'||k==='w'){if(r<N-1)dest=hueco+N}
else if(k==='arrowdown'||k==='s'){if(r>0)dest=hueco-N}
else if(k==='arrowleft'||k==='a'){if(c<N-1)dest=hueco+1}
else if(k==='arrowright'||k==='d'){if(c>0)dest=hueco-1}
else return;
e.preventDefault();if(dest>=0)tocar(dest)});
inicio();
`);

export const JUEGOS_HTML3 = {
  ajedrez: { nombre: '♟️ Ajedrez Cocardo', html: AJEDREZ },
  damas: { nombre: '🔴 Damas Cocardo', html: DAMAS },
  tresenraya: { nombre: '❌ Tres en Raya Cocardo', html: TRESENRAYA },
  memoria: { nombre: '🧠 Memoria Cocardo', html: MEMORIA },
  rompecabezas: { nombre: '🧩 Rompecabezas Cocardo', html: ROMPECABEZAS },
};
