'use strict';

/**
 * Rotas de autenticacao.
 *   POST /auth/token  -> publico (valida credenciais)
 *   GET  /auth/me     -> protegido (aplica o middleware auth localmente)
 */

const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const controller = require('../controllers/authController');

router.post('/token', controller.token);
router.get('/me', auth, controller.me);

module.exports = router;
