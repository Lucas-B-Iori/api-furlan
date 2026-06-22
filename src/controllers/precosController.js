'use strict';

const db = require('../config/database');
const { success, gerarProtocolo, money, money0 } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');
const { exigirArrayNaoVazio, numeroPositivo } = require('../helpers/validators');

function mapPreco(row) {
  return {
    sku: row.produto_sku,
    preco: money(row.preco),
    preco_custo: money(row.preco_custo),
    preco_promocao: money0(row.preco_promocao), // API real retorna 0 quando nao ha promocao
    inicio_promocao: row.inicio_promocao || null,
    termino_promocao: row.termino_promocao || null,
    ultima_atualizacao: row.atualizado_em,
  };
}

function listar(req, res) {
  const rows = db
    .prepare('SELECT pr.* FROM precos pr JOIN produtos p ON p.sku = pr.produto_sku WHERE p.ativo = 1 ORDER BY pr.produto_sku')
    .all();
  res.json(success(rows.map(mapPreco)));
}

function obter(req, res) {
  const row = db.prepare('SELECT * FROM precos WHERE produto_sku = ?').get(req.params.sku);
  if (!row) throw new HttpError(404, 'Preco nao encontrado para o SKU');
  res.json(success(mapPreco(row)));
}

function atualizar(req, res) {
  const sku = req.params.sku;
  const row = db.prepare('SELECT * FROM precos WHERE produto_sku = ?').get(sku);
  if (!row) throw new HttpError(404, 'Preco nao encontrado para o SKU');

  const body = req.body || {};
  if (body.Preco === undefined) throw new HttpError(400, 'Campo obrigatorio ausente: Preco');
  const preco = numeroPositivo(body.Preco, 'Preco');
  const precoCusto = body.PrecoCusto !== undefined ? numeroPositivo(body.PrecoCusto, 'PrecoCusto') : row.preco_custo;

  let precoPromocao = row.preco_promocao;
  let inicio = row.inicio_promocao;
  let termino = row.termino_promocao;

  if (body.PrecoPromocao !== undefined && body.PrecoPromocao !== null) {
    precoPromocao = numeroPositivo(body.PrecoPromocao, 'PrecoPromocao');
    if (!body.InicioPromocao || !body.TerminoPromocao) {
      throw new HttpError(400, 'InicioPromocao e TerminoPromocao sao obrigatorios quando PrecoPromocao e informado');
    }
    inicio = body.InicioPromocao;
    termino = body.TerminoPromocao;
  } else if (body.PrecoPromocao === null) {
    precoPromocao = null;
    inicio = null;
    termino = null;
  }

  db.prepare(
    "UPDATE precos SET preco = ?, preco_custo = ?, preco_promocao = ?, inicio_promocao = ?, termino_promocao = ?, atualizado_em = datetime('now') WHERE produto_sku = ?"
  ).run(preco, precoCusto, precoPromocao, inicio, termino, sku);
  res.json(success(mapPreco(db.prepare('SELECT * FROM precos WHERE produto_sku = ?').get(sku))));
}

function bulk(req, res) {
  const body = req.body || {};
  exigirArrayNaoVazio(body, 'produtos');
  const upd = db.prepare("UPDATE precos SET preco = ?, atualizado_em = datetime('now') WHERE produto_sku = ?");
  const resultados = [];
  const tx = db.transaction(() => {
    for (const item of body.produtos) {
      const sku = item.SKU || item.Sku || item.sku;
      if (!sku || item.Preco === undefined) {
        resultados.push({ SKU: sku || null, status: false, mensagem: 'SKU e Preco obrigatorios' });
        continue;
      }
      const n = Number(item.Preco);
      if (Number.isNaN(n) || n < 0) {
        resultados.push({ SKU: sku, status: false, mensagem: 'Preco invalido' });
        continue;
      }
      if (!db.prepare('SELECT 1 FROM precos WHERE produto_sku = ?').get(sku)) {
        resultados.push({ SKU: sku, status: false, mensagem: 'SKU nao encontrado' });
        continue;
      }
      upd.run(n, sku);
      resultados.push({ SKU: sku, status: true });
    }
  });
  tx();
  res.json(success(resultados, { protocolo: gerarProtocolo() }));
}

module.exports = { listar, obter, atualizar, bulk };
