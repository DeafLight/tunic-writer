FROM node:22-slim
WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && chown -R node:node /app
COPY server.mjs ./
USER node
# Fetches the model (90 MB) once, at build time: the service then works without Internet
RUN node -e "import('kokoro-js').then(({ KokoroTTS }) => KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'cpu' }))"
EXPOSE 3000
HEALTHCHECK --interval=60s --timeout=5s --start-period=60s CMD node -e "fetch('http://localhost:3000/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"
CMD ["node", "server.mjs"]
