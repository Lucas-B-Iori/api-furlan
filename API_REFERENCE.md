# API Furlan - Referencia Tecnica Completa

Versao 1.0.0 - Documento de integracao e homologacao para o Shopping de Precos.

Esta API expoe o catalogo (produtos, categorias, marcas, imagens, variacoes), estoque, precos e o ciclo de vida de pedidos (criacao, status, rastreio, nota fiscal) da loja Furlan. O Shopping de Precos consome estes endpoints. O estilo de requisicao e resposta segue o padrao da propria API do Shopping de Precos.

---

## Sumario

1. Conceitos gerais
   - 1.1 URL base e ambientes
   - 1.2 Autenticacao
   - 1.3 Formato de resposta (envelope)
   - 1.4 Convencoes de nomenclatura e tipos
   - 1.5 Content-Types aceitos
   - 1.6 Codigos HTTP e formato de erro
   - 1.7 Limite de requisicoes (rate limit)
   - 1.8 Idempotencia
2. Maquina de estados de pedidos
3. Endpoints
   - 3.1 Saude e documentacao
   - 3.2 Autenticacao
   - 3.3 Produtos
   - 3.4 Variacoes
   - 3.5 Imagens de produto
   - 3.6 Categorias
   - 3.7 Marcas
   - 3.8 Estoque
   - 3.9 Precos
   - 3.10 Transportadoras
   - 3.11 Formas de pagamento
   - 3.12 Clientes
   - 3.13 Pedidos
   - 3.14 Status de pedido
   - 3.15 Rastreio
   - 3.16 Nota Fiscal (NF-e)
4. Dicionario de campos das entidades
5. Fluxo de homologacao recomendado
6. Notas de homologacao e observacoes
7. Historico de versoes

---

## 1. Conceitos gerais

### 1.1 URL base e ambientes

A API esta publicada e disponivel em producao (homologacao) na URL base:

```
https://furlan-api.hgpxgl.easypanel.host
```

O acesso e por HTTPS. Um dominio proprio (ex.: api.furlan.com.br) pode ser adicionado futuramente sem alterar os contratos.


Em desenvolvimento local:

```
http://localhost:3000
```

Todos os endpoints retornam `Content-Type: application/json; charset=utf-8`.

### 1.2 Autenticacao

Toda requisicao, exceto as rotas publicas (`GET /health`, `GET /`, `GET /docs` e `POST /auth/token`), exige DUAS credenciais enviadas simultaneamente nos headers:

1. Basic Auth, no header `Authorization`, com `usuario:senha` codificados em base64:

   ```
   Authorization: Basic base64(username:password)
   ```

2. Token de desenvolvedor, em um destes headers (qualquer um e aceito):

   ```
   X-Client: SEU_TOKEN
   ```
   ou
   ```
   X-API-Key: SEU_TOKEN
   ```

O header `X-Client` e o nome usado pelo Shopping de Precos; `X-API-Key` e aceito como alias para compatibilidade.

Exemplo de requisicao autenticada:

```bash
curl -u furlan_prod:SUA_SENHA \
     -H "X-Client: SEU_TOKEN" \
     https://furlan-api.hgpxgl.easypanel.host/produtos
```

Se qualquer uma das credenciais estiver ausente ou incorreta, a resposta e `401 Unauthorized`:

```json
{ "status": false, "mensagem": "Nao autorizado" }
```

As credenciais (usuario, senha e token) sao fornecidas pela equipe Furlan e podem ser rotacionadas quando necessario.

### 1.3 Formato de resposta (envelope)

Todas as respostas de sucesso seguem o mesmo envelope:

```json
{
  "status": true,
  "quantidade": 2,
  "registros": [ ... ]
}
```

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `status` | boolean | Sempre presente. `true` em sucesso, `false` em erro. |
| `quantidade` | integer | Numero de itens no array `registros`. |
| `registros` | array | Lista com os dados. Sempre um array, mesmo para um unico registro. |

Operacoes de escrita em lote podem incluir tambem um numero de `protocolo`:

```json
{ "status": true, "quantidade": 2, "registros": [ ... ], "protocolo": 1719068400000 }
```

Em caso de erro, o envelope e:

```json
{ "status": false, "mensagem": "Descricao do erro" }
```

### 1.4 Convencoes de nomenclatura e tipos

- Campos de ENTRADA (corpo de POST/PUT): aceitam PascalCase (`SKU`, `Titulo`, `Preco`) e tambem as variantes em minusculo usadas pela API real (`sku`, `status`, `rastreio`). Onde houver diferenca, ambas sao documentadas no endpoint.
- Campos de SAIDA (dentro de `registros`): snake_case (`pedido_id`, `ultima_atualizacao`, `valor_total`).
- Valores monetarios na SAIDA: numero com 2 casas decimais. Exemplo: `"valor_total": 89.9`, `"total_pedido": 380.88`. Nunca string.
- Datas: formato `YYYY-MM-DD HH:MM:SS` (ex.: `2025-06-01 10:00:00`). Datas de promocao usam horario completo.
- Booleanos sao `true`/`false`. Campos sem valor retornam `null` (exceto `preco_promocao`, que retorna `0` quando nao ha promocao, seguindo a API real).

### 1.5 Content-Types aceitos

As rotas de escrita aceitam tanto:

- `application/json` (corpo JSON), quanto
- `application/x-www-form-urlencoded` (estilo usado pela API do Shopping de Precos).

Em rotas de cadastro em lote (produtos), o corpo pode trazer um campo `produtos` cujo valor e um JSON em string (compativel com `--data-urlencode 'produtos=...'`).

### 1.6 Codigos HTTP e formato de erro

