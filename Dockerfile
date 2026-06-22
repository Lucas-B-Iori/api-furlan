# ============================================================
# Dockerfile da API Furlan - multi-stage (build + runtime)
# Compativel com EasyPanel (deploy via repositorio com Dockerfile).
# ============================================================

# ---- Stage 1: build/instalacao das dependencias ----
FROM node:20-bookworm-slim AS build
WORKDIR /app

# Ferramentas para compilar o better-sqlite3 caso nao haja binario pre-compilado.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 build-essential ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
# Instala apenas dependencias de producao.
RUN npm ci --omit=dev || npm install --omit=dev

# ---- Stage 2: imagem final enxuta (sem compiladores) ----
FROM node:20-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=3000
ENV DB_PATH=/data/furlan.db

# Copia dependencias ja instaladas e o codigo da aplicacao.
COPY --from=build /app/node_modules ./node_modules
COPY . .

# Entrypoint garante schema + seed (idempotentes) antes de subir o servidor.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Diretorio do banco (sera um volume persistente no EasyPanel).
RUN mkdir -p /data

EXPOSE 3000
ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["node", "server.js"]
