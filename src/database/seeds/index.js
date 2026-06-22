'use strict';

/**
 * Executa todos os seeds na ordem correta de dependencia:
 *   auth -> marcas -> categorias -> produtos -> transportadoras -> formas pagamento -> pedidos
 */

const seedAuth = require('./auth');
const seedMarcas = require('./marcas');
const seedCategorias = require('./categorias');
const seedProdutos = require('./produtos');
const seedTransportadoras = require('./transportadoras');
const seedFormasPagamento = require('./formasPagamento');
const seedPedidos = require('./pedidos');

function seedAll(db, opts = {}) {
  seedAuth(db, opts);
  seedMarcas(db, opts);
  seedCategorias(db, opts);
  seedProdutos(db, opts);
  seedTransportadoras(db, opts);
  seedFormasPagamento(db, opts);
  seedPedidos(db, opts);
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedAll(db);
  console.log('[db:seed] todos os seeds executados.');
}

module.exports = seedAll;
