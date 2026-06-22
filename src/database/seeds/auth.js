'use strict';

/**
 * Seed do usuario de acesso a API. Idempotente: nao duplica.
 * Le credenciais de env (API_USERNAME, API_PASSWORD, API_KEY).
 */

const bcrypt = require('bcryptjs');
const env = require('../../config/env');

function seedAuth(db, { silent = false } = {}) {
  const existente = db
    .prepare('SELECT id FROM usuarios_api WHERE username = ?')
    .get(env.API_USERNAME);

  if (existente) {
    // Mantem a api_key e o hash em sincronia com o .env atual.
    db.prepare(
      `UPDATE usuarios_api
         SET password_hash = ?, api_key = ?, ativo = 1, atualizado_em = datetime('now')
       WHERE username = ?`
    ).run(bcrypt.hashSync(env.API_PASSWORD, 10), env.API_KEY, env.API_USERNAME);
    if (!silent) console.log(`[seed:auth] usuario "${env.API_USERNAME}" atualizado.`);
    return;
  }

  db.prepare(
    `INSERT INTO usuarios_api (username, password_hash, api_key, descricao, ativo)
     VALUES (?, ?, ?, ?, 1)`
  ).run(
    env.API_USERNAME,
    bcrypt.hashSync(env.API_PASSWORD, 10),
    env.API_KEY,
    'Shopping de Precos - Homologacao'
  );

  if (!silent) console.log(`[seed:auth] usuario "${env.API_USERNAME}" criado.`);
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedAuth(db);
}

module.exports = seedAuth;