| Codigo | Significado | Quando ocorre |
|--------|-------------|---------------|
| 200 | OK | Operacao bem-sucedida (leitura, atualizacao, upsert de recurso existente). |
| 201 | Created | Recurso novo criado (ex.: novo produto, novo pedido). |
| 400 | Bad Request | Campos obrigatorios ausentes, tipos invalidos, JSON malformado, transicao de status invalida. |
| 401 | Unauthorized | Credenciais ausentes ou incorretas. |
| 404 | Not Found | Recurso inexistente (SKU, pedido, cliente, rota). |
| 409 | Conflict | Recurso duplicado (ex.: marca ja cadastrada). |
| 413 | Payload Too Large | Corpo da requisicao acima de 5 MB. |
| 429 | Too Many Requests | Limite de requisicoes por IP excedido. |
| 500 | Internal Server Error | Erro inesperado. A resposta nunca expoe stack trace. |

Todo erro retorna o envelope de erro com `status: false` e uma `mensagem` descritiva.

### 1.7 Limite de requisicoes (rate limit)

Ha um limite por IP (por padrao 300 requisicoes por minuto, configuravel). As rotas publicas `/health`, `/` e `/docs` nao contam para o limite. Ao exceder, a resposta e `429`:

```json
{ "status": false, "mensagem": "Limite de requisicoes excedido. Tente novamente em instantes." }
```

Se durante a homologacao o Shopping de Precos precisar enviar rajadas maiores, o limite pode ser ajustado ou o IP de origem liberado.

### 1.8 Idempotencia

- `POST /produtos` faz upsert por `SKU`: se o SKU ja existe, atualiza (200); se nao existe, cria (201).
- `POST /pedidos` e idempotente por `PedidoId`: chamar duas vezes com o mesmo `PedidoId` nao cria duplicata; retorna o pedido existente com status 200.
- Reaplicar o mesmo status a um pedido (ex.: `Aprovado` -> `Aprovado`) e permitido.

---

## 2. Maquina de estados de pedidos

O status de um pedido so pode mudar conforme as transicoes abaixo. Status sao aceitos em qualquer caixa na entrada (`FATURADO`, `Faturado`, `faturado`) e normalizados internamente para a forma canonica.

| Status atual | Transicoes permitidas |
|--------------|-----------------------|
| Aguardando Pagamento | Aprovado, Cancelado |
| Aprovado | Faturado, Cancelado |
| Faturado | Enviado, Cancelado |
| Enviado | Entregue, Devolvido |
| Entregue | Devolvido |
| Cancelado | (estado final) |
| Devolvido | (estado final) |

Qualquer transicao fora desta tabela retorna `400`. Exemplo de transicao invalida: de `Entregue` para `Aprovado`.

---

## 3. Endpoints

Convencoes desta secao: cada endpoint lista metodo e rota, se exige autenticacao, parametros de rota/query, corpo esperado (com tabela de campos), um exemplo de requisicao com `curl` e um exemplo de resposta.

### 3.1 Saude e documentacao

#### GET /health

Verifica se a API esta no ar. Publico (nao exige autenticacao).

Resposta 200:

```json
{
  "status": true,
  "versao": "1.0.0",
  "ambiente": "production",
  "timestamp": "2025-06-01T10:00:00.000Z"
}
```

#### GET / e GET /docs

Retornam a lista de endpoints disponiveis (resumo). Publicos. Uteis para inspecao rapida durante a homologacao.

Resposta 200 (resumida):

```json
{
  "status": true,
  "quantidade": 38,
  "registros": [
    { "metodo": "GET", "rota": "/produtos", "descricao": "Lista produtos ativos" }
  ]
}
```

### 3.2 Autenticacao

#### POST /auth/token

Valida usuario e senha. Publico. Util para o cliente confirmar as credenciais antes de integrar. Nao gera token (a autenticacao e stateless, baseada em Basic + token fixo).

Corpo:

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Username` | string | sim | Usuario de acesso. |
| `Password` | string | sim | Senha de acesso. |

Exemplo:

```bash
curl -X POST https://furlan-api.hgpxgl.easypanel.host/auth/token \
  -H "Content-Type: application/json" \
  -d '{ "Username": "furlan_prod", "Password": "SUA_SENHA" }'
```

Resposta 200:

```json
{ "status": true, "quantidade": 1, "registros": [ { "username": "furlan_prod", "descricao": "Shopping de Precos - Homologacao", "autenticado": true } ] }
```

Credenciais invalidas retornam `401`.

#### GET /auth/me

Retorna os dados do usuario autenticado. Exige autenticacao. Nunca retorna senha nem token.

Exemplo:

```bash
curl -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  https://furlan-api.hgpxgl.easypanel.host/auth/me
```

Resposta 200:

```json
{ "status": true, "quantidade": 1, "registros": [ { "id": 1, "username": "furlan_prod", "descricao": "Shopping de Precos - Homologacao" } ] }
```

### 3.3 Produtos

#### GET /produtos

Lista todos os produtos ativos, ja com imagens, atributos, categoria, marca, estoque e preco agregados.

Exemplo:

```bash
curl -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  https://furlan-api.hgpxgl.easypanel.host/produtos
```

Resposta 200 (um registro):

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "sku": "FRL-PAST-001",
      "titulo": "Pastilha de Freio Dianteira",
      "marca": "Bosch",
      "categoria": "Pastilhas de Freio",
      "descricao": "Jogo de pastilhas de freio dianteiras...",
      "descricao_curta": "Pastilha de freio dianteira ceramica",
      "fabricante": "Bosch",
      "garantia": "3 meses",
      "unidade_medida": "UN",
      "ncm": "87083090",
      "ean": "7891234500001",
      "cest": "0102200",
      "csosn": "102",
      "origem": 0,
      "preco": 89.9,
      "preco_promocao": null,
      "estoque": 15,
      "peso_kg": 0.45,
      "largura_cm": 12,
      "altura_cm": 5,
      "comprimento_cm": 15,
      "tipo": "variacao",
      "sku_pai": null,
      "ativo": true,
      "imagens": [ { "id": 1, "url": "https://.../img1.jpg", "ordem": 0 } ],
      "atributos": [ { "tipo": "Aplicacao", "valor": "Gol, Palio, Uno" } ]
    }
  ]
}
```

