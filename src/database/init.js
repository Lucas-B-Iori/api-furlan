'use strict';

/**
 * Inicializacao do schema: le schema.sql e executa no banco.
 * Pode ser usado como script (npm run db:init) ou importado (runSchema(db)).
 */

const fs = require('fs');
const path = require('path');

function runSchema(db) {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(sql);
  return db;
}

// Execucao direta via CLI
if (require.main === module) {
  const db = require('../config/database');
  runSchema(db);
  console.log('[db:init] Schema criado/atualizado com sucesso.');
}

module.exports = { runSchema };
