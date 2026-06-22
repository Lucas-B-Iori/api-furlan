'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/pedidosController');

// Listagem (com alias /pedidos/lista, igual a rota real do Shopping de Precos)
router.get('/pedidos/lista', c.listar);
router.get('/pedidos', c.listar);

router.post('/pedidos', c.criar);

// Atualizacao de status:
//  - PUT  /pedidos/:id/status            (plano)
//  - POST /pedidos/:id/status            (compat)
//  - POST /pedidos/:id/integracao/:iid   (rota real do Shopping de Precos)
router.put('/pedidos/:pedidoID/status', c.atualizarStatus);
router.post('/pedidos/:pedidoID/status', c.atualizarStatus);
router.post('/pedidos/:pedidoID/integracao/:integracaoID', c.atualizarStatus);

router.get('/pedidos/:pedidoID', c.obter);

module.exports = router;