#### GET /produtos/{sku}

Retorna um produto especifico pelo SKU, no mesmo formato acima. Retorna `404` se nao existir.

| Parametro de rota | Tipo | Descricao |
|-------------------|------|-----------|
| `sku` | string | Identificador unico do produto. |

#### POST /produtos

Cadastra ou atualiza um produto (upsert por `SKU`). Cria estoque e preco se ainda nao existirem. Imagens e atributos, quando enviados, substituem os existentes.

Aceita tres formatos de entrada:

- a) JSON com o objeto do produto direto.
- b) Campo `produtos` com um JSON em string (um objeto ou um array). Util com form-urlencoded.
- c) Campo `produtos` como array de objetos (cadastro em lote).

Campos do corpo:

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `SKU` | string | sim | Identificador unico. |
| `Titulo` | string | sim | Nome do produto. |
| `Marca` | string ou int | nao | Nome (cria se novo) ou id da marca. |
| `Categoria` | string ou int | nao | Nome (cria se novo) ou id da categoria. |
| `Descricao` | string | nao | Descricao completa. |
| `DescricaoCurta` | string | nao | Descricao resumida. |
| `Fabricante` | string | nao | Fabricante. |
| `Garantia` | string | nao | Texto de garantia. |
| `UnidadeMedida` | string | nao | Padrao `UN`. |
| `NCM` | string | nao | Codigo NCM. |
| `EAN` | string | nao | Codigo de barras. |
| `CEST` | string | nao | Codigo CEST. |
| `CSOSN` | string | nao | Codigo CSOSN. |
| `Origem` | int | nao | 0 = nacional, 1 = importado etc. |
| `LarguraCm`, `AlturaCm`, `ComprimentoCm`, `PesoKg` | number | nao | Dimensoes e peso. |
| `Tipo` | string | nao | `simples`, `variacao` ou `kit`. Padrao `simples`. |
| `SkuPai` | string | nao | SKU do produto pai (se for variacao filha). |
| `Estoque` | int | nao | Estoque inicial. |
| `Preco` | number | nao | Preco inicial. |
| `PrecoCusto` | number | nao | Preco de custo. |
| `Imagens` | array | nao | Lista de URLs (string) ou objetos `{ "Url": "..." }`. |
| `Atributos` | array | nao | Lista de `{ "Tipo": "...", "Valor": "..." }`. |

Exemplo:

```bash
curl -X POST https://furlan-api.hgpxgl.easypanel.host/produtos \
  -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "SKU": "FRL-NOVO-100",
    "Titulo": "Bateria 60Ah",
    "Marca": "Bosch",
    "Categoria": "Eletrica",
    "NCM": "85071000",
    "Estoque": 5,
    "Preco": 399.90,
    "Imagens": ["https://exemplo.com/bat.jpg"],
    "Atributos": [ { "Tipo": "Amperagem", "Valor": "60Ah" } ]
  }'
```

Resposta: 201 (criado) ou 200 (atualizado), com o produto no formato do `GET /produtos/{sku}`.

Erros: 400 se faltar `SKU` ou `Titulo`.

#### PUT /produtos/{sku}

Atualizacao parcial de um produto existente. Aceita qualquer subconjunto dos campos do `POST`. Retorna 404 se o SKU nao existir.

#### DELETE /produtos/{sku}

Desativa o produto (soft delete: `ativo = 0`). O produto some das listagens, mas e preservado para manter integridade com pedidos historicos. Retorna 404 se nao existir.

Resposta 200:

```json
{ "status": true, "quantidade": 0, "registros": [], "mensagem": "Produto desativado" }
```

### 3.4 Variacoes

#### GET /produtos/{sku}/variacoes

Lista as variacoes filhas de um produto (produtos cujo `sku_pai` aponta para o SKU informado). Retorna 404 se o produto pai nao existir; lista vazia se nao houver variacoes.

Resposta 200:

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "sku": "FRL-PAST-001-D",
      "sku_pai": "FRL-PAST-001",
      "titulo": "Pastilha de Freio Dianteira - Dianteiro",
      "atributos": [ { "tipo": "Posicao", "valor": "Dianteiro" } ],
      "estoque": 10,
      "preco": 89.9,
      "imagens": [ { "url": "https://.../past001d.jpg" } ]
    }
  ]
}
```

### 3.5 Imagens de produto

#### GET /produtos/{sku}/imagens

Lista as imagens de um produto.

```json
{ "status": true, "quantidade": 2, "registros": [ { "id": 1, "url": "https://...", "ordem": 0 }, { "id": 2, "url": "https://...", "ordem": 1 } ] }
```

#### POST /produtos/{sku}/imagens

Adiciona uma imagem (por URL) ao produto.

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Url` | string | sim | URL da imagem (string nao vazia). |

Resposta 201: `{ "status": true, "quantidade": 1, "registros": [ { "id": 3, "url": "https://...", "ordem": 2 } ] }`. Erro 400 se `Url` ausente; 404 se SKU inexistente.

