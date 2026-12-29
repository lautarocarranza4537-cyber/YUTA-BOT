import { config } from './config.js';

const p = config.prefix;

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
│✧ Comandos » +300 · ✎ Prefijo » *${p}*
╰─────────────────
• :･ﾟ⊹˚• \`『 Descargas 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}play • ${p}mp4* > ✦ Música/video de YouTube
ᰔᩚ *${p}tiktok • ${p}instagram • ${p}facebook*
ᰔᩚ *${p}dl • ${p}mediafire • ${p}ytsearch*
• :･ﾟ⊹˚• \`『 Stickers 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}sticker • ${p}saud* > ✦ Sticker y sticker con audio
ᰔᩚ *${p}setbanner* > ✦ Cambia esta foto (cita imagen/GIF)
• :･ﾟ⊹˚• \`『 Economía y Juegos 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}perfil • ${p}diario • ${p}tienda • ${p}apostar*
ᰔᩚ *${p}roll • ${p}claim • ${p}ppt • ${p}ahorcado • ${p}slot*
• :･ﾟ⊹˚• \`『 Herramientas 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}clima • ${p}dolar • ${p}noticias • ${p}wiki*
ᰔᩚ *${p}recordar • ${p}notas • ${p}ping • ${p}status*
• :･ﾟ⊹˚• \`『 Grupos 』\` •˚⊹:･ﾟ•
ᰔᩚ *${p}tagall • ${p}admins • ${p}close • ${p}encuesta*
✿ *${p}menu2* = todos los comandos · Ej: *${p}play* lofi`;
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
