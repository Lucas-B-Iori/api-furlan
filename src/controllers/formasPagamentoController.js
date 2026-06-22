'use strict';

const db = require('../config/database');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function listar(req, res) {
  const rows = db
    .prepare('SELECT id, nome, codigo FROM formas_pagamento WHERE ativo = 1 ORDER BY nome')
    .all();
  res.json(success(rows));
}

function criar(req, res) {
  const body = req.body || {};
  if (!body.Nome || String(body.Nome).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: Nome');
  }
  const nome = String(body.Nome).trim();
  const codigo = body.Codigo != null ? String(body.Codigo) : null;
  const id = db
    .prepare('INSERT INTO formas_pagamento (nome, codigo, ativo) VALUES (?, ?, 1)')
    .run(nome, codigo).lastInsertRowid;
  res.status(201).json(success({ id, nome, codigo }));
}

module.exports = { listar, criar };
