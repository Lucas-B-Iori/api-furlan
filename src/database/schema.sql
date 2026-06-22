-- ============================================================
-- SCHEMA DO BANCO DE DADOS - API FURLAN (SQLite)
-- Todos os CREATE usam IF NOT EXISTS para serem idempotentes.
-- ============================================================

PRAGMA foreign_keys = ON;

-- Credenciais de acesso a API ------------------------------------------------
CREATE TABLE IF NOT EXISTS usuarios_api (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  api_key TEXT NOT NULL UNIQUE,
  descricao TEXT,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Categorias (hierarquicas) --------------------------------------------------
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  categoria_pai_id INTEGER,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (categoria_pai_id) REFERENCES categorias(id)
);

-- Marcas ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS marcas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  ativo INTEGER NOT NULL DEFAULT 1
);

-- Transportadoras ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transportadoras (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  codigo TEXT,
  ativo INTEGER NOT NULL DEFAULT 1
);

-- Formas de pagamento --------------------------------------------------------
CREATE TABLE IF NOT EXISTS formas_pagamento (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  codigo TEXT,
  ativo INTEGER NOT NULL DEFAULT 1
);

-- Produtos -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS produtos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku TEXT NOT NULL UNIQUE,
  titulo TEXT NOT NULL,
  marca_id INTEGER,
  categoria_id INTEGER,
  descricao TEXT,
  descricao_curta TEXT,
  fabricante TEXT,
  garantia TEXT,
  unidade_medida TEXT,
  ncm TEXT,
  ean TEXT,
  cest TEXT,
  csosn TEXT,
  origem INTEGER DEFAULT 0,
  largura_cm REAL,
  altura_cm REAL,
  comprimento_cm REAL,
  peso_kg REAL,
  largura_embalagem_cm REAL,
  altura_embalagem_cm REAL,
  comprimento_embalagem_cm REAL,
  peso_embalagem_kg REAL,
  video TEXT,
  meta_tag TEXT,
  meta_title TEXT,
  meta_description TEXT,
  tipo TEXT NOT NULL DEFAULT 'simples',
  sku_pai TEXT,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (marca_id) REFERENCES marcas(id),
  FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

-- Imagens de produto ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto_imagens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_sku TEXT NOT NULL,
  url TEXT NOT NULL,
  ordem INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (produto_sku) REFERENCES produtos(sku)
);

-- Atributos de produto -------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto_atributos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_sku TEXT NOT NULL,
  tipo TEXT NOT NULL,
  valor TEXT NOT NULL,
  FOREIGN KEY (produto_sku) REFERENCES produtos(sku)
);

-- Itens de kit ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS produto_kit_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sku_kit TEXT NOT NULL,
  sku_item TEXT NOT NULL,
  quantidade INTEGER NOT NULL DEFAULT 1,
  percentual_valor REAL,
  FOREIGN KEY (sku_kit) REFERENCES produtos(sku),
  FOREIGN KEY (sku_item) REFERENCES produtos(sku)
);

-- Estoque --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS estoque (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_sku TEXT NOT NULL UNIQUE,
  quantidade INTEGER NOT NULL DEFAULT 0,
  dias_entrega INTEGER DEFAULT 0,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (produto_sku) REFERENCES produtos(sku)
);

-- Precos ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS precos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  produto_sku TEXT NOT NULL UNIQUE,
  preco REAL NOT NULL,
  preco_custo REAL,
  preco_promocao REAL,
  inicio_promocao TEXT,
  termino_promocao TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (produto_sku) REFERENCES produtos(sku)
);

