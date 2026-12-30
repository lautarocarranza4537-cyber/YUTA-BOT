FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 python3-pip curl ca-certificates ffmpeg \
 && pip3 install --break-system-packages -U yt-dlp curl_cffi \
 && yt-dlp --version \
 && apt-get clean && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json index.js ./
ENV PORT=3000
EXPOSE 3000
CMD ["node", "--max-old-space-size=256", "index.js"]
