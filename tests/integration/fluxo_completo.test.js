'use strict';

/**
 * Fluxo ponta a ponta, simulando o que o Shopping de Precos faria:
 * autentica -> consulta catalogo -> cria pedido -> avanca status ->
 * consulta rastreio e NF -> entrega.
 */

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('../helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

const XML = Buffer.from('<?xml version="1.0"?><nfe>furlan</nfe>').toString('base64');

describe('Fluxo completo de integracao', () => {
  test('executa o ciclo de vida completo de um pedido', async () => {
    // 1. Autenticacao
    const me = await request(app).get('/auth/me').set(H());
    expect(me.status).toBe(200);

    // 2. Categorias
    const cats = await request(app).get('/categorias').set(H());
    expect(cats.status).toBe(200);
    expect(cats.body.quantidade).toBeGreaterThan(0);

    // 3. Produtos (com imagens, atributos, estoque, preco)
    const prods = await request(app).get('/produtos').set(H());
    expect(prods.status).toBe(200);
    const prod = prods.body.registros[0];
    expect(prod.imagens).toBeDefined();
    expect(prod.preco).toBeDefined();

    // 4. Produto por SKU
    const um = await request(app).get(`/produtos/${prod.sku}`).set(H());
    expect(um.status).toBe(200);

    // 5. Estoque e 6. Precos
    expect((await request(app).get('/estoque').set(H())).status).toBe(200);
    expect((await request(app).get('/precos').set(H())).status).toBe(200);

    // 7. Cria pedido (venda)
    const novo = {
      PedidoId: 'FLOW-001',
      DataPedido: '2025-06-15 12:00:00',
      Status: 'Aguardando Pagamento',
      TotalSemFrete: 89.9,
      TotalFrete: 15,
      TotalPedido: 104.9,
      Comprador: { Nome: 'Cliente Fluxo', Documento: '321.654.987-00', Email: 'fluxo@email.com' },
      Produtos: [{ SKU: prod.sku, Quantidade: 1, ValorUnitario: 89.9, ValorTotal: 89.9 }],
      Pagamentos: [{ Valor: 104.9, Status: 'Pendente', Forma: 'Pix' }],
      Entrega: { Nome: 'Cliente Fluxo', Cidade: 'Sao Paulo', Uf: 'SP', Transportadora: 'Correios PAC', FormaEnvio: 'PAC' },
    };
    const criado = await request(app).post('/pedidos').set(H()).send(novo);
    expect(criado.status).toBe(201);

    // 8. Lista por data
    const lista = await request(app)
      .get('/pedidos?dataIni=' + new Date().toISOString().slice(0,10) + ' 00:00:00&dataFim=' + new Date().toISOString().slice(0,10) + ' 23:59:59')
      .set(H());
    expect(lista.body.registros.find((r) => r.pedido_id === 'FLOW-001')).toBeDefined();

    // 9. Detalhe completo
    const detalhe = await request(app).get('/pedidos/FLOW-001').set(H());
    expect(detalhe.body.registros[0].comprador.nome).toBe('Cliente Fluxo');

    // 10. Aprovado
    expect(
      (await request(app).put('/pedidos/FLOW-001/status').set(H()).send({ Status: 'Aprovado' })).status
    ).toBe(200);

    // 11. Faturado (com NF)
    expect(
      (
        await request(app)
          .put('/pedidos/FLOW-001/status')
          .set(H())
          .send({ Status: 'Faturado', Nf: '9001', Serie: '1', ChaveNFE: 'CHAVE123', Data: '2025-06-15 13:00:00' })
      ).status
    ).toBe(200);

    // associa XML da NF
    await request(app).post('/pedidos/FLOW-001/nfe').set(H()).send({ XmlBase64: XML });

    // 12. Enviado (com rastreio)
    expect(
      (
        await request(app)
          .put('/pedidos/FLOW-001/status')
          .set(H())
          .send({ Status: 'Enviado', Rastreio: 'CC999888777BR', Transportadora: 'Correios', FormaEnvio: 'PAC' })
      ).status
    ).toBe(200);

    // 13. Rastreio
    const rast = await request(app).get('/pedidos/FLOW-001/rastreio').set(H());
    expect(rast.body.registros[0].codigo_rastreio).toBe('CC999888777BR');

    // 14. NF-e
    const nfe = await request(app).get('/pedidos/FLOW-001/nfe').set(H());
    expect(nfe.body.registros[0].xml_base64).toBe(XML);

    // 15. Entregue
    expect(
      (await request(app).put('/pedidos/FLOW-001/status').set(H()).send({ Status: 'Entregue' })).status
    ).toBe(200);

    const final = await request(app).get('/pedidos/FLOW-001').set(H());
    expect(final.body.registros[0].status).toBe('Entregue');
  });

  test('envelope padrao { status, quantidade, registros } em GET de lista', async () => {
    const res = await request(app).get('/produtos').set(H());
    expect(res.body).toHaveProperty('status');
    expect(res.body).toHaveProperty('quantidade');
    expect(res.body).toHaveProperty('registros');
  });

  test('logs de requisicao sao gravados', async () => {
    const db = require('../../src/config/database');
    const n = db.prepare('SELECT COUNT(*) AS n FROM logs_requisicao').get().n;
    expect(n).toBeGreaterThan(0);
  });
});
