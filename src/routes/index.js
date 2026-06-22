'use strict';

/**
 * Registra todas as rotas protegidas (apos o middleware de auth em app.js).
 */

const express = require('express');
const router = express.Router();

router.use(require('./produtos'));
router.use(require('./categorias'));
router.use(require('./marcas'));
router.use(require('./estoque'));
router.use(require('./precos'));
router.use(require('./transportadoras'));
router.use(require('./formasPagamento'));
router.use(require('./clientes'));
router.use(require('./pedidos'));
router.use(require('./rastreio'));
router.use(require('./nfe'));

module.exports = router;
