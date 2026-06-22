'use strict';

/**
 * Logica de Nota Fiscal (NF-e). O XML e armazenado em base64 no campo nf_xml
 * do pedido. Na associacao, validamos que o conteudo decodificado e um XML.
 */

const db = require('../config/database');
const { HttpError } = require('../helpers/httpError');

function obterNfe(pedidoId) {
  const p = db
    .prepare('SELECT pedido_id, nf_numero, nf_serie, nf_chave, nf_emissao, nf_xml FROM pedidos WHERE pedido_id = ?')
    .get(pedidoId);
  if (!p) throw new HttpError(404, 'Pedido nao encontrado');

  if (!p.nf_numero && !p.nf_xml) return null;

  return {
    pedido_id: p.pedido_id,
    nf_numero: p.nf_numero || null,
    nf_serie: p.nf_serie || null,
    nf_chave: p.nf_chave || null,
    nf_emissao: p.nf_emissao || null,
    xml_base64: p.nf_xml || null,
  };
}

function associarNfe(pedidoId, body = {}) {
  const p = db.prepare('SELECT pedido_id FROM pedidos WHERE pedido_id = ?').get(pedidoId);
  if (!p) throw new HttpError(404, 'Pedido nao encontrado');

  const xmlBase64 = body.XmlBase64 || body.XmlNFE || null;
  if (xmlBase64) {
    let decodificado;
    try {
      decodificado = Buffer.from(xmlBase64, 'base64').toString('utf8');
    } catch (e) {
      throw new HttpError(400, 'XmlBase64 invalido (nao foi possivel decodificar base64)');
    }
    if (!decodificado.trimStart().startsWith('<?xml')) {
      throw new HttpError(400, 'Conteudo decodificado nao e um XML valido (esperado iniciar com <?xml)');
    }
  }

  db.prepare(
    `UPDATE pedidos SET
       nf_numero = COALESCE(?, nf_numero),
       nf_serie  = COALESCE(?, nf_serie),
       nf_chave  = COALESCE(?, nf_chave),
       nf_emissao = COALESCE(?, nf_emissao),
       nf_xml = COALESCE(?, nf_xml),
       ultima_atualizacao = datetime('now')
     WHERE pedido_id = ?`
  ).run(
    body.Nf ?? null,
    body.Serie ?? null,
    body.ChaveNFE ?? null,
    body.Emissao ?? null,
    xmlBase64,
    pedidoId
  );

  return obterNfe(pedidoId);
}

module.exports = { obterNfe, associarNfe };
