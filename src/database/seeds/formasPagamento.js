'use strict';

function seedFormasPagamento(db, { silent = false } = {}) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM formas_pagamento').get().n;
  if (total > 0) {
    if (!silent) console.log('[seed:formas-pagamento] ja existem, pulando.');
    return;
  }
  const lista = [
    ['Cartao de Credito', 'CC'],
    ['Cartao de Debito', 'CD'],
    ['Boleto Bancario', 'BOLETO'],
    ['Pix', 'PIX'],
    ['Transferencia Bancaria', 'TED'],
  ];
  const insert = db.prepare('INSERT INTO formas_pagamento (nome, codigo, ativo) VALUES (?, ?, 1)');
  const run = db.transaction(() => lista.forEach(([nome, codigo]) => insert.run(nome, codigo)));
  run();
  if (!silent) console.log('[seed:formas-pagamento] criadas.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedFormasPagamento(db);
}

module.exports = seedFormasPagamento;
