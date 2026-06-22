'use strict';

function seedTransportadoras(db, { silent = false } = {}) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM transportadoras').get().n;
  if (total > 0) {
    if (!silent) console.log('[seed:transportadoras] ja existem, pulando.');
    return;
  }
  const lista = [
    ['Correios PAC', 'PAC'],
    ['Correios Sedex', 'SEDEX'],
    ['Mercado Envios', 'ME'],
    ['Transportadora Propria', 'PROPRIA'],
    ['Retirada no Local', 'RETIRADA'],
  ];
  const insert = db.prepare('INSERT INTO transportadoras (nome, codigo, ativo) VALUES (?, ?, 1)');
  const run = db.transaction(() => lista.forEach(([nome, codigo]) => insert.run(nome, codigo)));
  run();
  if (!silent) console.log('[seed:transportadoras] criadas.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedTransportadoras(db);
}

module.exports = seedTransportadoras;
