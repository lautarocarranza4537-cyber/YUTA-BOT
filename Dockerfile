# Imagen para Render: Node + ffmpeg + yt-dlp.
# yt-dlp/ffmpeg hacen las descargas y conversiones en streaming.
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
       ffmpeg python3 python3-pip ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages "yt-dlp[default]" \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY src ./src

ENV NODE_ENV=production
# Render inyecta PORT automáticamente; 3000 es solo para uso local.
EXPOSE 3000

CMD ["node", "src/index.js"]
