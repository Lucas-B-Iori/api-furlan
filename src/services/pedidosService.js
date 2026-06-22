'use strict';

/**
 * Logica de negocio de pedidos. Formato alinhado a API real do Shopping de Precos:
 *  - valores monetarios como NUMBER (ex: 380.88)
 *  - item do pedido usa "qtde" (mantemos "quantidade" como alias)
 *  - faturamento usa nf/chave/serie/emissao/url_xml/url_pdf
 *  - status aceitos em qualquer caixa (FATURADO, Faturado, faturado)
 *  - entrada aceita PascalCase (plano) e minusculo (real)
 */

const db = require('../config/database');
const { money, money0, round2, pick } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');
const clientesService = require('./clientesService');

const STATUS_VALIDOS = [
  'Aguardando Pagamento', 'Aprovado', 'Faturado', 'Enviado', 'Entregue', 'Cancelado', 'Devolvido',
];

const TRANSICOES = {
  'Aguardando Pagamento': ['Aprovado', 'Cancelado'],
  Aprovado: ['Faturado', 'Cancelado'],
  Faturado: ['Enviado', 'Cancelado'],
  Enviado: ['Entregue', 'Devolvido'],
  Entregue: ['Devolvido'],
  Cancelado: [],
  Devolvido: [],
};

function normalizarStatus(valor) {
  if (valor == null) return null;
  const up = String(valor).trim().toUpperCase();
  const mapa = {
    'AGUARDANDO PAGAMENTO': 'Aguardando Pagamento',
    APROVADO: 'Aprovado', FATURADO: 'Faturado', ENVIADO: 'Enviado',
    ENTREGUE: 'Entregue', CANCELADO: 'Cancelado', DEVOLVIDO: 'Devolvido',
  };
  return mapa[up] || null;
}

function podeTransicionar(de, para) {
  if (de === para) return true;
  return (TRANSICOES[de] || []).includes(para);
}

function nowStr() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

function num(v) {
  if (v === null || v === undefined || v === '') return 0;
  const n = Number(v);
  return Number.isNaN(n) ? 0 : n;
}

function existePedido(pedidoId) {
  return !!db.prepare('SELECT 1 FROM pedidos WHERE pedido_id = ?').get(pedidoId);
}

function listar({ dataIni, dataFim, status } = {}) {
  if (!dataIni || !dataFim) throw new HttpError(400, 'Parametros obrigatorios: dataIni e dataFim');

  const ini = new Date(String(dataIni).replace(' ', 'T'));
  const fim = new Date(String(dataFim).replace(' ', 'T'));
  if (Number.isNaN(ini.getTime()) || Number.isNaN(fim.getTime())) {
    throw new HttpError(400, 'Formato de data invalido. Use YYYY-MM-DD HH:MM:SS');
  }
  if (fim < ini) throw new HttpError(400, 'dataFim deve ser maior ou igual a dataIni');
  if ((fim - ini) / 86400000 > 3) {
    throw new HttpError(400, 'O intervalo entre dataIni e dataFim nao pode passar de 3 dias');
  }

  let sql = 'SELECT pedido_id, ultima_atualizacao, status, nf_numero FROM pedidos WHERE ultima_atualizacao BETWEEN ? AND ?';
  const params = [dataIni, dataFim];
  if (status) {
    sql += ' AND status = ?';
    params.push(normalizarStatus(status) || status);
  }
  sql += ' ORDER BY ultima_atualizacao DESC';

  return db.prepare(sql).all(...params).map((r) => ({
    plataforma_id: null,
    plataforma_nome: null,
    integracao_id: null,
    pedido_id: r.pedido_id,
    ultima_atualizacao: r.ultima_atualizacao,
    status: r.status,
    programa_envio: null,
    situacao_personalizada_id: null,
    situacao_personalizada_nome: null,
    tem_nf: !!r.nf_numero,
  }));
}

