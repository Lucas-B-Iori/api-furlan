'use strict';

/**
 * Lista resumida dos endpoints disponiveis. Usada em GET / e GET /docs
 * para facilitar a homologacao pelo Shopping de Precos.
 */

function listarEndpoints() {
  return [
    { metodo: 'GET', rota: '/health', descricao: 'Status da API (publico)' },
    { metodo: 'POST', rota: '/auth/token', descricao: 'Valida credenciais (publico)' },
    { metodo: 'GET', rota: '/auth/me', descricao: 'Dados do usuario autenticado' },

    { metodo: 'GET', rota: '/produtos', descricao: 'Lista produtos ativos' },
    { metodo: 'GET', rota: '/produtos/:sku', descricao: 'Produto por SKU' },
    { metodo: 'POST', rota: '/produtos', descricao: 'Cadastra/atualiza produto (upsert)' },
    { metodo: 'PUT', rota: '/produtos/:sku', descricao: 'Atualiza produto' },
    { metodo: 'DELETE', rota: '/produtos/:sku', descricao: 'Desativa produto (soft delete)' },
    { metodo: 'GET', rota: '/produtos/:sku/variacoes', descricao: 'Variacoes de um produto' },
    { metodo: 'GET', rota: '/produtos/:sku/imagens', descricao: 'Imagens do produto' },
    { metodo: 'POST', rota: '/produtos/:sku/imagens', descricao: 'Adiciona imagem' },
    { metodo: 'DELETE', rota: '/produtos/:sku/imagens/:id', descricao: 'Remove imagem' },

    { metodo: 'GET', rota: '/categorias', descricao: 'Arvore de categorias' },
    { metodo: 'GET', rota: '/categorias/:id', descricao: 'Categoria + filhos diretos' },
    { metodo: 'POST', rota: '/categorias', descricao: 'Cadastra categoria' },

    { metodo: 'GET', rota: '/marcas', descricao: 'Lista marcas' },
    { metodo: 'POST', rota: '/marcas', descricao: 'Cadastra marca' },

    { metodo: 'GET', rota: '/estoque', descricao: 'Estoque de todos os produtos' },
    { metodo: 'GET', rota: '/estoque/:sku', descricao: 'Estoque de um produto' },
    { metodo: 'PUT', rota: '/estoque/:sku', descricao: 'Atualiza estoque' },
    { metodo: 'POST', rota: '/estoque/bulk', descricao: 'Atualiza estoque em lote' },

    { metodo: 'GET', rota: '/precos', descricao: 'Precos de todos os produtos' },
    { metodo: 'GET', rota: '/precos/:sku', descricao: 'Preco de um produto' },
    { metodo: 'PUT', rota: '/precos/:sku', descricao: 'Atualiza preco' },
    { metodo: 'POST', rota: '/precos/bulk', descricao: 'Atualiza precos em lote' },

    { metodo: 'GET', rota: '/transportadoras', descricao: 'Lista transportadoras' },
    { metodo: 'POST', rota: '/transportadoras', descricao: 'Cadastra transportadora' },

    { metodo: 'GET', rota: '/formas-pagamento', descricao: 'Lista formas de pagamento' },
    { metodo: 'POST', rota: '/formas-pagamento', descricao: 'Cadastra forma de pagamento' },

    { metodo: 'GET', rota: '/clientes/:id', descricao: 'Cliente por id' },

    { metodo: 'GET', rota: '/pedidos', descricao: 'Lista pedidos (dataIni, dataFim, status)' },
    { metodo: 'GET', rota: '/pedidos/lista', descricao: 'Lista pedidos (alias real)' },
    { metodo: 'POST', rota: '/pedidos/:pedidoID/integracao/:integracaoID', descricao: 'Atualiza status (rota real)' },
    { metodo: 'GET', rota: '/pedidos/:pedidoID', descricao: 'Pedido completo' },
    { metodo: 'POST', rota: '/pedidos', descricao: 'Cria pedido (idempotente)' },
    { metodo: 'PUT', rota: '/pedidos/:pedidoID/status', descricao: 'Atualiza status/NF/rastreio' },

    { metodo: 'GET', rota: '/pedidos/:pedidoID/rastreio', descricao: 'Rastreio do pedido' },
    { metodo: 'PUT', rota: '/pedidos/:pedidoID/rastreio', descricao: 'Atualiza rastreio' },

    { metodo: 'GET', rota: '/pedidos/:pedidoID/nfe', descricao: 'NF-e (XML base64)' },
    { metodo: 'POST', rota: '/pedidos/:pedidoID/nfe', descricao: 'Associa NF-e' },
  ];
}

module.exports = { listarEndpoints };
