'use strict';

/**
 * Seed de marcas relevantes para autopecas. Idempotente (INSERT OR IGNORE por nome unico).
 */

function seedMarcas(db, { silent = false } = {}) {
  const marcas = ['Bosch', 'Gates', 'SKF', 'Monroe', 'Cofap', 'NGK', 'Mahle', 'Fras-le', 'Nakata'];
  const insert = db.prepare('INSERT OR IGNORE INTO marcas (nome, ativo) VALUES (?, 1)');
  const run = db.transaction(() => marcas.forEach((m) => insert.run(m)));
  run();
  if (!silent) console.log('[seed:marcas] marcas garantidas.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedMarcas(db);
}

module.exports = seedMarcas;
