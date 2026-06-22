# API Furlan — Integração E-commerce Furlan ↔ Shopping de Preços

API que o hub **Shopping de Preços** consome para sincronizar produtos, estoque, preços, categorias e pedidos da **Furlan** (autopeças). Funciona como um "Shopify customizado": expomos os dados do catálogo e recebemos/gerenciamos pedidos.

Esta é a **API de teste/homologação** (catálogo pequeno, 5-10 produtos). Todos os recursos obrigatórios estão implementados e testados.

---

## Stack

- **Node.js + Express.js**
- **SQLite** via `better-sqlite3` (síncrono, zero configuração; migrável para Postgres/MySQL no futuro)
- **bcryptjs** para hash de senha
- **express-rate-limit** + **cors** (hardening)
- **Jest + Supertest** para testes (80 testes, 12 suites)

---

## Setup local

```bash
# 1. Instalar dependências
npm install

# 2. Criar o arquivo .env a partir do exemplo
cp .env.example .env
#    edite as credenciais (API_USERNAME, API_PASSWORD, API_KEY)
#    gere um token: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 3. Inicializar o schema do banco
npm run db:init

# 4. Popular dados de teste (usuário de acesso, categorias, marcas, produtos, pedidos)
npm run db:seed

# 5. Subir o servidor
npm run dev      # com reload automático (nodemon)
# ou
npm start        # produção

# Reset completo do banco (apaga e recria com seeds) — só em desenvolvimento
npm run db:reset
```

Servidor sobe em `http://localhost:3000`. Verifique com `GET /health`.

> Observação: os 5-10 produtos do seed são **exemplos realistas** de autopeças. Na homologação, a Furlan/ATS fornecerá os **produtos reais**, que substituem o seed (via `POST /produtos` ou novo seed).

---

## Autenticação

Toda requisição (exceto `/health`, `/`, `/docs` e `POST /auth/token`) exige **duas** credenciais simultâneas:

1. **Basic Auth**: `Authorization: Basic base64(username:password)`
2. **Header de token**: `X-Client: <token>` (padrao Shopping de Precos) OU `X-API-Key: <token>` (ambos aceitos)

Exemplo com curl:

```bash
curl -u furlan_user:senha_dev_local \
     -H "X-API-Key: SEU_TOKEN" \
     http://localhost:3000/produtos
```

Falha em qualquer uma → `401 { "status": false, "mensagem": "Nao autorizado" }`.

---

## Padrão de resposta

Sucesso:

```json
{ "status": true, "quantidade": 2, "registros": [ ... ] }
```

Erro:

```json
{ "status": false, "mensagem": "Descrição do erro" }
```

Operações em lote (bulk) incluem também `"protocolo": 1719068400000`.

**Convenções de nomenclatura:**

- Entrada (body POST/PUT): **PascalCase** → `SKU`, `Titulo`, `Preco`, `PrecoPromocao`
- Saída (registros): **snake_case** → `pedido_id`, `ultima_atualizacao`, `valor_total`
- Valores monetários na saída: **string com 2 casas** → `"89.90"` (alinhado ao Shopping de Preços)
- Datas: `YYYY-MM-DD HH:MM:SS`

---

## Endpoints

`GET /` ou `GET /docs` retornam a lista completa em JSON. Resumo:

### Saúde e autenticação
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/health` | Status da API (público) |
| POST | `/auth/token` | Valida credenciais (público) |
| GET | `/auth/me` | Dados do usuário autenticado |

### Produtos, imagens e variações
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/produtos` | Lista produtos ativos (com imagens, atributos, estoque, preço) |
| GET | `/produtos/:sku` | Produto por SKU |
| POST | `/produtos` | Cadastra/atualiza (upsert por SKU) |
| PUT | `/produtos/:sku` | Atualização parcial |
| DELETE | `/produtos/:sku` | Soft delete (`ativo = 0`) |
| GET | `/produtos/:sku/variacoes` | Variações filhas (SKU pai) |
| GET | `/produtos/:sku/imagens` | Lista imagens |
| POST | `/produtos/:sku/imagens` | Adiciona imagem (`{ "Url": "..." }`) |
| DELETE | `/produtos/:sku/imagens/:id` | Remove imagem |

