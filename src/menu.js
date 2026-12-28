import { config } from './config.js';

const p = config.prefix;

export function menuText() {
  return `┏━━━━━✦ *${config.botName}* ✦━━━━━┓
┃ ⚔️ Bot personal de *${config.ownerName}*
┃ 🔒 Solo responde a su número
┃ ⌨️ Prefijo: *${p}*  ·  Ej: *${p}menu*
┗━━━━━━━━━━━━━━━━━━┛

╭─❖ 📥 *DESCARGAS* ❖─╮
│ 🎵 ${p}play <búsqueda | enlace>
│ 🎬 ${p}mp4 <búsqueda | enlace>
│ 📄 ${p}mp4doc <búsqueda | enlace>
│ 🔎 ${p}ytsearch <búsqueda>
│ 🎶 ${p}tiktok <enlace>
│ 📸 ${p}instagram <enlace>
│ 📘 ${p}facebook <enlace>
│ 🐦 ${p}twitter <enlace>
│ 📌 ${p}pinterest <enlace>
│ 🗂️ ${p}mediafire <enlace>
│ ⬇️ ${p}dl <enlace>
╰────────────────╯

╭─❖ 🎨 *STICKERS Y MEDIA* ❖─╮
│ 🖼️ ${p}sticker (cita foto/video)
│ 🔊 ${p}saud (cita un video)
│    └ Sticker con audio, hasta 30s
│ 🎧 ${p}toaudio (cita un video)
│ 🌄 ${p}toimage (cita un sticker)
╰────────────────╯

╭─❖ 👥 *GRUPO* ❖─╮
│ 📣 ${p}tagall <texto>
│ 🔐 ${p}close · 🔓 ${p}open
│ 👢 ${p}kick @usuario
│ ⭐ ${p}promote @usuario
│ 🌙 ${p}demote @usuario
╰────────────────╯

╭─❖ 🎲 *DIVERSIÓN* ❖─╮
│ 🎲 ${p}dado · 🪙 ${p}moneda
│ 🎱 ${p}8ball <pregunta>
│ 💘 ${p}ship @usuario
╰────────────────╯

╭─❖ ⚙️ *UTILIDADES* ❖─╮
│ 📋 ${p}menu · ⚡ ${p}ping
│ 📊 ${p}status · 🤖 ${p}botinfo
│ 👑 ${p}owner · 🗑️ ${p}del
│ 🖼️ ${p}setbanner (cita foto/GIF)
│    └ ${p}setbanner reset = original
╰────────────────╯

_✦ Ejemplo:_ *${p}play* lofi hip hop
_✦ Las descargas van en stream directo._`;
}

export function botInfoText(state) {
  const uptimeMin = Math.round(process.uptime() / 60);
  return `┏━━✦ *${config.botName}* ✦━━┓
┃ 👑 Dueño: *${config.ownerName}*
┃ 📱 Número: +${config.phoneNumber}
┃ ⌨️ Prefijo: *${p}*
┃ 🔌 WhatsApp: ${state}
┃ ⏱️ Activo hace: ${uptimeMin} min
┃ ☁️ Render · stream directo
┗━━━━━━━━━━━━━━━┛`;
}
