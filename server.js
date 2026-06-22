'use strict';

/**
 * Entry point. Inicializa o schema (idempotente) ANTES de carregar o app,
 * pois alguns modulos preparam statements no momento do require.
 */

const env = require('./src/config/env');
const db = require('./src/config/database');
const { runSchema } = require('./src/database/init');

// 1) Garante o schema antes de qualquer modulo que prepare statements no load.
runSchema(db);

// 2) Agora e seguro carregar o app (controllers/services).
const buildApp = require('./src/app');
const app = buildApp();

app.listen(env.PORT, () => {
  console.log(`API Furlan rodando na porta ${env.PORT} (ambiente: ${env.NODE_ENV})`);
  console.log(`Health: http://localhost:${env.PORT}/health`);
});