#### DELETE /produtos/{sku}/imagens/{id}

Remove a imagem `id` do produto `sku`. Verifica se a imagem pertence ao SKU; retorna 404 caso contrario.

### 3.6 Categorias

#### GET /categorias

Retorna a arvore hierarquica completa de categorias.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "id": 1,
      "nome": "Autopecas",
      "categoria_pai_id": null,
      "tem_filhos": true,
      "filhos": [
        { "id": 2, "nome": "Freios", "categoria_pai_id": 1, "tem_filhos": false, "filhos": [] }
      ]
    }
  ]
}
```

#### GET /categorias/{id}

Retorna uma categoria especifica com seus filhos diretos. 404 se nao existir.

#### POST /categorias

Cria uma categoria.

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Nome` | string | sim | Nome da categoria. |
| `CategoriaPaiId` | int | nao | Id da categoria pai (deve existir). |

Resposta 201 com a categoria criada. Erro 400 se `Nome` ausente ou se `CategoriaPaiId` nao existir.

### 3.7 Marcas

#### GET /marcas

Lista as marcas ativas.

```json
{ "status": true, "quantidade": 2, "registros": [ { "id": 1, "nome": "Bosch" }, { "id": 2, "nome": "NGK" } ] }
```

#### POST /marcas

Cria uma marca.

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Nome` | string | sim | Nome da marca (unico). |

Resposta 201. Erro 409 se a marca ja existir; 400 se `Nome` ausente.

### 3.8 Estoque

#### GET /estoque

Lista o estoque de todos os produtos ativos.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    { "sku": "FRL-PAST-001", "estoque": 15, "dias_entrega": 0, "ultima_atualizacao": "2025-06-01 12:00:00" }
  ]
}
```

#### GET /estoque/{sku}

Estoque de um produto especifico. 404 se o SKU nao tiver registro de estoque.

#### PUT /estoque/{sku}

Atualiza o estoque de um produto. Atualiza `ultima_atualizacao` automaticamente.

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Estoque` | int >= 0 | sim | Quantidade em estoque. |
| `DiasEntrega` | int >= 0 | nao | Prazo de entrega em dias. |

Exemplo:

```bash
curl -X PUT https://furlan-api.hgpxgl.easypanel.host/estoque/FRL-PAST-001 \
  -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "Estoque": 20, "DiasEntrega": 0 }'
```

Erros: 400 se `Estoque` ausente ou invalido; 404 se SKU inexistente.

#### POST /estoque/bulk

Atualiza o estoque de varios produtos de uma vez. SKUs nao encontrados ou valores invalidos retornam `status: false` para o item, sem bloquear os demais.

Corpo:

```json
{ "produtos": [ { "SKU": "FRL-PAST-001", "Estoque": 20 }, { "SKU": "FRL-DISC-002", "Estoque": 5 } ] }
```

Resposta 200:

```json
{
  "status": true,
  "quantidade": 2,
  "registros": [
    { "SKU": "FRL-PAST-001", "status": true },
    { "SKU": "FRL-DISC-002", "status": true }
  ],
  "protocolo": 1719068400000
}
```

### 3.9 Precos

#### GET /precos

Lista os precos de todos os produtos ativos. `preco_promocao` retorna `0` quando nao ha promocao (e nao `null`), seguindo a API real.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "sku": "FRL-PAST-001",
      "preco": 89.9,
      "preco_custo": 45.0,
      "preco_promocao": 0,
      "inicio_promocao": null,
      "termino_promocao": null,
      "ultima_atualizacao": "2025-06-01 12:00:00"
    }
  ]
}
```

#### GET /precos/{sku}

Preco de um produto especifico. 404 se nao houver registro.

#### PUT /precos/{sku}

Atualiza o preco de um produto.

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Preco` | number >= 0 | sim | Preco de venda. |
| `PrecoCusto` | number >= 0 | nao | Preco de custo. |
| `PrecoPromocao` | number >= 0 | nao | Preco promocional. Se informado, exige as datas abaixo. Envie `null` para remover a promocao. |
| `InicioPromocao` | datetime | condicional | Inicio da promocao (`YYYY-MM-DD HH:MM:SS`). Obrigatorio se `PrecoPromocao` informado. |
| `TerminoPromocao` | datetime | condicional | Fim da promocao. Obrigatorio se `PrecoPromocao` informado. |

Exemplo:

```bash
curl -X PUT https://furlan-api.hgpxgl.easypanel.host/precos/FRL-PAST-001 \
  -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "Preco": 99.90,
    "PrecoCusto": 50.00,
    "PrecoPromocao": 79.90,
    "InicioPromocao": "2025-06-01 00:00:00",
    "TerminoPromocao": "2025-06-30 23:59:59"
  }'
```

Erros: 400 se `Preco` ausente/negativo, ou se `PrecoPromocao` for informado sem as datas; 404 se SKU inexistente.

#### POST /precos/bulk

Igual ao bulk de estoque, mas para precos. Mesma estrutura de resposta com `protocolo`.

```json
{ "produtos": [ { "SKU": "FRL-PAST-001", "Preco": 99.90 }, { "SKU": "FRL-DISC-002", "Preco": 159.90 } ] }
```

### 3.10 Transportadoras

#### GET /transportadoras

Lista as transportadoras ativas.

```json
{ "status": true, "quantidade": 1, "registros": [ { "id": 1, "nome": "Correios PAC", "codigo": "PAC" } ] }
```

#### POST /transportadoras

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Nome` | string | sim | Nome da transportadora. |
| `Codigo` | string | nao | Codigo interno. |

Resposta 201. Erro 400 se `Nome` ausente.

### 3.11 Formas de pagamento

