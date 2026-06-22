'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');
const clientesService = require('../src/services/clientesService');

let app;
const H = () => authHeaders();
beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Clientes', () => {
  test('GET /clientes/1 retorna cliente (do seed de pedidos)', async () => {
    const res = await request(app).get('/clientes/1').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].id).toBe(1);
  });

  test('GET /clientes/9999 -> 404', async () => {
    const res = await request(app).get('/clientes/9999').set(H());
    expect(res.status).toBe(404);
  });

  test('upsertCliente cria novo quando nao existe', () => {
    const id = clientesService.upsertCliente({
      Nome: 'Cliente Novo',
      Documento: '555.666.777-88',
      Email: 'novo@email.com',
    });
    expect(id).toBeGreaterThan(0);
  });

  test('upsertCliente retorna mesmo id quando documento bate', () => {
    const id1 = clientesService.upsertCliente({ Nome: 'Repetido', Documento: '999.000.111-22' });
    const id2 = clientesService.upsertCliente({ Nome: 'Repetido 2', Documento: '999.000.111-22' });
    expect(id2).toBe(id1);
  });
});
