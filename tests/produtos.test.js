'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => { ({ app } = prepararApp()); });
afterAll(() => limparBanco());

describe('Produtos', () => {
  test('GET /produtos lista com imagens e atributos', async () => {
    const res = await request(app).get('/produtos').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
    const p = res.body.registros.find((x) => x.sku === 'FRL-PAST-001');
    expect(p).toBeDefined();
    expect(p.marca).toBe('Bosch');
    expect(Array.isArray(p.imagens)).toBe(true);
    expect(p.imagens.length).toBeGreaterThan(0);
    expect(Array.isArray(p.atributos)).toBe(true);
    expect(typeof p.preco).toBe('number'); // numero (alinhado a API real)
    expect(typeof p.estoque).toBe('number');
  });

  test('GET /produtos/:sku existente', async () => {
    const res = await request(app).get('/produtos/FRL-VELA-003').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].titulo).toMatch(/Vela/);
  });

  test('GET /produtos/:sku inexistente -> 404', async () => {
    const res = await request(app).get('/produtos/NAO-EXISTE').set(H());
    expect(res.status).toBe(404);
  });

  test('POST /produtos cria novo (201)', async () => {
    const res = await request(app).post('/produtos').set(H()).send({
      SKU: 'FRL-NOVO-100', Titulo: 'Bateria 60Ah', Marca: 'Bosch', Categoria: 'Eletrica',
      NCM: '85071000', Estoque: 5, Preco: 399.9,
      Imagens: ['https://exemplo.com/bat.jpg'], Atributos: [{ Tipo: 'Amperagem', Valor: '60Ah' }],
    });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].sku).toBe('FRL-NOVO-100');
    expect(res.body.registros[0].estoque).toBe(5);
    expect(res.body.registros[0].preco).toBe(399.9);
  });

  test('POST /produtos com SKU existente faz upsert (200)', async () => {
    const res = await request(app).post('/produtos').set(H()).send({ SKU: 'FRL-NOVO-100', Titulo: 'Bateria 60Ah Free', Preco: 420 });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].titulo).toBe('Bateria 60Ah Free');
    expect(res.body.registros[0].preco).toBe(420);
  });

  test('POST /produtos via campo "produtos" (estilo Shopping de Precos) cria', async () => {
    const res = await request(app).post('/produtos').set(H())
      .send({ produtos: JSON.stringify([{ SKU: 'FRL-FORM-1', Titulo: 'Item Form', Preco: 10 }]) });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].sku).toBe('FRL-FORM-1');
  });

  test('POST /produtos sem SKU -> 400', async () => {
    const res = await request(app).post('/produtos').set(H()).send({ Titulo: 'x' });
    expect(res.status).toBe(400);
  });

  test('POST /produtos sem Titulo -> 400', async () => {
    const res = await request(app).post('/produtos').set(H()).send({ SKU: 'X1' });
    expect(res.status).toBe(400);
  });

  test('PUT /produtos/:sku atualiza campos', async () => {
    const res = await request(app).put('/produtos/FRL-FILT-005').set(H()).send({ Garantia: '6 meses' });
    expect(res.status).toBe(200);
    expect(res.body.registros[0].garantia).toBe('6 meses');
  });

  test('DELETE /produtos/:sku desativa (some do GET /produtos)', async () => {
    const del = await request(app).delete('/produtos/FRL-CORR-006').set(H());
    expect(del.status).toBe(200);
    const lista = await request(app).get('/produtos').set(H());
    expect(lista.body.registros.find((x) => x.sku === 'FRL-CORR-006')).toBeUndefined();
  });
});

describe('Variacoes', () => {
  test('GET /produtos/:sku/variacoes do pai retorna filhos', async () => {
    const res = await request(app).get('/produtos/FRL-PAST-001/variacoes').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBe(2);
    expect(res.body.registros[0].sku_pai).toBe('FRL-PAST-001');
  });

  test('GET variacoes de produto sem filhos -> lista vazia', async () => {
    const res = await request(app).get('/produtos/FRL-VELA-003/variacoes').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBe(0);
  });

  test('GET variacoes de produto inexistente -> 404', async () => {
    const res = await request(app).get('/produtos/XXX/variacoes').set(H());
    expect(res.status).toBe(404);
  });
});

describe('Imagens', () => {
  test('GET imagens do produto', async () => {
    const res = await request(app).get('/produtos/FRL-PAST-001/imagens').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBeGreaterThan(0);
  });

  test('POST adiciona imagem e ela aparece no GET', async () => {
    const add = await request(app).post('/produtos/FRL-VELA-003/imagens').set(H()).send({ Url: 'https://exemplo.com/nova.jpg' });
    expect(add.status).toBe(201);
    const id = add.body.registros[0].id;
    const lista = await request(app).get('/produtos/FRL-VELA-003/imagens').set(H());
    expect(lista.body.registros.find((i) => i.id === id)).toBeDefined();
  });

  test('POST sem URL -> 400', async () => {
    const res = await request(app).post('/produtos/FRL-VELA-003/imagens').set(H()).send({});
    expect(res.status).toBe(400);
  });

  test('DELETE remove imagem', async () => {
    const add = await request(app).post('/produtos/FRL-DISC-002/imagens').set(H()).send({ Url: 'https://exemplo.com/del.jpg' });
    const id = add.body.registros[0].id;
    const del = await request(app).delete(`/produtos/FRL-DISC-002/imagens/${id}`).set(H());
    expect(del.status).toBe(200);
    const lista = await request(app).get('/produtos/FRL-DISC-002/imagens').set(H());
    expect(lista.body.registros.find((i) => i.id === id)).toBeUndefined();
  });

  test('DELETE com id de outro SKU -> 404', async () => {
    const res = await request(app).delete('/produtos/FRL-DISC-002/imagens/999999').set(H());
    expect(res.status).toBe(404);
  });
});
