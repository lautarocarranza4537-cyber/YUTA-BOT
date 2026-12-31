FROM node:22-alpine
RUN apk add --no-cache python3 py3-pip ffmpeg curl ca-certificates git \
 && pip3 install --break-system-packages -U "yt-dlp[default]" curl_cffi bgutil-ytdlp-pot-provider \
 && yt-dlp --version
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
