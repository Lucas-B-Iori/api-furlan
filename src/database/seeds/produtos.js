'use strict';

/**
 * Seed de produtos de teste (autopecas realistas).
 * Inclui dados completos, imagens, atributos de aplicacao, estoque e preco.
 * Um dos produtos (FRL-PAST-001) possui variacoes filhas por posicao.
 *
 * Idempotente: so insere se nao houver produtos.
 *
 * IMPORTANTE: estes sao dados de EXEMPLO realistas. Na homologacao com o
 * Shopping de Precos, a Furlan/ATS fornecera os produtos REAIS, que substituem
 * este seed (basta repopular as tabelas via POST /produtos ou novo seed).
 */

function getMarcaId(db, nome) {
  const row = db.prepare('SELECT id FROM marcas WHERE nome = ?').get(nome);
  return row ? row.id : null;
}

function getCategoriaId(db, nome) {
  const row = db.prepare('SELECT id FROM categorias WHERE nome = ?').get(nome);
  return row ? row.id : null;
}

function seedProdutos(db, { silent = false } = {}) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM produtos').get().n;
  if (total > 0) {
    if (!silent) console.log('[seed:produtos] ja existem produtos, pulando.');
    return;
  }

  const insertProduto = db.prepare(`
    INSERT INTO produtos (
      sku, titulo, marca_id, categoria_id, descricao, descricao_curta, fabricante,
      garantia, unidade_medida, ncm, ean, cest, csosn, origem,
      largura_cm, altura_cm, comprimento_cm, peso_kg, tipo, sku_pai, ativo
    ) VALUES (
      @sku, @titulo, @marca_id, @categoria_id, @descricao, @descricao_curta, @fabricante,
      @garantia, @unidade_medida, @ncm, @ean, @cest, @csosn, @origem,
      @largura_cm, @altura_cm, @comprimento_cm, @peso_kg, @tipo, @sku_pai, 1
    )
  `);
  const insertImagem = db.prepare(
    'INSERT INTO produto_imagens (produto_sku, url, ordem) VALUES (?, ?, ?)'
  );
  const insertAtributo = db.prepare(
    'INSERT INTO produto_atributos (produto_sku, tipo, valor) VALUES (?, ?, ?)'
  );
  const insertEstoque = db.prepare(
    'INSERT INTO estoque (produto_sku, quantidade, dias_entrega) VALUES (?, ?, ?)'
  );
  const insertPreco = db.prepare(
    'INSERT INTO precos (produto_sku, preco, preco_custo) VALUES (?, ?, ?)'
  );

  const produtos = [
    {
      sku: 'FRL-PAST-001',
      titulo: 'Pastilha de Freio Dianteira',
      marca: 'Bosch',
      categoria: 'Pastilhas de Freio',
      descricao: 'Jogo de pastilhas de freio dianteiras para veiculos leves. Composto ceramico de baixo ruido.',
      descricao_curta: 'Pastilha de freio dianteira ceramica',
      ncm: '87083090',
      ean: '7891234500001',
      cest: '0102200',
      peso_kg: 0.45,
      largura_cm: 12,
      altura_cm: 5,
      comprimento_cm: 15,
      tipo: 'variacao',
      estoque: 15,
      preco: 89.9,
      preco_custo: 45.0,
      imagens: ['https://picsum.photos/seed/past001/600', 'https://picsum.photos/seed/past001b/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Gol, Palio, Uno' },
        { tipo: 'Posicao', valor: 'Dianteiro' },
      ],
    },
    {
      sku: 'FRL-DISC-002',
      titulo: 'Disco de Freio Ventilado Dianteiro',
      marca: 'Fras-le',
      categoria: 'Discos de Freio',
      descricao: 'Disco de freio ventilado dianteiro, diametro 256mm. Alta dissipacao termica.',
      descricao_curta: 'Disco de freio ventilado 256mm',
      ncm: '87083010',
      ean: '7891234500002',
      peso_kg: 4.2,
      largura_cm: 26,
      altura_cm: 26,
      comprimento_cm: 6,
      estoque: 8,
      preco: 159.9,
      preco_custo: 92.0,
      imagens: ['https://picsum.photos/seed/disc002/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Golf, Polo, Fox' },
        { tipo: 'Diametro', valor: '256mm' },
      ],
    },
    {
      sku: 'FRL-VELA-003',
      titulo: 'Vela de Ignicao Iridium',
      marca: 'NGK',
      categoria: 'Velas de Ignicao',
      descricao: 'Vela de ignicao com eletrodo de iridio. Maior durabilidade e melhor combustao.',
      descricao_curta: 'Vela de ignicao iridium',
      ncm: '85111000',
      ean: '7891234500003',
      peso_kg: 0.06,
      largura_cm: 2,
      altura_cm: 9,
      comprimento_cm: 2,
      estoque: 40,
      preco: 49.9,
      preco_custo: 22.0,
      imagens: ['https://picsum.photos/seed/vela003/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Onix, HB20, Sandero' },
        { tipo: 'Material Eletrodo', valor: 'Iridio' },
      ],
    },
    {
      sku: 'FRL-AMOR-004',
      titulo: 'Amortecedor Dianteiro a Gas',
      marca: 'Monroe',
      categoria: 'Amortecedores',
      descricao: 'Amortecedor dianteiro pressurizado a gas. Conforto e estabilidade.',
      descricao_curta: 'Amortecedor dianteiro a gas',
      ncm: '87088000',
      ean: '7891234500004',
      peso_kg: 2.8,
      largura_cm: 10,
      altura_cm: 55,
      comprimento_cm: 10,
      estoque: 12,
      preco: 289.9,
      preco_custo: 170.0,
      imagens: ['https://picsum.photos/seed/amor004/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Corolla, Civic' },
        { tipo: 'Posicao', valor: 'Dianteiro' },
      ],
    },
    {
      sku: 'FRL-FILT-005',
      titulo: 'Filtro de Oleo do Motor',
      marca: 'Mahle',
      categoria: 'Filtro de Oleo',
      descricao: 'Filtro de oleo lubrificante com valvula anti-retorno. Protege o motor.',
      descricao_curta: 'Filtro de oleo do motor',
      ncm: '84212300',
      ean: '7891234500005',
      peso_kg: 0.3,
      largura_cm: 8,
      altura_cm: 9,
      comprimento_cm: 8,
      estoque: 60,
      preco: 32.9,
      preco_custo: 14.0,
      imagens: ['https://picsum.photos/seed/filt005/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Gol, Onix, HB20, Ka' },
        { tipo: 'Tipo', valor: 'Blindado' },
      ],
    },
    {
      sku: 'FRL-CORR-006',
      titulo: 'Correia Dentada',
      marca: 'Gates',
      categoria: 'Correias',
      descricao: 'Correia dentada de alta resistencia para sincronismo do motor. 120 dentes.',
      descricao_curta: 'Correia dentada 120 dentes',
      ncm: '40103100',
      ean: '7891234500006',
      peso_kg: 0.25,
      largura_cm: 3,
      altura_cm: 20,
      comprimento_cm: 20,
      estoque: 25,
      preco: 78.9,
      preco_custo: 38.0,
      imagens: ['https://picsum.photos/seed/corr006/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Palio, Siena, Uno Fire' },
        { tipo: 'Dentes', valor: '120' },
      ],
    },
    {
      sku: 'FRL-ROLA-007',
      titulo: 'Rolamento de Roda Dianteiro',
      marca: 'SKF',
      categoria: 'Suspensao',
      descricao: 'Rolamento de roda dianteiro selado. Baixo atrito e longa vida util.',
      descricao_curta: 'Rolamento de roda dianteiro',
      ncm: '84821010',
      ean: '7891234500007',
      peso_kg: 0.9,
      largura_cm: 8,
      altura_cm: 8,
      comprimento_cm: 5,
      estoque: 18,
      preco: 119.9,
      preco_custo: 65.0,
      imagens: ['https://picsum.photos/seed/rola007/600'],
      atributos: [
        { tipo: 'Aplicacao', valor: 'Corsa, Celta, Prisma' },
        { tipo: 'Posicao', valor: 'Dianteiro' },
      ],
    },
  ];

  // Variacoes do produto pai FRL-PAST-001 (por posicao)
  const variacoes = [
    {
      sku: 'FRL-PAST-001-D',
      titulo: 'Pastilha de Freio Dianteira - Dianteiro',
      sku_pai: 'FRL-PAST-001',
      marca: 'Bosch',
      categoria: 'Pastilhas de Freio',
      ncm: '87083090',
      ean: '7891234500011',
      peso_kg: 0.45,
      estoque: 10,
      preco: 89.9,
      preco_custo: 45.0,
      imagens: ['https://picsum.photos/seed/past001d/600'],
      atributos: [{ tipo: 'Posicao', valor: 'Dianteiro' }],
    },
    {
      sku: 'FRL-PAST-001-T',
      titulo: 'Pastilha de Freio Dianteira - Traseiro',
      sku_pai: 'FRL-PAST-001',
      marca: 'Bosch',
      categoria: 'Pastilhas de Freio',
      ncm: '87083090',
      ean: '7891234500012',
      peso_kg: 0.4,
      estoque: 7,
      preco: 79.9,
      preco_custo: 40.0,
      imagens: ['https://picsum.photos/seed/past001t/600'],
      atributos: [{ tipo: 'Posicao', valor: 'Traseiro' }],
    },
  ];

  const inserirTudo = db.transaction(() => {
    const todos = produtos.concat(variacoes);
    for (const p of todos) {
      insertProduto.run({
        sku: p.sku,
        titulo: p.titulo,
        marca_id: getMarcaId(db, p.marca),
        categoria_id: getCategoriaId(db, p.categoria),
        descricao: p.descricao || null,
        descricao_curta: p.descricao_curta || null,
        fabricante: p.marca || null,
        garantia: p.garantia || '3 meses',
        unidade_medida: 'UN',
        ncm: p.ncm || null,
        ean: p.ean || null,
        cest: p.cest || null,
        csosn: p.csosn || '102',
        origem: p.origem != null ? p.origem : 0,
        largura_cm: p.largura_cm != null ? p.largura_cm : null,
        altura_cm: p.altura_cm != null ? p.altura_cm : null,
        comprimento_cm: p.comprimento_cm != null ? p.comprimento_cm : null,
        peso_kg: p.peso_kg != null ? p.peso_kg : null,
        tipo: p.tipo || (p.sku_pai ? 'variacao' : 'simples'),
        sku_pai: p.sku_pai || null,
      });

      (p.imagens || []).forEach((url, i) => insertImagem.run(p.sku, url, i));
      (p.atributos || []).forEach((a) => insertAtributo.run(p.sku, a.tipo, a.valor));
      insertEstoque.run(p.sku, p.estoque != null ? p.estoque : 0, 0);
      insertPreco.run(p.sku, p.preco, p.preco_custo != null ? p.preco_custo : null);
    }
  });

  inserirTudo();
  if (!silent) console.log('[seed:produtos] produtos, imagens, atributos, estoque e precos criados.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  require('./marcas')(db, { silent: true });
  require('./categorias')(db, { silent: true });
  seedProdutos(db);
}

module.exports = seedProdutos;
