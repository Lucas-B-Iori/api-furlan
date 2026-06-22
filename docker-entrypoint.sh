#!/bin/sh
# Prepara o banco (idempotente) e inicia o processo recebido como argumento.
set -e

DB_FILE="${DB_PATH:-/data/furlan.db}"
DB_DIR="$(dirname "$DB_FILE")"
mkdir -p "$DB_DIR"

echo "[entrypoint] DB_PATH=$DB_FILE"
echo "[entrypoint] aplicando schema..."
node src/database/init.js

echo "[entrypoint] aplicando seeds (idempotentes)..."
node src/database/seeds/index.js || echo "[entrypoint] aviso: seeds retornaram aviso (provavelmente ja populados)"

echo "[entrypoint] iniciando aplicacao..."
exec "$@"
