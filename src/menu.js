import { config } from './config.js';
import { totalmem, freemem, cpus, loadavg } from 'node:os';

const p = { toString: () => config.prefix, [Symbol.toPrimitive]: () => config.prefix, get length() { return config.prefix.length; } };

function horaArgentina() {
  return new Date().toLocaleTimeString('es-AR', {
    timeZone: 'America/Buenos_Aires', hour: '2-digit', minute: '2-digit',
  });
}
function uptime() {
  const s = Math.floor(process.uptime());
  return `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m`;
}

// Menú único con resumen corto de para qué sirve cada comando.
// Se manda como texto (no caption) para que WhatsApp no lo corte.
export function menuText(state = 'conectado') {
  const c = (cmd, desc) => `ᰔᩚ *${p}${cmd}* > ✦ ${desc}`;
  return `Hola! Soy *${config.botName}* 🌴 ᴀǫᴜɪ ᴛɪᴇɴᴇs ʟᴀ ʟɪsᴛᴀ ᴅᴇ ᴄᴏᴍᴀɴᴅᴏs
╭┈ ↷
│✐ 𝓓𝓮𝓿𝓮𝓵𝓸𝓹𝓮𝓭 𝓫𝔂 ${config.ownerName}
│ⴵ Activado » ${uptime()} · ${state} · ${horaArgentina()}
│✧ Comandos » +1010 · ✎ Prefijo » *${p}*
╰─────────────────
• :･ﾟ⊹˚• \`『 Descargas 』\` •˚⊹:･ﾟ•
${c('play <nombre|link>', 'música de YouTube en MP3 con portada')}
${c('play5 <nombre>', 'top 5 resultados para elegir')}
${c('playaudio <nombre>', 'canción como nota de voz')}
${c('mp4 <nombre|link>', 'video de YouTube')}
${c('sp <nombre|link>', 'canción con tarjeta de Spotify')}
${c('sc <nombre|link>', 'canción de SoundCloud')}
${c('dl <link>', 'descarga global de cualquier sitio')}
${c('tt <link>', 'video de TikTok sin marca')}
${c('ig <link>', 'reel o post de Instagram')}
${c('fb <link>', 'video de Facebook')}
${c('x <link>', 'video de X/Twitter')}
${c('mf <link>', 'archivo de MediaFire')}
${c('mg <link>', 'archivo de MEGA')}
${c('drive <link>', 'archivo de Google Drive')}
${c('ytsearch <nombre>', 'busca en YouTube y elegís por número')}
${c('ttsearch <nombre>', 'busca en TikTok y elegís por número')}
${c('apk <nombre>', 'descarga una app Android')}
${c('mcpedl <nombre>', 'addons y mapas de Minecraft PE')}
${c('imagen <nombre>', 'álbum de imágenes de la búsqueda')}
${c('letra <canción>', 'letra de una canción')}
${c('shazam', 'reconoce la canción de un video citado')}
${c('historial', 'tus últimas descargas')}
${c('otravez', 'repite la última descarga al instante')}
${c('ultimas', 'últimas canciones que pediste')}
• :･ﾟ⊹˚• \`『 Stickers e IA 』\` •˚⊹:･ﾟ•
${c('sticker', 'sticker de la imagen/video citado (atajo ¢s)')}
${c('saud', 'sticker con audio del video citado')}
${c('ttsticker <link>', 'stickers de comentarios de un TikTok')}
${c('pin <nombre|link>', '4 imágenes de Pinterest en álbum')}
${c('pinvideo <nombre|link>', '4 videos de Pinterest en álbum')}
${c('hd', 'mejora la imagen citada o el video a 60 fps')}
${c('hug · kiss · punch · angry · sad', '+100 reacciones GIF citando o con @')}
${c('imagina <texto>', 'genera una imagen con IA')}
${c('voz <texto>', 'nota de voz con tu texto')}
${c('sinfondo', 'quita el fondo de la imagen citada')}
${c('musicaia <texto>', 'genera música con IA')}
${c('upscale', 'agranda la imagen citada x2/x4')}
${c('editar <texto>', 'edita la imagen citada con IA')}
${c('personaje <nombre>', 'habla como Gojo, Yuta, Luffy y más')}
${c('reconocer', 'la IA describe la imagen citada')}
${c('ocr', 'saca el texto de la imagen citada')}
${c('transcribir', 'pasa un audio citado a texto')}
${c('setbanner', 'cambia la foto del menú (cita imagen/GIF)')}
• :･ﾟ⊹˚• \`『 Juegos y Colección 』\` •˚⊹:･ﾟ•
${c('roll · claim · harem', 'colección de personajes anime')}
${c('ppt', 'piedra, papel o tijera contra el bot')}
${c('ahorcado', 'adivina la palabra letra a letra')}
${c('tateti', 'ta-te-ti contra el bot')}
${c('slot', 'tragamonedas de emojis')}
${c('uno · gd · snakeio · viborita', 'juegos HTML descargables')}
${c('tetris · pacman · flappy · buscaminas · 2048', 'clásicos HTML descargables')}
${c('ajedrez · damas · tresenraya · memoria', 'juegos de mesa HTML')}
${c('rompecabezas · pinball · carreras · naves', 'más juegos HTML')}
${c('sudoku · sopadeletras', 'juegos de lógica HTML')}
${c('ascensor', 'terror HTML: cerrá a las anomalías hasta el piso 48')}
${c('uno @usuario', 'UNO 1v1 con cartas por privado')}
${c('unocarta <n> · unorobar', 'jugar o robar en tu UNO 1v1')}
${c('numerooculto · quizgrupo · versus', 'juegos para el grupo')}
${c('historialoca · carrera · cazatesoro', 'más juegos de grupo')}
${c('palabrasecreta · verdadofake · emojiquiz', 'adivinanzas para el grupo')}
• :･ﾟ⊹˚• \`『 Herramientas 』\` •˚⊹:･ﾟ•
${c('ia <pregunta>', 'habla con la IA de Cocardo')}
${c('clima <ciudad>', 'clima actual y pronóstico')}
${c('dolar', 'cotización del dólar en Argentina')}
${c('noticias · titulares', 'titulares del momento')}
${c('wiki <tema>', 'resumen de Wikipedia')}
${c('recordar <tiempo> <texto>', 'recordatorio que sobrevive reinicios')}
${c('recordatorios · notas', 'tus recordatorios y notas guardadas')}
${c('ayuda <comando>', 'para qué sirve un comando, con ejemplo')}
${c('backup', 'respaldo de tus datos del bot')}
${c('botinfo · ping · salud', 'estado y velocidad del bot')}
${c('qr <texto>', 'genera un código QR')}
${c('contraseña', 'genera una contraseña segura')}
${c('temporizador <tiempo>', 'cuenta regresiva con aviso')}
${c('traducir <texto>', 'traduce a otro idioma')}
${c('velocidad', 'test de velocidad del servidor')}
${c('pokemon · anime · manga', 'fichas de Pokémon, anime y manga')}
${c('futbol · deportes', 'resultados y noticias deportivas')}
${c('wallpaper <nombre>', 'fondos de pantalla en álbum')}
${c('trivia · horoscopo · frase', 'preguntas, horóscopo y frases')}
${c('reload', 'reinicia la conexión de WhatsApp')}
${c('pfp @usuario', 'foto de perfil de alguien')}
${c('suertedeldia · horamundial', 'tu suerte de hoy y la hora en el mundo')}
${c('tareas · armarequipos', 'lista de tareas y equipos al azar')}
${c('glitch · vaporwave · uwu · textoneon', 'estilos de texto')}
${c('pomodoro · ideavideo · perfilanime', 'enfoque, ideas y perfil anime')}
${c('encuestaflash · memoriaemojis · horaen', 'encuestas y utilidades rápidas')}
ᰔᩚ *+500 conversores y calculadoras* > ✦ unidades, monedas, fechas y más (probá *${p}ayuda* <comando>)
• :･ﾟ⊹˚• \`『 Grupos 』\` •˚⊹:･ﾟ•
ᰔᩚ *bot on · bot off* > ✦ prende/apaga el bot en este chat
ᰔᩚ *.ver* > ✦ tu número/ID de WhatsApp
${c('tagall', 'menciona a todos en el grupo')}
${c('admins', 'lista los administradores')}
${c('close', 'cierra o abre el grupo (admins)')}
${c('encuesta <pregunta>', 'encuesta con opciones en el grupo')}
✿ Ej: *${p}play* lofi · o sin prefijo: *cocardo descarga lofi*`;
}

