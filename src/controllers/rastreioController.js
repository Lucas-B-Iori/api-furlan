'use strict';

const db = require('../config/database');
const { success } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');
const { existePedido } = require('../services/pedidosService');

/** GET /pedidos/:pedidoID/rastreio */
function obter(req, res) {
  const pedidoId = req.params.pedidoID;
  if (!existePedido(pedidoId)) throw new HttpError(404, 'Pedido nao encontrado');

  const row = db
    .prepare('SELECT * FROM pedido_rastreio WHERE pedido_id = ? ORDER BY id DESC')
    .get(pedidoId);

  if (!row) return res.json(success([]));

  res.json(
    success({
      pedido_id: row.pedido_id,
      codigo_rastreio: row.codigo_rastreio || null,
      transportadora: row.transportadora || null,
      forma_envio: row.forma_envio || null,
      rastreio_url: row.rastreio_url || null,
      atualizado_em: row.atualizado_em,
    })
  );
}

/** PUT /pedidos/:pedidoID/rastreio - atualiza rastreio sem mudar status */
function atualizar(req, res) {
  const pedidoId = req.params.pedidoID;
  if (!existePedido(pedidoId)) throw new HttpError(404, 'Pedido nao encontrado');

  const body = req.body || {};
  const codigo = body.CodigoRastreio ?? body.Rastreio ?? null;
  const transportadora = body.Transportadora ?? null;
  const formaEnvio = body.FormaEnvio ?? null;
  const url = body.RastreioURL ?? null;

  const existe = db.prepare('SELECT id FROM pedido_rastreio WHERE pedido_id = ?').get(pedidoId);
  if (existe) {
    db.prepare(
      `UPDATE pedido_rastreio SET
         codigo_rastreio = COALESCE(?, codigo_rastreio),
         transportadora  = COALESCE(?, transportadora),
         forma_envio     = COALESCE(?, forma_envio),
         rastreio_url    = COALESCE(?, rastreio_url),
         atualizado_em   = datetime('now')
       WHERE pedido_id = ?`
    ).run(codigo, transportadora, formaEnvio, url, pedidoId);
  } else {
    db.prepare(
      `INSERT INTO pedido_rastreio (pedido_id, codigo_rastreio, transportadora, forma_envio, rastreio_url)
       VALUES (?, ?, ?, ?, ?)`
    ).run(pedidoId, codigo, transportadora, formaEnvio, url);
  }

  // Reflete tambem nos campos de entrega do pedido
  db.prepare(
    `UPDATE pedidos SET
       entrega_codigo_rastreio = COALESCE(?, entrega_codigo_rastreio),
       entrega_rastreio_url    = COALESCE(?, entrega_rastreio_url),
       ultima_atualizacao      = datetime('now')
     WHERE pedido_id = ?`
  ).run(codigo, url, pedidoId);

  const row = db
    .prepare('SELECT * FROM pedido_rastreio WHERE pedido_id = ? ORDER BY id DESC')
    .get(pedidoId);

  res.json(
    success({
      pedido_id: row.pedido_id,
      codigo_rastreio: row.codigo_rastreio || null,
      transportadora: row.transportadora || null,
      forma_envio: row.forma_envio || null,
      rastreio_url: row.rastreio_url || null,
      atualizado_em: row.atualizado_em,
    })
  );
}

module.exports = { obter, atualizar };