function obterCompleto(pedidoId) {
  const p = db.prepare('SELECT * FROM pedidos WHERE pedido_id = ?').get(pedidoId);
  if (!p) return null;

  const itens = db.prepare('SELECT * FROM pedido_itens WHERE pedido_id = ? ORDER BY sequencia').all(pedidoId);
  const pagamentos = db.prepare('SELECT * FROM pedido_pagamentos WHERE pedido_id = ? ORDER BY sequencia').all(pedidoId);
  const cliente = p.cliente_id ? clientesService.obterPorId(p.cliente_id) : null;
  const transportadora = p.entrega_transportadora_id
    ? db.prepare('SELECT nome FROM transportadoras WHERE id = ?').get(p.entrega_transportadora_id) : null;

  const faturamento = p.nf_numero ? [{
    nf: p.nf_numero,
    chave: p.nf_chave,
    serie: p.nf_serie,
    emissao: p.nf_emissao,
    url_xml: p.nf_xml ? `/pedidos/${encodeURIComponent(pedidoId)}/nfe` : null,
    url_pdf: null,
  }] : [];

  return {
    integracao_id: null,
    pedido_id: p.pedido_id,
    observacoes: p.observacoes || '',
    data_pedido: p.data_pedido,
    ultima_atualizacao: p.ultima_atualizacao,
    status: p.status,
    situacao_personalizada_id: null,
    situacao_personalizada_nome: null,
    tipo_operacao: 'Venda',
    moeda: p.moeda || 'R$',
    total_sem_frete: money(p.total_sem_frete),
    total_frete: money(p.total_frete),
    total_desconto: money(p.total_desconto),
    total_cupom: money(p.total_cupom),
    total_acrescimo: money(p.total_acrescimo),
    total_pedido: money(p.total_pedido),
    produtos: itens.map((i) => ({
      sequencia: i.sequencia,
      sku: i.produto_sku,
      sku_erp: i.produto_sku,
      ean: i.ean || null,
      descricao: i.descricao || null,
      descricao_variacao: null,
      qtde: i.quantidade,
      quantidade: i.quantidade,
      valor_unitario: money(i.valor_unitario),
      desconto: money0(i.desconto),
      valor_total: money(i.valor_total),
    })),
    pagamentos: pagamentos.map((pg) => ({
      sequencia: pg.sequencia,
      data: pg.data,
      valor: money(pg.valor),
      status: pg.status,
      bandeira: pg.bandeira || null,
      operadora: pg.operadora || null,
      identificacao: pg.identificacao || null,
      codigo_transacao: null,
      forma: pg.forma || null,
      parcelas: pg.parcelas != null ? pg.parcelas : 1,
    })),
    comprador: cliente ? {
      apelido: null,
      nome: cliente.nome,
      documento: cliente.documento,
      rg_ie: cliente.rg_ie,
      endereco: cliente.endereco,
      numero: cliente.numero,
      bairro: cliente.bairro,
      complemento: cliente.complemento,
      cidade: cliente.cidade,
      uf: cliente.uf,
      pais: cliente.pais || 'BRASIL',
      cep: cliente.cep,
      email: cliente.email,
      fone: cliente.fone,
      celular: cliente.celular,
    } : null,
    entrega: {
      nome: p.entrega_nome,
      endereco: p.entrega_endereco,
      numero: p.entrega_numero,
      bairro: p.entrega_bairro,
      complemento: p.entrega_complemento,
      cidade: p.entrega_cidade,
      uf: p.entrega_uf,
      cep: p.entrega_cep,
      email: p.entrega_email,
      fone: p.entrega_fone,
      forma_envio: p.entrega_forma_envio,
      transportadora: transportadora ? transportadora.nome : null,
      codigo_rastreio: p.entrega_codigo_rastreio || null,
      rastreio_url: p.entrega_rastreio_url || null,
      programa_envio: null,
      limite_entrega: p.entrega_limite_entrega || null,
      limite_expedicao: p.entrega_limite_expedicao || null,
    },
    faturamento,
  };
}