#### GET /formas-pagamento

Lista as formas de pagamento ativas.

```json
{ "status": true, "quantidade": 1, "registros": [ { "id": 1, "nome": "Pix", "codigo": "PIX" } ] }
```

#### POST /formas-pagamento

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `Nome` | string | sim | Nome da forma de pagamento. |
| `Codigo` | string | nao | Codigo interno. |

Resposta 201. Erro 400 se `Nome` ausente.

### 3.12 Clientes

#### GET /clientes/{id}

Retorna os dados de um cliente pelo id. Clientes sao criados automaticamente quando um pedido chega (a partir do objeto `Comprador`). 404 se nao existir.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "id": 1,
      "nome": "Joao da Silva",
      "documento": "123.456.789-00",
      "rg_ie": null,
      "email": "joao@email.com",
      "fone": null,
      "celular": "11999999999",
      "endereco": "Rua das Flores",
      "numero": "123",
      "bairro": "Centro",
      "complemento": null,
      "cidade": "Sao Paulo",
      "uf": "SP",
      "cep": "01310-100",
      "pais": "BRASIL"
    }
  ]
}
```

### 3.13 Pedidos

#### GET /pedidos  (alias: GET /pedidos/lista)

Lista pedidos que sofreram atualizacao em um periodo. O filtro considera a data de ULTIMA ATUALIZACAO do pedido (nao a data de venda). O intervalo maximo entre `dataIni` e `dataFim` e de 3 dias.

Query parameters:

| Parametro | Tipo | Obrigatorio | Descricao |
|-----------|------|-------------|-----------|
| `dataIni` | datetime | sim | Inicio do periodo (`YYYY-MM-DD HH:MM:SS`). |
| `dataFim` | datetime | sim | Fim do periodo. Maximo de 3 dias apos `dataIni`. |
| `status` | string | nao | Filtra por status (qualquer caixa). |

Exemplo:

```bash
curl -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  --get "https://furlan-api.hgpxgl.easypanel.host/pedidos" \
  --data-urlencode "dataIni=2025-06-01 00:00:00" \
  --data-urlencode "dataFim=2025-06-03 23:59:59"
```

Resposta 200:

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "plataforma_id": null,
      "plataforma_nome": null,
      "integracao_id": null,
      "pedido_id": "FRL-2025-001",
      "ultima_atualizacao": "2025-06-01 10:00:00",
      "status": "Aprovado",
      "programa_envio": null,
      "situacao_personalizada_id": null,
      "situacao_personalizada_nome": null,
      "tem_nf": false
    }
  ]
}
```

Erros: 400 se faltar `dataIni`/`dataFim`, se o formato de data for invalido, ou se o intervalo passar de 3 dias.

#### GET /pedidos/{pedidoID}

Retorna o pedido completo, com totais, itens, pagamentos, comprador, entrega e faturamento. 404 se nao existir.

