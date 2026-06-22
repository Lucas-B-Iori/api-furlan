'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Estoque', () => {
  test('GET /estoque lista todos', async () => {
    const res = await request(app).get('/estoque').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
    expect(res.body.registros[0]).toHaveProperty('sku');
    expect(res.body.registros[0]).toHaveProperty('estoque');
  });

  test('GET /estoque/:sku', async () => {
    const res = await request(app).get('/estoque/FRL-PAST-001').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].sku).toBe('FRL-PAST-001');
  });

  test('PUT /estoque/:sku atualiza e muda ultima_atualizacao', async () => {
    const antes = (await request(app).get('/estoque/FRL-VELA-003').set(H())).body.registros[0];
    await new Promise((r) => setTimeout(r, 1100));
    const res = await request(app).put('/estoque/FRL-VELA-003').set(H()).send({ Estoque: 99 });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].estoque).toBe(99);
    expect(res.body.registros[0].ultima_atualizacao).not.toBe(antes.ultima_atualizacao);
  });

  test('PUT /estoque/:sku inexistente -> 404', async () => {
    const res = await request(app).put('/estoque/XXX').set(H()).send({ Estoque: 1 });
    expect(res.status).toBe(404);
  });

  test('POST /estoque/bulk atualiza varios e protocolo', async () => {
    const res = await request(app)
      .post('/estoque/bulk')
      .set(H())
      .send({
        produtos: [
          { SKU: 'FRL-PAST-001', Estoque: 20 },
          { SKU: 'FRL-DISC-002', Estoque: 5 },
        ],
      });
    expect(res.status).toBe(200);
    expect(res.body.protocolo).toBeDefined();
    expect(res.body.registros.every((r) => r.status === true)).toBe(true);
  });

  test('POST /estoque/bulk com SKU inexistente: false para ele, processa demais', async () => {
    const res = await request(app)
      .post('/estoque/bulk')
      .set(H())
      .send({
        produtos: [
          { SKU: 'FRL-PAST-001', Estoque: 1 },
          { SKU: 'NAO-EXISTE', Estoque: 1 },
        ],
      });
    expect(res.status).toBe(200);
    const ok = res.body.registros.find((r) => r.SKU === 'FRL-PAST-001');
    const bad = res.body.registros.find((r) => r.SKU === 'NAO-EXISTE');
    expect(ok.status).toBe(true);
    expect(bad.status).toBe(false);
  });
});