function criar(body = {}) {
  const pedidoIdRaw = pick(body, 'PedidoId', 'pedido_id', 'pedidoId');
  if (!pedidoIdRaw || String(pedidoIdRaw).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: PedidoId');
  }
  const produtosRaw = pick(body, 'Produtos', 'produtos');
  if (!Array.isArray(produtosRaw) || produtosRaw.length === 0) {
    throw new HttpError(400, 'Campo "Produtos" deve ser um array nao vazio');
  }
  const comprador = pick(body, 'Comprador', 'comprador');
  if (!comprador) throw new HttpError(400, 'Campo obrigatorio ausente: Comprador');

  const pedidoId = String(pedidoIdRaw).trim();
  if (existePedido(pedidoId)) return { pedido: obterCompleto(pedidoId), criado: false };

  const entrega = pick(body, 'Entrega', 'entrega') || {};
  const transportadoraId = resolverTransportadora(pick(entrega, 'Transportadora', 'transportadora'));
  const agora = nowStr();
  const statusInicial = normalizarStatus(pick(body, 'Status', 'status')) || 'Aguardando Pagamento';

  const tx = db.transaction(() => {
    const clienteId = clientesService.upsertCliente(comprador);

    db.prepare(
      `INSERT INTO pedidos (
         pedido_id, cliente_id, status, data_pedido, ultima_atualizacao,
         total_sem_frete, total_frete, total_desconto, total_cupom, total_acrescimo, total_pedido,
         moeda, observacoes,
         entrega_nome, entrega_endereco, entrega_numero, entrega_bairro, entrega_complemento,
         entrega_cidade, entrega_uf, entrega_cep, entrega_email, entrega_fone,
         entrega_forma_envio, entrega_transportadora_id, entrega_limite_entrega, entrega_limite_expedicao
       ) VALUES (
         @pedido_id, @cliente_id, @status, @data_pedido, @ultima_atualizacao,
         @total_sem_frete, @total_frete, @total_desconto, @total_cupom, @total_acrescimo, @total_pedido,
         @moeda, @observacoes,
         @entrega_nome, @entrega_endereco, @entrega_numero, @entrega_bairro, @entrega_complemento,
         @entrega_cidade, @entrega_uf, @entrega_cep, @entrega_email, @entrega_fone,
         @entrega_forma_envio, @entrega_transportadora_id, @entrega_limite_entrega, @entrega_limite_expedicao
       )`
    ).run({
      pedido_id: pedidoId,
      cliente_id: clienteId,
      status: statusInicial,
      data_pedido: pick(body, 'DataPedido', 'data_pedido') || agora,
      ultima_atualizacao: agora,
      total_sem_frete: round2(num(pick(body, 'TotalSemFrete', 'total_sem_frete'))),
      total_frete: round2(num(pick(body, 'TotalFrete', 'total_frete'))),
      total_desconto: round2(num(pick(body, 'TotalDesconto', 'total_desconto'))),
      total_cupom: round2(num(pick(body, 'TotalCupom', 'total_cupom'))),
      total_acrescimo: round2(num(pick(body, 'TotalAcrescimo', 'total_acrescimo'))),
      total_pedido: round2(num(pick(body, 'TotalPedido', 'total_pedido'))),
      moeda: pick(body, 'Moeda', 'moeda') || 'R$',
      observacoes: pick(body, 'Observacoes', 'observacoes') || null,
      entrega_nome: pick(entrega, 'Nome', 'nome') || null,
      entrega_endereco: pick(entrega, 'Endereco', 'endereco') || null,
      entrega_numero: pick(entrega, 'Numero', 'numero') || null,
      entrega_bairro: pick(entrega, 'Bairro', 'bairro') || null,
      entrega_complemento: pick(entrega, 'Complemento', 'complemento') || null,
      entrega_cidade: pick(entrega, 'Cidade', 'cidade') || null,
      entrega_uf: pick(entrega, 'Uf', 'uf', 'UF') || null,
      entrega_cep: pick(entrega, 'Cep', 'cep') || null,
      entrega_email: pick(entrega, 'Email', 'email') || null,
      entrega_fone: pick(entrega, 'Fone', 'fone') || null,
      entrega_forma_envio: pick(entrega, 'FormaEnvio', 'forma_envio') || null,
      entrega_transportadora_id: transportadoraId,
      entrega_limite_entrega: pick(entrega, 'LimiteEntrega', 'limite_entrega') || null,
      entrega_limite_expedicao: pick(entrega, 'LimiteExpedicao', 'limite_expedicao') || null,
    });

    const insItem = db.prepare(
      `INSERT INTO pedido_itens (pedido_id, sequencia, produto_sku, ean, descricao, quantidade, valor_unitario, desconto, valor_total)
       VALUES (@pedido_id, @sequencia, @produto_sku, @ean, @descricao, @quantidade, @valor_unitario, @desconto, @valor_total)`
    );
    produtosRaw.forEach((item, idx) => {
      const qtd = num(pick(item, 'Quantidade', 'qtde', 'quantidade')) || 1;
      const unit = round2(num(pick(item, 'ValorUnitario', 'valor_unitario')));
      const desc = round2(num(pick(item, 'Desconto', 'desconto')));
      const totalInformado = pick(item, 'ValorTotal', 'valor_total');
      const total = totalInformado != null ? round2(num(totalInformado)) : round2(unit * qtd - desc);
      insItem.run({
        pedido_id: pedidoId,
        sequencia: num(pick(item, 'Sequencia', 'sequencia')) || idx + 1,
        produto_sku: pick(item, 'SKU', 'Sku', 'sku') || '',
        ean: pick(item, 'EAN', 'Ean', 'ean') || null,
        descricao: pick(item, 'Descricao', 'descricao') || null,
        quantidade: qtd,
        valor_unitario: unit,
        desconto: desc,
        valor_total: total,
      });
    });

    const pagamentosRaw = pick(body, 'Pagamentos', 'pagamentos');
    if (Array.isArray(pagamentosRaw)) {
      const insPag = db.prepare(
        `INSERT INTO pedido_pagamentos (pedido_id, sequencia, data, valor, status, bandeira, operadora, identificacao, forma, parcelas)
         VALUES (@pedido_id, @sequencia, @data, @valor, @status, @bandeira, @operadora, @identificacao, @forma, @parcelas)`
      );
      pagamentosRaw.forEach((pg, idx) => {
        insPag.run({
          pedido_id: pedidoId,
          sequencia: num(pick(pg, 'Sequencia', 'sequencia')) || idx + 1,
          data: pick(pg, 'Data', 'data') || null,
          valor: round2(num(pick(pg, 'Valor', 'valor'))),
          status: pick(pg, 'Status', 'status') || null,
          bandeira: pick(pg, 'Bandeira', 'bandeira') || null,
          operadora: pick(pg, 'Operadora', 'operadora') || null,
          identificacao: pick(pg, 'Identificacao', 'identificacao') || null,
          forma: pick(pg, 'Forma', 'forma') || null,
          parcelas: num(pick(pg, 'Parcelas', 'parcelas')) || 1,
        });
      });
    }

    db.prepare(
      `INSERT INTO pedido_rastreio (pedido_id, codigo_rastreio, transportadora, forma_envio, rastreio_url)
       VALUES (?, ?, ?, ?, ?)`
    ).run(
      pedidoId,
      pick(entrega, 'CodigoRastreio', 'codigo_rastreio') || null,
      pick(entrega, 'Transportadora', 'transportadora') || null,
      pick(entrega, 'FormaEnvio', 'forma_envio') || null,
      pick(entrega, 'RastreioURL', 'rastreio_url') || null
    );
  });

  tx();
  return { pedido: obterCompleto(pedidoId), criado: true };
}

