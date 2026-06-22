'use strict';

const db = require('../config/database');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function montarNo(cat, todas) {
  const filhos = todas.filter((c) => c.categoria_pai_id === cat.id);
  return {
    id: cat.id,
    nome: cat.nome,
    categoria_pai_id: cat.categoria_pai_id,
    tem_filhos: filhos.length > 0,
    filhos: filhos.map((f) => montarNo(f, todas)),
  };
}

/** GET /categorias - arvore hierarquica completa */
function listar(req, res) {
  const todas = db
    .prepare('SELECT id, nome, categoria_pai_id FROM categorias WHERE ativo = 1 ORDER BY id')
    .all();
  const raizes = todas.filter((c) => c.categoria_pai_id === null);
  res.json(success(raizes.map((r) => montarNo(r, todas))));
}

/** GET /categorias/:id - categoria + filhos diretos */
function obter(req, res) {
  const id = Number(req.params.id);
  const cat = db.prepare('SELECT id, nome, categoria_pai_id FROM categorias WHERE id = ?').get(id);
  if (!cat) throw new HttpError(404, 'Categoria nao encontrada');

  const filhos = db
    .prepare('SELECT id, nome, categoria_pai_id FROM categorias WHERE categoria_pai_id = ? ORDER BY id')
    .all(id);

  res.json(
    success({
      id: cat.id,
      nome: cat.nome,
      categoria_pai_id: cat.categoria_pai_id,
      tem_filhos: filhos.length > 0,
      filhos: filhos.map((f) => ({
        id: f.id,
        nome: f.nome,
        categoria_pai_id: f.categoria_pai_id,
      })),
    })
  );
}

/** POST /categorias */
function criar(req, res) {
  const body = req.body || {};
  if (!body.Nome || String(body.Nome).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: Nome');
  }

  const paiId = body.CategoriaPaiId != null ? Number(body.CategoriaPaiId) : null;
  if (paiId != null) {
    const pai = db.prepare('SELECT id FROM categorias WHERE id = ?').get(paiId);
    if (!pai) throw new HttpError(400, 'CategoriaPaiId informado nao existe');
  }

  const id = db
    .prepare('INSERT INTO categorias (nome, categoria_pai_id, ativo) VALUES (?, ?, 1)')
    .run(String(body.Nome).trim(), paiId).lastInsertRowid;

  res.status(201).json(
    success({ id, nome: String(body.Nome).trim(), categoria_pai_id: paiId, tem_filhos: false, filhos: [] })
  );
}

module.exports = { listar, obter, criar };
