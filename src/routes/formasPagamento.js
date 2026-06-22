'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/formasPagamentoController');

router.get('/formas-pagamento', c.listar);
router.post('/formas-pagamento', c.criar);

module.exports = router;
