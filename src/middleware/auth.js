'use strict';

/**
 * Autenticacao dupla: Basic Auth + token em header.
 * Aceita X-Client (padrao Shopping de Precos) OU X-API-Key (plano).
 */

const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { error } = require('../helpers/response');

function naoAutorizado(res) {
  return res.status(401).json(error('Nao autorizado'));
}

function auth(req, res, next) {
  try {
    const header = req.headers['authorization'];
    if (!header || !header.startsWith('Basic ')) return naoAutorizado(res);

    const base64 = header.slice('Basic '.length).trim();
    let decoded;
    try {
      decoded = Buffer.from(base64, 'base64').toString('utf8');
    } catch (e) {
      return naoAutorizado(res);
    }

    const idx = decoded.indexOf(':');
    if (idx === -1) return naoAutorizado(res);

    const username = decoded.slice(0, idx);
    const password = decoded.slice(idx + 1);

    const apiKey = req.headers['x-client'] || req.headers['x-api-key'];
    if (!apiKey) return naoAutorizado(res);

    const usuario = db
      .prepare('SELECT * FROM usuarios_api WHERE username = ? AND ativo = 1')
      .get(username);

    if (!usuario) return naoAutorizado(res);
    if (!bcrypt.compareSync(password, usuario.password_hash)) return naoAutorizado(res);
    if (apiKey !== usuario.api_key) return naoAutorizado(res);

    req.usuario = { id: usuario.id, username: usuario.username, descricao: usuario.descricao };
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = auth;
