'use strict';

const service = require('../services/pedidosService');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function listar(req, res) {
  const { dataIni, dataFim, status } = req.query;
  res.json(success(service.listar({ dataIni, dataFim, status })));
}

function obter(req, res) {
  const pedido = service.obterCompleto(req.params.pedidoID);
  if (!pedido) throw new HttpError(404, 'Pedido nao encontrado');
  res.json(success(pedido));
}

function criar(req, res) {
  let entrada = req.body || {};
  if (entrada.pedido !== undefined) {
    if (typeof entrada.pedido === 'string') {
      try {
        entrada = JSON.parse(entrada.pedido);
      } catch (e) {
        throw new HttpError(400, 'Campo "pedido" deve conter JSON valido');
      }
    } else {
      entrada = entrada.pedido;
    }
  }
  const { pedido, criado } = service.criar(entrada);
  res.status(criado ? 201 : 200).json(success(pedido));
}

function atualizarStatus(req, res) {
  const pedido = service.atualizarStatus(req.params.pedidoID, req.body || {});
  res.json({ status: true, quantidade: 1, registros: [true], pedido });
}

module.exports = { listar, obter, criar, atualizarStatus };
