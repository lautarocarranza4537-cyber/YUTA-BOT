FROM node:22-bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends python3 curl ca-certificates \
 && curl -L https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o /usr/local/bin/yt-dlp \
 && chmod +x /usr/local/bin/yt-dlp && apt-get clean && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json index.js ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "--max-old-space-size=256", "index.js"]
