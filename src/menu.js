import { config } from './config.js';

const p = config.prefix;

export function menuText() {
  return `╭─✦ *${config.botName}* ✦─╮
│ 🤖 Bot personal de *${config.ownerName}*
│ 🔒 Solo responde a su número vinculado
│ ⌨️ Prefijo: *${p}*
╰────────────────╯

╭─「 📥 *DESCARGAS* 」
│ ${p}play <búsqueda | enlace>
│    └ Audio de YouTube en MP3
│ ${p}mp4 <búsqueda | enlace>
│    └ Video de YouTube
│ ${p}mp4doc <búsqueda | enlace>
│    └ Video como documento
│ ${p}ytsearch <búsqueda>
│ ${p}tiktok <enlace>
│ ${p}instagram <enlace>
│ ${p}facebook <enlace>
│ ${p}twitter <enlace>
│ ${p}pinterest <enlace>
│ ${p}mediafire <enlace>
│ ${p}dl <enlace>
│    └ Descarga genérica de cualquier enlace
╰────────────────

╭─「 🎨 *STICKERS Y MEDIA* 」
│ ${p}sticker (cita una imagen/video)
│ ${p}toaudio (cita un video)
│ ${p}toimage (cita un sticker)
╰────────────────

╭─「 👥 *GRUPO* 」
│ ${p}tagall <texto>
│ ${p}close · ${p}open
│ ${p}kick @usuario
│ ${p}promote @usuario
│ ${p}demote @usuario
╰────────────────

╭─「 🎲 *DIVERSIÓN* 」
│ ${p}dado · ${p}moneda
│ ${p}8ball <pregunta>
│ ${p}ship @usuario
╰────────────────

╭─「 ⚙️ *UTILIDADES* 」
│ ${p}menu · ${p}ping · ${p}status
│ ${p}botinfo · ${p}owner
│ ${p}del (cita un mensaje del bot)
╰────────────────

_Ejemplo:_ *${p}play* lofi hip hop
_Las descargas viajan en stream directo, sin guardar archivos._`;
}

export function botInfoText(state) {
  const uptimeMin = Math.round(process.uptime() / 60);
  return `🤖 *${config.botName}*
👑 Dueño: *${config.ownerName}*
📱 Número vinculado: +${config.phoneNumber}
⌨️ Prefijo: *${p}*
🔌 WhatsApp: ${state}
⏱️ Activo hace: ${uptimeMin} min
☁️ Servidor: Render (descargas en streaming)`;
}
