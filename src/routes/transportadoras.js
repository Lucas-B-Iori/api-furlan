'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/transportadorasController');

router.get('/transportadoras', c.listar);
router.post('/transportadoras', c.criar);

module.exports = router;
