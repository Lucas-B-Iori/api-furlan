'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Autenticacao', () => {
  test('GET /health e publico (200, sem credenciais)', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
    expect(res.body.versao).toBeDefined();
  });

  test('GET /produtos sem credenciais -> 401', async () => {
    const res = await request(app).get('/produtos');
    expect(res.status).toBe(401);
    expect(res.body).toEqual({ status: false, mensagem: 'Nao autorizado' });
  });

  test('GET /produtos com Basic errado -> 401', async () => {
    const basic = Buffer.from('furlan_user:senha_errada').toString('base64');
    const res = await request(app)
      .get('/produtos')
      .set('Authorization', `Basic ${basic}`)
      .set('X-API-Key', process.env.API_KEY);
    expect(res.status).toBe(401);
  });

  test('GET /produtos sem X-API-Key -> 401', async () => {
    const basic = Buffer.from(`${process.env.API_USERNAME}:${process.env.API_PASSWORD}`).toString(
      'base64'
    );
    const res = await request(app).get('/produtos').set('Authorization', `Basic ${basic}`);
    expect(res.status).toBe(401);
  });

  test('GET /produtos com X-API-Key errado -> 401', async () => {
    const basic = Buffer.from(`${process.env.API_USERNAME}:${process.env.API_PASSWORD}`).toString(
      'base64'
    );
    const res = await request(app)
      .get('/produtos')
      .set('Authorization', `Basic ${basic}`)
      .set('X-API-Key', 'chave_errada');
    expect(res.status).toBe(401);
  });

  test('GET /produtos com ambas credenciais corretas -> 200', async () => {
    const res = await request(app).get('/produtos').set(authHeaders());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
  });

  test('POST /auth/token valida credenciais (publico)', async () => {
    const res = await request(app)
      .post('/auth/token')
      .send({ Username: process.env.API_USERNAME, Password: process.env.API_PASSWORD });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].autenticado).toBe(true);
  });

  test('POST /auth/token com senha errada -> 401', async () => {
    const res = await request(app)
      .post('/auth/token')
      .send({ Username: process.env.API_USERNAME, Password: 'x' });
    expect(res.status).toBe(401);
  });

  test('GET /auth/me retorna usuario sem senha/api_key', async () => {
    const res = await request(app).get('/auth/me').set(authHeaders());
    expect(res.status).toBe(200);
    const u = res.body.registros[0];
    expect(u.username).toBe(process.env.API_USERNAME);
    expect(u.password_hash).toBeUndefined();
    expect(u.api_key).toBeUndefined();
  });
});