export function botInfoText(state, prefijoUsado) {
  const mem = process.memoryUsage();
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  const total = totalmem();
  const libre = freemem();
  const usoPct = ((total - libre) / total * 100).toFixed(0);
  const prefijos = config.prefixes?.length ? config.prefixes : [config.prefix];
  const usado = prefijoUsado || config.prefix;
  const nombreCorto = String(config.botName || 'Cocardo').split(/\s+/)[0];
  const dueno = String(config.ownerName || 'Jonathan').split('|')[0].trim();
  const sufijo = String(config.pairingNumber || '').slice(-4);
  return `✿  Informacion del Bot *${nombreCorto}*

✿ *Nombre corto:* ${nombreCorto}
✿ *Nombre largo:* ${config.botName}
✎ *Prefijo usado:* ${usado}
✎ *Prefijos disponibles:* ${prefijos.join(' , ')}

❒ *Host:* Cloady
❒ *Conectado a:* WhatsApp${sufijo ? ` ····${sufijo}` : ''} · ${state || 'conectado'}
❒ *Tipo:* Bot personal
❒ *Dueño:* ${dueno}

ᰔᩚ *RAM del bot:* ${mb(mem.rss)}
> ✦ Heap: ${mb(mem.heapUsed)} / ${mb(mem.heapTotal)}
ᰔᩚ *RAM del servidor:* ${mb(total - libre)} / ${mb(total)} (${usoPct}%)
ᰔᩚ *CPU:* ${cpus().length} núcleo(s) · carga ${loadavg()[0].toFixed(2)}
> ✦ Node ${process.version} · activo ${uptime()}`;
}
