'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Rastreio', () => {
  test('GET rastreio de pedido do seed', async () => {
    const res = await request(app).get('/pedidos/FRL-2025-001/rastreio').set(H());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
  });

  test('PUT atualiza rastreio sem mudar status', async () => {
    const statusAntes = (await request(app).get('/pedidos/FRL-2025-001').set(H())).body.registros[0]
      .status;
    const res = await request(app)
      .put('/pedidos/FRL-2025-001/rastreio')
      .set(H())
      .send({ CodigoRastreio: 'BB123456789BR', Transportadora: 'Correios', FormaEnvio: 'SEDEX' });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].codigo_rastreio).toBe('BB123456789BR');
    const statusDepois = (await request(app).get('/pedidos/FRL-2025-001').set(H())).body.registros[0]
      .status;
    expect(statusDepois).toBe(statusAntes);
  });

  test('GET/PUT de pedido inexistente -> 404', async () => {
    const g = await request(app).get('/pedidos/XXX/rastreio').set(H());
    expect(g.status).toBe(404);
    const p = await request(app).put('/pedidos/XXX/rastreio').set(H()).send({ CodigoRastreio: 'x' });
    expect(p.status).toBe(404);
  });
});