Resposta 200 (completa):

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "integracao_id": null,
      "pedido_id": "FRL-2025-001",
      "observacoes": "",
      "data_pedido": "2025-06-01 09:30:00",
      "ultima_atualizacao": "2025-06-01 10:00:00",
      "status": "Aprovado",
      "situacao_personalizada_id": null,
      "situacao_personalizada_nome": null,
      "tipo_operacao": "Venda",
      "moeda": "R$",
      "total_sem_frete": 89.9,
      "total_frete": 15.0,
      "total_desconto": 0,
      "total_cupom": 0,
      "total_acrescimo": 0,
      "total_pedido": 104.9,
      "produtos": [
        {
          "sequencia": 1,
          "sku": "FRL-PAST-001",
          "sku_erp": "FRL-PAST-001",
          "ean": "7891234500001",
          "descricao": "Pastilha de Freio Dianteira",
          "descricao_variacao": null,
          "qtde": 1,
          "quantidade": 1,
          "valor_unitario": 89.9,
          "desconto": 0,
          "valor_total": 89.9
        }
      ],
      "pagamentos": [
        {
          "sequencia": 1,
          "data": "2025-06-01 09:30:00",
          "valor": 104.9,
          "status": "Aprovado",
          "bandeira": "Visa",
          "operadora": "Cielo",
          "identificacao": null,
          "codigo_transacao": null,
          "forma": "Cartao Credito",
          "parcelas": 1
        }
      ],
      "comprador": {
        "apelido": null,
        "nome": "Joao da Silva",
        "documento": "123.456.789-00",
        "rg_ie": null,
        "endereco": "Rua das Flores",
        "numero": "123",
        "bairro": "Centro",
        "complemento": null,
        "cidade": "Sao Paulo",
        "uf": "SP",
        "pais": "BRASIL",
        "cep": "01310-100",
        "email": "joao@email.com",
        "fone": null,
        "celular": "11999999999"
      },
      "entrega": {
        "nome": "Joao da Silva",
        "endereco": "Rua das Flores",
        "numero": "123",
        "bairro": "Centro",
        "complemento": null,
        "cidade": "Sao Paulo",
        "uf": "SP",
        "cep": "01310-100",
        "email": null,
        "fone": null,
        "forma_envio": "PAC",
        "transportadora": "Correios PAC",
        "codigo_rastreio": null,
        "rastreio_url": null,
        "programa_envio": null,
        "limite_entrega": "2025-06-10 23:59:59",
        "limite_expedicao": null
      },
      "faturamento": []
    }
  ]
}
```

#### POST /pedidos

Cria um novo pedido. Idempotente por `PedidoId`. Toda a operacao e atomica (transacao): se algo falhar no meio, nada e salvo. Um produto com SKU inexistente NAO bloqueia a criacao (o pedido veio de um marketplace externo).

Campos do corpo (nivel raiz):

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `PedidoId` | string | sim | Identificador unico do pedido. |
| `Comprador` | objeto | sim | Dados do comprador (vira/atualiza um cliente). |
| `Produtos` | array | sim | Itens do pedido (nao vazio). |
| `Pagamentos` | array | nao | Pagamentos do pedido. |
| `Entrega` | objeto | nao | Dados de entrega. |
| `Status` | string | nao | Status inicial (padrao `Aguardando Pagamento`). |
| `DataPedido` | datetime | nao | Data da venda. Padrao: momento da criacao. |
| `TotalSemFrete`, `TotalFrete`, `TotalDesconto`, `TotalCupom`, `TotalAcrescimo`, `TotalPedido` | number | nao | Totais do pedido. |
| `Moeda` | string | nao | Padrao `R$`. |
| `Observacoes` | string | nao | Observacoes. |

Objeto `Comprador`:

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `Nome` | string | Nome do comprador. |
| `Documento` | string | CPF ou CNPJ (usado para casar cliente existente). |
| `RgIe`, `Email`, `Fone`, `Celular` | string | Contato e documento. |
| `Endereco`, `Numero`, `Bairro`, `Complemento`, `Cidade`, `Uf`, `Cep`, `Pais` | string | Endereco. |

Cada item de `Produtos`:

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `SKU` | string | sim | SKU do produto. |
| `Quantidade` (ou `Qtde`) | int | nao | Quantidade. Padrao 1. |
| `ValorUnitario` | number | nao | Valor unitario. |
| `Desconto` | number | nao | Desconto do item. |
| `ValorTotal` | number | nao | Total do item. Se ausente, calculado como `ValorUnitario * Quantidade - Desconto`. |
| `Sequencia` | int | nao | Ordem do item. |
| `EAN`, `Descricao` | string | nao | Dados do item. |

Cada item de `Pagamentos`:

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `Valor` | number | Valor do pagamento. |
| `Status` | string | Status do pagamento. |
| `Forma` | string | Forma (Cartao Credito, Boleto, Pix etc.). |
| `Parcelas` | int | Numero de parcelas. |
| `Bandeira`, `Operadora`, `Identificacao`, `Data`, `Sequencia` | varios | Dados adicionais. |

Objeto `Entrega`:

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `Nome`, `Endereco`, `Numero`, `Bairro`, `Complemento`, `Cidade`, `Uf`, `Cep`, `Email`, `Fone` | string | Dados de entrega. |
| `FormaEnvio` | string | Forma de envio (PAC, SEDEX etc.). |
| `Transportadora` | string ou int | Nome (cria se novo) ou id. |
| `CodigoRastreio`, `RastreioURL` | string | Rastreio inicial (opcional). |
| `LimiteEntrega`, `LimiteExpedicao` | datetime | Prazos. |

Exemplo:

```bash
curl -X POST https://furlan-api.hgpxgl.easypanel.host/pedidos \
  -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "PedidoId": "FRL-2025-100",
    "DataPedido": "2025-06-15 12:00:00",
    "Status": "Aguardando Pagamento",
    "TotalSemFrete": 89.90,
    "TotalFrete": 15.00,
    "TotalPedido": 104.90,
    "Comprador": { "Nome": "Joao da Silva", "Documento": "123.456.789-00", "Email": "joao@email.com", "Cidade": "Sao Paulo", "Uf": "SP", "Cep": "01310-100" },
    "Produtos": [ { "SKU": "FRL-PAST-001", "Descricao": "Pastilha", "Quantidade": 1, "ValorUnitario": 89.90, "ValorTotal": 89.90 } ],
    "Pagamentos": [ { "Valor": 104.90, "Status": "Pendente", "Forma": "Pix", "Parcelas": 1 } ],
    "Entrega": { "Nome": "Joao da Silva", "Cidade": "Sao Paulo", "Uf": "SP", "Transportadora": "Correios PAC", "FormaEnvio": "PAC" }
  }'
```

Resposta: 201 (criado) com o pedido completo, ou 200 (ja existia, idempotente). Erros: 400 se faltar `PedidoId`, `Produtos` (nao vazio) ou `Comprador`.

### 3.14 Status de pedido

Atualiza o status do pedido e, quando aplicavel, os dados de nota fiscal e rastreio. Respeita a maquina de estados (secao 2).

Tres rotas equivalentes (use a que for mais conveniente):

- `PUT /pedidos/{pedidoID}/status`
- `POST /pedidos/{pedidoID}/status`
- `POST /pedidos/{pedidoID}/integracao/{integracaoID}` (espelha a rota real do Shopping de Precos)

Campos do corpo (todos opcionais, exceto `status`). Aceita PascalCase e minusculo:

| Campo | Alias | Tipo | Descricao |
|-------|-------|------|-----------|
| `Status` | `status` | string | Novo status (qualquer caixa: `FATURADO`, `Faturado`...). Obrigatorio. |
| `Rastreio` | `rastreio` | string | Codigo de rastreio. |
| `Serie` | `serie` | string | Serie da NF-e. |
| `Nf` | `nf` | string | Numero da NF-e. |
| `Especie` | `especie` | string | Especie da NF-e. |
| `Data` | `data` | string | Data de emissao/atualizacao. |
| `ChaveNFE` | `chaveNFE` | string | Chave da NF-e. |
| `ProdutoCFOP` | `produtoCFOP` | string | CFOP do produto. |
| `Ie` | `ie` | string | Inscricao estadual. |
| `XmlNFE` | `xmlNFE` | string | XML da NF-e em base64. |
| `Transportadora` | `transportadora` | string | Transportadora do envio. |
| `FormaEnvio` | `formaEnvio` | string | Forma de envio. |
| `RastreioURL` | `rastreioURL` | string | URL de rastreio. |

Comportamento:

- Ao mudar para `Faturado` (ou ao enviar dados de NF), os campos `nf`, `serie`, `chave` e `emissao` sao salvos no pedido.
- Ao mudar para `Enviado` (ou ao enviar dados de rastreio), o rastreio e gravado e refletido na entrega.
- `ultima_atualizacao` do pedido e sempre atualizado.

Exemplo (estilo real, form-urlencoded, status em maiusculo):

```bash
curl -X POST "https://furlan-api.hgpxgl.easypanel.host/pedidos/FRL-2025-100/integracao/1000000" \
  -u furlan_prod:SUA_SENHA -H "X-Client: SEU_TOKEN" \
  --data-urlencode "status=FATURADO" \
  --data-urlencode "nf=1234" \
  --data-urlencode "serie=1" \
  --data-urlencode "chaveNFE=00000000000000000000000000000000000000000000" \
  --data-urlencode "data=15/06/2025"
