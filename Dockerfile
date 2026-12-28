# Imagen para Render: Node + ffmpeg + yt-dlp + PO Token provider.
# yt-dlp/ffmpeg hacen las descargas y conversiones en streaming.
# El provider bgutil genera PO Tokens para que YouTube trate el tráfico
# como legítimo y no caiga tanto en el bloqueo anti-bot de Render.
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
       ffmpeg python3 python3-pip ca-certificates git \
       build-essential pkg-config \
       libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev \
  && pip3 install --no-cache-dir --break-system-packages \
       "yt-dlp[default,curl-cffi]" bgutil-ytdlp-pot-provider \
  && git clone --depth 1 https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git /opt/bgutil \
  && cd /opt/bgutil/server \
  && npm ci --no-audit --no-fund \
  && npx tsc \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY src ./src
COPY assets ./assets

ENV NODE_ENV=production
# Render inyecta PORT automáticamente; 3000 es solo para uso local.
EXPOSE 3000

# El PO Token provider escucha solo en localhost (4416); el bot es el
# proceso principal y si muere, Render reinicia el contenedor.
CMD ["sh", "-c", "node --max-old-space-size=192 /opt/bgutil/server/build/main.js --port 4416 & exec node --max-old-space-size=256 src/index.js"]
