'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Formas de pagamento', () => {
  test('GET lista', async () => {
    const res = await request(app).get('/formas-pagamento').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
  });

  test('POST cria', async () => {
    const res = await request(app)
      .post('/formas-pagamento')
      .set(H())
      .send({ Nome: 'PayPal', Codigo: 'PP' });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].nome).toBe('PayPal');
  });
});
