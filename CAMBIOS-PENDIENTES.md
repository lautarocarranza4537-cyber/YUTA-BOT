# Cambios pendientes de subir — auditoría local 2026-12-29

Trabajo hecho en local a pedido de Lautaro ("corregí errores y hacé mejoras,
cuando diga *para* pedime permiso para subir todo"). **Nada de esto está
subido a GitHub ni desplegado en Render todavía.**

## Auditoría
- Se invocaron los **437 comandos** (vacío y con entrada razonable) con un
  socket falso: todos responden, sin excepciones no controladas, sin
  timeouts y sin respuestas con `undefined`/`NaN`.
- Los únicos "errores" restantes en la auditoría son esperados: comandos que
  piden citar media, enlaces, cooldowns de economía, y descargas (en local
  no hay yt-dlp instalado).
- Pruebas dirigidas OK: lista del menú, `¢MENÚ`, `¢dólar`, `¢` solo,
  comandos nuevos, SSRF bloqueado, API local con yt-dlp falso
  (`/health`, `/api/info`, `/api/stream` audio Opus válido).
- `npm run check` pasa.

## Errores corregidos
1. **La lista del menú no hacía nada al tocarla** — ahora se lee la respuesta
   de lista/botones de WhatsApp y ejecuta el comando elegido.
2. **Caché de info de YouTube nunca se guardaba** (`getInfo` no escribía en
   el mapa) — cada `¢play` pedía la info de nuevo.
3. **Audio de proveedores de respaldo con mimetype equivocado** (llega MP3,
   se enviaba como Ogg/Opus) — ahora se detecta el formato real por los
   bytes, también al servir desde caché.
4. **Monedas extra de la economía v4 se perdían al reiniciar** — ahora se
   guardan en el estado.
5. `¢dolar` explotaba si la API cambiaba de forma (`data.slice is not a
   function`) — validado con mensaje claro.
6. `¢energia` mostraba la barra siempre llena; `¢raiz -4` daba NaN;
   `¢calcular 1/0` daba Infinity; `¢random 10 1` invertido; `¢factorial 2.5`
   y `¢primo` gigante (podía colgar el bot) — todos corregidos.
7. `¢toaudio` por pipe podía salir vacío con MP4 de WhatsApp (moov al
   final) — ahora usa archivo temporal, igual que `¢saud`.
8. `¢ayuda` decía que alias válidos (`¢s`, `¢creador`…) no existían.
9. Comandos con acentos/mayúsculas (`¢MENÚ`, `¢dólar`, `¢clíma`) no
   funcionaban — ahora se normalizan. `¢` solo muestra una ayuda breve.
10. Mensajes efímeros / "ver una vez" / documento con caption no se leían.

## Estabilidad y seguridad
- ffmpeg con timeout (2 min) y tope de salida (64 MB): nada de procesos
  colgados ni OOM. Igual en la conversión de GIFs (30 s, máx 8 MB).
- `/api/stream`: si en 75 s no llega ni un byte se abandona el intento
  (antes podía colgar 10 min); errores del stream de respaldo manejados;
  rate-limit básico por IP (20/min, localhost exento).
- Proveedores de respaldo: se cancelan las descargas perdedoras (antes
  seguían bajando en segundo plano) y se valida que la URL de descarga no
  apunte a la red interna.
- SSRF: bloqueadas también IPs en forma decimal/hex/octal y `0.0.0.0`.
- Caché de descargas con límites: máx 25 MB por archivo, 30 archivos y
  ~200 MB total (antes 30 × 50 MB podía llenar el disco).
- Mapas de caché con límite de tamaño; notas con límite (100 × 500 chars);
  salida de yt-dlp con tope; timeouts en fetches que no tenían
  (`¢info`, tarjeta de `¢play`, anti-sueño).
- Errores internos ya no se muestran crudos (`spawn yt-dlp ENOENT` →
  "Algo falló de mi lado…").
- Una descarga larga ya no frena los demás comandos (la cola de mensajes
  no espera a que termine).

## Rendimiento
- Guardado de estado (v3/v4) con debounce: antes `addXp` escribía el
  archivo en **cada** comando.
- Caché corta para `¢clima` (10 min), `¢dolar` (5 min), `¢noticias` (10 min).
- GIFs de reacciones cacheados en memoria (repetir `¢hug` sale al instante).
- Banner personalizado cacheado por fecha de modificación.

## Mejoras nuevas
- `¢cache` — cuánto ocupa la caché de descargas.
- `¢limpiarcache` — borrar la caché.
- `¢ultimas` — últimas canciones pedidas (memoria de la IA).
- `¢ayuda <comando>` con descripción de los comandos principales.
- Menú dice "+430 comandos" (antes "+300"; son 437 + 3 nuevos = 440).

## Pendiente / ideas para después (no hecho)
- Disco persistente en Render (dejar de revincular) y `API_KEY` — decisión
  de Lautaro, requiere tocar Render.
- Sub-bots y panel web (ya conversados).

## Ronda 2 (2026-12-29, también sin subir)

### Pendientes de la ronda 1, hechos
- **Recordatorios persistentes**: se guardan en `DATA_DIR` y se rearman
  al conectar WhatsApp; sobreviven reinicios. Nuevos `¢recordatorios` y
  `¢borrarrecordatorio <n>`; acepta `d` (días, máx 7) y muestra la hora.
  Natural: "yuta recordame en 1h tomar agua".
- **`¢tateti` partida completa**: tablero con estado, bot que gana/bloquea,
  `¢tateti nuevo` / `rendirse`, +30 monedas al ganar.

### Bugs sutiles corregidos (revisión profunda)
- SSRF: `startsWith('fc')` bloqueaba dominios como fcbarcelona.com, y las
  IPv6 privadas (`[::1]`, `[fd00::1]`) pasaban porque el hostname trae
  corchetes. Ambos corregidos.
- SSRF por redirect: MediaFire y proveedores seguían redirects sin
  validar; ahora cada salto se valida (`fetchPublico`).
- `/api/stream`: si un intento se colgaba sin dar ni un byte, se esperaba
  `done` antes de matar el proceso → la petición quedaba colgada hasta
  10 min pese al corte de 75 s. Ahora se mata primero.
- Proveedores: abortar perdedores con un solo AbortController habría
  matado también al ganador (por eso no se cancelaban); ahora uno por
  proveedor y la descarga perdedora se cancela de verdad.
- `openStream`: un proceso que falla emite `error` y `close`, y `done`
  resolvía antes de que ffmpeg terminara. Conteo por proceso.
- yt-dlp JSON: tras timeout/tope de salida se seguía acumulando en RAM.
- Pairing: si el evento qr llegaba durante la pausa anti rate-overlimit,
  nadie volvía a pedir el código (bot esperando para siempre); ahora se
  reintenta solo al vencer la pausa.
- Sesión cerrada desde WhatsApp (loggedOut): limpia la sesión y genera
  código nuevo solo, sin tocar Render.
- Dedup de mensajes: `clear()` al llegar a 500 dejaba pasar duplicados;
  ahora FIFO.
- HTML de MediaFire con tope de 2 MB; catch de la API sin explotar si los
  headers ya salieron.

### Mejoras nuevas
- `¢historial` — últimas 15 descargas (persistente, máx 50).
- `¢otravez` / "yuta repite" / "yuta otra vez" — repite la última descarga
  (sale de caché si está). Ojo: `¢repetir` ya existía (repetir texto).
- Reintento automático de descarga una vez si falla al arrancar
  (no reintenta errores definitivos: privado, borrado, demasiado largo).
- La tarjeta final muestra cuánto tardó la descarga (⏱️ Ns).

### Probado en ronda 2
- Harness de casos borde: `¢MENÚ`, `¢dólar`, `¢` solo, comando inexistente,
  entrada de 5000 dígitos, unicode/emoji largo, tateti completo (ocupada,
  rendirse), recordatorios (crear/listar/borrar/disparo tras rearmar),
  naturales nuevos, comando en grupo, sticker citando texto, SSRF
  (127.0.0.1, decimal, IPv6, dominio fc* válido).
- API local con yt-dlp falso: `/health`, `/api/info`, SSRF 400, 404 y
  `/api/stream` audio Ogg válido (30 KB).
- `npm run check` pasa.

## Ronda 3 (2026-12-29, también sin subir)

### Menú y ayuda
- Menú principal: ahora aparecen `¢historial`, `¢otravez`, `¢ultimas`,
  `¢recordatorios`, `¢ia`, `¢ayuda`, `¢cache` y `¢botinfo`; `¢tateti`
  reemplaza a `¢slot` en Juegos. Dice "+440 comandos" (son 445 nombres).
  Caption sigue < 1024 caracteres. Sin comandos fantasma (verificado
  contra la lista real: menú y menu2, 0 fantasmas).
- `¢menu2`: nuevas secciones Descargas e IA; Personal suma
  `¢recordatorios` y `¢borrarrecordatorio`.
- `¢ayuda <comando>`: descripciones para ~35 comandos principales
  (antes 15), incluyendo los nuevos; acepta alias (`¢ayuda s`,
  `¢ayuda creador`, `¢ayuda status`) y acentos.

### Integración simulada (flujos completos, API falsa local)
- 56 aserciones OK: `¢play` descarga y la 2ª vez sale de caché sin
  pegarle a la API (39 ms → 0 ms en local); cola con dos descargas
  (avisa "En cola" y ambas llegan); menú + lista tocada (`menu2`,
  `botinfo`); recordatorio creado/listado/disparado; IA recuerda gusto
  ("me gusta el phonk") y canción en el prompt; `¢ultimas`; reacción ⚔️
  en comando y en "yuta repite"; `¢botinfo` solo servidor en vivo.

### Robustez
- IA caída: si Pollinations devuelve 502, HTML con 200 o error JSON,
  responde un mensaje claro en personaje en vez de error crudo.
- Proveedor/API que devuelve HTML en vez de media: se detecta por el
  primer chunk (proveedores) y antes de enviar/cachear (comandos);
  aviso claro, no se manda como audio y no queda en caché.
- `DATA_DIR` inexistente, o siendo un archivo (no escribible): menú,
  caché, historial, recordatorios, perfil, tateti y botinfo responden
  igual; `¢setbanner` avisa "disco no escribible" en vez de explotar.
- Banner personalizado corrupto/ilegible: cae al banner de fábrica.
- Estado corrupto o con tipos raros (v3/v4/IA/historial): se sanea al
  cargar, ningún comando muestra `undefined`/`NaN`.
- Errores de filesystem (EACCES/ENOTDIR/EROFS/ENOSPC…) ya no se
  muestran crudos.
- `¢ip` mostraba `undefined` si la API cambiaba de forma (lo encontró
  el harness final): validado con mensaje claro.

### Documentación
- README reescrito: comandos principales por categoría (con los
  nuevos), órdenes naturales, API, cómo correr local (incluye modo
  solo-API con `DISABLE_WHATSAPP=1` y `npm run check`) y tabla completa
  de variables de entorno, sin secretos.

### Probado en ronda 3
- `npm run check` pasa.
- Harness final de **todos los comandos: 445 nombres × 2 invocaciones
  (vacío y con entrada) = 890/890 responden**, sin excepciones,
  timeouts ni `undefined`/`NaN` (red simulada; descargas/GIF sin red
  dan su error controlado).
- Integración: 56/56 aserciones. Robustez: 4 escenarios de disco/
  estado × 10 comandos, todos OK.

## Ronda 4 (2026-12-29, también sin subir)

### Seguridad (revisión local)
- Sin secretos reales en el código: no hay cookies, claves de Render ni
  tokens. Lo único sensible: **el número de WhatsApp de Lautaro** está en
  `src/config.js`, `render.yaml` y `.env.example` (repo público) — fue su
  decisión explícita; se deja como está y se anota acá.
- Claves de proveedores públicos de respaldo en `config.js`: son las
  claves públicas/demo de esos servicios, no personales.
- `API_KEY`: ya existía por env y el bot interno manda el header solo.
  Ahora la comparación es en tiempo constante (`timingSafeEqual`) y el
  error dice qué enviar. **Para activarla**: Render → Environment →
  `API_KEY=<clave larga>` (sin tocar código; si no está, todo sigue
  abierto como hoy).
- Límites de entrada: parámetros de la API máx. 2048 caracteres (414),
  texto de comandos recortado a 4000 caracteres, headers
  `X-Content-Type-Options` y `Referrer-Policy`.

### Rendimiento medido (harness local, mediana de 5)
- Comandos locales: `¢menu` 0,4 ms · `¢menu2` 0,1 · `¢botinfo` 0,3 ·
  `¢ping`/`¢perfil`/`¢historial` 0,1 · `¢cache` 0,2 ms. Todo < 1 ms;
  lo lento es red (descargas/IA), no el código local.
- Micro-opt: lista de comandos cacheada (antes se reconstruía en cada
  mensaje para normalizar acentos/sugerencias).

### Pulido
- Menú final impreso y verificado: 980 caracteres de caption (< 1024),
  secciones alineadas, comandos reales, ejemplo al final.
- Errores de API con instrucción de qué hacer.

## Listo para subir

**Archivos a pushear** (push-files, relativos a la raíz del repo):
```
src/api.js
src/banner.js
src/commands.js
src/commands-extra.js
src/commands-v3.js
src/commands-v4.js
src/downloader.js
src/index.js
src/menu.js
src/providers.js
src/whatsapp.js
README.md
CAMBIOS-PENDIENTES.md
```
(No tocar: `Dockerfile` y `src/config.js` ya están como en el repo según
la última subida conocida; `package.json`/assets sin cambios. Si el push
incluye un archivo idéntico, no pasa nada.)

**Mensaje de commit sugerido:**
`Auditoría completa: 445 comandos, recordatorios persistentes, tateti, historial, caché y seguridad`

**Checklist post-deploy (probar en WhatsApp tras revincular):**
1. `¢menu` → foto+caption y lista tocable (tocar "Todos los comandos").
2. `¢play <canción>` → tarjeta + audio; repetir → sale de caché al instante.
3. Dos `¢play` seguidos → aviso "En cola" y llegan ambos.
4. "yuta repite" y `¢historial`.
5. `¢recordar 1m prueba` → llega solo; `¢recordatorios`.
6. `¢tateti` partida completa.
7. `¢s`/`¢saud` citando imagen/video.
8. `¢hug` (GIF), `¢botinfo` (solo servidor en vivo), reacción ⚔️.
9. "yuta, me gusta el phonk" y después preguntarle qué te gusta (IA).
10. `¢MENÚ` con acento y `¢` solo.

## Ronda 5 (2026-12-29) — velocidad play, límite 20 MB, RAM
- Diagnóstico Render: búsqueda 7,2 s; stream audio TTFB 31,2 s + total 40 s
  (canción de 1:44, 1,29 MB). El cuello era la extracción de yt-dlp.
- Ruta rápida Innertube con cookies del owner: URL directa de audio
  (m4a itag 140 sin ffmpeg) + descarga por rangos paralelos (4×512 KB),
  caché de URL directa 4 h. Búsqueda e info también por Innertube.
  yt-dlp queda de respaldo si Innertube falla.
- Envío a WhatsApp en streaming con tee a caché (antes bufferizaba todo
  en RAM y recién ahí subía).
- Límite duro 20 MB en play/audio: pre-chequeo por tamaño/duración,
  corte real durante el stream y mensaje claro.
- Poda de comandos: 445 → 264 nombres (reacciones duplicadas de 90+ a
  ~40 con GIF, alias absurdos, guías sin función, texto/matemática de
  relleno). Menú dice +250, sin comandos fantasma.
- RAM: Baileys carga diferida en commands.js (RSS local de importar
  comandos: 120 → 64 MB), jimp fuera de dependencias directas,
  heap cap 256 MB + semi-space 4 MB, 1 stream concurrente por defecto.
- Harness: 264 comandos ×2 = 525/528 OK (3 con undefined solo por el
  fetch simulado: wiki/githubsearch/npmjs). npm run check OK.
- Medición tras deploy: búsqueda 7,2 s → 1,7 s (Innertube). El player
  Innertube no entrega URL directa desde la IP de Render (nativos:
  LOGIN_REQUIRED aun con cookies; MWEB: formatos cifrados; WEB/TV:
  UNPLAYABLE) y youtubei.js tampoco (probado y retirado: +RAM y delay).
  Proveedores en carrera tampoco ganaron nunca (retirada la carrera).
  Queda: extracción yt-dlp ~31 s TTFB en la primera vez, tarjeta al
  instante, envío en streaming solapado y repeticiones desde caché
  instantáneas. Límite 20 MB activo en play.

## Ronda 6 (2026-12-29) — sin economía, portada en audio, backup
- Economía eliminada por pedido de Lautaro: fuera diario/trabajar/
  tienda/comprar/apostar/ranking/monedas/nivel/xp/inventario (v3) y
  work/crimen/cofre/semanal/mensual/cartera/banco/depositar/retirar/
  minar/aventura/cazar/curar/mazmorra/explorar/gremio/mision (v4),
  XP por comando y premios en monedas de ahorcado/tateti. Estado sin
  esos campos (se descartan al cargar). ¢perfil queda simple (notas,
  recordatorios, AFK). Gacha queda como colección sin monedas
  (roll/claim/harem/charinfo/gachainfo). Comandos: 264 -> 239
  (-27 economía, +2 backup/restaurar). Menú dice +230, sin fantasmas.
- Portada + metadatos en play: jpegThumbnail (miniatura 320px
  preparada en paralelo a la descarga), fileName con el título y
  metadatos título/artista con ffmpeg -c copy en streaming para
  Ogg/Opus y MP3 (verificado con ffprobe). En m4a se omite el
  remux (muxer MP4 por pipe) y van portada + nombre. La caché guarda
  sidecar .json (título/artista/miniatura) para que la repetición
  también lleve portada; el audio cacheado ya va con metadatos.
- Backup automático del estado (src/backup.js): al arrancar, diario
  y al apagar (SIGTERM/SIGINT), JSON gzip en DATA_DIR/backups con
  rotación de 7. Incluye v3/v4-state, ia-memoria, historial y banner
  personalizado (nunca sesión ni caché). ¢backup lo manda como
  documento (copia fuera del servidor); ¢restaurar citando el
  documento valida (app, lista blanca, JSON, tamaño), escribe
  atómico y recarga estado/recordatorios/historial sin reiniciar.
  Sin subir datos a servicios externos ni al repo público.
- Bonus: wiki/githubsearch/npmjs ya no muestran undefined si la API
  cambia de forma. Harness: 428/428 comandos responden, play con
  portada+metadatos OK, backup/restaurar OK, rotación OK.
  npm run check OK (incluye src/backup.js).

## Ronda 2026-12-29 05:51 — video sin imagen + ¢ttsticker
- Descargas de video (tt/ig/fb/mp4/dl): ya no se manda la imagen/tarjeta
  previa; el video llega solo con la información en el caption
  (título, canal, vistas, duración, calidad, peso, link, tiempo).
  La info se pide en paralelo al stream (tope 12 s) y queda guardada
  en la meta de caché para repeticiones. `¢play` (audio) conserva su
  tarjeta con imagen.
- Nuevo `¢ttsticker <link TikTok>` (alias `¢ttstickers`): trae los
  stickers de los comentarios (principales + respuestas), únicos,
  hasta 30, animados o estáticos, convertidos a sticker WhatsApp
  512x512 con metadata. Clave: la API web de comentarios solo expone
  `cmt_sticker_struct` con User-Agent móvil. Nuevo módulo
  `src/tiktok-stickers.js`.
- Probado en local con el link real de Lautaro
  (vt.tiktok.com/ZStMrreSe): 10 stickers únicos (7 animados,
  3 estáticos), todos convertidos OK; `¢dl` de ese TikTok mandó solo
  el video (1.68 MB) con la info en el caption, sin imagen.

## Ronda velocidad 2026-12-29 06:00
- Medido en Render: play primer byte 31 s / total 48 s; TikTok
  primer byte 7.9 s (la transferencia es 0.6 s: manda la extracción
  yt-dlp en 0.1 CPU). Separar la API a otro servicio free de Render
  NO conviene: 750 h gratis/mes por workspace no alcanzan para dos
  servicios despiertos, misma CPU e IP de datacenter.
- TikTok rápido vía tikwm (info+stream, caché compartida 5 min,
  fallback yt-dlp si no entrega en 12 s): dl local 18 s -> 4 s.
- Info YouTube vía Innertube MWEB/WEB (<1 s, con duración/vistas) y
  TikTok vía tikwm: ya no compite un yt-dlp de info con la descarga.
- Audio sin recodificar: WebM/Opus remux copy a Ogg (~12x menos CPU
  que libopus; en 0.1 CPU recodificar 3:30 costaba ~27 s de reloj),
  M4A/MP3 pasan tal cual, resto libopus compression_level 0.
- Innertube directo: googlevideo corta en 1 MB sin PO token
  (probado); intentos recortados a ANDROID_VR con/sin cookies para
  no sumar ~2 s muertos por play.

## OOM 2026-12-29 06:41 — Render reinició por memoria
- Tras vincular, ttsticker falló en Render (todos) y a las 09:41Z
  Render mató la instancia por superar 512 MB; sesión perdida.
- Mitigaciones: heap Node 256->192 MB, semi-space 2, buffers de
  stream 1 MB->256 KB, yt-dlp fragmentos 8->4 / buffer 16K / chunk
  5M, proveedores 11 en paralelo x2 -> 6 x1, ttsticker sin
  wa-sticker-formatter (sharp), fallback a cuadro estático y log
  por sticker que falla para diagnosticar en Render.

## Ronda 2026-12-29 08:55 — carousel, pin, tt buscar, foto TikTok, play
- TikTok modo foto: al pegar el enlace (dl/tt) manda las imágenes
  del carrusel + el audio (página directa, sin yt-dlp). Probado.
- Botones/carousel deslizable (src/carousel.js): tarjetas con
  imagen, título y botones (Descargar / Ver en...); si WhatsApp lo
  rechaza, cae a álbum de imágenes seguidas. Respuesta a botón
  ejecuta el comando (interactiveResponseMessage).
- ¢tt <nombre>: busca 10 videos TikTok (tikwm feed/search) en
  carousel con botón Descargar. Ojo: tikwm dio 403 por límite
  desde la IP local; en Render puede andar, si no avisa claro.
- ¢pin <nombre>: 10 imágenes Pinterest en álbum deslizable
  (BaseSearchResource, probado con "67 hd": 10 imágenes) con botón
  Descargar (¢pindl) y Ver en Pinterest. ¢pin <link>: descarga el
  pin (imagen orig o video mp4).
- Play: la ruta rápida Innertube cortaba la canción en ~1 MB
  (medido en Render: 0.82/3.4 MB) -> retirada; yt-dlp con cookies
  + audio sin recodificar + tarjeta sin ffmpeg de miniatura.

## Ronda 2026-12-29 09:11 — arreglos pin/tt/audio + hd + botones
- ¢pin búsqueda: álbum directo de 10 imágenes (carousel no se
  veía). ¢pin link: PinResource API (og:image daba degradado).
- ¢tt búsqueda: tikwm 403 también en Render -> fallback Bing
  Videos (frase exacta + amplia) enriquecido con portadas.
- Audio de TikTok foto: convertido a ogg/opus (WhatsApp rechazaba
  el contenedor mp4 con nombre .mp3).
- ¢hd citando imagen: x2 lanczos + sharpen + normalize, imagen +
  documento sin compresión.
- Botones: ¢menu y ¢botones dan botones por categoría; tocar una
  (¢cat <categoría>) lista sus comandos y reofrece botones.
- Play: yt-dlp player_skip=webpage,configs, sin check de
  certificados, socket-timeout 15, extractor-retries 1.

## Ronda 2026-12-29 09:16 — saud, sp, sc, fb, ttsearch, anti-saturación
- saud en blanco: sticker >500KB; ahora máx 480KB, recorte
  cuadrado, sin metadata, duración adaptativa.
- ¢sp Spotify (link/nombre) con portada/info Spotify, audio vía
  YouTube exacto. ¢sc SoundCloud (link/nombre) búsqueda api-v2
  ~1s con portada/info, descarga directa (más rápido que play).
- ¢fb link descarga; ¢fb nombre busca 10 videos (DDG Lite) en
  álbum carousel con botón Descargar.
- Búsqueda TikTok renombrada: ¢ttsearch <nombre> (¢tt solo link).
- Anti-saturación: una tarea pesada (ffmpeg/sharp) a la vez,
  cola de descargas de a una, sharp concurrency 1.

## Ronda 2026-12-29 09:31 — lista categorías, álbum nativo, saud, hd
- Menú/botones: lista desplegable "Ver categorías" (listMessage)
  estilo Esdeath; elegir categoría da sus comandos.
- Álbum nativo WhatsApp (albumMessage + asociación) para pin y
  fotos TikTok; fallback envío seguido.
- saud: reintentos con 3 filtros, errores ffmpeg en logs.
- hd: solo imagen, sin documento JPG.

## Ronda 2026-12-29 09:45 — sin botones, ttsearch relevante, play, pin video
- Quitado comando botones y texto "Toca una categoría".
- Menú: tt solo link; ttsearch nombre.
- ttsearch: 4 consultas Bing, enriquece 24, puntúa coincidencia
  con el nombre; "Goku edit" probado: 10 edits de Goku.
- play "No player URL": quitado player_skip=webpage,configs.
- pin álbum: videos transcodificados a mp4 h264/aac (WhatsApp
  rechazaba el formato de Pinterest).
- saud: log de tamaños para diagnosticar.
