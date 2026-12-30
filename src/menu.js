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

// Menú compacto estilo teto: cabe en el caption de la foto (foto+info juntas).
export function menuText(state = 'conectado') {
  return `Hola! Soy *${config.botName}* 🌸 ᴀǫᴜɪ ᴛɪᴇɴᴇs ʟᴀ ʟɪsᴛᴀ ᴅᴇ ᴄᴏᴍᴀɴᴅᴏs
╭┈ ↷
│✐ 𝓓𝓮𝓿𝓮𝓵𝓸𝓹𝓮𝓭 𝓫𝔂 ${config.ownerName}
│ⴵ Activado » ${uptime()} · ${state} · ${horaArgentina()}
│✧ Comandos » +1010 · ✎ Prefijo » *${p}*
╰─────────────────
• :･ﾟ⊹˚• \`『 Descargas 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}play • ${p}play5 • ${p}playaudio • ${p}mp4* > ✦ YouTube
ᰔᩚ *${p}sp • ${p}sc* <link|nombre> > ✦ Spotify / SoundCloud
ᰔᩚ *${p}dl* <link> > ✦ Descarga global de cualquier sitio
ᰔᩚ *${p}tt • ${p}ig • ${p}fb • ${p}x* <link> · *${p}mf • ${p}mg • ${p}drive*
ᰔᩚ *${p}ytsearch • ${p}ttsearch* <nombre> > ✦ Buscar y elegir
ᰔᩚ *${p}apk • ${p}mcpedl • ${p}imagen • ${p}letra* <nombre>
ᰔᩚ *${p}shazam* (cita un video con música)
ᰔᩚ *${p}historial • ${p}otravez • ${p}ultimas* > ✦ Repetir descargas
• :･ﾟ⊹˚• \`『 Stickers 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}sticker • ${p}saud* > ✦ Sticker y sticker con audio
ᰔᩚ *${p}ttsticker* <link> > ✦ Stickers de comentarios TikTok
ᰔᩚ *${p}pin* <nombre|link> > ✦ Pinterest en álbum
ᰔᩚ *${p}hd* (cita imagen/video) > ✦ Mejora calidad y 60 fps
ᰔᩚ *${p}hug • ${p}kiss • ${p}punch • ${p}angry • ${p}sad* > ✦ +100 reacciones GIF (cita o @)
ᰔᩚ *${p}imagina • ${p}voz • ${p}sinfondo • ${p}musicaia* > ✦ IA: imagen, voz, fondo, música
ᰔᩚ *${p}setbanner* > ✦ Cambia esta foto (cita imagen/GIF)
• :･ﾟ⊹˚• \`『 Juegos y Colección 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}roll • ${p}claim • ${p}harem* > ✦ Colección de personajes
ᰔᩚ *${p}ppt • ${p}ahorcado • ${p}tateti • ${p}slot*
ᰔᩚ *${p}uno • ${p}gd • ${p}snakeio • ${p}viborita* [facil|normal|dificil] > ✦ Juegos HTML
ᰔᩚ *${p}tetris • ${p}pacman • ${p}flappy • ${p}buscaminas • ${p}2048 • ${p}ajedrez • ${p}damas • ${p}tresenraya • ${p}memoria • ${p}rompecabezas • ${p}pinball • ${p}carreras • ${p}naves • ${p}sudoku • ${p}sopadeletras* [facil|normal|dificil] > ✦ Juegos HTML
ᰔᩚ *${p}ascensor* [facil|normal|dificil] > ✦ Terror: cierra a las anomalías, piso 48, rescata 15
ᰔᩚ *${p}uno @usuario* > ✦ UNO 1v1 por privado (resultado al grupo) · ${p}unocarta <n> · ${p}unorobar
• :･ﾟ⊹˚• \`『 Herramientas 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}clima • ${p}dolar • ${p}noticias • ${p}wiki*
ᰔᩚ *${p}recordar • ${p}recordatorios • ${p}notas*
ᰔᩚ *${p}ia • ${p}ayuda • ${p}backup • ${p}botinfo • ${p}ping*
ᰔᩚ *${p}qr • ${p}contraseña • ${p}temporizador • ${p}traducir • ${p}velocidad*
ᰔᩚ *${p}pokemon • ${p}trivia • ${p}horoscopo • ${p}frase* + 500 conversores/calculadoras
ᰔᩚ *${p}reload • ${p}salud • ${p}pfp* > ✦ Conexión, estado, foto de perfil
ᰔᩚ *${p}suertedeldia • ${p}horamundial • ${p}tareas • ${p}armarequipos* > ✦ +80 nuevos livianos
ᰔᩚ *${p}numerooculto • ${p}quizgrupo • ${p}versus • ${p}historialoca • ${p}carrera* > ✦ Juegos de grupo
ᰔᩚ *${p}glitch • ${p}vaporwave • ${p}uwu • ${p}pomodoro • ${p}ideavideo* > ✦ Estilos y generadores
ᰔᩚ *${p}emojiquiz • ${p}cazatesoro • ${p}encuestaflash • ${p}perfilanime • ${p}textoneon* > ✦ Grupo y estilo
ᰔᩚ *${p}palabrasecreta • ${p}verdadofake • ${p}memoriaemojis • ${p}horaen* > ✦ Grupo y utilidades
ᰔᩚ *${p}ocr • ${p}transcribir* (cita media) · *${p}anime • ${p}manga • ${p}futbol • ${p}wallpaper • ${p}titulares* > ✦ APIs
• :･ﾟ⊹˚• \`『 Grupos 』\` •˚⊹:･ﾟ•
ᰔᩚ *bot on • bot off* > ✦ Prende/apaga el bot en este chat
ᰔᩚ *.ver* > ✦ Tu número/ID de WhatsApp
ᰔᩚ *${p}tagall • ${p}admins • ${p}close • ${p}encuesta*
✿ Ej: *${p}play* lofi`;
}

export function botInfoText(state) {
  const mem = process.memoryUsage();
  const mb = (n) => `${(n / 1024 / 1024).toFixed(1)} MB`;
  const total = totalmem();
  const libre = freemem();
  const usoPct = ((total - libre) / total * 100).toFixed(0);
  const barra = '█'.repeat(Math.round(usoPct / 10)) + '░'.repeat(10 - Math.round(usoPct / 10));
  return `• :･ﾟ⊹˚• \`『 Servidor en vivo 』\` •˚⊹:･ﾟ•
ᰔᩚ *RAM del bot:* ${mb(mem.rss)}
> ✦ Heap: ${mb(mem.heapUsed)} / ${mb(mem.heapTotal)}
ᰔᩚ *RAM del servidor:* ${mb(total - libre)} / ${mb(total)} (${usoPct}%)
> ✦ ${barra}
ᰔᩚ *CPU:* ${cpus().length} núcleo(s) · carga ${loadavg()[0].toFixed(2)}
> ✦ Node ${process.version}`;
}
