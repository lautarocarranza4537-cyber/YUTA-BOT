import { config } from './config.js';

const p = config.prefix;

function horaArgentina() {
  return new Date().toLocaleTimeString('es-AR', {
    timeZone: 'America/Buenos_Aires', hour: '2-digit', minute: '2-digit',
  });
}
function uptime() {
  const s = Math.floor(process.uptime());
  return `${Math.floor(s / 3600)}h ${Math.floor(s % 3600 / 60)}m ${s % 60}s`;
}

const seccion = (titulo, descripcion, items) =>
  `• :･ﾟ⊹˚• \`『 ${titulo} 』\` •˚⊹:･ﾟ•\n❍ ${descripcion}\n` +
  items.map(([cmds, desc]) => `ᰔᩚ *${cmds}*\n> ✦ ${desc}`).join('\n');

export function menuText(state = 'conectado') {
  return `Hola! Soy *${config.botName}*, ᴀǫᴜɪ ᴛɪᴇɴᴇs ʟᴀ ʟɪsᴛᴀ ᴅᴇ ᴄᴏᴍᴀɴᴅᴏs 🌸
╭┈ ↷
│✐ 𝓓𝓮𝓿𝓮𝓵𝓸𝓹𝓮𝓭 𝓫𝔂 ${config.ownerName}
│✐ ꒷ꕤ💎ദ ᴇɴᴇʀɢɪᴀ ᴍᴀʟᴅɪᴛᴀ ʀᴏsᴀ ෴
│ⴵ Activado » ${uptime()}
│✰ Estado » ${state} · ${horaArgentina()}
│✧ Comandos » +300
│✎ Prefijo usado » *${p}*
╰─────────────────

${seccion('Info-Bot', 'Comandos para ver estado e información del Bot.', [
  [`${p}help • ${p}menu`, 'Ver la lista de comandos del Bot.'],
  [`${p}menu2`, 'Ver los +150 comandos extra.'],
  [`${p}creador`, 'Contacto del creador del Bot.'],
  [`${p}status • ${p}estado`, 'Ver el estado actual del Bot.'],
  [`${p}infobot`, 'Ver la información completa del Bot.'],
  [`${p}ping`, 'Ver la velocidad de respuesta del Bot.'],
  [`${p}ayuda`, 'Ayuda de un comando. Ej: ' + p + 'ayuda play'],
])}

${seccion('Descargas', 'Comandos de descargas para varios archivos.', [
  [`${p}play • ${p}mp4`, 'Descarga música/video de YouTube.'],
  [`${p}ytmp3 • ${p}ytmp4`, 'Descarga de YouTube mediante url.'],
  [`${p}dl`, 'Descargador universal (YT, TK, FB, IG…).'],
  [`${p}tiktok • ${p}tt`, 'Descarga videos de TikTok.'],
  [`${p}instagram • ${p}ig`, 'Descarga contenido de Instagram.'],
  [`${p}facebook • ${p}fb`, 'Descarga videos de Facebook.'],
  [`${p}twitter • ${p}x`, 'Descargar un video de Twitter/X.'],
  [`${p}mediafire • ${p}mf`, 'Descargar un archivo de MediaFire.'],
  [`${p}ytsearch`, 'Realiza búsquedas de YouTube.'],
])}

${seccion('Stickers', 'Comandos para creaciones de stickers etc.', [
  [`${p}sticker • ${p}s`, 'Crea stickers de imagen/video.'],
  [`${p}saud`, 'Crea stickers con audio (hasta 30s).'],
  [`${p}toimage`, 'Convierte stickers en imagen.'],
  [`${p}setbanner`, 'Cambia el banner del menú (cita foto/GIF).'],
])}

${seccion('Economía', 'Comandos de economía y rpg para ganar monedas.', [
  [`${p}trabajar • ${p}diario`, 'Trabaja y reclama tu recompensa.'],
  [`${p}tienda • ${p}comprar`, 'Compra objetos con tus monedas.'],
  [`${p}apostar • ${p}slot`, 'Apuesta tus monedas y prueba tu suerte.'],
  [`${p}perfil • ${p}ranking`, 'Ver tu nivel y el ranking.'],
  [`${p}roll • ${p}claim • ${p}harem`, 'Gacha de personajes.'],
])}

${seccion('Herramientas', 'Comandos de herramientas con muchas funciones.', [
  [`${p}clima • ${p}dolar • ${p}noticias`, 'Datos en vivo.'],
  [`${p}wiki • ${p}traducir • ${p}qr`, 'Buscar, traducir y crear QR.'],
  [`${p}recordar • ${p}notas`, 'Recordatorios y notas personales.'],
  [`${p}calcular`, 'Calcular todo tipo de ecuaciones.'],
])}

${seccion('Grupos', 'Comandos de grupos para una mejor gestión.', [
  [`${p}tagall`, 'Menciona a todos los usuarios.'],
  [`${p}admins • ${p}infogrupo`, 'Admins e información del grupo.'],
  [`${p}close • ${p}open`, 'Cierra o abre el grupo.'],
  [`${p}encuesta`, 'Crea una encuesta.'],
  [`${p}advertir • ${p}mute`, 'Advertencias y silencios.'],
])}

✿ _Ejemplo:_ *${p}play* lofi hip hop`;
}

export function botInfoText(state) {
  return `• :･ﾟ⊹˚• \`『 Info-Bot 』\` •˚⊹:･ﾟ•
❍ Información completa de *${config.botName}*
ᰔᩚ *Owner:* ${config.ownerName}
> ✦ Número: +${config.phoneNumber}
ᰔᩚ *Estado:* ${state}
> ✦ Activado hace ${uptime()} · ${horaArgentina()}
ᰔᩚ *Prefijo:* ${p}
> ✦ Comandos: +300 · Render · stream directo`;
}
