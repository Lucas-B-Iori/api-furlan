'use strict';

const db = require('../config/database');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function listar(req, res) {
  const marcas = db.prepare('SELECT id, nome FROM marcas WHERE ativo = 1 ORDER BY nome').all();
  res.json(success(marcas));
}

function criar(req, res) {
  const body = req.body || {};
  if (!body.Nome || String(body.Nome).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: Nome');
  }
  const nome = String(body.Nome).trim();

  const existente = db.prepare('SELECT id FROM marcas WHERE nome = ?').get(nome);
  if (existente) throw new HttpError(409, 'Marca ja cadastrada');

  const id = db.prepare('INSERT INTO marcas (nome, ativo) VALUES (?, 1)').run(nome).lastInsertRowid;
  res.status(201).json(success({ id, nome }));
}

module.exports = { listar, criar };
