'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/marcasController');

router.get('/marcas', c.listar);
router.post('/marcas', c.criar);

module.exports = router;
