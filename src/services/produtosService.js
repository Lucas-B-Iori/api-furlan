'use strict';

/**
 * Logica de negocio de produtos. Toda interacao com o banco fica aqui;
 * o controller apenas chama estas funcoes e monta a resposta HTTP.
 */

const db = require('../config/database');
const { money } = require('../helpers/response');
const { HttpError } = require('../helpers/httpError');

// ---- Statements reutilizaveis ----
const stmtImagens = db.prepare(
  'SELECT id, url, ordem FROM produto_imagens WHERE produto_sku = ? ORDER BY ordem, id'
);
const stmtAtributos = db.prepare(
  'SELECT tipo, valor FROM produto_atributos WHERE produto_sku = ? ORDER BY id'
);

/**
 * Monta o objeto de saida (snake_case) de um produto a partir da linha do join.
 */
function montarProduto(row) {
  if (!row) return null;
  const imagens = stmtImagens.all(row.sku);
  const atributos = stmtAtributos.all(row.sku);

  return {
    sku: row.sku,
    titulo: row.titulo,
    marca: row.marca_nome || null,
    categoria: row.categoria_nome || null,
    descricao: row.descricao || null,
    descricao_curta: row.descricao_curta || null,
    fabricante: row.fabricante || null,
    garantia: row.garantia || null,
    unidade_medida: row.unidade_medida || null,
    ncm: row.ncm || null,
    ean: row.ean || null,
    cest: row.cest || null,
    csosn: row.csosn || null,
    origem: row.origem,
    preco: money(row.preco),
    preco_promocao: money(row.preco_promocao),
    estoque: row.estoque != null ? row.estoque : 0,
    peso_kg: row.peso_kg != null ? Number(row.peso_kg) : null,
    largura_cm: row.largura_cm != null ? Number(row.largura_cm) : null,
    altura_cm: row.altura_cm != null ? Number(row.altura_cm) : null,
    comprimento_cm: row.comprimento_cm != null ? Number(row.comprimento_cm) : null,
    tipo: row.tipo,
    sku_pai: row.sku_pai || null,
    ativo: row.ativo === 1,
    imagens: imagens.map((i) => ({ id: i.id, url: i.url, ordem: i.ordem })),
    atributos: atributos.map((a) => ({ tipo: a.tipo, valor: a.valor })),
  };
}

const SELECT_BASE = `
  SELECT p.*, m.nome AS marca_nome, c.nome AS categoria_nome,
         e.quantidade AS estoque,
         pr.preco AS preco, pr.preco_promocao AS preco_promocao
    FROM produtos p
    LEFT JOIN marcas m       ON m.id = p.marca_id
    LEFT JOIN categorias c   ON c.id = p.categoria_id
    LEFT JOIN estoque e      ON e.produto_sku = p.sku
    LEFT JOIN precos pr      ON pr.produto_sku = p.sku
`;

function listar() {
  const rows = db.prepare(`${SELECT_BASE} WHERE p.ativo = 1 ORDER BY p.sku`).all();
  return rows.map(montarProduto);
}

function obterPorSku(sku, { incluirInativos = true } = {}) {
  const where = incluirInativos ? 'WHERE p.sku = ?' : 'WHERE p.sku = ? AND p.ativo = 1';
  const row = db.prepare(`${SELECT_BASE} ${where}`).get(sku);
  return montarProduto(row);
}

function existeSku(sku) {
  return !!db.prepare('SELECT 1 FROM produtos WHERE sku = ?').get(sku);
}

/**
 * Upsert por SKU. Body em PascalCase (padrao Shopping de Precos).
 * Substitui imagens e atributos. Garante linhas em estoque e precos.
 */
