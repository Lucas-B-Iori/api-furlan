'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
const XML_OK = Buffer.from('<?xml version="1.0"?><nfe>ok</nfe>').toString('base64');
const XML_RUIM = Buffer.from('isto nao e xml').toString('base64');

beforeAll(() => {
  ({ app } = prepararApp());
});
afterAll(() => limparBanco());

describe('Nota Fiscal (NF-e)', () => {
  test('GET sem NF -> lista vazia', async () => {
    const res = await request(app).get('/pedidos/FRL-2025-002/nfe').set(H());
    expect(res.status).toBe(200);
    expect(res.body.quantidade).toBe(0);
  });

  test('POST associa NF e retorna dados', async () => {
    const res = await request(app)
      .post('/pedidos/FRL-2025-002/nfe')
      .set(H())
      .send({ Nf: '5555', Serie: '1', ChaveNFE: '4321', Emissao: '2025-06-02 10:00:00', XmlBase64: XML_OK });
    expect(res.status).toBe(201);
    expect(res.body.registros[0].nf_numero).toBe('5555');
  });

  test('GET apos POST retorna xml_base64', async () => {
    const res = await request(app).get('/pedidos/FRL-2025-002/nfe').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].xml_base64).toBe(XML_OK);
  });

  test('POST com XmlBase64 invalido -> 400', async () => {
    const res = await request(app)
      .post('/pedidos/FRL-2025-001/nfe')
      .set(H())
      .send({ Nf: '1', XmlBase64: XML_RUIM });
    expect(res.status).toBe(400);
  });

  test('Pedido inexistente -> 404', async () => {
    const res = await request(app).get('/pedidos/XXX/nfe').set(H());
    expect(res.status).toBe(404);
  });
});
