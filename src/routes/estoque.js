'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/estoqueController');

router.get('/estoque', c.listar);
router.post('/estoque/bulk', c.bulk);
router.get('/estoque/:sku', c.obter);
router.put('/estoque/:sku', c.atualizar);

module.exports = router;
