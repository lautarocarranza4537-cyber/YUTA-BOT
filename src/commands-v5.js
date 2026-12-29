// Cocardo Bot v5: 50 comandos livianos (lógica local o APIs gratuitas sin key).
import { randomUUID, createHash } from 'node:crypto';
import { config } from './config.js';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const need = (input, ej) => { if (!input) throw new Error(`Ejemplo: *${p}${ej}*`); return input; };
const num = (input, ej) => { const n = parseFloat(String(need(input, ej)).replace(',', '.')); if (!Number.isFinite(n)) throw new Error(`Ejemplo: *${p}${ej}*`); return n; };
async function apiJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(12_000), headers: { 'user-agent': 'CocardoBot' } });
  if (!r.ok) throw new Error('La API no respondió, prueba de nuevo.');
  return r.json().catch(() => { throw new Error('La API no respondió, prueba de nuevo.'); });
}

export const V5_COMMANDS = {};
const cmd = (names, fn) => { for (const n of [].concat(names)) V5_COMMANDS[n] = fn; };
const say = (texts) => async ({ reply }) => reply({ text: pick([].concat(texts)) });

// Diversión local
cmd(['frase'], say(['🌸 “La energía maldita crece cuando proteges a alguien.”','⚔️ “No importa cuántas veces caigas, levántate una más.”','💪 “El esfuerzo de hoy es la fuerza de mañana.”','🌙 “Descansa, mañana también se lucha.”','🔥 “Hazlo con miedo, pero hazlo.”']));
cmd(['refran'], say(['📜 “Más vale tarde que nunca.”','📜 “A caballo regalado no se le miran los dientes.”','📜 “El que madruga, Dios lo ayuda.”','📜 “No hay mal que por bien no venga.”','📜 “Camarón que se duerme, se lo lleva la corriente.”']));
cmd(['adivinanza'], say(['🤔 Tengo agujas pero no coso, tengo números pero no cuento. ¿Qué soy? ||El reloj||','🤔 Blanca por dentro, verde por fuera. Si quieres que te lo diga, espera. ||La pera||','🤔 Cuanto más quitas, más grande se hace. ||El agujero||']));
cmd(['verdad'], say(['🎯 ¿Cuál es tu mayor vergüenza?','🎯 ¿A quién le escribiste último y qué dijiste?','🎯 ¿Cuál es tu miedo más tonto?','🎯 ¿Qué canción cantas en la ducha?']));
cmd(['reto'], say(['🔥 Manda un audio cantando 10 segundos.','🔥 Cambia tu foto de perfil por 1 hora.','🔥 Escribe sin usar la letra E por 5 mensajes.','🔥 Manda tu último sticker.']));
cmd(['compatibilidad'], async ({ input, reply }) => { const t = need(input, 'compatibilidad Ana y Luis'); await reply({ text: `💘 Compatibilidad de *${t}*: *${Math.floor(Math.random() * 101)}%*` }); });
cmd(['numerosuerte'], async ({ reply }) => reply({ text: `🍀 Tu número de la suerte: *${1 + Math.floor(Math.random() * 100)}*` }));
cmd(['loteria'], async ({ reply }) => { const s = new Set(); while (s.size < 6) s.add(1 + Math.floor(Math.random() * 49)); await reply({ text: `🎰 Lotería: *${[...s].sort((a,b)=>a-b).join(' · ')}*` }); });
cmd(['ppt2','piedrapapeltijera'], async ({ input, reply }) => { const opts=['piedra','papel','tijera']; const yo=pick(opts); const tu=(input||'').toLowerCase(); if(!opts.includes(tu)) throw new Error(`Ejemplo: *${p}ppt2* piedra`); const gana={piedra:'tijera',papel:'piedra',tijera:'papel'}; await reply({text:`✊ Tú: ${tu} · Yo: ${yo}\n${tu===yo?'🤝 Empate':gana[tu]===yo?'🏆 ¡Ganaste!':'💀 Gané yo'}`}); });
cmd(['horoscopo'], async ({ input, reply }) => { const signo=need(input,'horoscopo aries'); await reply({text:`♈ *${signo}*: ${pick(['hoy la suerte te acompaña, aprovecha.','cuida tu energía, descansa.','una sorpresa llega por mensaje.','buen día para descargar música.','evita discusiones, respira.'])}`}); });
cmd(['consejo'], async ({ reply }) => { const d=await apiJson('https://api.adviceslip.com/advice'); await reply({text:`💡 ${d.slip.advice}`}); });
cmd(['gatito'], async ({ reply }) => { const d=await apiJson('https://api.thecatapi.com/v1/images/search'); await reply({image:{url:d[0].url},caption:'🐱 Gatito para ti'}); });
cmd(['perrito'], async ({ reply }) => { const d=await apiJson('https://dog.ceo/api/breeds/image/random'); await reply({image:{url:d.message},caption:'🐶 Perrito para ti'}); });
cmd(['trivia'], async ({ reply }) => { const d=await apiJson('https://opentdb.com/api.php?amount=1&type=multiple'); const q=d.results[0]; const ops=[q.correct_answer,...q.incorrect_answers].sort(()=>Math.random()-0.5); await reply({text:`🧠 ${q.question.replace(/&quot;/g,'"').replace(/&#039;/g,"'")}\n${ops.map((o,i)=>`${i+1}. ${o}`).join('\n')}\n||Respuesta: ${q.correct_answer}||`}); });

