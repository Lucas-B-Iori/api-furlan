'use strict';

const bcrypt = require('bcryptjs');
const db = require('../config/database');
const { success, error } = require('../helpers/response');
const { exigirCampos } = require('../helpers/validators');

/**
 * POST /auth/token
 * Valida username/password (e opcionalmente X-API-Key, se enviado).
 * Stateless: nao gera token novo, apenas confirma as credenciais.
 */
function token(req, res) {
  exigirCampos(req.body, ['Username', 'Password']);
  const { Username, Password } = req.body;

  const usuario = db
    .prepare('SELECT * FROM usuarios_api WHERE username = ? AND ativo = 1')
    .get(Username);

  if (!usuario || !bcrypt.compareSync(Password, usuario.password_hash)) {
    return res.status(401).json(error('Credenciais invalidas'));
  }

  return res.json(
    success({
      username: usuario.username,
      descricao: usuario.descricao,
      autenticado: true,
    })
  );
}

/**
 * GET /auth/me  (protegido)
 * Retorna dados do usuario autenticado, sem senha nem api_key.
 */
function me(req, res) {
  return res.json(success(req.usuario));
}

module.exports = { token, me };
