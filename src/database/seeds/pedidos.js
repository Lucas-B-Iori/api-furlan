'use strict';

/**
 * Seed de 2-3 pedidos de teste para facilitar testes manuais e a demonstracao
 * de homologacao. Insere cliente, pedido, itens, pagamento e rastreio inicial.
 * Idempotente: nao recria pedidos ja existentes.
 */

function hoje(offsetDias = 0, hora = '10:00:00') {
  const d = new Date();
  d.setDate(d.getDate() + offsetDias);
  const iso = d.toISOString().slice(0, 10);
  return `${iso} ${hora}`;
}

function seedPedidos(db, { silent = false } = {}) {
  const total = db.prepare('SELECT COUNT(*) AS n FROM pedidos').get().n;
  if (total > 0) {
    if (!silent) console.log('[seed:pedidos] ja existem pedidos, pulando.');
    return;
  }

  const insertCliente = db.prepare(`
    INSERT INTO clientes (nome, documento, email, celular, endereco, numero, bairro, cidade, uf, cep)
    VALUES (@nome, @documento, @email, @celular, @endereco, @numero, @bairro, @cidade, @uf, @cep)
  `);
  const insertPedido = db.prepare(`
    INSERT INTO pedidos (
      pedido_id, cliente_id, status, data_pedido, ultima_atualizacao,
      total_sem_frete, total_frete, total_desconto, total_pedido, moeda,
      entrega_nome, entrega_endereco, entrega_numero, entrega_bairro,
      entrega_cidade, entrega_uf, entrega_cep, entrega_forma_envio,
      entrega_transportadora_id, entrega_limite_entrega
    ) VALUES (
      @pedido_id, @cliente_id, @status, @data_pedido, @ultima_atualizacao,
      @total_sem_frete, @total_frete, @total_desconto, @total_pedido, 'R$',
      @entrega_nome, @entrega_endereco, @entrega_numero, @entrega_bairro,
      @entrega_cidade, @entrega_uf, @entrega_cep, @entrega_forma_envio,
      @entrega_transportadora_id, @entrega_limite_entrega
    )
  `);
  const insertItem = db.prepare(`
    INSERT INTO pedido_itens (pedido_id, sequencia, produto_sku, ean, descricao, quantidade, valor_unitario, desconto, valor_total)
    VALUES (@pedido_id, @sequencia, @produto_sku, @ean, @descricao, @quantidade, @valor_unitario, @desconto, @valor_total)
  `);
  const insertPagamento = db.prepare(`
    INSERT INTO pedido_pagamentos (pedido_id, sequencia, data, valor, status, bandeira, operadora, forma, parcelas)
    VALUES (@pedido_id, @sequencia, @data, @valor, @status, @bandeira, @operadora, @forma, @parcelas)
  `);
  const insertRastreio = db.prepare(`
    INSERT INTO pedido_rastreio (pedido_id, codigo_rastreio, transportadora, forma_envio, rastreio_url)
    VALUES (?, ?, ?, ?, ?)
  `);

  const transp = db.prepare("SELECT id FROM transportadoras WHERE codigo = 'PAC'").get();
  const transpId = transp ? transp.id : null;

  const run = db.transaction(() => {
    // Pedido 1
    const c1 = insertCliente.run({
      nome: 'Joao da Silva',
      documento: '123.456.789-00',
      email: 'joao@email.com',
      celular: '11999990001',
      endereco: 'Rua das Flores',
      numero: '123',
      bairro: 'Centro',
      cidade: 'Sao Paulo',
      uf: 'SP',
      cep: '01310-100',
    }).lastInsertRowid;

    insertPedido.run({
      pedido_id: 'FRL-2025-001',
      cliente_id: c1,
      status: 'Aprovado',
      data_pedido: hoje(-1, '09:30:00'),
      ultima_atualizacao: hoje(-1, '10:00:00'),
      total_sem_frete: 89.9,
      total_frete: 15.0,
      total_desconto: 0,
      total_pedido: 104.9,
      entrega_nome: 'Joao da Silva',
      entrega_endereco: 'Rua das Flores',
      entrega_numero: '123',
      entrega_bairro: 'Centro',
      entrega_cidade: 'Sao Paulo',
      entrega_uf: 'SP',
      entrega_cep: '01310-100',
      entrega_forma_envio: 'PAC',
      entrega_transportadora_id: transpId,
      entrega_limite_entrega: hoje(8, '23:59:59'),
    });
    insertItem.run({
      pedido_id: 'FRL-2025-001',
      sequencia: 1,
      produto_sku: 'FRL-PAST-001',
      ean: '7891234500001',
      descricao: 'Pastilha de Freio Dianteira',
      quantidade: 1,
      valor_unitario: 89.9,
      desconto: 0,
      valor_total: 89.9,
    });
    insertPagamento.run({
      pedido_id: 'FRL-2025-001',
      sequencia: 1,
      data: hoje(-1, '09:30:00'),
      valor: 104.9,
      status: 'Aprovado',
      bandeira: 'Visa',
      operadora: 'Cielo',
      forma: 'Cartao Credito',
      parcelas: 1,
    });
    insertRastreio.run('FRL-2025-001', null, 'Correios', 'PAC', null);

    // Pedido 2
    const c2 = insertCliente.run({
      nome: 'Maria Oliveira',
      documento: '987.654.321-00',
      email: 'maria@email.com',
      celular: '11999990002',
      endereco: 'Av. Brasil',
      numero: '456',
      bairro: 'Jardim',
      cidade: 'Campinas',
      uf: 'SP',
      cep: '13010-000',
    }).lastInsertRowid;

    insertPedido.run({
      pedido_id: 'FRL-2025-002',
      cliente_id: c2,
      status: 'Aguardando Pagamento',
      data_pedido: hoje(0, '11:15:00'),
      ultima_atualizacao: hoje(0, '11:15:00'),
      total_sem_frete: 192.8,
      total_frete: 22.0,
      total_desconto: 10.0,
      total_pedido: 204.8,
      entrega_nome: 'Maria Oliveira',
      entrega_endereco: 'Av. Brasil',
      entrega_numero: '456',
      entrega_bairro: 'Jardim',
      entrega_cidade: 'Campinas',
      entrega_uf: 'SP',
      entrega_cep: '13010-000',
      entrega_forma_envio: 'SEDEX',
      entrega_transportadora_id: transpId,
      entrega_limite_entrega: hoje(5, '23:59:59'),
    });
    insertItem.run({
      pedido_id: 'FRL-2025-002',
      sequencia: 1,
      produto_sku: 'FRL-VELA-003',
      ean: '7891234500003',
      descricao: 'Vela de Ignicao Iridium',
      quantidade: 4,
      valor_unitario: 49.9,
      desconto: 10.0,
      valor_total: 189.6,
    });
    insertPagamento.run({
      pedido_id: 'FRL-2025-002',
      sequencia: 1,
      data: hoje(0, '11:15:00'),
      valor: 204.8,
      status: 'Pendente',
      bandeira: null,
      operadora: null,
      forma: 'Boleto',
      parcelas: 1,
    });
    insertRastreio.run('FRL-2025-002', null, 'Correios', 'SEDEX', null);
  });

  run();
  if (!silent) console.log('[seed:pedidos] pedidos de teste criados.');
}

if (require.main === module) {
  const db = require('../../config/database');
  require('../init').runSchema(db);
  seedPedidos(db);
}

module.exports = seedPedidos;