// Texto
cmd(['mayusculas'], async ({input,reply})=>reply({text:need(input,'mayusculas hola').toUpperCase()}));
cmd(['minusculas'], async ({input,reply})=>reply({text:need(input,'minusculas HOLA').toLowerCase()}));
cmd(['capitalizar'], async ({input,reply})=>reply({text:need(input,'capitalizar hola mundo').replace(/\b\w/g,c=>c.toUpperCase())}));
cmd(['contarpalabras'], async ({input,reply})=>{const t=need(input,'contarpalabras hola mundo');await reply({text:`🔢 ${t.trim().split(/\s+/).length} palabras · ${t.length} caracteres`});});
cmd(['ascii'], async ({input,reply})=>{const t=need(input,'ascii hola');await reply({text:`🔡 ${[...t].map(c=>c.charCodeAt(0)).join(' ')}`});});
cmd(['binariotexto'], async ({input,reply})=>{const t=need(input,'binariotexto hola');await reply({text:`💻 ${[...t].map(c=>c.charCodeAt(0).toString(2).padStart(8,'0')).join(' ')}`});});
cmd(['hextexto'], async ({input,reply})=>{const t=need(input,'hextexto hola');await reply({text:`💻 ${Buffer.from(t).toString('hex')}`});});
cmd(['base64encode'], async ({input,reply})=>reply({text:`🔐 ${Buffer.from(need(input,'base64encode hola')).toString('base64')}`}));
cmd(['base64decode'], async ({input,reply})=>reply({text:`🔓 ${Buffer.from(need(input,'base64decode aG9sYQ=='),'base64').toString()}`}));
cmd(['uuid'], async ({reply})=>reply({text:`🆔 \`${randomUUID()}\``}));
cmd(['md5'], async ({input,reply})=>reply({text:`🔑 ${createHash('md5').update(need(input,'md5 hola')).digest('hex')}`}));
cmd(['sha256'], async ({input,reply})=>reply({text:`🔑 ${createHash('sha256').update(need(input,'sha256 hola')).digest('hex')}`}));
cmd(['colorrandom'], async ({reply})=>{const c='#'+Math.floor(Math.random()*0xffffff).toString(16).padStart(6,'0');await reply({text:`🎨 Color: *${c}*`});});
cmd(['emoji'], async ({reply})=>reply({text:pick(['😀','🔥','🌸','⚔️','💀','🤣','😎','🥰','👻','🚀'])}));
cmd(['kaomoji'], async ({reply})=>reply({text:pick(['(づ｡•́‿•̀｡)づ','(✿◠‿◠)','(╯°□°)╯︵ ┻━┻','¯\\_(ツ)_/¯','(¬‿¬)','ʕ•ᴥ•ʔ'])}));