### Categorias e marcas
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/categorias` | Árvore hierárquica |
| GET | `/categorias/:id` | Categoria + filhos diretos |
| POST | `/categorias` | Cadastra (`{ "Nome", "CategoriaPaiId" }`) |
| GET | `/marcas` | Lista marcas |
| POST | `/marcas` | Cadastra marca |

### Estoque e preços
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/estoque` / `/estoque/:sku` | Consulta |
| PUT | `/estoque/:sku` | Atualiza (`{ "Estoque", "DiasEntrega" }`) |
| POST | `/estoque/bulk` | Atualiza vários (`{ "produtos": [ { "SKU", "Estoque" } ] }`) |
| GET | `/precos` / `/precos/:sku` | Consulta |
| PUT | `/precos/:sku` | Atualiza (`Preco`, `PrecoCusto`, `PrecoPromocao` + datas) |
| POST | `/precos/bulk` | Atualiza vários |

### Transportadoras, formas de pagamento, clientes
| Método | Rota | Descrição |
|--------|------|-----------|
| GET / POST | `/transportadoras` | Lista / cadastra |
| GET / POST | `/formas-pagamento` | Lista / cadastra |
| GET | `/clientes/:id` | Cliente por id |

### Pedidos, status, rastreio, NF-e
| Método | Rota | Descrição |
|--------|------|-----------|
| GET | `/pedidos?dataIni=&dataFim=&status=` | Lista (intervalo máx. 3 dias) |
| GET | `/pedidos/:pedidoID` | Pedido completo |
| POST | `/pedidos` | Cria (idempotente por `PedidoId`) |
| PUT | `/pedidos/:pedidoID/status` | Atualiza status/NF/rastreio |
| GET / PUT | `/pedidos/:pedidoID/rastreio` | Consulta / atualiza rastreio |
| GET / POST | `/pedidos/:pedidoID/nfe` | Consulta / associa NF-e (XML base64) |

---

## Exemplos

### Criar pedido (`POST /pedidos`)

```json
{
  "PedidoId": "FRL-2025-100",
  "DataPedido": "2025-06-15 12:00:00",
  "Status": "Aguardando Pagamento",
  "TotalSemFrete": 89.90,
  "TotalFrete": 15.00,
  "TotalPedido": 104.90,
  "Comprador": {
    "Nome": "João da Silva",
    "Documento": "123.456.789-00",
    "Email": "joao@email.com",
    "Cidade": "São Paulo", "Uf": "SP", "Cep": "01310-100"
  },
  "Produtos": [
    { "SKU": "FRL-PAST-001", "Descricao": "Pastilha", "Quantidade": 1, "ValorUnitario": 89.90, "ValorTotal": 89.90 }
  ],
  "Pagamentos": [
    { "Valor": 104.90, "Status": "Pendente", "Forma": "Pix", "Parcelas": 1 }
  ],
  "Entrega": {
    "Nome": "João da Silva", "Cidade": "São Paulo", "Uf": "SP",
    "Transportadora": "Correios PAC", "FormaEnvio": "PAC"
  }
}
```

### Atualizar status (`PUT /pedidos/:pedidoID/status`)

```json
{ "Status": "Faturado", "Nf": "1234", "Serie": "1", "ChaveNFE": "...", "Data": "2025-06-15 13:00:00" }
```

**Máquina de estados** (transições permitidas):

```
Aguardando Pagamento → Aprovado, Cancelado
Aprovado             → Faturado, Cancelado
Faturado             → Enviado, Cancelado
Enviado              → Entregue, Devolvido
Entregue             → Devolvido
Cancelado / Devolvido → (estados finais)
```

Transições inválidas retornam `400`.

---

## Testes

```bash
npm test          # roda as 12 suites (80 testes)
npm run test:watch
```