function upsert(body) {
  if (!body || !body.SKU || String(body.SKU).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: SKU');
  }
  if (!body.Titulo || String(body.Titulo).trim() === '') {
    throw new HttpError(400, 'Campo obrigatorio ausente: Titulo');
  }

  const sku = String(body.SKU).trim();
  const marcaId = resolverMarca(body.Marca);
  const categoriaId = resolverCategoria(body.Categoria);

  const tx = db.transaction(() => {
    const existe = existeSku(sku);

    const campos = {
      sku,
      titulo: body.Titulo,
      marca_id: marcaId,
      categoria_id: categoriaId,
      descricao: body.Descricao ?? null,
      descricao_curta: body.DescricaoCurta ?? null,
      fabricante: body.Fabricante ?? null,
      garantia: body.Garantia ?? null,
      unidade_medida: body.UnidadeMedida ?? 'UN',
      ncm: body.NCM ?? null,
      ean: body.EAN ?? null,
      cest: body.CEST ?? null,
      csosn: body.CSOSN ?? null,
      origem: body.Origem != null ? Number(body.Origem) : 0,
      largura_cm: body.LarguraCm ?? null,
      altura_cm: body.AlturaCm ?? null,
      comprimento_cm: body.ComprimentoCm ?? null,
      peso_kg: body.PesoKg ?? null,
      tipo: body.Tipo ?? 'simples',
      sku_pai: body.SkuPai ?? null,
    };

    if (existe) {
      db.prepare(
        `UPDATE produtos SET
            titulo=@titulo, marca_id=@marca_id, categoria_id=@categoria_id,
            descricao=@descricao, descricao_curta=@descricao_curta, fabricante=@fabricante,
            garantia=@garantia, unidade_medida=@unidade_medida, ncm=@ncm, ean=@ean,
            cest=@cest, csosn=@csosn, origem=@origem, largura_cm=@largura_cm, altura_cm=@altura_cm,
            comprimento_cm=@comprimento_cm, peso_kg=@peso_kg, tipo=@tipo, sku_pai=@sku_pai,
            ativo=1, atualizado_em=datetime('now')
          WHERE sku=@sku`
      ).run(campos);
    } else {
      db.prepare(
        `INSERT INTO produtos (
            sku, titulo, marca_id, categoria_id, descricao, descricao_curta, fabricante,
            garantia, unidade_medida, ncm, ean, cest, csosn, origem,
            largura_cm, altura_cm, comprimento_cm, peso_kg, tipo, sku_pai, ativo
         ) VALUES (
            @sku, @titulo, @marca_id, @categoria_id, @descricao, @descricao_curta, @fabricante,
            @garantia, @unidade_medida, @ncm, @ean, @cest, @csosn, @origem,
            @largura_cm, @altura_cm, @comprimento_cm, @peso_kg, @tipo, @sku_pai, 1
         )`
      ).run(campos);
    }

    // Imagens (substitui se enviado)
    if (Array.isArray(body.Imagens)) {
      db.prepare('DELETE FROM produto_imagens WHERE produto_sku = ?').run(sku);
      const insImg = db.prepare(
        'INSERT INTO produto_imagens (produto_sku, url, ordem) VALUES (?, ?, ?)'
      );
      body.Imagens.forEach((img, i) => {
        const url = typeof img === 'string' ? img : img && (img.Url || img.url);
        if (url) insImg.run(sku, url, i);
      });
    }

    // Atributos (substitui se enviado)
    if (Array.isArray(body.Atributos)) {
      db.prepare('DELETE FROM produto_atributos WHERE produto_sku = ?').run(sku);
      const insAtr = db.prepare(
        'INSERT INTO produto_atributos (produto_sku, tipo, valor) VALUES (?, ?, ?)'
      );
      body.Atributos.forEach((a) => {
        const tipo = a.Tipo || a.tipo;
        const valor = a.Valor || a.valor;
        if (tipo && valor) insAtr.run(sku, tipo, valor);
      });
    }

    // Estoque inicial
    if (!db.prepare('SELECT 1 FROM estoque WHERE produto_sku = ?').get(sku)) {
      db.prepare('INSERT INTO estoque (produto_sku, quantidade, dias_entrega) VALUES (?, ?, 0)').run(
        sku,
        body.Estoque != null ? Number(body.Estoque) : 0
      );
    } else if (body.Estoque != null) {
      db.prepare(
        "UPDATE estoque SET quantidade = ?, atualizado_em = datetime('now') WHERE produto_sku = ?"
      ).run(Number(body.Estoque), sku);
    }

    // Preco inicial
    if (!db.prepare('SELECT 1 FROM precos WHERE produto_sku = ?').get(sku)) {
      db.prepare('INSERT INTO precos (produto_sku, preco, preco_custo) VALUES (?, ?, ?)').run(
        sku,
        body.Preco != null ? Number(body.Preco) : 0,
        body.PrecoCusto != null ? Number(body.PrecoCusto) : null
      );
    } else if (body.Preco != null) {
      db.prepare(
        "UPDATE precos SET preco = ?, atualizado_em = datetime('now') WHERE produto_sku = ?"
      ).run(Number(body.Preco), sku);
    }

    return existe;
  });

  const jaExistia = tx();
  return { produto: obterPorSku(sku), criado: !jaExistia };
}

/**
 * Atualizacao parcial de um produto existente (PUT).
 */