function atualizarStatus(pedidoId, body = {}) {
  const pedido = db.prepare('SELECT * FROM pedidos WHERE pedido_id = ?').get(pedidoId);
  if (!pedido) throw new HttpError(404, 'Pedido nao encontrado');

  const statusRaw = pick(body, 'Status', 'status');
  if (!statusRaw) throw new HttpError(400, 'Campo obrigatorio ausente: Status');
  const novoStatus = normalizarStatus(statusRaw);
  if (!novoStatus) throw new HttpError(400, `Status invalido. Valores aceitos: ${STATUS_VALIDOS.join(', ')} (qualquer caixa)`);
  if (!podeTransicionar(pedido.status, novoStatus)) {
    throw new HttpError(400, `Transicao invalida: de "${pedido.status}" para "${novoStatus}"`);
  }

  const nf = pick(body, 'Nf', 'nf');
  const serie = pick(body, 'Serie', 'serie');
  const chave = pick(body, 'ChaveNFE', 'chaveNFE', 'ChaveNfe');
  const dataNf = pick(body, 'Data', 'data');
  const xml = pick(body, 'XmlNFE', 'xmlNFE', 'XmlBase64');
  const rastreio = pick(body, 'Rastreio', 'rastreio');
  const rastreioUrl = pick(body, 'RastreioURL', 'rastreioURL', 'rastreio_url');
  const formaEnvio = pick(body, 'FormaEnvio', 'formaEnvio', 'forma_envio');
  const transportadora = pick(body, 'Transportadora', 'transportadora');
  const agora = nowStr();

  const tx = db.transaction(() => {
    const sets = ['status = @status', 'ultima_atualizacao = @agora'];
    const params = { status: novoStatus, agora, pedido_id: pedidoId };

    if (novoStatus === 'Faturado' || nf !== undefined || chave !== undefined) {
      if (nf !== undefined) { sets.push('nf_numero = @nf_numero'); params.nf_numero = nf; }
      if (serie !== undefined) { sets.push('nf_serie = @nf_serie'); params.nf_serie = serie; }
      if (chave !== undefined) { sets.push('nf_chave = @nf_chave'); params.nf_chave = chave; }
      if (dataNf !== undefined) { sets.push('nf_emissao = @nf_emissao'); params.nf_emissao = dataNf; }
      if (xml) { sets.push('nf_xml = @nf_xml'); params.nf_xml = xml; }
    }
    if (rastreio !== undefined) { sets.push('entrega_codigo_rastreio = @rastreio'); params.rastreio = rastreio; }
    if (rastreioUrl !== undefined) { sets.push('entrega_rastreio_url = @rastreio_url'); params.rastreio_url = rastreioUrl; }
    if (formaEnvio !== undefined) { sets.push('entrega_forma_envio = @forma_envio'); params.forma_envio = formaEnvio; }
    if (transportadora !== undefined) {
      const tId = resolverTransportadora(transportadora);
      if (tId) { sets.push('entrega_transportadora_id = @transp_id'); params.transp_id = tId; }
    }

    db.prepare(`UPDATE pedidos SET ${sets.join(', ')} WHERE pedido_id = @pedido_id`).run(params);

    if (novoStatus === 'Enviado' || rastreio !== undefined || rastreioUrl !== undefined || transportadora !== undefined) {
      const existeRastreio = db.prepare('SELECT id FROM pedido_rastreio WHERE pedido_id = ?').get(pedidoId);
      if (existeRastreio) {
        db.prepare(
          `UPDATE pedido_rastreio SET
             codigo_rastreio = COALESCE(@codigo, codigo_rastreio),
             transportadora  = COALESCE(@transp, transportadora),
             forma_envio     = COALESCE(@forma, forma_envio),
             rastreio_url    = COALESCE(@url, rastreio_url),
             atualizado_em   = datetime('now')
           WHERE pedido_id = @pedido_id`
        ).run({ codigo: rastreio ?? null, transp: transportadora ?? null, forma: formaEnvio ?? null, url: rastreioUrl ?? null, pedido_id: pedidoId });
      } else {
        db.prepare(
          `INSERT INTO pedido_rastreio (pedido_id, codigo_rastreio, transportadora, forma_envio, rastreio_url) VALUES (?, ?, ?, ?, ?)`
        ).run(pedidoId, rastreio || null, transportadora || null, formaEnvio || null, rastreioUrl || null);
      }
    }
  });

  tx();
  return obterCompleto(pedidoId);
}

function resolverTransportadora(valor) {
  if (valor == null || valor === '') return null;
  if (typeof valor === 'number' || /^\d+$/.test(String(valor))) {
    const row = db.prepare('SELECT id FROM transportadoras WHERE id = ?').get(Number(valor));
    return row ? row.id : null;
  }
  const existente = db.prepare('SELECT id FROM transportadoras WHERE nome = ?').get(valor);
  if (existente) return existente.id;
  return db.prepare('INSERT INTO transportadoras (nome, ativo) VALUES (?, 1)').run(valor).lastInsertRowid;
}

module.exports = {
  STATUS_VALIDOS, TRANSICOES, normalizarStatus, podeTransicionar,
  existePedido, listar, obterCompleto, criar, atualizarStatus,
};
