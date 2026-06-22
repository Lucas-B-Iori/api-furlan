'use strict';

/**
 * Seed de categorias de autopecas (com hierarquia pai -> filhos).
 * Idempotente: so insere se a tabela estiver vazia.
 */

function seedCategorias(db, { silent = false } = {}) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM categorias').get().n;
  if (total > 0) {
    if (!silent) console.log('[seed:categorias] ja existem categorias, pulando.');
    return;
  }

  const insert = db.prepare(
    'INSERT INTO categorias (nome, categoria_pai_id, ativo) VALUES (?, ?, 1)'
  );

  const inserirArvore = db.transaction(() => {
    const raiz = insert.run('Autopecas', null).lastInsertRowid;

    const filhos = [
      'Freios',
      'Motor',
      'Suspensao',
      'Eletrica',
      'Filtros',
      'Transmissao',
      'Arrefecimento',
    ];
    const idsFilhos = {};
    filhos.forEach((nome) => {
      idsFilhos[nome] = insert.run(nome, raiz).lastInsertRowid;
    });

    // Subcategorias de exemplo
    insert.run('Pastilhas de Freio', idsFilhos['Freios']);
    insert.run('Discos de Freio', idsFilhos['Freios']);
    insert.run('Velas de Ignicao', idsFilhos['Motor']);
    insert.run('Correias', idsFilhos['Motor']);
    insert.run('Amortecedores', idsFilhos['Suspensao']);
    insert.run('Filtro de Oleo', idsFilhos['Filtros']);
    insert.run('Filtro de Ar', idsFilhos['Filtros']);
  });

  inserirArvore();
  if (!silent) console.log('[seed:categorias] categorias criadas.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedCategorias(db);
}

module.exports = seedCategorias;
