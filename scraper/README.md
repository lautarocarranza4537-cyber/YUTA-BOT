# Scraper propio de Cocardo Bot

Microservicio Node sin dependencias. Fuentes en orden, streaming, timeouts cortos:
1. yt-dlp local (PO token si defines POT_PROVIDER_URL)
2. Instancias Invidious descubiertas dinamicamente (cache 10 min)
3. SoundCloud por busqueda (solo audio)

## Endpoints
- GET /health
- GET /audio?url=<youtube>
- GET /video?url=<youtube>
- GET /info?url=<youtube>
API key opcional: SCRAPER_KEY (header x-scraper-key o ?key=).

## Desplegar desde el celular (Northflank/Railway/Cloady)
1. Entra a northflank.com (o railway.app / cloady.com), inicia sesion con GitHub.
2. New service/application desde el repo YUTA-BOT.
3. Carpeta raiz / build context: scraper (ahi esta el Dockerfile).
4. Variable SCRAPER_KEY = una clave larga inventada por ti.
5. Despliega y copia la URL publica.
6. En Cloady (el bot) anade SCRAPER_URL = esa URL y SCRAPER_KEY = la misma clave.
7. Prueba <URL>/health y luego /play en WhatsApp.

La gracia: IP distinta a la del bot; si YouTube bloquea una, la otra puede seguir viva.

## Limites honestos
Ningun scraper gratis garantiza YouTube para siempre: IPs datacenter se bloquean e instancias publicas caen. Por eso 3 fuentes en cadena + SoundCloud en el bot.
