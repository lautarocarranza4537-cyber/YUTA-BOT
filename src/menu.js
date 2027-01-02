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
  const d = Math.floor(s / 86400);
  const h = Math.floor(s % 86400 / 3600);
  const m = Math.floor(s % 3600 / 60);
  const seg = s % 60;
  return d ? `${d}d ${h}h ${m}m` : `${h}h ${m}m ${seg}s`;
}

// Categorías del menú (estilo teto, adaptado a Cocardo): cada entrada
// es [comandos con alias, descripción]. Se listan los comandos
// principales; el resto (conversores, reacciones, juegos HTML) se
// busca con ayuda <comando> y se avisa explícito al final.
export const CATEGORIAS = [
  ['Info-Bot', 'Comandos para ver estado e información del Bot.', [
    ['help • menu', 'Ver la lista de comandos del Bot.'],
    ['creador • owner', 'Contacto del creador del Bot.'],
    ['status • estado • botinfo • infobot', 'Ver el estado e información completa del Bot.'],
    ['p • ping', 'Ver la velocidad de respuesta del Bot.'],
    ['sug • newcommand', 'Sugiere un nuevo comando.'],
    ['reporte • reportar', 'Reporta alguna falla o problema del Bot.'],
    ['ayuda <comando>', 'Para qué sirve un comando, con ejemplo.'],
    ['salud', 'Salud del servidor en vivo.'],
    ['lista', 'Lista nativa de comandos para tocar y ejecutar.'],
    ['evento <título> | <fecha>', 'Evento de WhatsApp con Voy/No voy.'],
    ['fijar', 'Fija el mensaje citado por 7 días.'],
    ['copiar <texto>', 'Botón para copiar texto o link.'],
    ['canal', 'Ver tu canal de WhatsApp predeterminado (solo owner).'],
    ['enviar', 'Publica en tu canal la media citada o texto (solo owner).'],
    ['subirvoz', 'Sube el audio citado a tu estado como nota de voz (solo owner).'],
  ]],
  ['Buscadores', 'Comandos para realizar búsquedas en distintas plataformas.', [
    ['tiktoksearch • tiktoks', 'Buscador de videos de TikTok.'],
    ['ytsearch • yts', 'Realiza búsquedas de YouTube.'],
    ['ttsearch', 'Busca en TikTok y elegís por número.'],
    ['githubsearch', 'Buscador de usuarios de GitHub.'],
    ['pin • pinterest', 'Buscador de imágenes de Pinterest (4 en carrusel).'],
    ['pinvideo • pinvid', 'Buscador de videos de Pinterest (4 en carrusel).'],
    ['imagen • image', 'Buscador de imágenes.'],
    ['anime • animeinfo', 'Buscador de información de anime/manga.'],
    ['manga • pokemon', 'Fichas de manga y Pokémon.'],
    ['npmjs', 'Buscador de npmjs.'],
    ['mfsearch • mediafiresearch', 'Buscador de archivos en MediaFire.'],
    ['wiki', 'Resumen de Wikipedia.'],
    ['wallpaper', 'Fondos de pantalla en álbum.'],
  ]],
  ['Descargas', 'Comandos de descargas para varios archivos.', [
    ['dl • aio', 'Descargador universal (YT, TK, FB, IG, Spotify...).'],
    ['play • play2', 'Descarga música de YouTube como nota de voz con ondas y portada.'],
    ['play5', 'Top 5 resultados para elegir.'],
    ['audio', 'Como play pero solo el audio, sin tarjeta ni info.'],
    ['mp4 • ytmp4', 'Descarga video de YouTube.'],
    ['ytmp3', 'Descarga música de YouTube mediante url.'],
    ['tiktok • tt', 'Descarga videos de TikTok sin marca.'],
    ['tikaudio • ttaudio', 'Descargar el MP3 de un video de TikTok.'],
    ['tiktokrandom • ttrandom', 'Descarga un video aleatorio de TikTok.'],
    ['mediafire • mf', 'Descargar un archivo de MediaFire.'],
    ['mega • mg', 'Descargar un archivo de MEGA.'],
    ['gdrive • drive', 'Descargar archivos por Google Drive.'],
    ['fb • facebook', 'Descarga videos de Facebook.'],
    ['twitter • x', 'Descargar un video de Twitter/X.'],
    ['ig • instagram', 'Descarga contenido de Instagram.'],
    ['sc • soundcloud', 'Descargar música de SoundCloud.'],
    ['spotify • sp', 'Canción con tarjeta de Spotify.'],
    ['gitclone', 'Descarga un repositorio de GitHub en ZIP.'],
    ['apk • modapk', 'Descarga un apk de Aptoide.'],
    ['mcpedl', 'Mods/addons de Minecraft Bedrock.'],
    ['historial • otravez • ultimas', 'Tus descargas recientes y repetir la última.'],
  ]],
  ['Stickers', 'Comandos para creaciones de stickers etc.', [
    ['sticker • s', 'Crea stickers de imagen/video (álbum incluido).'],
    ['saud • saudio • stickeraudio', 'Crea stickers con audio (hasta 20s).'],
    ['ttsticker', 'Stickers de comentarios de un TikTok.'],
    ['setmeta • delmeta', 'Establece tu pack y autor para los stickers.'],
    ['wm', 'Cambia el pack/autor de un sticker citado.'],
    ['qc', 'Crea stickers con texto estilo cita.'],
    ['brat • ttp • attp', 'Crea stickers con texto (attp animado).'],
    ['emojimix', 'Fusiona 2 emojis para crear un sticker.'],
    ['toimg • img', 'Convierte stickers en imagen.'],
    ['pfp • getpic', 'Obtén la foto de perfil de un usuario.'],
    ['setbanner', 'Cambia la foto del menú (cita imagen/GIF).'],
  ]],
  ['Herramientas', 'Comandos de herramientas con muchas funciones.', [
    ['ia • iamemoria • iavoz on/off', 'IA que lee citados/audios y conoce comandos. iavoz on = solo audios, iavoz off = solo texto.'],
    ['imagina', 'Genera una imagen con IA.'],
    ['editar • aibanana', 'Edita la imagen citada con IA.'],
    ['hd • enhance • remini', 'Mejora la calidad de una imagen o video.'],
    ['sinfondo • removebg', 'Quitar el fondo a una imagen.'],
    ['upscale', 'Agranda la imagen citada x2/x4.'],
    ['reconocer • ocr • transcribir', 'IA que describe, lee texto y transcribe audios.'],
    ['voz • musicaia', 'Nota de voz y música generada con IA.'],
    ['personaje', 'Habla como Gojo, Luffy y más.'],
    ['calcular • cal', 'Calcular ecuaciones.'],
    ['clima • tiempo', 'Ver el clima de una ciudad.'],
    ['horario', 'Ver el horario global de los países.'],
    ['dolar • noticias • titulares', 'Cotización y titulares del momento.'],
    ['futbol • deportes', 'Resultados y noticias deportivas.'],
    ['letra', 'Cambia la fuente de las letras.'],
    ['lyrics • lyric', 'Ver la letra de una canción.'],
    ['shazam • whatmusic', 'Descubre el nombre de canciones o vídeos.'],
    ['fake • fakereply', 'Crea un mensaje falso de broma de un usuario.'],
    ['sendvoice • sendptt', 'Reenviar un audio como nota de voz.'],
    ['ss • ssweb', 'Ver el estado de una página web.'],
    ['length • tamaño', 'Cambia el tamaño de imágenes y vídeos.'],
    ['say • decir', 'Repetir un mensaje.'],
    ['todoc', 'Crea documentos de audio, imágenes y vídeos.'],
    ['qr • contraseña • temporizador', 'QR, contraseñas seguras y cuenta regresiva.'],
    ['traducir • velocidad', 'Traduce textos y test de velocidad.'],
    ['recordar • recordatorios • notas', 'Recordatorios y notas que sobreviven reinicios.'],
    ['backup • restaurar', 'Respaldo de tus datos del bot.'],
    ['reload', 'Recarga el bot sin cerrar la sesión (cancela descargas).'],
  ]],
  ['Perfil', 'Comandos de perfil para ver y configurar tu estado.', [
    ['profile • perfilcocardo', 'Muestra tu perfil de usuario.'],
    ['level • lvl', 'Ver tu nivel y experiencia actual.'],
    ['lb • lboard', 'Top de usuarios con más experiencia y nivel.'],
    ['marry • divorce', 'Propón matrimonio o divórciate.'],
    ['setgenre • delgenre', 'Establece o borra tu género en el perfil.'],
    ['setbirth • delbirth', 'Establece o borra tu fecha de nacimiento.'],
    ['setdescription • deldescription', 'Establece o borra tu descripción.'],
    ['confesar • confesiones', 'Confiesa algo de manera anónima.'],
  ]],
  ['Grupos', 'Comandos de grupos para una mejor gestión de ellos.', [
    ['bot on • bot off', 'Solo owner: prende/apaga el bot en este chat. Apagado, solo responde al owner.'],
    ['config', 'Ver opciones de configuración de grupos.'],
    ['tag • hidetag • tagall • invocar', 'Envia un mensaje mencionando a todos.'],
    ['gp • infogrupo • grupo', 'Ver la información del grupo.'],
    ['linea • listonline', 'Miembros y admins del grupo.'],
    ['setwelcome • setbye', 'Mensaje de bienvenida/despedida personalizado.'],
    ['link', 'El bot envia el link del grupo.'],
    ['admins • admin', 'Mencionar a los admins para solicitar ayuda.'],
    ['restablecer • revoke', 'Restablecer el enlace del grupo.'],
    ['grupo abrir • grupo cerrar', 'Abre o cierra el grupo (solo owner).'],
    ['kick', 'Elimina un usuario de un grupo.'],
    ['add • añadir • agregar', 'Invita a un usuario a tu grupo.'],
    ['promote • demote', 'Dar o quitar administrador.'],
    ['gpbanner • groupimg', 'Cambiar la imagen del grupo.'],
    ['gpname • groupname', 'Cambiar el nombre del grupo.'],
    ['gpdesc • groupdesc', 'Cambiar la descripción del grupo.'],
    ['advertir • warn • unwarn • advlist', 'Advertencias a usuarios.'],
    ['mute • unmute', 'Silenciar o desilenciar un usuario (registro).'],
    ['encuesta • poll', 'Crea una encuesta.'],
    ['delete • del', 'Elimina mensajes citados.'],
    ['fantasmas • kickfantasmas', 'Lista de inactivos y sacarlos (con confirmación).'],
    ['unbanchat', 'Desbanear el Bot del chat o grupo.'],
  ]],
  ['Juegos', 'Comandos de juegos para jugar con tus amigos.', [
    ['amistad • amigorandom', 'Hacer amigos con un juego.'],
    ['chiste • consejo • facto • frase', 'Chistes, consejos, factos y frases.'],
    ['formarpareja • formarpareja5 • formartrio', 'Forma parejas y tríos del grupo.'],
    ['iq • personalidad • ship • pareja', 'IQ, personalidad y compatibilidad.'],
    ['meme • morse • nombreninja', 'Memes, código morse y nombre ninja.'],
    ['piropo • pregunta', 'Piropos y respuestas del oráculo.'],
    ['sorteo • top', 'Sorteos y tops de personas.'],
    ['ahorcado • genio • mates • matematicas', 'Adivinanzas y matemáticas.'],
    ['ppt • pvp • suit', 'Piedra, papel o tijeras contra el bot o un rival.'],
    ['sopa • buscarpalabra', 'Sopa de letras.'],
    ['ttt • delttt', 'Tres en raya contra Cocardo.'],
    ['tateti • slot • trivia', 'Ta-te-ti, tragamonedas y trivia.'],
    ['uno • gd • snakeio • viborita', 'Juegos HTML descargables.'],
    ['tetris • pacman • flappy • buscaminas • 2048', 'Clásicos HTML descargables.'],
    ['ajedrez • damas • memoria • sudoku', 'Juegos de mesa y lógica HTML.'],
    ['ascensor', 'Terror HTML: cerrá a las anomalías hasta el piso 48.'],
    ['uno @usuario', 'UNO 1v1 con cartas por privado.'],
  ]],
  ['Anime', 'Comandos de reacciones de anime.', [
    ['hug • abrazar', 'Dar un abrazo.'],
    ['kiss • muak • besar', 'Dar un beso.'],
    ['punch • golpear • slap • bofetada', 'Golpes de broma con GIF.'],
    ['angry • enojado • sad • triste • cry • llorar', 'Emociones con GIF.'],
    ['dance • bailar • sing • cantar • laugh • reír', 'Diversión con GIF.'],
    ['pat • acariciar • cuddle • acurrucar', 'Cariño con GIF.'],
    ['+100 reacciones más', 'En inglés y español, citando o con @.'],
  ]],
  ['Colección', 'Comandos de colección de personajes.', [
    ['roll • rollwaifu • rw', 'Personaje anime aleatorio.'],
    ['claim • reclamar', 'Reclamar un personaje.'],
    ['harem • waifus', 'Ver tus personajes reclamados.'],
    ['charimage • wimage', 'Imagen aleatoria de un personaje.'],
    ['charinfo • winfo', 'Información de un personaje.'],
    ['gachainfo • ginfo', 'Información de tu colección.'],
    ['slist • serielist', 'Series de la colección.'],
    ['setclaimmsg • setfav • delfav', 'Mensaje de claim y favorito.'],
  ]],
];

