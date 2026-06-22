# Relatório de Blindagem — API Furlan

Documento do que foi reforçado para deixar a API pronta para homologação pelo Shopping de Preços.

## Resultado dos testes

- **98 testes, 13 suítes, 100% verdes** (Jest + Supertest), incluindo fluxo de integração ponta a ponta e bateria adversarial.
- Servidor validado subindo de verdade (boot real + curl nos endpoints públicos e protegidos).

## Divergências corrigidas vs. API real (cruzado com apidoc.shoppingdeprecos.com.br)

| Item | Antes (plano) | Agora (alinhado ao real) |
|------|---------------|--------------------------|
| Valor monetário | string `"89.90"` | número `89.9` (2 casas, sem drift) |
| Quantidade no item do pedido | `quantidade` | `qtde` (+ `quantidade` como alias) |
| Faturamento | `nf_numero/nf_serie/nf_chave/nf_emissao` | `nf/chave/serie/emissao/url_xml/url_pdf` |
| Status | só Title Case | qualquer caixa (`FATURADO`, `Faturado`, `faturado`) |
| Corpo das escritas | só JSON PascalCase | JSON **e** form-urlencoded, PascalCase **e** minúsculo |
| Header de auth | `X-API-Key` | aceita `X-Client` **e** `X-API-Key` |
| Listagem de pedidos | filtro por `data_pedido` | filtro por `ultima_atualizacao` (como o real) |
| Rotas | `/pedidos`, `PUT .../status` | + alias `/pedidos/lista`, `POST .../status`, `POST .../integracao/:iid` |
| `preco_promocao` sem promoção | `null` | `0` (como o real) |

## Hardening de segurança/robustez (Etapa 18 — código)

- **helmet** (headers de segurança) e **cors** aplicados.
- **JSON malformado → 400** (antes caía em 500). Payload > 5 MB → 413.
- **Rate limit** por IP configurável; pula `/health`, `/`, `/docs`.
- **SQL injection** neutralizado (100% prepared statements; teste com `'; DROP TABLE` confirma tabela intacta).
- **Unicode/acentos** preservados.
- **Precisão monetária**: arredondamento a 2 casas em escrita e agregação (testado com `0.1 × 3`).
- **Validação de tipos** em estoque (inteiro ≥ 0) e preço (numérico ≥ 0), individual e em lote.
- **Sem vazamento** de senha, hash ou token em nenhuma resposta (teste verifica o JSON).
- **Idempotência** de pedidos por `PedidoId`.
- **errorHandler** nunca expõe stack trace ao cliente.

## O que ainda depende de você (Etapa 18 — infraestrutura)

Não dá para eu executar sozinho; preciso de uma máquina/conta sua. Posso deixar tudo pronto (config Nginx, PM2, `.env` de produção, passo a passo) quando quiser:

1. Subir em servidor com URL pública (VPS, Railway, Render).
2. HTTPS (Nginx + Let's Encrypt) — o Shopping de Preços provavelmente exige.
3. PM2 para manter o processo vivo.
4. `.env` de produção com senha/token fortes e diferentes do dev.
5. Backup periódico do arquivo `.db`.

## Ponto que vale confirmar com eles depois

Os schemas de **envio de produto** (campos exatos do modelo) ficaram baseados no plano; o apidoc real expõe esses modelos em páginas separadas. Se quiser blindagem 100% também no cadastro de produto, dá para cruzar esses schemas específicos numa próxima rodada.
