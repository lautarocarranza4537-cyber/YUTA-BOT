# Cocardo scraper

Microservicio Node sin dependencias: yt-dlp (si está), Invidious y
SoundCloud en cadena. Endpoints: `/health`, `/job`, `/audio`, `/video`,
`/info` y la página privada `/cookies`.

## Cookies en todos los hosts

Cada scraper expone `GET /cookies`: página privada para pegar el
`cookies.txt` completo (o en base64). Protegida por la variable
`COOKIES_KEY` del host (o `SCRAPER_KEY` si no hay `COOKIES_KEY`); sin
clave configurada no acepta nada. Nunca pegar cookies en el chat: se
pegan solo en esa página.

Variables:

- `COOKIES_KEY`: clave que Jonathan crea en cada host para su página.
- `SCRAPER_NAME`: nombre que muestra la página (Reverhost, HOKAS, ...).
- `COOKIES_FILE` o `DATA_DIR`: ruta persistente si el host la trae; si
  no, `/tmp/cookies.txt` (efímero: re-pegar tras reinicios).
- `YTDLP_BOOTSTRAP=1`: en paneles Node sin yt-dlp (HOKAS, Botkeep,
  Enzonic) descarga el binario oficial standalone a `/tmp` verificando
  SHA-256. Sin yt-dlp las cookies quedan guardadas pero sin efecto:
  Invidious y SoundCloud no las usan.
- `YT_COOKIES_B64` / `YT_COOKIES`: alternativa por variable; las
  cookies guardadas desde la página ganan al reiniciar si el disco
  persiste.

`/health` reporta `ytDlp`, `pot`, `cookiesKey` (si la clave está
configurada, nunca su valor) y `cookies` (cantidad).

## Deploy por host

- **Render** (Docker, root `scraper`): push a GitHub redeploya solo.
  Ya tiene `COOKIES_KEY` y cookies cargadas.
- **Reverhost** (repo, contexto `scraper`, auto-deploy on push): ojo,
  su Build tab usa un Dockerfile Alpine distinto al del repo; un push
  que redeploye con el Dockerfile del repo puede romper la imagen
  (límite 1024 MB). Verificar el build antes de pushear `scraper/`.
- **HOKAS / Botkeep / Enzonic** (paneles Node): subir `index.js` +
  `package.json` nuevos (zip `cocardo-scraper.zip`), cargar
  `COOKIES_KEY`, `SCRAPER_NAME` y `YTDLP_BOOTSTRAP=1`, reiniciar.
