# Importacao de produtos por planilha (opcional)

Este recurso e uma CONVENIENCIA. A API funciona perfeitamente sem ele. Existem duas formas de cadastrar produtos:

1. Direto pela API (sempre disponivel): qualquer cliente chama `POST /produtos`. A ATS, o Shopping de Precos ou qualquer integrador podem usar este caminho sem depender de script nenhum. Veja exemplos em `API_REFERENCE`.
2. Pelo importador de planilha (este documento): um script que le uma planilha e faz o carregamento em lote. Util para subir muitos produtos de uma vez a partir do template oficial.

Se a ATS quiser usar o importador, pode. Se nao quiser, ou se preferir mandar os dados direto para a API, tudo continua funcionando.

---

## O que o importador faz

Le uma planilha (`.xlsx` ou `.csv`), reconhece as colunas pelo nome, monta os produtos e envia em lotes para `POST /produtos` (que faz upsert por SKU). Marcas e categorias informadas por nome sao criadas automaticamente.

Reconhece tanto o template oficial (`Relatorio.xlsx`) quanto relatorios do ERP (colunas como `CODIGO`, `DENOMINACAO`, `PRECO VAREJO`, `SALDO`), atraves de uma tabela de sinonimos de cabecalho.

---

## Pre-requisitos

- Node.js 18 ou superior (o projeto ja usa).
- Para arquivos `.xlsx`: o pacote `xlsx` (ja esta em devDependencies). Basta rodar `npm install` na pasta do projeto.
- Para arquivos `.csv`: nenhuma dependencia extra.

---

## Uso

```bash
node scripts/importar-planilha.js <arquivo> [opcoes]
# ou
npm run import -- <arquivo> [opcoes]
```

Opcoes:

| Opcao | Padrao | Descricao |
|-------|--------|-----------|
| `--url=` | `http://localhost:3000` | URL base da API. |
| `--user=` | `API_USERNAME` do .env | Usuario. |
| `--pass=` | `API_PASSWORD` do .env | Senha. |
| `--token=` | `API_KEY` do .env | Token (enviado em `X-Client`). |
| `--batch=` | `500` | Quantidade de produtos por requisicao. |
| `--sheet=` | `Produtos` (ou a 1a aba) | Aba de produtos no xlsx. |
| `--dry-run` | - | Apenas valida e mostra o que seria enviado, sem enviar. |

Exemplos:

```bash
# Conferir o que seria enviado, sem enviar:
node scripts/importar-planilha.js Relatorio.xlsx --dry-run

# Importar para a API em producao:
node scripts/importar-planilha.js Relatorio.xlsx \
  --url=https://api.seudominio.com.br \
  --user=furlan_prod --pass=SUA_SENHA --token=SEU_TOKEN

# Importar um CSV (sem precisar do pacote xlsx):
node scripts/importar-planilha.js produtos.csv --url=https://api.seudominio.com.br \
  --user=furlan_prod --pass=SUA_SENHA --token=SEU_TOKEN
```

---

## Colunas reconhecidas

O importador reconhece estes nomes de coluna (sem diferenciar maiusculas/minusculas nem acentos). A esquerda, o campo da API; a direita, os nomes aceitos:

| Campo na API | Nomes aceitos na planilha |
|--------------|---------------------------|
| SKU | SKU, Codigo, Cod |
| Titulo | Titulo, Denominacao, Nome |
| Descricao | Descricao, Especificacao |
| Marca | Marca |
| EAN | EAN, GTIN, Codigo de Barras |
| Estoque | Estoque, Saldo, Quantidade |
| Categoria | Categoria |
| PrecoCusto | Preco de Custo, Custo |
| Preco | Preco de Venda, Preco Varejo, Preco, Valor |
| PesoKg | Peso (kg), Peso |
| AlturaCm / LarguraCm / ComprimentoCm | Altura (cm) / Largura (cm) / Comprimento (cm) |
| Origem | Origem, Origem Mercadoria |
| CSOSN / NCM / CEST | CSOSN / NCM / CEST |
| UnidadeMedida | Unidade, Unidade de Medida |
| Garantia | Dias Garantia, Garantia |
| Imagens | Imagens, Fotos, "Imagens (separado por ;)" |

Colunas do template oficial que a API ainda nao guarda em coluna propria sao enviadas como ATRIBUTOS do produto (para nao perder a informacao): `Cod Fabr.`, `Codigo Empresa Faturamento`, `Fabricacao Propria`, `Bloquear Estoque`, `Endereco Estoque`.

Linhas sem SKU ou sem Titulo sao ignoradas e listadas no relatorio final.

---

## Observacoes

- Numeros aceitam virgula ou ponto como separador decimal (ex.: `39,90` ou `39.90`).
- Multiplas imagens em uma celula devem ser separadas por ponto e virgula (`;`). Em arquivos `.csv` que usam `;` como separador de coluna, coloque o campo de imagens entre aspas (ex.: `"url1;url2"`) ou use um CSV separado por virgula.
- O envio e idempotente: rodar o importador duas vezes nao duplica produtos (atualiza os existentes pelo SKU).
- O importador NAO e obrigatorio para a integracao. Ele apenas automatiza chamadas que poderiam ser feitas manualmente em `POST /produtos`.
