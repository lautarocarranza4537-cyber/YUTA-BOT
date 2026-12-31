FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg python3 python3-pip ca-certificates git curl \
 && pip3 install --break-system-packages --no-cache-dir -U "yt-dlp[default,curl-cffi]" bgutil-ytdlp-pot-provider \
 && yt-dlp --version \
 && apt-get clean && rm -rf /var/lib/apt/lists/*
# PO Token provider (bgutil) en el mismo contenedor: YouTube exige
# tokens desde IPs de datacenter como las de Reverhost y Render.
RUN git clone --depth 1 --single-branch --branch 2.0.2 \
      https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git /opt/bgutil \
 && cd /opt/bgutil/server && npm ci --no-audit --no-fund && npx tsc && npm prune --omit=dev
WORKDIR /app
COPY package.json index.js ./
ENV PORT=3000
EXPOSE 3000
CMD ["node", "--max-old-space-size=256", "index.js"]
