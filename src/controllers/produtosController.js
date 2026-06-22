'use strict';

const service = require('../services/produtosService');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

function listar(req, res) {
  res.json(success(service.listar()));
}

function obter(req, res) {
  const produto = service.obterPorSku(req.params.sku);
  if (!produto) throw new HttpError(404, 'Produto nao encontrado');
  res.json(success(produto));
}

function criarOuAtualizar(req, res) {
  // Aceita: (a) objeto direto; (b) campo "produtos" JSON string; (c) array em "produtos".
  let entrada = req.body;
  if (entrada && entrada.produtos !== undefined) {
    let lista = entrada.produtos;
    if (typeof lista === 'string') {
      try {
        lista = JSON.parse(lista);
      } catch (e) {
        throw new HttpError(400, 'Campo "produtos" deve conter JSON valido');
      }
    }
    const itens = Array.isArray(lista) ? lista : [lista];
    const resultados = itens.map((p) => service.upsert(p).produto);
    return res.status(201).json(success(resultados));
  }
  const { produto, criado } = service.upsert(entrada);
  res.status(criado ? 201 : 200).json(success(produto));
}

function atualizar(req, res) {
  res.json(success(service.atualizar(req.params.sku, req.body || {})));
}

function desativar(req, res) {
  service.desativar(req.params.sku);
  res.json(success([], { mensagem: 'Produto desativado' }));
}

function variacoes(req, res) {
  res.json(success(service.listarVariacoes(req.params.sku)));
}

function listarImagens(req, res) {
  res.json(success(service.listarImagens(req.params.sku)));
}

function adicionarImagem(req, res) {
  const url = req.body ? req.body.Url || req.body.url : undefined;
  res.status(201).json(success(service.adicionarImagem(req.params.sku, url)));
}

function removerImagem(req, res) {
  service.removerImagem(req.params.sku, Number(req.params.id));
  res.json(success([], { mensagem: 'Imagem removida' }));
}

module.exports = {
  listar, obter, criarOuAtualizar, atualizar, desativar,
  variacoes, listarImagens, adicionarImagem, removerImagem,
};
