# API Furlan - Leia-me primeiro (entrega)

Documento de entrega da integracao entre o e-commerce da Furlan e o hub Shopping de Precos. A API ja esta publicada e funcionando.

## Status

A API esta ONLINE em producao (homologacao), com HTTPS.

- URL base: https://furlan-api.hgpxgl.easypanel.host
- Health check (publico): https://furlan-api.hgpxgl.easypanel.host/health
- Lista de endpoints (publico): https://furlan-api.hgpxgl.easypanel.host/

## Credenciais de acesso

Toda requisicao (exceto as rotas publicas) exige Basic Auth + um token de header.

- Usuario: furlan_prod
- Senha: LE1YNxZwJyQPOCCh-zmzeHc0
- Token (header X-Client ou X-API-Key): 235b028e156ea70e5a7d85bd983031446497c2e9b8454d096416268537e3a648

Recomendacao de seguranca: envie estas credenciais ao Shopping de Precos por um canal seguro (gerenciador de senhas ou mensagem que expira), separado deste documento. Se quiser, da para rotacionar a senha/token a qualquer momento na configuracao do servico.

## Como testar rapidamente

Health (nao precisa de credencial):

```bash
curl https://furlan-api.hgpxgl.easypanel.host/health
```

Endpoint protegido (lista de produtos):

```bash
curl -u furlan_prod:LE1YNxZwJyQPOCCh-zmzeHc0 \
     -H "X-Client: 235b028e156ea70e5a7d85bd983031446497c2e9b8454d096416268537e3a648" \
     https://furlan-api.hgpxgl.easypanel.host/produtos
```

## Documentos para o Shopping de Precos

- API_REFERENCE.html - documentacao completa navegavel (abra no navegador). Recomendado.
- API_REFERENCE.pdf - mesma documentacao em PDF, para anexar.
- API_REFERENCE.md - versao em markdown (para devs).

A documentacao cobre autenticacao, convencoes, todos os endpoints com exemplos de request/response, a maquina de estados de pedidos, o dicionario de campos e um fluxo de homologacao passo a passo.

## Observacoes importantes

- Catalogo atual: estao carregados os produtos de exemplo (autopecas) do seed. Os produtos reais da Furlan serao carregados depois, via POST /produtos ou pelo importador de planilha (ver IMPORTACAO.md). O importador e opcional; a API funciona sem ele.
- Dominio: a URL usa o dominio automatico do EasyPanel (com SSL). Um dominio proprio (ex.: api.furlan.com.br) pode ser adicionado quando quiserem, sem alterar os contratos da API.
- Persistencia: o banco fica em um volume persistente (/data), entao os dados sobrevivem a reinicios e novos deploys.

## Operacao (lado Furlan)

- Hospedagem: EasyPanel na VPS, projeto "furlan", servico "api".
- Atualizar o codigo: subir uma nova versao do zip em Fonte > Upload (ou conectar um repositorio GitHub) e clicar em Implantar.
- Backup do banco: copiar periodicamente o arquivo .db do volume (ver DEPLOY_EASYPANEL.md, passo 10).
- Documentos de apoio no projeto: API_REFERENCE.*, DEPLOY_EASYPANEL.md, IMPORTACAO.md, RELATORIO_BLINDAGEM.md.

## Qualidade

A API passou por 98 testes automatizados (13 suites, 100% verdes), incluindo um fluxo de integracao ponta a ponta e uma bateria de testes adversariais. O formato de request/response foi alinhado a API real do Shopping de Precos.
