'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/nfeController');

router.get('/pedidos/:pedidoID/nfe', c.obter);
router.post('/pedidos/:pedidoID/nfe', c.associar);

module.exports = router;
