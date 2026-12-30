FROM node:22-alpine
RUN apk add --no-cache python3 py3-pip ffmpeg curl ca-certificates \
 && pip3 install --break-system-packages -U "yt-dlp[default]" curl_cffi \
 && yt-dlp --version
WORKDIR /app
COPY package.json index.js ./
ENV PORT=3000
EXPOSE 3000
CMD ["node", "--max-old-space-size=256", "index.js"]
