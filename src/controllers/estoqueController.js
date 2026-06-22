'use strict';

const db = require('../config/database');
const { success, gerarProtocolo } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');
const { exigirArrayNaoVazio, inteiroNaoNegativo } = require('../helpers/validators');

function mapEstoque(row) {
  return {
    sku: row.produto_sku,
    estoque: row.quantidade,
    dias_entrega: row.dias_entrega != null ? row.dias_entrega : 0,
    ultima_atualizacao: row.atualizado_em,
  };
}

function listar(req, res) {
  const rows = db
    .prepare('SELECT e.* FROM estoque e JOIN produtos p ON p.sku = e.produto_sku WHERE p.ativo = 1 ORDER BY e.produto_sku')
    .all();
  res.json(success(rows.map(mapEstoque)));
}

function obter(req, res) {
  const row = db.prepare('SELECT * FROM estoque WHERE produto_sku = ?').get(req.params.sku);
  if (!row) throw new HttpError(404, 'Estoque nao encontrado para o SKU');
  res.json(success(mapEstoque(row)));
}

function atualizar(req, res) {
  const sku = req.params.sku;
  const row = db.prepare('SELECT * FROM estoque WHERE produto_sku = ?').get(sku);
  if (!row) throw new HttpError(404, 'Estoque nao encontrado para o SKU');

  const body = req.body || {};
  if (body.Estoque === undefined) throw new HttpError(400, 'Campo obrigatorio ausente: Estoque');
  const quantidade = inteiroNaoNegativo(body.Estoque, 'Estoque');
  const diasEntrega = body.DiasEntrega !== undefined ? inteiroNaoNegativo(body.DiasEntrega, 'DiasEntrega') : row.dias_entrega;

  db.prepare("UPDATE estoque SET quantidade = ?, dias_entrega = ?, atualizado_em = datetime('now') WHERE produto_sku = ?")
    .run(quantidade, diasEntrega, sku);
  res.json(success(mapEstoque(db.prepare('SELECT * FROM estoque WHERE produto_sku = ?').get(sku))));
}

function bulk(req, res) {
  const body = req.body || {};
  exigirArrayNaoVazio(body, 'produtos');
  const upd = db.prepare("UPDATE estoque SET quantidade = ?, atualizado_em = datetime('now') WHERE produto_sku = ?");
  const resultados = [];
  const tx = db.transaction(() => {
    for (const item of body.produtos) {
      const sku = item.SKU || item.Sku || item.sku;
      if (!sku || item.Estoque === undefined) {
        resultados.push({ SKU: sku || null, status: false, mensagem: 'SKU e Estoque obrigatorios' });
        continue;
      }
      const qtd = Number(item.Estoque);
      if (!Number.isInteger(qtd) || qtd < 0) {
        resultados.push({ SKU: sku, status: false, mensagem: 'Estoque deve ser inteiro >= 0' });
        continue;
      }
      if (!db.prepare('SELECT 1 FROM estoque WHERE produto_sku = ?').get(sku)) {
        resultados.push({ SKU: sku, status: false, mensagem: 'SKU nao encontrado' });
        continue;
      }
      upd.run(qtd, sku);
      resultados.push({ SKU: sku, status: true });
    }
  });
  tx();
  res.json(success(resultados, { protocolo: gerarProtocolo() }));
}

module.exports = { listar, obter, atualizar, bulk };
