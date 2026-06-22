'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/clientesController');

router.get('/clientes/:id', c.obter);

module.exports = router;