Cada arquivo de teste usa um banco SQLite isolado em `tmp` (ver `tests/helpers/env.js`), com schema + seeds próprios. O teste `tests/integration/fluxo_completo.test.js` simula o ciclo completo que o Shopping de Preços executaria.

---

## Estrutura de pastas

```
furlan-api/
├── src/
│   ├── app.js               # monta o Express (sem listen) — usado pelos testes
│   ├── config/              # env.js, database.js
│   ├── middleware/          # auth, errorHandler, logger
│   ├── routes/              # uma rota por módulo + index.js + docs.js
│   ├── controllers/         # um controller por módulo
│   ├── services/            # produtos, pedidos, clientes, nfe (lógica de negócio)
│   ├── helpers/             # response, validators, httpError
│   └── database/            # schema.sql, init.js, reset.js, seeds/
├── tests/                   # testes por módulo + integração
├── server.js                # entry point (runSchema → app → listen)
├── .env.example
└── package.json
```

---

## Deploy (homologação)

1. Provisionar um servidor com Node.js (VPS, Railway, Render etc.).
2. Configurar `.env` de **produção** com senha forte e `X-API-Key` diferente da de desenvolvimento.
3. `npm install --omit=dev`, `npm run db:init`, `npm run db:seed`.
4. Rodar com **PM2**: `pm2 start server.js --name furlan-api`.
5. **HTTPS**: Nginx como proxy reverso + Let's Encrypt.
6. **Backup**: cópia periódica do arquivo `.db` (cron).
7. Entregar ao Shopping de Preços: URL pública HTTPS + credenciais (`username`, `password`, `X-API-Key`).

---

## Decisões técnicas

- **SQLite**: suficiente para a fase de teste; migrável depois.
- **Sem JWT**: o Shopping de Preços usa Basic Auth + token fixo; o `X-API-Key` é rotacionado manualmente.
- **Idempotência de pedidos**: `PedidoId` repetido retorna o existente (200), sem duplicar.
- **Soft delete de produtos**: preserva integridade com pedidos históricos.
- **Transações**: toda escrita composta (pedido, upsert de produto) é atômica via `db.transaction()`.
- **Rastreio**: ponto em aberto do projeto — hoje alimentado manualmente via endpoint; futuramente automatizável (ex: API dos Correios).

---

## Alinhamento com a API real do Shopping de Preços

Após cruzar com o apidoc oficial (apidoc.shoppingdeprecos.com.br), a camada de formato foi alinhada à API real, mantendo compatibilidade com o plano:

- **Valores monetários como número** (ex.: `total_pedido: 380.88`, `preco: 99.92`), nunca string. Arredondados a 2 casas para evitar drift de float.
- **Item de pedido usa `qtde`** (mantemos `quantidade` como alias). Faturamento usa `nf`, `chave`, `serie`, `emissao`, `url_xml`, `url_pdf`.
- **Status aceitos em qualquer caixa**: `FATURADO`, `Faturado`, `faturado`. Internamente normalizados.
- **Entrada flexível**: aceita JSON e `application/x-www-form-urlencoded`, e chaves em PascalCase (plano) ou minúsculo (real). Produtos também podem chegar no campo `produtos` como JSON string.
- **Autenticação**: aceita `X-Client` (header real) e `X-API-Key` (plano).
- **Rotas-alias**: `GET /pedidos/lista` e `POST /pedidos/:id/integracao/:iid` espelham as rotas reais, além das do plano.
- **Listagem de pedidos** filtra por `ultima_atualizacao` (como a API real), intervalo máximo de 3 dias.

### Hardening (Etapa 18 - código)

- `helmet` (headers de segurança) e `cors` aplicados.
- JSON malformado → `400`; payload acima de 5 MB → `413` (nunca 500 com stack trace).
- Rate limit configurável por IP (pula `/health`, `/`, `/docs`).
- Validação de tipos em estoque/preço (inteiro/numérico) e idempotência de pedidos.
- Nenhum endpoint expõe senha, hash ou token.