function atualizar(sku, body) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');

  const mapa = {
    Titulo: 'titulo',
    Descricao: 'descricao',
    DescricaoCurta: 'descricao_curta',
    Fabricante: 'fabricante',
    Garantia: 'garantia',
    UnidadeMedida: 'unidade_medida',
    NCM: 'ncm',
    EAN: 'ean',
    CEST: 'cest',
    CSOSN: 'csosn',
    Origem: 'origem',
    LarguraCm: 'largura_cm',
    AlturaCm: 'altura_cm',
    ComprimentoCm: 'comprimento_cm',
    PesoKg: 'peso_kg',
    Tipo: 'tipo',
    SkuPai: 'sku_pai',
  };

  const sets = [];
  const params = {};
  for (const [chave, coluna] of Object.entries(mapa)) {
    if (body[chave] !== undefined) {
      sets.push(`${coluna} = @${coluna}`);
      params[coluna] = body[chave];
    }
  }
  if (body.Marca !== undefined) {
    sets.push('marca_id = @marca_id');
    params.marca_id = resolverMarca(body.Marca);
  }
  if (body.Categoria !== undefined) {
    sets.push('categoria_id = @categoria_id');
    params.categoria_id = resolverCategoria(body.Categoria);
  }

  if (sets.length > 0) {
    params.sku = sku;
    db.prepare(
      `UPDATE produtos SET ${sets.join(', ')}, atualizado_em = datetime('now') WHERE sku = @sku`
    ).run(params);
  }

  return obterPorSku(sku);
}

function desativar(sku) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');
  db.prepare("UPDATE produtos SET ativo = 0, atualizado_em = datetime('now') WHERE sku = ?").run(sku);
}

function listarVariacoes(sku) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');
  const rows = db.prepare(`${SELECT_BASE} WHERE p.sku_pai = ? AND p.ativo = 1 ORDER BY p.sku`).all(sku);
  return rows.map((row) => {
    const p = montarProduto(row);
    return {
      sku: p.sku,
      sku_pai: p.sku_pai,
      titulo: p.titulo,
      atributos: p.atributos,
      estoque: p.estoque,
      preco: p.preco,
      imagens: p.imagens.map((i) => ({ url: i.url })),
    };
  });
}

// ---- Helpers de marca/categoria: aceitam id numerico OU nome (cria se nome novo) ----
function resolverMarca(valor) {
  if (valor == null || valor === '') return null;
  if (typeof valor === 'number' || /^\d+$/.test(String(valor))) {
    const row = db.prepare('SELECT id FROM marcas WHERE id = ?').get(Number(valor));
    return row ? row.id : null;
  }
  const existente = db.prepare('SELECT id FROM marcas WHERE nome = ?').get(valor);
  if (existente) return existente.id;
  return db.prepare('INSERT INTO marcas (nome, ativo) VALUES (?, 1)').run(valor).lastInsertRowid;
}

function resolverCategoria(valor) {
  if (valor == null || valor === '') return null;
  if (typeof valor === 'number' || /^\d+$/.test(String(valor))) {
    const row = db.prepare('SELECT id FROM categorias WHERE id = ?').get(Number(valor));
    return row ? row.id : null;
  }
  const existente = db.prepare('SELECT id FROM categorias WHERE nome = ?').get(valor);
  if (existente) return existente.id;
  return db
    .prepare('INSERT INTO categorias (nome, categoria_pai_id, ativo) VALUES (?, NULL, 1)')
    .run(valor).lastInsertRowid;
}

// ---- Imagens ----
function listarImagens(sku) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');
  return stmtImagens.all(sku);
}

function adicionarImagem(sku, url) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');
  if (!url || String(url).trim() === '') throw new HttpError(400, 'Campo obrigatorio ausente: Url');
  const ordem =
    (db.prepare('SELECT MAX(ordem) AS m FROM produto_imagens WHERE produto_sku = ?').get(sku).m ?? -1) +
    1;
  const id = db
    .prepare('INSERT INTO produto_imagens (produto_sku, url, ordem) VALUES (?, ?, ?)')
    .run(sku, String(url).trim(), ordem).lastInsertRowid;
  return { id, url: String(url).trim(), ordem };
}

function removerImagem(sku, id) {
  if (!existeSku(sku)) throw new HttpError(404, 'Produto nao encontrado');
  const img = db
    .prepare('SELECT id FROM produto_imagens WHERE id = ? AND produto_sku = ?')
    .get(id, sku);
  if (!img) throw new HttpError(404, 'Imagem nao encontrada para este produto');
  db.prepare('DELETE FROM produto_imagens WHERE id = ?').run(id);
}

module.exports = {
  listar,
  obterPorSku,
  existeSku,
  upsert,
  atualizar,
  desativar,
  listarVariacoes,
  listarImagens,
  adicionarImagem,
  removerImagem,
};
