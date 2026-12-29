import { config } from './config.js';

const p = config.prefix;

export function menuText() {
  return `🌸⚔️ *${config.botName}* ⚔️🌸
✦ _Energía maldita rosa_ ✦
👑 Owner: *${config.ownerName}* · 🔒 Solo su número
⌨️ Prefijo: *${p}* — ej: *${p}menu*

╭━━━🌸 *DESCARGAS* 🌸━━━╮
┃ 🎵 ${p}play <búsqueda | enlace>
┃ 🎬 ${p}mp4 <búsqueda | enlace>
┃ 📄 ${p}mp4doc <búsqueda | enlace>
┃ 🔎 ${p}ytsearch <búsqueda>
┃ 🎶 ${p}tiktok · 📸 ${p}instagram
┃ 📘 ${p}facebook · 🐦 ${p}twitter
┃ 📌 ${p}pinterest · 🗂️ ${p}mediafire
┃ ⬇️ ${p}dl <enlace>
╰━━━━━━━━━━━━━━━━╯

╭━━━🌸 *STICKERS* 🌸━━━╮
┃ 🖼️ ${p}sticker — cita foto/video
┃ 🔊 ${p}saud — cita un video
┃    └ sticker con audio, hasta 30s
┃ 🎧 ${p}toaudio — cita un video
┃ 🌄 ${p}toimage — cita un sticker
╰━━━━━━━━━━━━━━━━╯

╭━━━🌸 *GRUPO* 🌸━━━╮
┃ 📣 ${p}tagall <texto>
┃ 🔐 ${p}close · 🔓 ${p}open
┃ 👢 ${p}kick @usuario
┃ ⭐ ${p}promote · 🌙 ${p}demote
╰━━━━━━━━━━━━━━━━╯

╭━━━🌸 *DIVERSIÓN* 🌸━━━╮
┃ 🎲 ${p}dado · 🪙 ${p}moneda
┃ 🎱 ${p}8ball <pregunta>
┃ 💘 ${p}ship @usuario
╰━━━━━━━━━━━━━━━━╯

╭━━━🌸 *UTILIDADES* 🌸━━━╮
┃ 📋 ${p}menu · ⚡ ${p}ping
┃ 📊 ${p}status · 🤖 ${p}botinfo
┃ 👑 ${p}owner · 🗑️ ${p}del
┃ 🖼️ ${p}setbanner — cita foto/GIF
┃    └ ${p}setbanner reset = original
╰━━━━━━━━━━━━━━━━╯

✿ _Ejemplo:_ *${p}play* lofi hip hop
✿ _Descargas en stream directo, sin guardar archivos._
✿ _+100 comandos extra: prueba ${p}hola, ${p}chiste, ${p}clima Córdoba, ${p}qr, ${p}ppt piedra…_`;
}

export function botInfoText(state) {
  const uptimeMin = Math.round(process.uptime() / 60);
  return `🌸⚔️ *${config.botName}* ⚔️🌸
👑 Dueño: *${config.ownerName}*
📱 Número: +${config.phoneNumber}
⌨️ Prefijo: *${p}*
🔌 WhatsApp: ${state}
⏱️ Activo hace: ${uptimeMin} min
☁️ Render · stream directo`;
}
