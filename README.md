# 🤖 YUTA BOT

Bot de WhatsApp personal, estilo menú por categorías (como los bots de
Neko's Club), pensado para correr en **Render**:

- 🔑 **Vinculación con código de 8 dígitos, sin QR.** El número viene
  predeterminado y el código aparece en la consola/logs para copiarlo.
- 🔒 **Owner-only:** solo responde a los comandos que escribe el número
  vinculado. Si otra persona le escribe, el bot la ignora.
- ⌨️ **Prefijo `¢`** antes de cada comando: `¢menu`, `¢play`, `¢tiktok`…
- 📥 **Descargas en stream directo** con una API propia: nada se guarda
  en disco ni se carga entero en RAM, ideal para Render.
- 🎨 Stickers, conversión a audio/imagen, utilidades de grupo y diversión.

## 🚀 Desplegar en Render

1. En [Render](https://dashboard.render.com): **New + → Web Service** y
   conecta este repositorio (`YUTA-BOT`). Render detecta el `Dockerfile`.
   (O usa **New + → Blueprint** y el `render.yaml` de este repo.)
2. Revisa las variables de entorno (ver `.env.example`). La importante:
   `PHONE_NUMBER` con tu número en formato internacional, solo dígitos.
3. Deploy y abre la pestaña **Logs**. Ahí va a salir algo así:

   ```
   ╔══════════════════════════════════════════════════╗
   ║  🤖 YUTA BOT — VINCULACIÓN POR CÓDIGO
   ║  📱 Número predeterminado: +5493513157041
   ║  🔑 CÓDIGO DE 8 DÍGITOS:  ABCD-EFGH
   ╚══════════════════════════════════════════════════╝
   ```

4. En tu WhatsApp: **Ajustes → Dispositivos vinculados → Vincular un
   dispositivo → "Vincular con el número de teléfono"** y escribe el código.
5. Cuando el log diga `✅ YUTA BOT conectado`, escribe **`¢menu`** en
   cualquier chat (o en el chat contigo mismo) y el bot responde.

> ⚠️ **Sesión en Render:** el plan gratuito duerme el servicio y el disco
> es efímero, así que al reiniciar/redeployar se pierde la sesión y hay
> que vincular de nuevo con un código nuevo (sale solo en los logs).
> Para evitarlo: plan pago + disco persistente montado en `/data` y
> variable `AUTH_DIR=/data/session`.

## 📥 API de descargas en streaming

El bot consume su propia API por `localhost`; también puedes usarla desde
fuera con tu `API_KEY` (header `x-api-key`):

| Endpoint | Qué hace |
|---|---|
| `GET /health` | Estado del servicio (lo usa Render) |
| `GET /api/status` | Estado del bot y streams activos |
| `GET /api/info?url=<enlace>` | Título, duración y tamaño aprox. |
| `GET /api/search?q=<texto>` | Búsqueda en YouTube |
| `GET /api/stream?url=<enlace>&type=video` | Video en stream directo |
| `GET /api/stream?url=<enlace>&type=audio` | MP3 en stream directo |
| `GET /api/stream?url=<mediafire>&type=file` | Archivo de MediaFire |

Por dentro, `yt-dlp -o -` escribe en stdout y ese stream se conecta
directo a la respuesta HTTP / al envío de WhatsApp. Si el cliente corta,
se mata el proceso para no gastar CPU. El video usa formatos progresivos
(audio+video juntos, hasta 720p) porque unir pistas separadas exigiría
archivos temporales, justo lo que Render no perdona.

## ⌨️ Comandos

Todos con prefijo `¢` y solo desde el número vinculado:

- **Descargas:** `¢play`, `¢mp4`, `¢mp4doc`, `¢ytsearch`, `¢tiktok`,
  `¢instagram`, `¢facebook`, `¢twitter`, `¢pinterest`, `¢mediafire`, `¢dl`
- **Stickers/media:** `¢sticker`, `¢saud` (sticker con audio de hasta 30s citando un video), `¢toaudio`, `¢toimage`
- **Grupo:** `¢tagall`, `¢close`, `¢open`, `¢kick`, `¢promote`, `¢demote`
- **Diversión:** `¢dado`, `¢moneda`, `¢8ball`, `¢ship`
- **Utilidades:** `¢menu` (con banner), `¢setbanner` (cita una foto/GIF para cambiar el banner; `¢setbanner reset` lo restablece), `¢ping`, `¢status`, `¢botinfo`, `¢owner`, `¢del`

Ejemplos: `¢play lofi hip hop` · `¢tiktok https://vm.tiktok.com/…`

## 🧑‍💻 Correr local

Requisitos: Node 20+, `ffmpeg` y `yt-dlp` en el PATH.

```bash
npm install
npm start
```

El código de vinculación sale en la consola igual que en Render.

> ⬇️ **Respaldo de proveedores:** si yt-dlp cae en el bloqueo anti-bot de
> YouTube desde Render, el bot prueba automáticamente proveedores públicos
> de descarga (los que usan muchos bots) para entregar el MP3/MP4. Se puede
> desactivar con `PROVIDERS=0` o cambiar la lista con `PROVIDER_URLS`.
>
> 🍪 **Si YouTube/Instagram bloquean con “inicia sesión”:** desde la IP de
> Render es común. El bot ya prueba clientes alternativos de YouTube
> (`android_vr,tv`). Si aun así bloquea, exporta las cookies de tu navegador
> en formato Netscape (mejor con una cuenta secundaria), y en Render súbelas
> como **Secret File** llamado `cookies.txt`: el bot las detecta solo en
> `/etc/secrets/cookies.txt`. Nunca subas cookies al repositorio.

## ⚙️ Variables de entorno

`PHONE_NUMBER`, `PREFIX`, `API_KEY`, `AUTH_DIR`, `MAX_DOWNLOAD_MB`,
`MAX_DOCUMENT_MB`, `MAX_DURATION_SEC`, `MAX_CONCURRENT_STREAMS`, `PORT`.

Descarga solo contenido que tengas derecho a descargar y respeta los
términos de WhatsApp y de cada plataforma.
