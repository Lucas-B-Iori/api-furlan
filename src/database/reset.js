'use strict';

/**
 * Reset de desenvolvimento: apaga o arquivo do banco e recria schema + seeds.
 * NUNCA usar em producao.
 */

const fs = require('fs');
const path = require('path');
const env = require('../config/env');

if (env.NODE_ENV === 'production') {
  console.error('[db:reset] Bloqueado em producao.');
  process.exit(1);
}

const dbFile = path.resolve(env.DB_PATH);
['', '-wal', '-shm'].forEach((suffix) => {
  const f = dbFile + suffix;
  if (fs.existsSync(f)) fs.unlinkSync(f);
});

const db = require('../config/database');
const { runSchema } = require('./init');
runSchema(db);

const seedAll = require('./seeds/index');
seedAll(db);

console.log('[db:reset] Banco recriado com schema e seeds.');