```

Resposta 200 (formato da API real, com o pedido atualizado em `pedido` para conveniencia):

```json
{ "status": true, "quantidade": 1, "registros": [ true ], "pedido": { "pedido_id": "FRL-2025-100", "status": "Faturado", "...": "..." } }
```

Erros: 400 se `Status` ausente, status invalido ou transicao proibida; 404 se o pedido nao existir.

### 3.15 Rastreio

#### GET /pedidos/{pedidoID}/rastreio

Retorna os dados de rastreio do pedido. Se ainda nao houver rastreio, retorna lista vazia.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "pedido_id": "FRL-2025-100",
      "codigo_rastreio": "AA100833276BR",
      "transportadora": "Correios",
      "forma_envio": "PAC",
      "rastreio_url": "https://rastreamento.correios.com.br",
      "atualizado_em": "2025-06-15 12:00:00"
    }
  ]
}
```

#### PUT /pedidos/{pedidoID}/rastreio

Atualiza o rastreio sem mudar o status do pedido.

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `CodigoRastreio` (ou `Rastreio`) | string | Codigo de rastreio. |
| `Transportadora` | string | Transportadora. |
| `FormaEnvio` | string | Forma de envio. |
| `RastreioURL` | string | URL de rastreio. |

404 se o pedido nao existir.

Observacao: a forma de alimentar o rastreio automaticamente (ex.: integracao com Correios) ainda esta em definicao pela equipe Furlan. Por ora o rastreio e inserido manualmente por este endpoint ou junto da atualizacao de status.

### 3.16 Nota Fiscal (NF-e)

#### GET /pedidos/{pedidoID}/nfe

Retorna os dados da NF-e do pedido, com o XML em base64. Se nao houver NF, retorna lista vazia. 404 se o pedido nao existir.

```json
{
  "status": true,
  "quantidade": 1,
  "registros": [
    {
      "pedido_id": "FRL-2025-100",
      "nf_numero": "1234",
      "nf_serie": "1",
      "nf_chave": "0000...",
      "nf_emissao": "2025-06-15 13:00:00",
      "xml_base64": "PD94bWwgdmVyc2lvbj0i..."
    }
  ]
}
```

#### POST /pedidos/{pedidoID}/nfe

Associa um XML de NF-e ao pedido. O conteudo decodificado do base64 e validado (deve comecar com `<?xml`).

| Campo | Tipo | Obrigatorio | Descricao |
|-------|------|-------------|-----------|
| `XmlBase64` (ou `XmlNFE`) | string | nao | XML da NF-e em base64. |
| `Nf` | string | nao | Numero da NF. |
| `Serie` | string | nao | Serie. |
| `ChaveNFE` | string | nao | Chave da NF-e. |
| `Emissao` | datetime | nao | Data de emissao. |

Resposta 201 com os dados da NF. Erros: 400 se o `XmlBase64` nao for um XML valido; 404 se o pedido nao existir.

---

## 4. Dicionario de campos das entidades

### 4.1 Produto (saida)

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `sku` | string | Identificador unico. |
| `titulo` | string | Nome. |
| `marca` | string | Nome da marca. |
| `categoria` | string | Nome da categoria. |
| `descricao`, `descricao_curta` | string | Descricoes. |
| `fabricante`, `garantia`, `unidade_medida` | string | Dados comerciais. |
| `ncm`, `ean`, `cest`, `csosn` | string | Dados fiscais. |
| `origem` | int | 0 = nacional, 1 = importado etc. |
| `preco` | number | Preco de venda. |
| `preco_promocao` | number ou null | Preco promocional vigente. |
| `estoque` | int | Estoque atual. |
| `peso_kg`, `largura_cm`, `altura_cm`, `comprimento_cm` | number | Peso e dimensoes. |
| `tipo` | string | `simples`, `variacao` ou `kit`. |
| `sku_pai` | string ou null | SKU do pai, se for variacao filha. |
| `ativo` | boolean | Indica se o produto esta ativo. |
| `imagens` | array | `{ id, url, ordem }`. |
| `atributos` | array | `{ tipo, valor }`. |

