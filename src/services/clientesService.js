'use strict';

/**
 * Logica de clientes. O upsert e chamado internamente pelo modulo de pedidos
 * quando um pedido chega (o comprador vira/atualiza um cliente).
 */

const db = require('../config/database');

function mapCliente(row) {
  if (!row) return null;
  return {
    id: row.id,
    nome: row.nome,
    documento: row.documento || null,
    rg_ie: row.rg_ie || null,
    email: row.email || null,
    fone: row.fone || null,
    celular: row.celular || null,
    endereco: row.endereco || null,
    numero: row.numero || null,
    bairro: row.bairro || null,
    complemento: row.complemento || null,
    cidade: row.cidade || null,
    uf: row.uf || null,
    cep: row.cep || null,
    pais: row.pais || 'BRASIL',
  };
}

function obterPorId(id) {
  return mapCliente(db.prepare('SELECT * FROM clientes WHERE id = ?').get(id));
}

/**
 * Cria ou atualiza um cliente a partir do objeto "comprador" de um pedido (PascalCase).
 * Matching: por documento se houver; senao por nome+email. Retorna o id do cliente.
 */
function upsertCliente(comprador = {}) {
  const dados = {
    nome: comprador.Nome || comprador.nome || 'Consumidor',
    documento: comprador.Documento || comprador.documento || null,
    rg_ie: comprador.RgIe || comprador.rg_ie || null,
    email: comprador.Email || comprador.email || null,
    fone: comprador.Fone || comprador.fone || null,
    celular: comprador.Celular || comprador.celular || null,
    endereco: comprador.Endereco || comprador.endereco || null,
    numero: comprador.Numero || comprador.numero || null,
    bairro: comprador.Bairro || comprador.bairro || null,
    complemento: comprador.Complemento || comprador.complemento || null,
    cidade: comprador.Cidade || comprador.cidade || null,
    uf: comprador.Uf || comprador.uf || null,
    cep: comprador.Cep || comprador.cep || null,
    pais: comprador.Pais || comprador.pais || 'BRASIL',
  };

  let existente = null;
  if (dados.documento) {
    existente = db.prepare('SELECT id FROM clientes WHERE documento = ?').get(dados.documento);
  }
  if (!existente && dados.email) {
    existente = db
      .prepare('SELECT id FROM clientes WHERE nome = ? AND email = ?')
      .get(dados.nome, dados.email);
  }

  if (existente) {
    db.prepare(
      `UPDATE clientes SET
         nome=@nome, documento=@documento, rg_ie=@rg_ie, email=@email, fone=@fone,
         celular=@celular, endereco=@endereco, numero=@numero, bairro=@bairro,
         complemento=@complemento, cidade=@cidade, uf=@uf, cep=@cep, pais=@pais
       WHERE id=@id`
    ).run({ ...dados, id: existente.id });
    return existente.id;
  }

  return db
    .prepare(
      `INSERT INTO clientes
         (nome, documento, rg_ie, email, fone, celular, endereco, numero, bairro, complemento, cidade, uf, cep, pais)
       VALUES
         (@nome, @documento, @rg_ie, @email, @fone, @celular, @endereco, @numero, @bairro, @complemento, @cidade, @uf, @cep, @pais)`
    )
    .run(dados).lastInsertRowid;
}

module.exports = { obterPorId, upsertCliente, mapCliente };
