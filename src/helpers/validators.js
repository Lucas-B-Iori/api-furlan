'use strict';

/**
 * Validacoes reutilizaveis de campos de entrada.
 * Lancam HttpError(400) quando invalido (capturado pelo errorHandler).
 */

const { HttpError } = require('./httpError');

function exigirCampos(body, campos) {
  const faltando = campos.filter((c) => {
    const v = body ? body[c] : undefined;
    return v === undefined || v === null || (typeof v === 'string' && v.trim() === '');
  });
  if (faltando.length > 0) {
    throw new HttpError(400, `Campo(s) obrigatorio(s) ausente(s): ${faltando.join(', ')}`);
  }
}

function exigirArrayNaoVazio(body, campo) {
  const v = body ? body[campo] : undefined;
  if (!Array.isArray(v) || v.length === 0) {
    throw new HttpError(400, `Campo "${campo}" deve ser um array nao vazio`);
  }
}

function numeroPositivo(valor, campo) {
  const n = Number(valor);
  if (Number.isNaN(n) || n < 0) {
    throw new HttpError(400, `Campo "${campo}" deve ser um numero maior ou igual a zero`);
  }
  return n;
}

function inteiroNaoNegativo(valor, campo) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 0) {
    throw new HttpError(400, `Campo "${campo}" deve ser um inteiro maior ou igual a zero`);
  }
  return n;
}

module.exports = {
  exigirCampos,
  exigirArrayNaoVazio,
  numeroPositivo,
  inteiroNaoNegativo,
};