### 4.2 Pedido completo (saida)

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `pedido_id` | string | Identificador do pedido. |
| `data_pedido` | datetime | Data da venda. |
| `ultima_atualizacao` | datetime | Ultima alteracao (usada no filtro de listagem). |
| `status` | string | Status atual. |
| `tipo_operacao` | string | `Venda`. |
| `moeda` | string | Moeda (`R$`). |
| `total_sem_frete`, `total_frete`, `total_desconto`, `total_cupom`, `total_acrescimo`, `total_pedido` | number | Totais. |
| `produtos` | array | Itens (ver 4.3). |
| `pagamentos` | array | Pagamentos (ver 4.4). |
| `comprador` | objeto | Dados do comprador (ver 4.5). |
| `entrega` | objeto | Dados de entrega (ver 4.6). |
| `faturamento` | array | Notas fiscais (ver 4.7). |
| `observacoes` | string | Observacoes. |
| `integracao_id`, `situacao_personalizada_id`, `situacao_personalizada_nome` | null | Campos de paridade com a API real (nao usados nesta fase). |

### 4.3 Item do pedido

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `sequencia` | int | Ordem do item. |
| `sku`, `sku_erp` | string | SKU do produto. |
| `ean` | string | Codigo de barras. |
| `descricao` | string | Descricao do item. |
| `qtde` | int | Quantidade (campo principal). |
| `quantidade` | int | Alias de `qtde`. |
| `valor_unitario`, `desconto`, `valor_total` | number | Valores. |

### 4.4 Pagamento

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `sequencia` | int | Ordem. |
| `data` | datetime | Data do pagamento. |
| `valor` | number | Valor. |
| `status` | string | Status do pagamento. |
| `bandeira`, `operadora`, `identificacao`, `codigo_transacao` | string | Dados do meio de pagamento. |
| `forma` | string | Forma de pagamento. |
| `parcelas` | int | Numero de parcelas. |

### 4.5 Comprador

`apelido`, `nome`, `documento`, `rg_ie`, `endereco`, `numero`, `bairro`, `complemento`, `cidade`, `uf`, `pais`, `cep`, `email`, `fone`, `celular`.

### 4.6 Entrega

`nome`, `endereco`, `numero`, `bairro`, `complemento`, `cidade`, `uf`, `cep`, `email`, `fone`, `forma_envio`, `transportadora`, `codigo_rastreio`, `rastreio_url`, `programa_envio`, `limite_entrega`, `limite_expedicao`.

### 4.7 Faturamento (item)

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `nf` | string | Numero da NF. |
| `chave` | string | Chave da NF-e. |
| `serie` | string | Serie. |
| `emissao` | datetime | Data de emissao. |
| `url_xml` | string ou null | Caminho para recuperar o XML (`/pedidos/{id}/nfe`). |
| `url_pdf` | string ou null | Reservado (nao usado nesta fase). |

---

## 5. Fluxo de homologacao recomendado

Sequencia sugerida para o Shopping de Precos validar a integracao de ponta a ponta:

1. `POST /auth/token` para confirmar as credenciais. Em seguida, usar Basic + `X-Client` em todas as chamadas.
2. `GET /categorias` para ler a arvore de categorias.
3. `GET /produtos` para listar os produtos (com imagens, atributos, estoque e preco). Conferir um por `GET /produtos/{sku}`.
4. `GET /estoque` e `GET /precos` para validar os formatos de estoque e preco.
5. Simular uma venda: `POST /pedidos` com um pedido completo.
6. `GET /pedidos` (com filtro de data dos ultimos 3 dias) para localizar o pedido.
7. `GET /pedidos/{pedidoID}` para conferir todos os dados do pedido.
8. Avancar o status: `Aprovado` -> `Faturado` (com dados de NF) -> `Enviado` (com rastreio) -> `Entregue`.
9. `GET /pedidos/{pedidoID}/rastreio` e `GET /pedidos/{pedidoID}/nfe` para validar rastreio e nota.
10. Conferir que transicoes invalidas sao bloqueadas (ex.: `Entregue` -> `Aprovado` retorna 400).

---

## 6. Notas de homologacao e observacoes

- Valores monetarios sao sempre numericos com 2 casas (ex.: `89.9`), alinhados a API do Shopping de Precos. Internamente sao arredondados para evitar imprecisao de ponto flutuante.
- Status sao aceitos em qualquer caixa na entrada e devolvidos na forma canonica (`Aguardando Pagamento`, `Aprovado`, `Faturado`, `Enviado`, `Entregue`, `Cancelado`, `Devolvido`).
- A autenticacao aceita `X-Client` (padrao do Shopping de Precos) e `X-API-Key` (compatibilidade).
- As rotas de pedido possuem aliases para casar tanto com o estilo do plano quanto com o estilo real (`/pedidos` e `/pedidos/lista`; `PUT/POST .../status` e `POST .../integracao/{id}`).
- A listagem de pedidos filtra por data de ultima atualizacao, com intervalo maximo de 3 dias.
- Produtos com SKU inexistente em um pedido nao bloqueiam a criacao do pedido, pois a venda pode vir de um marketplace externo.
- Os produtos atualmente carregados sao exemplos realistas de autopecas. Os produtos reais da Furlan serao carregados na homologacao, sem alterar os contratos dos endpoints.
- Campos como `integracao_id`, `situacao_personalizada_*`, `programa_envio`, `url_pdf` existem para paridade de formato com a API real e retornam `null` nesta fase.
- Ponto em aberto pela equipe Furlan: a forma de alimentar o rastreio automaticamente. Hoje e manual via endpoint.

---

## 7. Historico de versoes

| Versao | Data | Mudancas |
|--------|------|----------|
| 1.0.0 | 2025-06 | Versao inicial para homologacao. Catalogo completo, estoque, precos, pedidos, status, rastreio e NF-e. Formato alinhado a API real do Shopping de Precos. |

---

Documento gerado para a integracao Furlan x Shopping de Precos. Em caso de duvida sobre qualquer campo ou comportamento, a equipe Furlan pode esclarecer e, se necessario, ajustar a API antes do fechamento da homologacao.
