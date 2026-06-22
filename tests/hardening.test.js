'use strict';

/**
 * Testes adversariais / de robustez (Etapa 18).
 * Cobrem entradas maliciosas, malformadas, tipos errados, seguranca e
 * compatibilidade com o estilo da API real (X-Client, status MAIUSCULO, etc.).
 */

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
function clientHeaders() {
  const basic = Buffer.from(`${process.env.API_USERNAME}:${process.env.API_PASSWORD}`).toString('base64');
  return { Authorization: `Basic ${basic}`, 'X-Client': process.env.API_KEY };
}

beforeAll(() => { ({ app } = prepararApp()); });
afterAll(() => limparBanco());

describe('Robustez de entrada', () => {
  test('JSON malformado -> 400 (nao 500)', async () => {
    const res = await request(app)
      .post('/produtos')
      .set(H())
      .set('Content-Type', 'application/json')
      .send('{ "SKU": "X", '); // JSON quebrado
    expect(res.status).toBe(400);
    expect(res.body.status).toBe(false);
  });

  test('Content-Type form-urlencoded e aceito (estilo real)', async () => {
    const res = await request(app)
      .post('/produtos')
      .set(H())
      .type('form')
      .send({ SKU: 'FRL-FORM-2', Titulo: 'Via Form', Preco: '12.50' });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].sku).toBe('FRL-FORM-2');
  });

  test('Preco como string numerica e convertido corretamente', async () => {
    const res = await request(app).post('/produtos').set(H()).send({ SKU: 'FRL-STR', Titulo: 'Str', Preco: '33.30' });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].preco).toBe(33.3);
  });

  test('SKU com tentativa de SQL injection nao quebra (parametrizado)', async () => {
    const res = await request(app).get(`/produtos/${encodeURIComponent("'; DROP TABLE produtos; --")}`).set(H());
    expect(res.status).toBe(404);
    // tabela continua intacta:
    const lista = await request(app).get('/produtos').set(H());
    expect(lista.status).toBe(200);
    expect(lista.body.quantidade).toBeGreaterThan(0);
  });

  test('Titulo com unicode/acentos e preservado', async () => {
    const res = await request(app).post('/produtos').set(H()).send({ SKU: 'FRL-UNI', Titulo: 'Vela Ignição ção 日本 €', Preco: 5 });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].titulo).toBe('Vela Ignição ção 日本 €');
  });

  test('Rota inexistente -> 404 com envelope de erro', async () => {
    const res = await request(app).get('/rota-que-nao-existe').set(H());
    expect(res.status).toBe(404);
    expect(res.body.status).toBe(false);
  });
});

describe('Seguranca', () => {
  test('Helmet adiciona headers de seguranca', async () => {
    const res = await request(app).get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  test('Autentica com header X-Client (padrao real)', async () => {
    const res = await request(app).get('/produtos').set(clientHeaders());
    expect(res.status).toBe(200);
  });

  test('X-Client errado -> 401', async () => {
    const basic = Buffer.from(`${process.env.API_USERNAME}:${process.env.API_PASSWORD}`).toString('base64');
    const res = await request(app).get('/produtos').set('Authorization', `Basic ${basic}`).set('X-Client', 'errado');
    expect(res.status).toBe(401);
  });

  test('Basic com base64 invalido -> 401 (nao 500)', async () => {
    const res = await request(app).get('/produtos').set('Authorization', 'Basic @@@nao-base64@@@').set('X-API-Key', process.env.API_KEY);
    expect([401]).toContain(res.status);
  });

  test('Nenhum endpoint vaza senha/hash/api_key', async () => {
    const me = await request(app).get('/auth/me').set(H());
    const txt = JSON.stringify(me.body);
    expect(txt).not.toMatch(/password|api_key|senha_teste|chave_teste/i);
  });
});

describe('Precisao monetaria e status', () => {
  test('valor_total arredonda corretamente (sem drift de float)', async () => {
    const res = await request(app).post('/pedidos').set(H()).send({
      PedidoId: 'HARD-MON-1',
      Comprador: { Nome: 'M', Documento: '000' },
      Produtos: [{ SKU: 'X', Quantidade: 3, ValorUnitario: 0.1 }], // 0.1*3 = 0.30000000000000004
      TotalPedido: 0.3,
    });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].produtos[0].valor_total).toBe(0.3);
    expect(res.body.registros[0].total_pedido).toBe(0.3);
  });

  test('Status aceito em qualquer caixa: minusculo "aprovado"', async () => {
    await request(app).post('/pedidos').set(H()).send({
      PedidoId: 'HARD-ST-1', Comprador: { Nome: 'M', Documento: '001' },
      Produtos: [{ SKU: 'X', Quantidade: 1, ValorUnitario: 10 }],
    });
    const res = await request(app).put('/pedidos/HARD-ST-1/status').set(H()).send({ status: 'aprovado' });
    expect(res.status).toBe(200);
    expect(res.body.pedido.status).toBe('Aprovado');
  });

  test('POST /pedidos/:id/integracao/:iid (rota real) atualiza status', async () => {
    await request(app).post('/pedidos').set(H()).send({
      PedidoId: 'HARD-ST-2', Comprador: { Nome: 'M', Documento: '002' },
      Produtos: [{ SKU: 'X', Quantidade: 1, ValorUnitario: 10 }],
    });
    const res = await request(app).post('/pedidos/HARD-ST-2/integracao/999').set(H()).type('form').send({ status: 'CANCELADO' });
    expect(res.status).toBe(200);
    expect(res.body.registros[0]).toBe(true);
  });

  test('Estoque bulk com valor negativo -> status false para o item', async () => {
    const res = await request(app).post('/estoque/bulk').set(H()).send({ produtos: [{ SKU: 'FRL-PAST-001', Estoque: -3 }] });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].status).toBe(false);
  });
});
