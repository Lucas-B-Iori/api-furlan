'use strict';

/**
 * Tratamento global de erros.
 *  - HttpError -> status/mensagem proprios.
 *  - JSON malformado -> 400. Payload grande -> 413.
 *  - Outros -> 500 generico (sem expor stack trace).
 */

const env = require('../config/env');
const { error } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json(error(err.message));
  }
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json(error('JSON invalido no corpo da requisicao'));
  }
  if (err && (err.type === 'entity.too.large' || err.status === 413)) {
    return res.status(413).json(error('Corpo da requisicao excede o tamanho maximo permitido'));
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json(error('JSON invalido no corpo da requisicao'));
  }
  if (env.NODE_ENV !== 'test') console.error('[erro nao tratado]', err);
  return res.status(500).json(error('Erro interno do servidor'));
}

module.exports = errorHandler;
