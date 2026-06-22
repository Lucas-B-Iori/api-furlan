'use strict';

const service = require('../services/clientesService');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function obter(req, res) {
  const cliente = service.obterPorId(Number(req.params.id));
  if (!cliente) throw new HttpError(404, 'Cliente nao encontrado');
  res.json(success(cliente));
}

module.exports = { obter };
