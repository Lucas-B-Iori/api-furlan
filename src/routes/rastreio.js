'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/rastreioController');

router.get('/pedidos/:pedidoID/rastreio', c.obter);
router.put('/pedidos/:pedidoID/rastreio', c.atualizar);

module.exports = router;
