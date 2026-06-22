'use strict';

/**
 * Erro HTTP com codigo de status. Lancado por controllers/services e
 * traduzido em resposta JSON padronizada pelo errorHandler.
 */
class HttpError extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.name = 'HttpError';
    this.status = status;
  }
}

module.exports = { HttpError };
