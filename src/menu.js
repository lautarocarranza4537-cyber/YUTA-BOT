import { config } from './config.js';

const p = config.prefix;

function horaArgentina() {
  return new Date().toLocaleTimeString('es-AR', {
    timeZone: 'America/Buenos_Aires', hour: '2-digit', minute: '2-digit',
  });
}

export function menuText(state = 'conectado') {
  return `┏━━━━━━━━━━━━━━━━━━┓
┃ 🌸⚔️ *${config.botName}* ⚔️🌸
┃ ✦ _Energía maldita rosa_ ✦
┃ 🔌 ${state} · 🕐 ${horaArgentina()} · ⌨️ *${p}*
┗━━━━━━━━━━━━━━━━━━┛

╭─🌸 *DESCARGAS* 🌸─╮
│ 🎵 ${p}play · 🎬 ${p}mp4 · 📄 ${p}mp4doc
│ 🔎 ${p}ytsearch · 🎶 ${p}tiktok
│ 📸 ${p}instagram · 📘 ${p}facebook
│ 🐦 ${p}twitter · 📌 ${p}pinterest
│ 🗂️ ${p}mediafire · ⬇️ ${p}dl <enlace>
╰────────────────╯

╭─🌸 *STICKERS Y MEDIA* 🌸─╮
│ 🖼️ ${p}sticker · 🔊 ${p}saud (30s)
│ 🎧 ${p}toaudio · 🌄 ${p}toimage
│ 🎨 ${p}gris ${p}sepia ${p}bass ${p}lento
╰────────────────╯

╭─🌸 *ECONOMÍA Y JUEGOS* 🌸─╮
│ 🧙 ${p}perfil · 🪙 ${p}diario ${p}trabajar
│ 🏪 ${p}tienda · 🎰 ${p}apostar · 🏆 ${p}ranking
│ 🎮 ${p}ppt ${p}ahorcado ${p}tateti ${p}slot
│ 🎲 ${p}dado ${p}moneda ${p}8ball ${p}ship
╰────────────────╯

╭─🌸 *UTILIDADES* 🌸─╮
│ 🌤️ ${p}clima · 💱 ${p}dolar · 📰 ${p}noticias
│ 📚 ${p}wiki · 🔳 ${p}qr · 🌐 ${p}traducir
│ ⏰ ${p}recordar · 📝 ${p}notas
│ ⚡ ${p}ping · 📊 ${p}status · 👑 ${p}owner
╰────────────────╯

╭─🌸 *GRUPO Y MÁS* 🌸─╮
│ 📣 ${p}tagall · 🔐 ${p}close · 🔓 ${p}open
│ 🖼️ ${p}setbanner (cita foto/GIF)
│ 📋 ${p}menu2 = +150 comandos extra
╰────────────────╯

✿ _Ejemplo:_ *${p}play* lofi hip hop`;
}

export function botInfoText(state) {
  const uptimeMin = Math.round(process.uptime() / 60);
  return `┏━━━━━━━━━━━━━━━━━━┓
┃ 🌸⚔️ *${config.botName}* ⚔️🌸
┃ 👑 Dueño: *${config.ownerName}*
┃ 📱 Número: +${config.phoneNumber}
┃ ⌨️ Prefijo: *${p}*
┃ 🔌 WhatsApp: ${state}
┃ 🕐 Hora: ${horaArgentina()} (Argentina)
┃ ⏱️ Activo hace: ${uptimeMin} min
┃ ☁️ Render · stream directo
┃ 📋 Comandos: +190 (ver ${p}menu2)
┗━━━━━━━━━━━━━━━━━━┛`;
}