-- Clientes -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clientes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  documento TEXT,
  rg_ie TEXT,
  email TEXT,
  fone TEXT,
  celular TEXT,
  endereco TEXT,
  numero TEXT,
  bairro TEXT,
  complemento TEXT,
  cidade TEXT,
  uf TEXT,
  cep TEXT,
  pais TEXT DEFAULT 'BRASIL',
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Pedidos --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id TEXT NOT NULL UNIQUE,
  cliente_id INTEGER,
  status TEXT NOT NULL DEFAULT 'Aguardando Pagamento',
  data_pedido TEXT NOT NULL,
  ultima_atualizacao TEXT NOT NULL,
  total_sem_frete REAL DEFAULT 0,
  total_frete REAL DEFAULT 0,
  total_desconto REAL DEFAULT 0,
  total_cupom REAL DEFAULT 0,
  total_acrescimo REAL DEFAULT 0,
  total_pedido REAL DEFAULT 0,
  moeda TEXT DEFAULT 'R$',
  observacoes TEXT,
  entrega_nome TEXT,
  entrega_endereco TEXT,
  entrega_numero TEXT,
  entrega_bairro TEXT,
  entrega_complemento TEXT,
  entrega_cidade TEXT,
  entrega_uf TEXT,
  entrega_cep TEXT,
  entrega_email TEXT,
  entrega_fone TEXT,
  entrega_forma_envio TEXT,
  entrega_transportadora_id INTEGER,
  entrega_codigo_rastreio TEXT,
  entrega_rastreio_url TEXT,
  entrega_limite_entrega TEXT,
  entrega_limite_expedicao TEXT,
  nf_numero TEXT,
  nf_serie TEXT,
  nf_chave TEXT,
  nf_emissao TEXT,
  nf_xml TEXT,
  criado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (cliente_id) REFERENCES clientes(id),
  FOREIGN KEY (entrega_transportadora_id) REFERENCES transportadoras(id)
);

-- Itens do pedido ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id TEXT NOT NULL,
  sequencia INTEGER NOT NULL,
  produto_sku TEXT NOT NULL,
  ean TEXT,
  descricao TEXT,
  quantidade INTEGER NOT NULL DEFAULT 1,
  valor_unitario REAL NOT NULL,
  desconto REAL DEFAULT 0,
  valor_total REAL NOT NULL,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(pedido_id)
);

-- Pagamentos do pedido -------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido_pagamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id TEXT NOT NULL,
  sequencia INTEGER NOT NULL,
  data TEXT,
  valor REAL NOT NULL,
  status TEXT,
  bandeira TEXT,
  operadora TEXT,
  identificacao TEXT,
  forma TEXT,
  parcelas INTEGER DEFAULT 1,
  FOREIGN KEY (pedido_id) REFERENCES pedidos(pedido_id)
);

-- Rastreio do pedido ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS pedido_rastreio (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  pedido_id TEXT NOT NULL,
  codigo_rastreio TEXT,
  transportadora TEXT,
  forma_envio TEXT,
  rastreio_url TEXT,
  atualizado_em TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (pedido_id) REFERENCES pedidos(pedido_id)
);

-- Logs de requisicao ---------------------------------------------------------
CREATE TABLE IF NOT EXISTS logs_requisicao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  metodo TEXT NOT NULL,
  rota TEXT NOT NULL,
  ip TEXT,
  usuario TEXT,
  status_http INTEGER,
  tempo_ms INTEGER,
  criado_em TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Indices uteis --------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_produtos_sku        ON produtos(sku);
CREATE INDEX IF NOT EXISTS idx_produtos_sku_pai     ON produtos(sku_pai);
CREATE INDEX IF NOT EXISTS idx_imagens_sku          ON produto_imagens(produto_sku);
CREATE INDEX IF NOT EXISTS idx_atributos_sku        ON produto_atributos(produto_sku);
CREATE INDEX IF NOT EXISTS idx_estoque_sku          ON estoque(produto_sku);
CREATE INDEX IF NOT EXISTS idx_precos_sku           ON precos(produto_sku);
CREATE INDEX IF NOT EXISTS idx_pedidos_pedido_id    ON pedidos(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pedidos_data         ON pedidos(data_pedido);
CREATE INDEX IF NOT EXISTS idx_pedido_itens_pid     ON pedido_itens(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pedido_pag_pid       ON pedido_pagamentos(pedido_id);
CREATE INDEX IF NOT EXISTS idx_pedido_rastreio_pid  ON pedido_rastreio(pedido_id);
