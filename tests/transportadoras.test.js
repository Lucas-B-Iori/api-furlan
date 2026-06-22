'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Transportadoras', () => {
  test('GET lista', async () => {
    const res = await request(app).get('/transportadoras').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
  });

  test('POST cria', async () => {
    const res = await request(app)
      .post('/transportadoras')
      .set(H())
      .send({ Nome: 'Jadlog', Codigo: 'JAD' });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].nome).toBe('Jadlog');
  });

  test('POST sem Nome -> 400', async () => {
    const res = await request(app).post('/transportadoras').set(H()).send({});
    expect(res.status).toBe(400);
  });
});
