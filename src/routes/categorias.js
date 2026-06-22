'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/categoriasController');

router.get('/categorias', c.listar);
router.get('/categorias/:id', c.obter);
router.post('/categorias', c.criar);

module.exports = router;
