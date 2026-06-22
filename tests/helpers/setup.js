'use strict';

/**
 * Helpers compartilhados pelos testes.
 *  - prepararApp(): cria schema + seeds num banco isolado e devolve { app, db }.
 *  - authHeaders(): headers de autenticacao validos (Basic + X-API-Key).
 *  - limparBanco(): remove o arquivo de banco do teste ao final.
 */

const fs = require('fs');

function prepararApp({ comSeeds = true } = {}) {
  const db = require('../../src/config/database');
  const { runSchema } = require('../../src/database/init');
  runSchema(db);

  if (comSeeds) {
    const seedAll = require('../../src/database/seeds');
    seedAll(db, { silent: true });
  }

  const buildApp = require('../../src/app');
  const app = buildApp();
  return { app, db };
}

function authHeaders() {
  const user = process.env.API_USERNAME;
  const pass = process.env.API_PASSWORD;
  const basic = Buffer.from(`${user}:${pass}`).toString('base64');
  return {
    Authorization: `Basic ${basic}`,
    'X-API-Key': process.env.API_KEY,
  };
}

function limparBanco() {
  const base = process.env.DB_PATH;
  ['', '-wal', '-shm'].forEach((s) => {
    try {
      if (fs.existsSync(base + s)) fs.unlinkSync(base + s);
    } catch (e) {
      /* ignore */
    }
  });
}

module.exports = { prepararApp, authHeaders, limparBanco };
