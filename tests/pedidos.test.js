'use strict';

const request = require('supertest');
const { prepararApp, authHeaders, limparBanco } = require('./helpers/setup');

let app;
const H = () => authHeaders();
beforeAll(() => { ({ app } = prepararApp()); });
afterAll(() => limparBanco());

function pedidoBase(id) {
  return {
    PedidoId: id,
    DataPedido: '2025-06-01 09:30:00',
    Status: 'Aguardando Pagamento',
    TotalSemFrete: 89.9, TotalFrete: 15, TotalPedido: 104.9,
    Comprador: { Nome: 'Joao Teste', Documento: '111.222.333-44', Email: 'joao.teste@email.com', Cidade: 'Sao Paulo', Uf: 'SP' },
    Produtos: [{ SKU: 'FRL-PAST-001', Descricao: 'Pastilha', Quantidade: 1, ValorUnitario: 89.9, ValorTotal: 89.9 }],
    Pagamentos: [{ Valor: 104.9, Status: 'Pendente', Forma: 'Boleto', Parcelas: 1 }],
    Entrega: { Nome: 'Joao Teste', Cidade: 'Sao Paulo', Uf: 'SP', FormaEnvio: 'PAC', Transportadora: 'Correios PAC' },
  };
}

describe('Pedidos', () => {
  test('GET /pedidos sem dataIni/dataFim -> 400', async () => {
    const res = await request(app).get('/pedidos').set(H());
    expect(res.status).toBe(400);
  });

  test('GET /pedidos intervalo > 3 dias -> 400', async () => {
    const res = await request(app).get('/pedidos?dataIni=2025-01-01 00:00:00&dataFim=2025-01-10 00:00:00').set(H());
    expect(res.status).toBe(400);
  });

  test('POST /pedidos cria pedido completo (201)', async () => {
    const res = await request(app).post('/pedidos').set(H()).send(pedidoBase('PED-T-001'));
    expect(res.status).toBe(201);
    const p = res.body.registros[0];
    expect(p.pedido_id).toBe('PED-T-001');
    expect(p.produtos.length).toBe(1);
    expect(p.comprador.nome).toBe('Joao Teste');
    expect(p.total_pedido).toBe(104.9);
    expect(p.produtos[0].qtde).toBe(1); // campo real e "qtde"
  });

  test('POST /pedidos idempotente: mesmo PedidoId retorna existente (200)', async () => {
    const res = await request(app).post('/pedidos').set(H()).send(pedidoBase('PED-T-001'));
    expect(res.status).toBe(200);
    expect(res.body.registros[0].pedido_id).toBe('PED-T-001');
  });

  test('POST /pedidos sem Produtos -> 400', async () => {
    const body = pedidoBase('PED-T-002'); delete body.Produtos;
    const res = await request(app).post('/pedidos').set(H()).send(body);
    expect(res.status).toBe(400);
  });

  test('POST /pedidos com SKU inexistente ainda cria', async () => {
    const body = pedidoBase('PED-T-003');
    body.Produtos = [{ SKU: 'SKU-EXTERNO-XYZ', Quantidade: 1, ValorUnitario: 10, ValorTotal: 10 }];
    const res = await request(app).post('/pedidos').set(H()).send(body);
    expect(res.status).toBe(201);
    expect(res.body.registros[0].produtos[0].sku).toBe('SKU-EXTERNO-XYZ');
  });

  test('GET /pedidos com filtro de data retorna o pedido (por ultima_atualizacao)', async () => {
    const hoje = new Date().toISOString().slice(0, 10);
    const res = await request(app).get(`/pedidos?dataIni=${hoje} 00:00:00&dataFim=${hoje} 23:59:59`).set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros.find((r) => r.pedido_id === 'PED-T-001')).toBeDefined();
  });

  test('GET /pedidos/lista (alias real) tambem funciona', async () => {
    const hoje = new Date().toISOString().slice(0, 10);
    const res = await request(app).get(`/pedidos/lista?dataIni=${hoje} 00:00:00&dataFim=${hoje} 23:59:59`).set(H());
    expect(res.status).toBe(200);
  });

  test('GET /pedidos/:id completo', async () => {
    const res = await request(app).get('/pedidos/PED-T-001').set(H());
    expect(res.status).toBe(200);
    expect(res.body.registros[0].pagamentos.length).toBe(1);
    expect(res.body.registros[0].entrega).toBeDefined();
  });

  test('GET /pedidos/:id inexistente -> 404', async () => {
    const res = await request(app).get('/pedidos/NAO-EXISTE').set(H());
    expect(res.status).toBe(404);
  });
});

describe('Status de pedido (maquina de estados)', () => {
  test('Transicao valida Aguardando -> Aprovado (resposta formato real)', async () => {
    const res = await request(app).put('/pedidos/PED-T-001/status').set(H()).send({ Status: 'Aprovado' });
    expect(res.status).toBe(200);
    expect(res.body.registros[0]).toBe(true); // formato real: registros:[true]
    expect(res.body.pedido.status).toBe('Aprovado');
  });

  test('Status invalido -> 400', async () => {
    const res = await request(app).put('/pedidos/PED-T-001/status').set(H()).send({ Status: 'Voando' });
    expect(res.status).toBe(400);
  });

  test('Status em MAIUSCULO (FATURADO) e aceito e salva NF', async () => {
    const res = await request(app).put('/pedidos/PED-T-001/status').set(H())
      .send({ Status: 'FATURADO', Nf: '1234', Serie: '1', ChaveNFE: '0000', Data: '2025-06-01 10:00:00' });
    expect(res.status).toBe(200);
    const get = await request(app).get('/pedidos/PED-T-001').set(H());
    expect(get.body.registros[0].faturamento[0].nf).toBe('1234');
  });

  test('POST status com campos minusculos (estilo real) e aceito', async () => {
    const res = await request(app).post('/pedidos/PED-T-001/status').set(H())
      .send({ status: 'ENVIADO', rastreio: 'AA100833276BR', transportadora: 'Correios', formaEnvio: 'PAC' });
    expect(res.status).toBe(200);
    const rast = await request(app).get('/pedidos/PED-T-001/rastreio').set(H());
    expect(rast.body.registros[0].codigo_rastreio).toBe('AA100833276BR');
  });

  test('Transicao invalida Enviado -> Aprovado -> 400', async () => {
    const res = await request(app).put('/pedidos/PED-T-001/status').set(H()).send({ Status: 'Aprovado' });
    expect(res.status).toBe(400);
  });

  test('Status de pedido inexistente -> 404', async () => {
    const res = await request(app).put('/pedidos/XXX/status').set(H()).send({ Status: 'Aprovado' });
    expect(res.status).toBe(404);
  });
});