// Matemáticas / conversores
cmd(['imc'], async ({input,reply})=>{const [kg,m]=need(input,'imc 70 1.75').split(/\s+/).map(Number);if(!kg||!m)throw new Error(`Ejemplo: *${p}imc* 70 1.75`);const v=kg/(m*m);await reply({text:`⚖️ IMC: *${v.toFixed(1)}* (${v<18.5?'bajo peso':v<25?'normal':v<30?'sobrepeso':'obesidad'})`});});
cmd(['edad'], async ({input,reply})=>{const f=new Date(need(input,'edad 2000-05-20').trim().split(/\s+/)[0]);if(isNaN(f))throw new Error(`Ejemplo: *${p}edad* 2000-05-20`);const hoy=new Date();let e=hoy.getFullYear()-f.getFullYear();if(hoy<new Date(hoy.getFullYear(),f.getMonth(),f.getDate()))e--;await reply({text:`🎂 Edad: *${e} años*`});});
cmd(['diaspara'], async ({input,reply})=>{const f=new Date(need(input,'diaspara 2026-12-25').trim().split(/\s+/)[0]);if(isNaN(f))throw new Error(`Ejemplo: *${p}diaspara* 2026-12-25`);await reply({text:`📅 Faltan *${Math.ceil((f-Date.now())/86400000)} días*`});});
cmd(['kmamph'], async ({input,reply})=>reply({text:`🚗 ${num(input,'kmamph 100')} km/h = *${(num(input,'kmamph 100')*0.621371).toFixed(1)} mph*`}));
cmd(['millasakm'], async ({input,reply})=>reply({text:`🚗 ${num(input,'millasakm 60')} millas = *${(num(input,'millasakm 60')*1.60934).toFixed(1)} km*`}));
cmd(['celsiusaf'], async ({input,reply})=>reply({text:`🌡️ ${num(input,'celsiusaf 30')}°C = *${(num(input,'celsiusaf 30')*9/5+32).toFixed(1)}°F*`}));
cmd(['fahrenheitac'], async ({input,reply})=>reply({text:`🌡️ ${num(input,'fahrenheitac 86')}°F = *${((num(input,'fahrenheitac 86')-32)*5/9).toFixed(1)}°C*`}));
cmd(['metrosapies'], async ({input,reply})=>reply({text:`📏 ${num(input,'metrosapies 2')} m = *${(num(input,'metrosapies 2')*3.28084).toFixed(2)} pies*`}));
cmd(['litrosagalones'], async ({input,reply})=>reply({text:`⛽ ${num(input,'litrosagalones 10')} L = *${(num(input,'litrosagalones 10')*0.264172).toFixed(2)} galones*`}));
cmd(['porcentaje'], async ({input,reply})=>{const [a,b]=need(input,'porcentaje 20 150').split(/\s+/).map(Number);if(!a||!b)throw new Error(`Ejemplo: *${p}porcentaje* 20 150`);await reply({text:`📊 ${a}% de ${b} = *${(a*b/100).toFixed(2)}*`});});
cmd(['regladetres'], async ({input,reply})=>{const [a,b,c]=need(input,'regladetres 2 10 5').split(/\s+/).map(Number);if(!a||!b||!c)throw new Error(`Ejemplo: *${p}regladetres* 2 10 5`);await reply({text:`📐 ${a} → ${b}, ${c} → *${(b*c/a).toFixed(2)}*`});});
cmd(['promedio2'], async ({input,reply})=>{const ns=need(input,'promedio2 5 8 10').split(/[\s,]+/).map(Number).filter(Number.isFinite);if(!ns.length)throw new Error(`Ejemplo: *${p}promedio2* 5 8 10`);await reply({text:`📊 Promedio: *${(ns.reduce((x,y)=>x+y,0)/ns.length).toFixed(2)}*`});});
cmd(['romano'], async ({input,reply})=>{let n=Math.floor(num(input,'romano 2026'));if(n<1||n>3999)throw new Error('Número entre 1 y 3999.');const t=[[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];let r='';for(const[v,s]of t)while(n>=v){r+=s;n-=v;}await reply({text:`🏛️ *${r}*`});});
cmd(['semanadelano'], async ({reply})=>{const d=new Date();const ini=new Date(d.getFullYear(),0,1);await reply({text:`📅 Semana *${Math.ceil(((d-ini)/86400000+ini.getDay()+1)/7)}* del año`});});

// Info / APIs verificadas
cmd(['pokemon'], async ({input,reply})=>{const q=need(input,'pokemon pikachu').toLowerCase();const d=await apiJson(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(q)}`).catch(()=>{throw new Error('Pokémon no encontrado.');});await reply({image:{url:d.sprites.front_default},caption:`⚡ *${d.name}* #${d.id}\nTipo: ${d.types.map(t=>t.type.name).join(', ')}\nAltura: ${d.height/10} m · Peso: ${d.weight/10} kg`});});
cmd(['criptoprecio'], async ({input,reply})=>{const id=(input||'bitcoin').trim().toLowerCase();const d=await apiJson(`https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(id)}&vs_currencies=usd,ars`);if(!d[id])throw new Error('Cripto no encontrada (usa bitcoin, ethereum, solana…).');await reply({text:`🪙 *${id}*: $${d[id].usd} USD · $${d[id].ars} ARS`});});
cmd(['feriados'], async ({reply})=>{const y=new Date().getFullYear();const d=await apiJson(`https://date.nager.at/api/v3/PublicHolidays/${y}/AR`);const hoy=new Date().toISOString().slice(0,10);const prox=d.filter(f=>f.date>=hoy).slice(0,5);await reply({text:`🇦🇷 *Próximos feriados*\n${prox.map(f=>`• ${f.date} — ${f.localName}`).join('\n')}`});});
cmd(['capital'], async ({input,reply})=>{const pais=need(input,'capital argentina').toLowerCase();const caps={argentina:'Buenos Aires',chile:'Santiago',peru:'Lima','perú':'Lima',mexico:'Ciudad de México','méxico':'Ciudad de México',colombia:'Bogotá',espana:'Madrid','españa':'Madrid',brasil:'Brasilia',uruguay:'Montevideo',paraguay:'Asunción',bolivia:'Sucre',ecuador:'Quito',venezuela:'Caracas',francia:'París',italia:'Roma',alemania:'Berlín',japon:'Tokio','japón':'Tokio'};await reply({text:caps[pais]?`🏙️ Capital de *${pais}*: *${caps[pais]}*`:'No tengo ese país en mi lista corta.'});});
cmd(['bandera'], async ({input,reply})=>{const pais=need(input,'bandera argentina').toLowerCase();const b={argentina:'🇦🇷',chile:'🇨🇱',peru:'🇵🇪','perú':'🇵🇪',mexico:'🇲🇽','méxico':'🇲🇽',colombia:'🇨🇴',espana:'🇪🇸','españa':'🇪🇸',brasil:'🇧🇷',uruguay:'🇺🇾',paraguay:'🇵🇾',bolivia:'🇧🇴',ecuador:'🇪🇨',venezuela:'🇻🇪'};await reply({text:b[pais]||'No tengo esa bandera en mi lista corta.'});});
cmd(['efemeride'], say(['📅 Un día como hoy nació alguien que cambió la historia.','📅 Hoy es buen día para hacer historia tú.','🌸 Cada día cuenta: hoy también.']));
cmd(['signo'], async ({input,reply})=>{const f=new Date(need(input,'signo 2000-05-20').trim().split(/\s+/)[0]);if(isNaN(f))throw new Error(`Ejemplo: *${p}signo* 2000-05-20`);const d=f.getUTCDate(),m=f.getUTCMonth()+1;const s=[[19,'Capricornio'],[18,'Acuario'],[20,'Piscis'],[19,'Aries'],[20,'Tauro'],[20,'Géminis'],[22,'Cáncer'],[22,'Leo'],[22,'Virgo'],[22,'Libra'],[21,'Escorpio'],[21,'Sagitario'],[31,'Capricornio']];await reply({text:`♈ Tu signo: *${d<=s[m-1][0]?s[m-1][1]:s[m][1]}*`});});
cmd(['zodiacochino'], async ({input,reply})=>{const y=Math.floor(num(input,'zodiacochino 2000'));await reply({text:`🐉 Zodíaco chino: *${['Rata','Buey','Tigre','Conejo','Dragón','Serpiente','Caballo','Cabra','Mono','Gallo','Perro','Cerdo'][((y-4)%12+12)%12]}*`});});
cmd(['generacion'], async ({input,reply})=>{const y=Math.floor(num(input,'generacion 2005'));await reply({text:`👥 *${y<1965?'Boomer':y<1981?'Gen X':y<1997?'Millennial':y<2013?'Gen Z':'Gen Alpha'}*`});});
cmd(['cuentaregresiva'], async ({input,reply})=>{const f=new Date(need(input,'cuentaregresiva 2026-12-31').trim().split(/\s+/)[0]);if(isNaN(f))throw new Error(`Ejemplo: *${p}cuentaregresiva* 2026-12-31`);const ms=f-Date.now();await reply({text:`⏳ ${Math.floor(ms/86400000)}d ${Math.floor(ms/3600000)%24}h ${Math.floor(ms/60000)%60}m`});});
