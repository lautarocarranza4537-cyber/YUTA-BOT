# 🤖 YUTA BOT

Bot de WhatsApp personal, estilo menú por categorías (como los bots de
Neko's Club), pensado para correr en **Render**:

- 🔑 **Vinculación con código de 8 dígitos, sin QR.** El código aparece
  en la consola/logs para copiarlo.
- 🔒 **Owner-only:** solo responde a los comandos que escribe el número
  vinculado. Si otra persona le escribe, el bot la ignora.
- ⌨️ **Prefijo `¢`** antes de cada comando: `¢menu`, `¢play`, `¢tiktok`…
  También entiende órdenes sin prefijo nombrándolo: `yuta descarga lofi`,
  `yuta clima en Córdoba`, `yuta repite`.
- ⚔️ Reacciona con ⚔️ a cada mensaje que lo invoca.
- 📥 **Descargas en stream directo** con una API propia, caché de
  descargas (repetir una canción sale al instante) y cola con aviso.
- 🤖 IA con memoria larga (recuerda gustos y canciones pedidas),
  colección de personajes, juegos, stickers y +230 comandos en total.
- 🎵 **Audio con portada y metadatos:** `¢play` manda la carátula
  (jpegThumbnail) y título/artista en el archivo, sin recodificar.
- 💾 **Respaldo del estado:** automático diario en `DATA_DIR/backups`
  (rotación de 7), `¢backup` te lo manda como documento y
  `¢restaurar` citándolo recupera historial, notas, recordatorios,
  memoria de la IA y banner.

## 🚀 Desplegar en Render

1. En [Render](https://dashboard.render.com): **New + → Web Service** y
   conecta este repositorio (`YUTA-BOT`). Render detecta el `Dockerfile`.
   (O usa **New + → Blueprint** y el `render.yaml` de este repo.)
2. Revisa las variables de entorno (ver tabla abajo). La importante:
   `PHONE_NUMBER` con tu número en formato internacional, solo dígitos.
3. Deploy y abre la pestaña **Logs**. Ahí va a salir algo así:

   ```
   ╔══════════════════════════════════════════════════╗
   ║  🤖 YUTA BOT — VINCULACIÓN POR CÓDIGO
   ║  🔑 CÓDIGO DE 8 DÍGITOS:  ABCD-EFGH
   ╚══════════════════════════════════════════════════╝
   ```

4. En tu WhatsApp: **Ajustes → Dispositivos vinculados → Vincular un
   dispositivo → "Vincular con el número de teléfono"** y escribe el código.
5. Cuando el log diga `✅ YUTA BOT conectado`, escribe **`¢menu`** en
   cualquier chat (o en el chat contigo mismo) y el bot responde.

> ⚠️ **Sesión en Render:** el plan gratuito duerme el servicio y el disco
> es efímero, así que al reiniciar/redeployar se pierde la sesión (y los
> datos de `DATA_DIR`: recordatorios, caché, banner, respaldo) y hay que
> vincular de nuevo con un código nuevo (sale solo en los logs).
> Para evitarlo: disco persistente montado en `/data` y variables
> `AUTH_DIR=/data/session` y `DATA_DIR=/data/data`.

## ⌨️ Comandos principales

Todos con prefijo `¢` y solo desde el número vinculado. La lista
completa está en el bot: `¢menu` (principal, con foto y lista tocable),
`¢menu2` (todos los extra) y `¢ayuda <comando>` (descripción de uno).

- **Descargas:** `¢play <búsqueda|link>` (música), `¢mp4`, `¢mp4doc`,
  `¢dl <link>`, `¢tiktok`, `¢instagram`, `¢facebook`, `¢twitter`,
  `¢pinterest`, `¢mediafire`, `¢ytsearch`, `¢info <link>`
- **Historial y caché:** `¢historial`, `¢otravez` (repite la última,
  también `yuta repite`), `¢ultimas`, `¢cache`, `¢limpiarcache`
- **Stickers/media:** `¢sticker` / `¢s` (cita imagen/video), `¢saud`
  (sticker con audio de hasta 30s citando un video), `¢toaudio`,
  `¢toimage`, `¢setbanner` (cita una foto/GIF; `¢setbanner reset` restaura)
- **IA e información:** `¢ia <pregunta>` (o `yuta, …` sin prefijo),
  `¢clima <ciudad>`, `¢dolar`, `¢noticias`, `¢wiki <tema>`, `¢cripto`,
  `¢traducir`, `¢definicion`
- **Personal:** `¢recordar 5m texto` (s/m/h/d, máx 7 días, sobrevive
  reinicios), `¢recordatorios`, `¢borrarrecordatorio <n>`, `¢nota`,
  `¢notas`, `¢afk`
- **Juegos y colección:** `¢perfil`, `¢roll`/`¢claim`/`¢harem`
  (colección de personajes, sin monedas), `¢tateti nuevo` (juega con
  `¢tateti <1-9>`), `¢ahorcado`, `¢ppt`, `¢slot`
- **Grupo:** `¢tagall`, `¢admins`, `¢close`, `¢open`, `¢kick`,
  `¢promote`, `¢demote`, `¢encuesta ¿Pregunta? | Opción 1 | Opción 2`,
  `¢advertir`, `¢mute`
- **Bot:** `¢menu`, `¢menu2`, `¢ayuda`, `¢ping`, `¢botinfo` (servidor en
  vivo: RAM/CPU), `¢owner`, `¢del` (cita un mensaje del bot),
  `¢backup` / `¢restaurar` (respaldo del estado)

Ejemplos: `¢play lofi hip hop` · `yuta descarga montagem` ·
`¢tiktok https://vm.tiktok.com/…` · `¢recordar 1h tomar agua`

## 📥 API de descargas en streaming

El bot consume su propia API por `localhost`; también puedes usarla desde
fuera si defines `API_KEY` (header `x-api-key`):

| Endpoint | Qué hace |
|---|---|
| `GET /health` | Estado del servicio (lo usa Render) |
| `GET /api/status` | Estado del bot y streams activos |
| `GET /api/info?url=<enlace>` | Título, duración y tamaño aprox. |
| `GET /api/search?q=<texto>` | Búsqueda en YouTube |
| `GET /api/stream?url=<enlace>&type=audio` | Audio Ogg/Opus en stream directo |
| `GET /api/stream?url=<enlace>&type=video` | Video MP4 en stream directo |
| `GET /api/stream?url=<mediafire>&type=file` | Archivo de MediaFire |

Por dentro, `yt-dlp -o -` escribe en stdout y ese stream se conecta
directo a la respuesta HTTP / al envío de WhatsApp. Si el cliente corta,
se mata el proceso para no gastar CPU. El video usa formatos progresivos
(audio+video juntos, hasta 720p) porque unir pistas separadas exigiría
archivos temporales, justo lo que Render no perdona.

## 🧑‍💻 Correr local

Requisitos: Node 20+, `ffmpeg` y `yt-dlp` en el PATH.

```bash
npm install
PHONE_NUMBER=549XXXXXXXXXX npm start   # tu número, solo dígitos
```

El código de vinculación sale en la consola igual que en Render.
La sesión queda en `./session` y los datos en `./data` (ambas carpetas
están en `.gitignore`: no las subas nunca).

Comprobación de sintaxis de todos los archivos:

```bash
npm run check
```

Solo la API, sin WhatsApp (útil para probar descargas):

```bash
DISABLE_WHATSAPP=1 npm start
curl "http://127.0.0.1:3000/api/info?url=https://www.youtube.com/watch?v=..."
```

> ⬇️ **Respaldo de proveedores:** si yt-dlp cae en el bloqueo anti-bot de
> YouTube desde Render, el bot prueba automáticamente proveedores públicos
> de descarga para entregar el audio/video. Se puede desactivar con
> `PROVIDERS=0` o cambiar la lista con `PROVIDER_URLS`.
>
> 🍪 **Si YouTube/Instagram bloquean con “inicia sesión”:** desde la IP de
> Render es común. El bot ya prueba clientes alternativos de YouTube
> (`android_vr,tv`). Si aun así bloquea, exporta las cookies de tu navegador
> en formato Netscape (mejor con una cuenta secundaria), y en Render súbelas
> como **Secret File** llamado `cookies.txt`: el bot las detecta solo en
> `/etc/secrets/cookies.txt`. Nunca subas cookies al repositorio ni las
> pegues en un chat.

## ⚙️ Variables de entorno

Ninguna es obligatoria salvo `PHONE_NUMBER` si cambias de número.
Los valores con secretos (`API_KEY`, `PAIRING_CODE`, cookies) van solo
en Render → Environment / Secret Files, **nunca en el repo**.

| Variable | Para qué | Defecto |
|---|---|---|
| `PHONE_NUMBER` | Número a vincular y único usuario (solo dígitos) | — |
| `PREFIX` | Prefijo de comandos | `¢` |
| `BOT_NAME` / `OWNER_NAME` | Nombres que muestra el bot | `YUTA BOT` / `Jonathan\|Owner` |
| `PORT` | Puerto HTTP de la API | `3000` |
| `AUTH_DIR` | Carpeta de sesión de WhatsApp | `./session` |
| `DATA_DIR` | Datos: recordatorios, notas, caché, banner, IA, backups | `./data` |
| `API_KEY` | Clave para usar `/api/*` desde fuera | (sin clave = API abierta) |
| `PAIRING_CODE` | Código de vinculación fijo de 8 caracteres | (aleatorio) |
| `MAX_DOWNLOAD_MB` / `MAX_DOCUMENT_MB` | Tope de tamaño de descarga | `50` / `100` |
| `MAX_DURATION_SEC` | Tope de duración de audio/video | `900` |
| `MAX_CONCURRENT_STREAMS` | Descargas simultáneas en la API | `2` |
| `STREAM_TIMEOUT_MS` | Timeout de una descarga | `600000` |
| `YTDLP_PATH` / `FFMPEG_PATH` | Rutas de los binarios | `yt-dlp` / `ffmpeg` |
| `YTDLP_PLAYER_CLIENTS` | Clientes de YouTube a probar | `android_vr,tv` |
| `YTDLP_JS_RUNTIME` | Runtime JS para desafíos de YouTube | `node` |
| `YTDLP_COOKIES_FILE` | Cookies Netscape opcionales | `/etc/secrets/cookies.txt` |
| `POT_PROVIDER_URL` | PO Token provider (bgutil), si lo corres | (vacío) |
| `PROVIDERS` | `0` desactiva proveedores de respaldo | activados |
| `PROVIDER_URLS` | Lista propia, separada por comas, con `{url}` y `{type}` | (lista interna) |
| `DISABLE_WHATSAPP` | `1` = solo API, sin vincular WhatsApp | — |
| `BAILEYS_LOG_LEVEL` | Nivel de log de Baileys | `warn` |

Descarga solo contenido que tengas derecho a descargar y respeta los
términos de WhatsApp y de cada plataforma.
