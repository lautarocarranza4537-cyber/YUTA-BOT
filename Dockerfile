# Imagen liviana para Render free (512 MB RAM):
# Node + ffmpeg + yt-dlp + bgutil PO Token provider (YouTube exige
# tokens desde IPs de datacenter como la de Render).
FROM node:22-bookworm-slim

RUN apt-get update \
  && apt-get install -y --no-install-recommends \
       ffmpeg python3 python3-pip ca-certificates git \
  && pip3 install --pre --no-cache-dir --break-system-packages \
       "yt-dlp[default,curl-cffi]" bgutil-ytdlp-pot-provider \
  && apt-get clean \
  && rm -rf /var/lib/apt/lists/*

RUN git clone --depth 1 --single-branch --branch 2.0.2 \
      https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git /opt/bgutil \
  && cd /opt/bgutil/server && npm ci --no-audit --no-fund && npx tsc && npm prune --omit=dev

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund

COPY src ./src
COPY assets ./assets

ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "--max-old-space-size=192", "--max-semi-space-size=2", "--optimize-for-size", "src/index.js"]