// Menú único estilo teto, en UN mensaje con banner en vista previa
// grande (lo adjunta commands.js). Cacheado: solo se regenera si
// cambia estado, prefijo, nombre, total o el minuto de uptime.
let cacheMenu = { clave: '', texto: '' };
export function menuText(state = 'conectado', opts = {}) {
  const prefijos = config.prefixes?.length ? config.prefixes : [config.prefix];
  const usado = opts.usado || config.prefix;
  const total = opts.total || null;
  const clave = [state, usado, prefijos.join(','), config.botName, total,
    Math.floor(process.uptime() / 60), opts.mencion || ''].join('|');
  if (cacheMenu.clave === clave) return cacheMenu.texto;
  const nombreCorto = String(config.botName || 'Cocardo').split(/\s+/)[0];
  const dueno = String(config.ownerName || 'Jonathan').split('|')[0].trim();
  const listados = CATEGORIAS.reduce((n, [, , cmds]) => n + cmds.length, 0);
  const lineas = [
    `Hola! ${opts.mencion ? `${opts.mencion} ` : ''}Soy *${nombreCorto}*, ( Bot personal ), ᴀǫᴜɪ ᴛɪᴇɴᴇs ʟᴀ ʟɪsᴛᴀ ᴅᴇ ᴄᴏᴍᴀɴᴅᴏs`,
    '╭┈ ↷',
    `│✐ 𝓓𝓮𝓿𝓮𝓵𝓸𝓹𝓮𝓭 𝓫𝔂 ${dueno}`,
    `│ⴵ Activado » ${uptime()} · ${state} · ${horaArgentina()}`,
    ...(total ? [`│✧ Comandos » ${total}`] : []),
    `│✎ Prefijo usado » *${usado}*`,
    `│✎ Prefijos » ${prefijos.join(' , ')}`,
    '╰─────────────────',
    '',
  ];
  for (const [categoria, descripcion, comandos] of CATEGORIAS) {
    lineas.push(`• :･ﾟ⊹˚• \`『 ${categoria} 』\` •˚⊹:･ﾟ•`);
    lineas.push(`❍ ${descripcion}`);
    for (const [cmds, desc] of comandos) {
      const conPrefijo = cmds.split(' • ')
        .map((c) => (c.startsWith('+') || c.startsWith('bot ') ? c : `${p}${c}`)).join(' • ');
      lineas.push(`ᰔᩚ *${conPrefijo}*`);
      lineas.push(`> ✦ ${desc}`);
    }
    lineas.push('');
  }
  if (total && total > listados) {
    lineas.push(`ᰔᩚ *Y ${total - listados} comandos más*`);
    lineas.push(`> ✦ Conversores, calculadoras, reacciones y juegos: buscalos con *${p}ayuda* <comando>`);
  }
  lineas.push(`✿ Ej: *${p}play* lofi · o sin prefijo: *cocardo descarga lofi*`);
  const texto = lineas.join('\n');
  cacheMenu = { clave, texto };
  return texto;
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
