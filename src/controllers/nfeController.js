'use strict';

const service = require('../services/nfeService');
const { success } = require('../helpers/response');

/** GET /pedidos/:pedidoID/nfe */
function obter(req, res) {
  const nfe = service.obterNfe(req.params.pedidoID);
  if (!nfe) return res.json(success([])); // sem NF: lista vazia
  res.json(success(nfe));
}

/** POST /pedidos/:pedidoID/nfe */
function associar(req, res) {
  const nfe = service.associarNfe(req.params.pedidoID, req.body || {});
  res.status(201).json(success(nfe));
}

module.exports = { obter, associar };
