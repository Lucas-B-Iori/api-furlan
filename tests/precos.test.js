'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => { ({ app } = prepararApp()); });
afterAll(() => limparBanco());

describe('Precos', () => {
  test('GET /precos lista todos', async () => {
    const res = await request(app).get('/precos').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
    expect(res.body.registros[0]).toHaveProperty('preco');
    expect(typeof res.body.registros[0].preco).toBe('number');
  });

  test('PUT /precos/:sku atualiza preco e promocao (numeros)', async () => {
    const res = await request(app).put('/precos/FRL-PAST-001').set(H()).send({
      Preco: 99.9, PrecoCusto: 50, PrecoPromocao: 79.9,
      InicioPromocao: '2025-06-01 00:00:00', TerminoPromocao: '2025-06-30 23:59:59',
    });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].preco).toBe(99.9);
    expect(res.body.registros[0].preco_promocao).toBe(79.9);
    expect(res.body.registros[0].inicio_promocao).toBe('2025-06-01 00:00:00');
  });

  test('PUT /precos/:sku com promocao sem datas -> 400', async () => {
    const res = await request(app).put('/precos/FRL-DISC-002').set(H()).send({ Preco: 10, PrecoPromocao: 8 });
    expect(res.status).toBe(400);
  });

  test('PUT /precos/:sku com Preco negativo -> 400', async () => {
    const res = await request(app).put('/precos/FRL-DISC-002').set(H()).send({ Preco: -5 });
    expect(res.status).toBe(400);
  });

  test('PUT /precos/:sku inexistente -> 404', async () => {
    const res = await request(app).put('/precos/XXX').set(H()).send({ Preco: 10 });
    expect(res.status).toBe(404);
  });

  test('POST /precos/bulk atualiza multiplos', async () => {
    const res = await request(app).post('/precos/bulk').set(H()).send({
      produtos: [{ SKU: 'FRL-VELA-003', Preco: 55 }, { SKU: 'FRL-FILT-005', Preco: 35 }],
    });
    expect(res.status).toBe(200);
    expect(res.body.protocolo).toBeDefined();
    expect(res.body.registros.every((r) => r.status === true)).toBe(true);
  });

  test('preco_promocao padrao 0 quando nao ha promocao (igual API real)', async () => {
    const res = await request(app).get('/precos/FRL-VELA-003').set(H());
    expect(res.body.registros[0].preco_promocao).toBe(0);
  });
});
