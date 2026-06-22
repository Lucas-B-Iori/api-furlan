'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/precosController');

router.get('/precos', c.listar);
router.post('/precos/bulk', c.bulk);
router.get('/precos/:sku', c.obter);
router.put('/precos/:sku', c.atualizar);

module.exports = router;
