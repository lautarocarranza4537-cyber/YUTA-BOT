# Multi-stage y sin ffmpeg (el scraper entrega el formato tal cual sale
# de yt-dlp/Invidious; la conversión la hace el bot) para entrar en el
# límite de imagen de 1024 MB de Reverhost.
FROM node:22-bookworm-slim AS bgutil-build
RUN apt-get update \
 && apt-get install -y --no-install-recommends git ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN git clone --depth 1 --single-branch --branch 2.0.2 \
      https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git /opt/bgutil \
 && cd /opt/bgutil/server && npm ci --no-audit --no-fund && npx tsc && npm prune --omit=dev

FROM node:22-bookworm-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-pip ca-certificates \
 && pip3 install --break-system-packages --no-cache-dir -U "yt-dlp[default,curl-cffi]" bgutil-ytdlp-pot-provider \
 && yt-dlp --version \
 && apt-get purge -y python3-pip && apt-get autoremove -y \
 && apt-get clean && rm -rf /var/lib/apt/lists/* /root/.cache
COPY --from=bgutil-build /opt/bgutil/server/build /opt/bgutil/server/build
COPY --from=bgutil-build /opt/bgutil/server/node_modules /opt/bgutil/server/node_modules
COPY --from=bgutil-build /opt/bgutil/server/package.json /opt/bgutil/server/package.json
WORKDIR /app
COPY package.json index.js ./
ENV PORT=3000
EXPOSE 3000
CMD ["node", "--max-old-space-size=128", "--optimize-for-size", "index.js"]
