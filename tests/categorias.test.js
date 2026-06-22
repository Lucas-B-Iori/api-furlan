'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Categorias', () => {
  test('GET /categorias retorna arvore com status true', async () => {
    const res = await request(app).get('/categorias').set(H());
    expect(res.status).toBe(200);
    expect(res.body.status).toBe(true);
    const raiz = res.body.registros[0];
    expect(raiz.tem_filhos).toBe(true);
    expect(Array.isArray(raiz.filhos)).toBe(true);
  });

  test('GET /categorias/1 retorna categoria com filhos', async () => {
    const res = await request(app).get('/categorias/1').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].id).toBe(1);
  });

  test('GET /categorias/9999 inexistente -> 404', async () => {
    const res = await request(app).get('/categorias/9999').set(H());
    expect(res.status).toBe(404);
    expect(res.body.status).toBe(false);
  });

  test('POST /categorias sem Nome -> 400', async () => {
    const res = await request(app).post('/categorias').set(H()).send({});
    expect(res.status).toBe(400);
  });

  test('POST /categorias com Nome valido cria', async () => {
    const res = await request(app).post('/categorias').set(H()).send({ Nome: 'Iluminacao' });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].nome).toBe('Iluminacao');
  });

  test('POST /categorias com pai valido cria subcategoria', async () => {
    const res = await request(app)
      .post('/categorias')
      .set(H())
      .send({ Nome: 'Farois', CategoriaPaiId: 1 });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].categoria_pai_id).toBe(1);
  });

  test('POST /categorias com pai inexistente -> 400', async () => {
    const res = await request(app)
      .post('/categorias')
      .set(H())
      .send({ Nome: 'X', CategoriaPaiId: 99999 });
    expect(res.status).toBe(400);
  });
});
