// Juegos HTML autocontenidos (sin dependencias) para enviar como documento
// text/html por WhatsApp: se descargan y se juegan en el celular.
// Cada html trae el placeholder __DIFICULTAD__ (facil|normal|dificil),
// que el bot reemplaza antes de enviar; afecta velocidad/dificultad real.
export const JUEGOS_HTML2 = {
  tetris: { nombre: 'Tetris Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Tetris Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#14142b;color:#fff;text-align:center;padding:8px;touch-action:none;-webkit-user-select:none;user-select:none}
h1{margin:2px;font-size:24px}#wrap{display:flex;gap:10px;justify-content:center;align-items:flex-start}
canvas{background:#0a0a1c;border:3px solid #4a4a8a;border-radius:8px}#cv{width:min(62vw,300px);height:auto}
#side{font-size:15px;text-align:left}#next{width:76px;height:76px}b{font-size:20px}
button{font-size:22px;padding:12px 16px;border:0;border-radius:14px;background:#3a3a7a;color:#fff;margin:3px;font-weight:800;touch-action:none}
button:active{background:#ffb300;color:#222}#msg{font-size:18px;font-weight:800;min-height:24px;color:#ffd54f}
</style></head><body><h1>🧱 Tetris Cocardo</h1><div id="msg">Flechas / botones · Espacio = caída</div>
<div id="wrap"><canvas id="cv" width="300" height="600"></canvas>
<div id="side">Puntos<br><b id="sc">0</b><br>Líneas<br><b id="ln">0</b><br>Nivel<br><b id="lv">1</b><br>Siguiente<br><canvas id="next" width="90" height="90"></canvas><br><button id="pausa">⏸</button><button id="nuevo">↻</button></div></div>
<div><button data-a="l">◀</button><button data-a="r">▶</button><button data-a="d">▼</button><button data-a="u">↻</button><button data-a="h">⬇⬇</button></div>
<script>
const DIF='__DIFICULTAD__';var D=(DIF+'').toLowerCase(),L=/dif|hard|extremo|3/.test(D)?2:/fac|easy|1/.test(D)?0:1;
var W=10,H=20,S=30,cv=document.getElementById('cv'),x=cv.getContext('2d'),nc=document.getElementById('next'),nx=nc.getContext('2d');
var SH=[[[1,1,1,1]],[[1,1],[1,1]],[[0,1,0],[1,1,1]],[[0,1,1],[1,1,0]],[[1,1,0],[0,1,1]],[[1,0,0],[1,1,1]],[[0,0,1],[1,1,1]]];
var CO=['#00e5ff','#ffd600','#d500f9','#00e676','#ff1744','#2979ff','#ff9100'];
var grid,cur,nxt,px,py,score,lines,over,paused,acc,last;
function empty(){var g=[];for(var i=0;i<H;i++)g.push(new Array(W).fill(-1));return g}
function piece(){var i=Math.floor(Math.random()*7);return{t:i,m:SH[i].map(function(r){return r.slice()})}}
function hit(m,ox,oy){for(var j=0;j<m.length;j++)for(var i=0;i<m[j].length;i++){if(!m[j][i])continue;var gx=ox+i,gy=oy+j;if(gx<0||gx>=W||gy>=H)return true;if(gy>=0&&grid[gy][gx]>=0)return true}return false}
function spawn(){cur=nxt||piece();nxt=piece();px=Math.floor((W-cur.m[0].length)/2);py=cur.m.length>1&&!cur.m[0].some(function(v){return v})?-1:0;
if(hit(cur.m,px,py)){over=true;msg('💀 Fin del juego · '+score+' pts')}drawNext()}
function msg(t){document.getElementById('msg').textContent=t}
function rot(m){return m[0].map(function(_,i){return m.map(function(r){return r[i]}).reverse()})}
function move(dx){if(!over&&!paused&&!hit(cur.m,px+dx,py)){px+=dx;draw()}}
function rotate(){if(over||paused)return;var m=rot(cur.m),k=[0,-1,1,-2,2];
for(var i=0;i<k.length;i++)if(!hit(m,px+k[i],py)){cur.m=m;px+=k[i];draw();return}}
function lock(){for(var j=0;j<cur.m.length;j++)for(var i=0;i<cur.m[j].length;i++)if(cur.m[j][i]&&py+j>=0)grid[py+j][px+i]=cur.t;
var cleared=0;for(var y=H-1;y>=0;y--){if(grid[y].every(function(v){return v>=0})){grid.splice(y,1);grid.unshift(new Array(W).fill(-1));cleared++;y++}}
if(cleared){lines+=cleared;score+=[0,100,300,500,800][cleared]*level();msg(cleared===4?'🔥 ¡TETRIS! +'+800*level():'✨ '+cleared+' línea(s)')}spawn();sync();draw()}
function level(){return 1+Math.floor(lines/10)}
function step(){if(over||paused)return;if(!hit(cur.m,px,py+1))py++;else lock();draw()}
function soft(){if(over||paused)return;if(!hit(cur.m,px,py+1)){py++;score++;sync()}else lock();draw()}
function hard(){if(over||paused)return;var d=0;while(!hit(cur.m,px,py+1)){py++;d++}score+=d*2;lock()}
function sync(){document.getElementById('sc').textContent=score;document.getElementById('ln').textContent=lines;document.getElementById('lv').textContent=level()}
function cell(c,gx,gy,t,ghost){c.fillStyle=CO[t];c.globalAlpha=ghost?0.25:1;c.fillRect(gx*S+1,gy*S+1,S-2,S-2);
c.globalAlpha=1;c.fillStyle='rgba(255,255,255,.35)';c.fillRect(gx*S+3,gy*S+3,S-6,6)}
function draw(){x.fillStyle='#0a0a1c';x.fillRect(0,0,300,600);x.strokeStyle='#ffffff14';
for(var i=1;i<W;i++){x.beginPath();x.moveTo(i*S,0);x.lineTo(i*S,600);x.stroke()}
for(var j=0;j<H;j++)for(i=0;i<W;i++)if(grid[j][i]>=0)cell(x,i,j,grid[j][i]);
if(cur&&!over){var gy=py;while(!hit(cur.m,px,gy+1))gy++;
cur.m.forEach(function(r,j){r.forEach(function(v,i){if(v&&gy+j>=0)cell(x,px+i,gy+j,cur.t,true)})});
cur.m.forEach(function(r,j){r.forEach(function(v,i){if(v&&py+j>=0)cell(x,px+i,py+j,cur.t)})})}
if(paused){x.fillStyle='rgba(0,0,0,.6)';x.fillRect(0,0,300,600);x.fillStyle='#fff';x.font='bold 34px sans-serif';x.textAlign='center';x.fillText('⏸ PAUSA',150,300)}}
function drawNext(){nx.fillStyle='#0a0a1c';nx.fillRect(0,0,90,90);if(!nxt)return;
var ox=(3-nxt.m[0].length)/2,oy=(3-nxt.m.length)/2;
nxt.m.forEach(function(r,j){r.forEach(function(v,i){if(v)cell(nx,ox+i,oy+j,nxt.t)})})}
function interval(){return Math.max(80,[820,560,330][L]*Math.pow(0.87,level()-1))}
function loop(t){requestAnimationFrame(loop);if(!last)last=t;var dt=t-last;last=t;
if(!over&&!paused){acc+=dt;while(acc>=interval()){acc-=interval();step()}}}
function reset(){grid=empty();cur=null;nxt=null;score=0;lines=0;over=false;paused=false;acc=0;spawn();sync();draw();msg('¡A jugar! Nivel de caída: '+['suave 🐢','normal','rápido 🔥'][L])}
document.addEventListener('keydown',function(e){var k=e.key;
if(k==='ArrowLeft'||k==='a')move(-1);else if(k==='ArrowRight'||k==='d')move(1);
else if(k==='ArrowDown'||k==='s')soft();else if(k==='ArrowUp'||k==='w')rotate();
else if(k===' '){e.preventDefault();hard()}else if(k==='p'||k==='P')togglePause();
if(k.indexOf('Arrow')===0)e.preventDefault()});
function togglePause(){if(!over){paused=!paused;draw()}}
document.querySelectorAll('[data-a]').forEach(function(b){b.addEventListener('pointerdown',function(e){e.preventDefault();
var a=b.dataset.a;if(a==='l')move(-1);else if(a==='r')move(1);else if(a==='d')soft();else if(a==='u')rotate();else hard()})});
document.getElementById('pausa').onclick=togglePause;document.getElementById('nuevo').onclick=reset;
var tx=0,ty=0;cv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
cv.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
if(Math.abs(dx)<18&&Math.abs(dy)<18)rotate();else if(Math.abs(dx)>Math.abs(dy)){var n=Math.round(dx/28);while(n>0){move(1);n--}while(n<0){move(-1);n++}}
else if(dy>55)hard();else if(dy>18)soft()},{passive:true});
reset();requestAnimationFrame(loop);
</script></body></html>` },

  pacman: { nombre: 'Pac-Man Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Pac-Man Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#050510;color:#fff;text-align:center;padding:8px;touch-action:none;-webkit-user-select:none;user-select:none}
h1{margin:2px;font-size:24px;color:#ffd600}canvas{background:#000;border:3px solid #2121de;border-radius:8px;width:min(94vw,375px);height:auto}
button{font-size:24px;padding:12px 20px;border:0;border-radius:14px;background:#2121de;color:#fff;margin:3px;font-weight:800;touch-action:none}
button:active{background:#ffd600;color:#222}#msg{font-size:17px;font-weight:800;min-height:24px;color:#ffd54f}#hud{font-size:17px;margin:4px}
.pad{display:grid;grid-template-columns:64px 64px 64px;justify-content:center}.pad button{padding:10px 0}
</style></head><body><h1>🟡 Pac-Man Cocardo</h1><div id="hud"></div><div id="msg">Tocá ▶ o una flecha para empezar</div>
<canvas id="cv" width="375" height="375"></canvas>
<div><button id="play">▶</button><button id="nuevo">↻ Nuevo</button></div>
<div class="pad"><span></span><button data-d="0,-1">▲</button><span></span><button data-d="-1,0">◀</button><button data-d="0,1">▼</button><button data-d="1,0">▶</button></div>
<script>
const DIF='__DIFICULTAD__';var D=(DIF+'').toLowerCase(),L=/dif|hard|extremo|3/.test(D)?2:/fac|easy|1/.test(D)?0:1;
var N=15,T=25,cv=document.getElementById('cv'),x=cv.getContext('2d');
var SEG=[[3,2,2,1],[10,2,2,1],[7,2,1,2],[2,5,1,3],[12,5,1,3],[5,5,5,1],[3,8,3,1],[9,8,3,1],[7,10,1,2],[2,11,3,1],[10,11,3,1],[5,13,1,1],[9,13,1,1]];
var wall,dots,left,score,lives,over,running,fright,pac,ghosts,last;
var GC=['#ff1744','#ff80ab','#00e5ff','#ff9100'],DIRS=[[1,0],[-1,0],[0,1],[0,-1]];
function build(){wall=[];dots=[];left=0;
for(var j=0;j<N;j++){wall.push(new Array(N).fill(false));dots.push(new Array(N).fill(0))}
for(var i=0;i<N;i++){wall[0][i]=wall[N-1][i]=wall[i][0]=wall[i][N-1]=true}
SEG.forEach(function(s){for(var j=0;j<s[3];j++)for(var i=0;i<s[2];i++)wall[s[1]+j][s[0]+i]=true});
for(j=1;j<N-1;j++)for(i=1;i<N-1;i++)if(!wall[j][i]){dots[j][i]=1;left++}
[[1,1],[13,1],[1,13],[13,13]].forEach(function(p){dots[p[1]][p[0]]=2})}
function ent(cx,cy){return{x:cx+0.5,y:cy+0.5,dx:1,dy:0,wx:1,wy:0,tile:''}}
function resetPos(){pac=ent(7,12);pac.dx=pac.wx=-1;pac.dy=pac.wy=0;ghosts=[];
var sp=[[7,7],[6,7],[8,7],[7,6]],n=[2,3,4][L];
for(var i=0;i<n;i++){var g=ent(sp[i][0],sp[i][1]);g.dx=DIRS[i][0];g.dy=DIRS[i][1];g.i=i;ghosts.push(g)}fright=0}
function reset(){build();score=0;lives=3;over=false;running=false;resetPos();sync();draw();
msg('Fantasmas: '+[2,3,4][L]+' · tocá ▶ o una flecha')}
function msg(t){document.getElementById('msg').textContent=t}
function sync(){document.getElementById('hud').textContent='Puntos: '+score+' · Vidas: '+'🟡'.repeat(Math.max(0,lives))+' · Puntos restantes: '+left}
function can(nx,ny){var r=0.34,pts=[[nx-r,ny-r],[nx+r,ny-r],[nx-r,ny+r],[nx+r,ny+r]];
for(var i=0;i<4;i++){var tx=Math.floor(pts[i][0]),ty=Math.floor(pts[i][1]);
if(tx<0||ty<0||tx>=N||ty>=N||wall[ty][tx])return false}return true}
function snap(v){return Math.round(v-0.5)+0.5}
function moveEnt(e,sp,dt){var step=sp*dt;
if((e.wx!==e.dx||e.wy!==e.dy)&&can(e.x+e.wx*0.12,e.y+e.wy*0.12)){
if(e.wx!==0)e.y=snap(e.y);else e.x=snap(e.x);e.dx=e.wx;e.dy=e.wy}
if(can(e.x+e.dx*step,e.y+e.dy*step)){e.x+=e.dx*step;e.y+=e.dy*step}
else{if(e.dx!==0)e.x=snap(e.x);else e.y=snap(e.y)}}
function ghostThink(g){var tx=Math.floor(g.x),ty=Math.floor(g.y),key=tx+','+ty;
if(Math.abs(g.x-(tx+0.5))>0.09||Math.abs(g.y-(ty+0.5))>0.09||g.tile===key)return;g.tile=key;
var opts=DIRS.filter(function(d){return !(d[0]===-g.dx&&d[1]===-g.dy)&&can(g.x+d[0]*0.15,g.y+d[1]*0.15)});
if(!opts.length){g.wx=-g.dx;g.wy=-g.dy;return}
var chaseP=[0.35,0.7,0.95][L],pick;
if(fright>0||Math.random()<chaseP){var gx=pac.x+[0,2,-2,0][g.i],gy=pac.y+[0,0,0,2][g.i],best=null;
opts.forEach(function(d){var dist=Math.hypot(g.x+d[0]-gx,g.y+d[1]-gy);
if(best===null||(fright>0?dist>best:dist<best)){best=dist;pick=d}})}
else pick=opts[Math.floor(Math.random()*opts.length)];
g.wx=pick[0];g.wy=pick[1]}
function eat(){var tx=Math.floor(pac.x),ty=Math.floor(pac.y);
if(Math.abs(pac.x-(tx+0.5))<0.4&&Math.abs(pac.y-(ty+0.5))<0.4&&dots[ty][tx]){
if(dots[ty][tx]===2){score+=50;fright=[8,6,4][L];msg('💪 ¡A cazar fantasmas!')}else score+=10;
dots[ty][tx]=0;left--;sync();
if(left<=0){over=true;running=false;msg('🏆 ¡GANASTE! '+score+' pts')}}}
function collide(){for(var i=0;i<ghosts.length;i++){var g=ghosts[i];
if(Math.hypot(g.x-pac.x,g.y-pac.y)<0.62){
if(fright>0){score+=200;msg('👻 ¡Fantasma comido! +200');var ng=ent(7,7);ng.i=g.i;ghosts[i]=ng;sync()}
else{lives--;sync();running=false;
if(lives<=0){over=true;msg('💀 Fin del juego · '+score+' pts')}
else{msg('💥 ¡Te atraparon! Quedan '+lives+' vidas · tocá ▶');resetPos()}return}}}}
function update(dt){if(!running||over)return;
if(fright>0)fright-=dt;
moveEnt(pac,[5.2,5.6,6.0][L],dt);eat();
var gs=[3.1,4.0,4.9][L]*(fright>0?0.55:1);
ghosts.forEach(function(g){ghostThink(g);moveEnt(g,gs,dt)});
collide()}
function draw(){x.fillStyle='#000';x.fillRect(0,0,375,375);
for(var j=0;j<N;j++)for(var i=0;i<N;i++){
if(wall[j][i]){x.fillStyle='#2121de';x.beginPath();x.roundRect(i*T+2,j*T+2,T-4,T-4,6);x.fill()}
else if(dots[j][i]===1){x.fillStyle='#ffb8ae';x.beginPath();x.arc(i*T+12.5,j*T+12.5,3,0,7);x.fill()}
else if(dots[j][i]===2){x.fillStyle='#fff';x.beginPath();x.arc(i*T+12.5,j*T+12.5,7+Math.sin(Date.now()/150)*1.5,0,7);x.fill()}}
ghosts.forEach(function(g){var px=g.x*T,py=g.y*T,fr=fright>0;
x.fillStyle=fr?(fright<2&&Math.floor(Date.now()/200)%2?'#fff':'#2121ff'):GC[g.i];
x.beginPath();x.arc(px,py-2,10,Math.PI,0);x.lineTo(px+10,py+10);
for(var k=0;k<4;k++)x.lineTo(px+10-(k+0.5)*5,py+5),x.lineTo(px+10-(k+1)*5,py+10);
x.closePath();x.fill();x.fillStyle='#fff';
x.beginPath();x.arc(px-4,py-3,3.4,0,7);x.arc(px+4,py-3,3.4,0,7);x.fill();
x.fillStyle=fr?'#ff1744':'#2121de';x.beginPath();
x.arc(px-4+g.dx*1.6,py-3+g.dy*1.6,1.8,0,7);x.arc(px+4+g.dx*1.6,py-3+g.dy*1.6,1.8,0,7);x.fill()});
var a=Math.atan2(pac.dy,pac.dx),mouth=0.28+Math.abs(Math.sin(Date.now()/90))*0.35;
x.fillStyle='#ffd600';x.beginPath();x.moveTo(pac.x*T,pac.y*T);
x.arc(pac.x*T,pac.y*T,11,a+mouth,a-mouth+Math.PI*2);x.closePath();x.fill()}
function loop(t){requestAnimationFrame(loop);if(!last)last=t;var dt=Math.min(0.05,(t-last)/1000);last=t;update(dt);draw()}
function setDir(dx,dy){if(over)return;pac.wx=dx;pac.wy=dy;running=true}
document.addEventListener('keydown',function(e){var k=e.key.toLowerCase(),m={arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0],arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1]};
if(m[k]){e.preventDefault();setDir(m[k][0],m[k][1])}if(k===' '){e.preventDefault();if(!over)running=!running}});
document.querySelectorAll('[data-d]').forEach(function(b){b.addEventListener('pointerdown',function(e){e.preventDefault();
var p=b.dataset.d.split(',');setDir(+p[0],+p[1])})});
document.getElementById('play').onclick=function(){if(!over)running=!running};
document.getElementById('nuevo').onclick=reset;
var tx=0,ty=0;cv.addEventListener('touchstart',function(e){tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
cv.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
if(Math.max(Math.abs(dx),Math.abs(dy))<16)return;
if(Math.abs(dx)>Math.abs(dy))setDir(dx>0?1:-1,0);else setDir(0,dy>0?1:-1)},{passive:true});
reset();requestAnimationFrame(loop);
</script></body></html>` },

  flappy: { nombre: 'Flappy Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Flappy Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#0d2b45;color:#fff;text-align:center;padding:8px;touch-action:none;-webkit-user-select:none;user-select:none}
h1{margin:2px;font-size:24px}canvas{border:3px solid #fff3;border-radius:12px;width:min(94vw,360px);height:auto;background:#70c5ce}
button{font-size:20px;padding:13px 30px;border:0;border-radius:26px;background:#ffb300;color:#222;margin:5px;font-weight:900;touch-action:none}
#msg{font-size:17px;font-weight:800;min-height:24px;color:#ffd54f}
</style></head><body><h1>🐤 Flappy Cocardo</h1><div id="msg">Tocá la pantalla, Espacio o ↑ para volar</div>
<canvas id="cv" width="360" height="520"></canvas>
<div><button id="saltar">🪽 SALTAR</button><button id="nuevo">↻ Nuevo</button></div>
<script>
const DIF='__DIFICULTAD__';var D=(DIF+'').toLowerCase(),L=/dif|hard|extremo|3/.test(D)?2:/fac|easy|1/.test(D)?0:1;
var cv=document.getElementById('cv'),x=cv.getContext('2d'),W=360,H=520,GND=44;
var SPEED=[145,185,238][L],GAP=[178,152,130][L],GRAV=[1250,1400,1550][L],JUMP=[-425,-445,-465][L];
var bird,pipes,score,best=0,state,last,clouds;
try{best=+localStorage.getItem('flappyCocardo')||0}catch(e){}
function reset(){bird={x:82,y:240,vy:0,r:15};pipes=[];score=0;state='listo';
clouds=[];for(var i=0;i<5;i++)clouds.push({x:Math.random()*W,y:30+Math.random()*150,s:14+Math.random()*16});
msg('Velocidad '+['suave 🐢','normal','turbo 🔥'][L]+' · tocá para empezar');draw()}
function msg(t){document.getElementById('msg').textContent=t}
function flap(){if(state==='fin')return;if(state==='listo'){state='jugando';msg('¡Volá entre los tubos!')}
bird.vy=JUMP}
function die(){state='fin';if(score>best){best=score;try{localStorage.setItem('flappyCocardo',best)}catch(e){}}
msg('💥 Fin · Puntos: '+score+' · Récord: '+best+' · tocá ↻')}
function update(dt){clouds.forEach(function(c){c.x-=18*dt;if(c.x<-50){c.x=W+50;c.y=30+Math.random()*150}});
if(state!=='jugando'){if(state==='listo')bird.y=240+Math.sin(Date.now()/300)*9;return}
bird.vy+=GRAV*dt;bird.y+=bird.vy*dt;
var sp=SPEED+Math.min(45,score*2);
if(!pipes.length||pipes[pipes.length-1].x<W-215)
pipes.push({x:W+10,gapY:95+Math.random()*(H-GND-190),passed:false});
pipes.forEach(function(p){p.x-=sp*dt;
if(!p.passed&&p.x+68<bird.x){p.passed=true;score++;msg('Puntos: '+score+' · Récord: '+Math.max(best,score))}});
pipes=pipes.filter(function(p){return p.x>-80});
if(bird.y+bird.r>=H-GND||bird.y-bird.r<=0){bird.y=Math.min(bird.y,H-GND-bird.r);die();return}
for(var i=0;i<pipes.length;i++){var p=pipes[i],top=p.gapY-GAP/2,bot=p.gapY+GAP/2;
if(bird.x+bird.r-3>p.x&&bird.x-bird.r+3<p.x+68&&(bird.y-bird.r+3<top||bird.y+bird.r-3>bot)){die();return}}}
function pipe(px,py,ph,capY){x.fillStyle='#2e9e44';x.fillRect(px,py,68,ph);
x.fillStyle='#43c95e';x.fillRect(px+6,py,14,ph);x.fillStyle='#237a35';x.fillRect(px+50,py,12,ph);
x.fillStyle='#2e9e44';x.fillRect(px-4,capY,76,26);x.strokeStyle='#14532d';x.lineWidth=3;
x.strokeRect(px-4,capY,76,26)}
function draw(){var g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#4ec0e8');g.addColorStop(1,'#b8ecf5');
x.fillStyle=g;x.fillRect(0,0,W,H);x.fillStyle='#fff8';
clouds.forEach(function(c){x.beginPath();x.arc(c.x,c.y,c.s,0,7);x.arc(c.x+c.s,c.y+3,c.s*0.75,0,7);x.arc(c.x-c.s,c.y+4,c.s*0.7,0,7);x.fill()});
pipes.forEach(function(p){var top=p.gapY-GAP/2,bot=p.gapY+GAP/2;
pipe(p.x,0,top,top-26);pipe(p.x,bot,H-GND-bot,bot)});
x.fillStyle='#ded895';x.fillRect(0,H-GND,W,GND);x.fillStyle='#5dbb4d';x.fillRect(0,H-GND,W,14);
x.save();x.translate(bird.x,bird.y);
x.rotate(state==='jugando'?Math.max(-0.45,Math.min(1.15,bird.vy/520)):0);
x.font='36px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('🐤',0,2);x.restore();
x.fillStyle='#fff';x.strokeStyle='#0008';x.lineWidth=5;x.font='900 46px sans-serif';x.textAlign='center';
x.strokeText(score,W/2,58);x.fillText(score,W/2,58);
if(state==='listo'){x.font='800 21px sans-serif';x.fillStyle='#083344';
x.fillText('👆 Tocá para volar',W/2,150)}
if(state==='fin'){x.fillStyle='rgba(0,0,0,.45)';x.fillRect(0,0,W,H);x.fillStyle='#fff';
x.font='900 34px sans-serif';x.fillText('💥 FIN',W/2,215);
x.font='800 22px sans-serif';x.fillText('Puntos: '+score+' · Récord: '+best,W/2,255)}}
function loop(t){requestAnimationFrame(loop);if(!last)last=t;var dt=Math.min(0.04,(t-last)/1000);last=t;update(dt);draw()}
document.addEventListener('keydown',function(e){
if(e.key===' '||e.key==='ArrowUp'||e.key.toLowerCase()==='w'){e.preventDefault();flap()}
if(e.key.toLowerCase()==='r')reset()});
cv.addEventListener('pointerdown',function(e){e.preventDefault();flap()});
document.getElementById('saltar').addEventListener('pointerdown',function(e){e.preventDefault();flap()});
document.getElementById('nuevo').onclick=reset;
reset();requestAnimationFrame(loop);
</script></body></html>` },

  buscaminas: { nombre: 'Buscaminas Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>Buscaminas Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#263238;color:#fff;text-align:center;padding:8px;-webkit-user-select:none;user-select:none}
h1{margin:2px;font-size:24px}#hud{font-size:18px;font-weight:800;margin:5px}#msg{font-size:16px;min-height:42px;color:#ffd54f;font-weight:700}
#grid{display:grid;gap:2px;width:min(96vw,460px);margin:6px auto;touch-action:manipulation}
.c{aspect-ratio:1;border:0;border-radius:4px;background:#546e7a;color:#fff;font-weight:900;padding:0;cursor:pointer;line-height:1}
.c:active{background:#78909c}.open{background:#cfd8dc;color:#263238;cursor:default}.mine{background:#e53935}
button.big{font-size:18px;padding:11px 22px;border:0;border-radius:24px;background:#ffb300;color:#222;margin:4px;font-weight:900}
button.big.on{background:#e53935;color:#fff}
</style></head><body><h1>💣 Buscaminas Cocardo</h1><div id="hud"></div><div id="msg"></div>
<div id="grid"></div>
<div><button class="big" id="flag">🚩 Bandera: OFF</button><button class="big" id="nuevo">↻ Nuevo</button></div>
<p style="font-size:13px;opacity:.85">Tocá para destapar · mantené apretado (o modo 🚩) para bandera · doble toque en un número destapa alrededor · teclado: flechas + Enter, F = bandera</p>
<script>
const DIF='__DIFICULTAD__';var D=(DIF+'').toLowerCase(),L=/dif|hard|extremo|3/.test(D)?2:/fac|easy|1/.test(D)?0:1;
var N=[9,12,16][L],MINES=[10,22,40][L],gridEl=document.getElementById('grid');
var mine,open,flag,started,over,flags,opened,secs,timer,flagMode=false,pressT,suppressUntil=0;
var NC=['','#1565c0','#2e7d32','#c62828','#4527a0','#ad1457','#00838f','#263238','#616161'];
function idx(r,c){return r*N+c}
function neigh(i){var r=Math.floor(i/N),c=i%N,out=[];
for(var dr=-1;dr<=1;dr++)for(var dc=-1;dc<=1;dc++){if(!dr&&!dc)continue;
var nr=r+dr,nc=c+dc;if(nr>=0&&nr<N&&nc>=0&&nc<N)out.push(idx(nr,nc))}return out}
function num(i){return neigh(i).filter(function(j){return mine[j]}).length}
function reset(){mine=new Array(N*N).fill(false);open=new Array(N*N).fill(false);
flag=new Array(N*N).fill(false);started=false;over=false;flags=0;opened=0;secs=0;
clearInterval(timer);gridEl.style.gridTemplateColumns='repeat('+N+',1fr)';gridEl.innerHTML='';
for(var i=0;i<N*N;i++){var b=document.createElement('button');b.className='c';b.dataset.i=i;
b.style.fontSize=(N>12?'13px':N>9?'16px':'20px');gridEl.appendChild(b)}
msg('Tablero '+N+'×'+N+' con '+MINES+' minas · primer toque siempre seguro');sync();render()}
function msg(t){document.getElementById('msg').textContent=t}
function sync(){document.getElementById('hud').textContent='💣 '+(MINES-flags)+' · ⏱ '+secs+'s · destapadas '+opened+'/'+(N*N-MINES)}
function plant(safe){var banned={};banned[safe]=1;neigh(safe).forEach(function(j){banned[j]=1});
var pool=[];for(var i=0;i<N*N;i++)if(!banned[i])pool.push(i);
for(var k=0;k<MINES;k++){var p=Math.floor(Math.random()*pool.length);mine[pool[p]]=true;pool.splice(p,1)}}
function reveal(i){if(open[i]||flag[i])return;open[i]=true;opened++;
if(num(i)===0)neigh(i).forEach(reveal)}
function end(win,hit){over=true;clearInterval(timer);
if(win)msg('🏆 ¡GANASTE en '+secs+'s! Tocá ↻ para otra');
else msg('💥 ¡BOOM! Era una mina · aguantaste '+secs+'s · tocá ↻');render(hit)}
function tap(i){if(over||flag[i]||open[i])return;
if(!started){started=true;plant(i);timer=setInterval(function(){secs++;sync()},1000)}
if(mine[i]){open[i]=true;end(false,i);return}
reveal(i);sync();render();
if(opened===N*N-MINES)end(true,-1)}
function toggleFlag(i){if(over||open[i])return;flag[i]=!flag[i];flags+=flag[i]?1:-1;sync();render()}
function chord(i){if(over||!open[i]||num(i)===0)return;
var ns=neigh(i);if(ns.filter(function(j){return flag[j]}).length!==num(i))return;
for(var k=0;k<ns.length;k++){if(!flag[ns[k]]&&!open[ns[k]]){if(mine[ns[k]]){open[ns[k]]=true;end(false,ns[k]);return}reveal(ns[k])}}
sync();render();if(opened===N*N-MINES)end(true,-1)}
function render(hit){var cells=gridEl.children;
for(var i=0;i<N*N;i++){var b=cells[i],t='',cls='c';
if(flag[i]&&!open[i])t='🚩';
else if(open[i]&&mine[i]){t='💣';cls+=' mine'}
else if(open[i]){cls+=' open';var n=num(i);t=n?n:'';b.style.color=NC[n]}
else if(over&&mine[i])t='💣';
if(i===hit)cls+=' mine';
b.className=cls;b.textContent=t}}
gridEl.addEventListener('click',function(e){var b=e.target.closest('.c');if(!b)return;
if(Date.now()<suppressUntil)return;var i=+b.dataset.i;
if(flagMode)toggleFlag(i);else tap(i)});
gridEl.addEventListener('dblclick',function(e){var b=e.target.closest('.c');if(b)chord(+b.dataset.i)});
gridEl.addEventListener('contextmenu',function(e){e.preventDefault();
var b=e.target.closest('.c');if(b)toggleFlag(+b.dataset.i)});
gridEl.addEventListener('pointerdown',function(e){var b=e.target.closest('.c');if(!b)return;
var i=+b.dataset.i;clearTimeout(pressT);
pressT=setTimeout(function(){suppressUntil=Date.now()+400;toggleFlag(i);
if(navigator.vibrate)navigator.vibrate(40)},450)});
['pointerup','pointerleave','pointercancel'].forEach(function(ev){
gridEl.addEventListener(ev,function(){clearTimeout(pressT)})});
document.addEventListener('keydown',function(e){var a=document.activeElement;
if(!a||!a.classList||!a.classList.contains('c'))return;var i=+a.dataset.i,r=Math.floor(i/N),c=i%N,nr=r,nc=c;
if(e.key==='ArrowLeft')nc=Math.max(0,c-1);else if(e.key==='ArrowRight')nc=Math.min(N-1,c+1);
else if(e.key==='ArrowUp')nr=Math.max(0,r-1);else if(e.key==='ArrowDown')nr=Math.min(N-1,r+1);
else if(e.key.toLowerCase()==='f'){toggleFlag(i);return}else return;
e.preventDefault();gridEl.children[idx(nr,nc)].focus()});
var fb=document.getElementById('flag');
fb.onclick=function(){flagMode=!flagMode;fb.textContent='🚩 Bandera: '+(flagMode?'ON':'OFF');
fb.classList.toggle('on',flagMode)};
document.getElementById('nuevo').onclick=reset;
reset();
</script></body></html>` },

  juego2048: { nombre: '2048 Cocardo', html: `<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no"><title>2048 Cocardo</title><style>
*{box-sizing:border-box}body{margin:0;font-family:sans-serif;background:#faf8ef;color:#776e65;text-align:center;padding:8px;touch-action:none;-webkit-user-select:none;user-select:none}
h1{margin:2px;font-size:34px;color:#8f7a66}#hud{font-size:17px;font-weight:800}
#grid{display:grid;gap:8px;width:min(94vw,400px);margin:10px auto;background:#bbada0;padding:8px;border-radius:10px}
.c{aspect-ratio:1;border-radius:7px;background:#cdc1b4;display:flex;align-items:center;justify-content:center;font-weight:900}
button{font-size:20px;padding:11px 18px;border:0;border-radius:12px;background:#8f7a66;color:#fff;margin:3px;font-weight:900;touch-action:none}
button:active{background:#ffb300;color:#222}#msg{font-size:16px;font-weight:800;min-height:24px;color:#b26a00}
.pad{display:grid;grid-template-columns:64px 64px 64px;justify-content:center}.pad button{padding:9px 0}
</style></head><body><h1>🔢 2048 Cocardo</h1><div id="hud"></div><div id="msg">Deslizá o usá las flechas · juntá iguales hasta 2048</div>
<div id="grid"></div>
<div><button id="undo">↩ Deshacer</button><button id="nuevo">↻ Nuevo</button></div>
<div class="pad"><span></span><button data-d="up">▲</button><span></span><button data-d="left">◀</button><button data-d="down">▼</button><button data-d="right">▶</button></div>
<script>
const DIF='__DIFICULTAD__';var D=(DIF+'').toLowerCase(),L=/dif|hard|extremo|3/.test(D)?2:/fac|easy|1/.test(D)?0:1;
var N=L===0?5:4,P4=[0,0.1,0.35][L],gridEl=document.getElementById('grid');
var board,score,best=0,prev,won,over;
var COL={2:['#eee4da','#776e65'],4:['#ede0c8','#776e65'],8:['#f2b179','#fff'],16:['#f59563','#fff'],
32:['#f67c5f','#fff'],64:['#f65e3b','#fff'],128:['#edcf72','#fff'],256:['#edcc61','#fff'],
512:['#edc850','#fff'],1024:['#edc53f','#fff'],2048:['#edc22e','#fff']};
function spawn(){var free=[];board.forEach(function(v,i){if(!v)free.push(i)});
if(!free.length)return;var i=free[Math.floor(Math.random()*free.length)];
board[i]=Math.random()<P4?4:2}
function reset(){board=new Array(N*N).fill(0);score=0;prev=null;won=false;over=false;
spawn();spawn();gridEl.style.gridTemplateColumns='repeat('+N+',1fr)';
msg(N===5?'Tablero 5×5 tranqui 🐢 · deslizá o flechas':L===2?'Modo difícil 🔥: salen más 4 · deslizá o flechas':'Deslizá o usá las flechas · juntá iguales hasta 2048');
render()}
function msg(t){document.getElementById('msg').textContent=t}
function lines(dir){var out=[];
for(var i=0;i<N;i++){var line=[];
for(var j=0;j<N;j++){var r,c;
if(dir==='left'){r=i;c=j}else if(dir==='right'){r=i;c=N-1-j}
else if(dir==='up'){r=j;c=i}else{r=N-1-j;c=i}
line.push(r*N+c)}out.push(line)}return out}
function move(dir){if(over)return;var before=board.slice(),beforeScore=score,gained=0;
lines(dir).forEach(function(line){var vals=line.map(function(i){return board[i]}).filter(function(v){return v});
var merged=[];for(var k=0;k<vals.length;k++){
if(vals[k]===vals[k+1]){merged.push(vals[k]*2);gained+=vals[k]*2;k++}else merged.push(vals[k])}
while(merged.length<N)merged.push(0);
line.forEach(function(idx,j){board[idx]=merged[j]})});
if(board.every(function(v,i){return v===before[i]}))return;
prev={board:before,score:beforeScore};score+=gained;best=Math.max(best,score);spawn();
if(!won&&board.indexOf(2048)>=0){won=true;msg('🏆 ¡2048! Ganaste · seguí por más si querés')}
if(!canMove()){over=true;msg('💀 Sin movimientos · Puntos: '+score+' · tocá ↻')}
render()}
function canMove(){if(board.some(function(v){return !v}))return true;
for(var r=0;r<N;r++)for(var c=0;c<N;c++){var v=board[r*N+c];
if(c+1<N&&board[r*N+c+1]===v)return true;
if(r+1<N&&board[(r+1)*N+c]===v)return true}return false}
function render(){gridEl.innerHTML='';
board.forEach(function(v){var d=document.createElement('div');d.className='c';
if(v){var col=COL[v]||['#3c3a32','#fff'];d.style.background=col[0];d.style.color=col[1];
d.textContent=v;d.style.fontSize=(v>=1024?24:v>=128?30:36)+'px'}
gridEl.appendChild(d)});
document.getElementById('hud').textContent='Puntos: '+score+' · Récord: '+best}
document.addEventListener('keydown',function(e){var m={arrowleft:'left',a:'left',arrowright:'right',d:'right',arrowup:'up',w:'up',arrowdown:'down',s:'down'};
var dir=m[e.key.toLowerCase()];if(dir){e.preventDefault();move(dir)}});
document.querySelectorAll('[data-d]').forEach(function(b){
b.addEventListener('pointerdown',function(e){e.preventDefault();move(b.dataset.d)})});
document.getElementById('undo').onclick=function(){if(!prev)return;
board=prev.board;score=prev.score;prev=null;over=false;msg('↩ Movimiento deshecho');render()};
document.getElementById('nuevo').onclick=reset;
var tx=0,ty=0;gridEl.addEventListener('touchstart',function(e){
tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
gridEl.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;
if(Math.max(Math.abs(dx),Math.abs(dy))<24)return;
move(Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'down':'up'))},{passive:true});
reset();
</script></body></html>` },
};
