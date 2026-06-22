'use strict';

const express = require('express');
const router = express.Router();
const c = require('../controllers/produtosController');

// Rotas mais especificas antes das genericas com :sku
router.get('/produtos', c.listar);
router.post('/produtos', c.criarOuAtualizar);

router.get('/produtos/:sku/variacoes', c.variacoes);

router.get('/produtos/:sku/imagens', c.listarImagens);
router.post('/produtos/:sku/imagens', c.adicionarImagem);
router.delete('/produtos/:sku/imagens/:id', c.removerImagem);

router.get('/produtos/:sku', c.obter);
router.put('/produtos/:sku', c.atualizar);
router.delete('/produtos/:sku', c.desativar);

module.exports = router;
