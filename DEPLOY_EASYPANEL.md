# Guia de Deploy - API Furlan no EasyPanel (VPS Hostinger)

Passo a passo para colocar a API no ar, com HTTPS, pronta para entregar ao Shopping de Precos. Uso de disco e baixo: imagem Node enxuta + um arquivo SQLite que vive num volume persistente.

## Visao geral do que vamos fazer

1. Subir o codigo num repositorio (GitHub) ou enviar direto.
2. Criar um servico do tipo App no EasyPanel a partir do Dockerfile.
3. Configurar variaveis de ambiente de producao.
4. Criar um volume persistente para o banco (`/data`).
5. Apontar um dominio e ligar HTTPS (Let's Encrypt automatico).
6. Fazer o deploy, validar o `/health` e o fluxo.
7. Entregar ao Shopping de Precos: URL + credenciais + documentacao.

---

## Pre-requisitos

- VPS Hostinger com EasyPanel instalado e funcionando (voce ja tem).
- Um dominio ou subdominio apontando para o IP da VPS. Recomendado um subdominio dedicado, por exemplo `api.seudominio.com.br`, com um registro DNS tipo A apontando para o IP da VPS.
- O codigo desta pasta (`furlan-api`) num repositorio GitHub (recomendado) ou pronto para envio.

---

## Passo 1 - Gerar as credenciais de producao

No seu computador (ou no console da VPS), gere uma senha e um token fortes:

```bash
# Senha forte (24 bytes em base64):
node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"

# Token X-Client (32 bytes em hex):
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Guarde os dois valores. Eles vao no campo Environment (Passo 4) e serao entregues ao Shopping de Precos.

---

## Passo 2 - Subir o codigo para o GitHub (recomendado)

```bash
cd furlan-api
git init
git add .
git commit -m "API Furlan - versao de homologacao"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/furlan-api.git
git push -u origin main
```

O `.gitignore` ja impede de subir `node_modules`, `.env` e arquivos `.db`.

Alternativa sem GitHub: o EasyPanel tambem aceita "Custom git provider" ou enviar uma imagem Docker. O caminho com GitHub e o mais simples e habilita auto deploy.

---

## Passo 3 - Criar o projeto e o servico no EasyPanel

1. Acesse o painel do EasyPanel na sua VPS.
2. Crie um Project (por exemplo, `furlan`).
3. Dentro do projeto, crie um Service do tipo App (por exemplo, `api`).
4. Em Source, escolha GitHub e selecione o repositorio `furlan-api`, branch `main`.

Como o repositorio contem um `Dockerfile`, o EasyPanel vai construir a imagem a partir dele automaticamente (nao precisa configurar buildpack).

---

## Passo 4 - Variaveis de ambiente

Na aba Environment do servico, cole o conteudo abaixo (baseado em `.env.production.example`), trocando a senha e o token pelos valores gerados no Passo 1:

```
PORT=3000
NODE_ENV=production
DB_PATH=/data/furlan.db
API_USERNAME=furlan_prod
API_PASSWORD=SUA_SENHA_FORTE
API_KEY=SEU_TOKEN_LONGO
RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX=300
```

Observacao: o `DB_PATH=/data/furlan.db` precisa bater com o volume do Passo 5.

---

## Passo 5 - Volume persistente para o banco (importante)

Sem isso, o banco SQLite seria apagado a cada redeploy. Na aba Mounts do servico:

1. Adicione um Mount do tipo Volume.
2. Name: `furlan-data`.
3. Mount Path: `/data`.

Pronto. O arquivo `furlan.db` passa a viver em `/data` e sobrevive a reinicios e novos deploys. (No host, o EasyPanel guarda em `/etc/easypanel/projects/furlan/api/volumes/furlan-data`.)

---

## Passo 6 - Dominio e HTTPS

Na aba Domains do servico:

1. Adicione o dominio, por exemplo `api.seudominio.com.br`.
2. Defina o Proxy Port como `3000` (a porta em que a API escuta).
3. Ative o HTTPS. O EasyPanel emite o certificado Let's Encrypt automaticamente em alguns segundos.

Para o certificado funcionar, o DNS do dominio precisa estar apontando para o IP da VPS antes desta etapa.

---

## Passo 7 - Deploy

1. Clique em Deploy.
2. Acompanhe a aba Logs. Voce deve ver, em ordem:
   - `[entrypoint] aplicando schema...`
   - `[entrypoint] aplicando seeds (idempotentes)...`
   - `API Furlan rodando na porta 3000 (ambiente: production)`
3. Teste o health check (publico):

```bash
curl https://api.seudominio.com.br/health
# Esperado: { "status": true, "versao": "1.0.0", "ambiente": "production", ... }
```

4. Teste um endpoint protegido (use as credenciais de producao):

```bash
curl -u furlan_prod:SUA_SENHA_FORTE \
     -H "X-Client: SEU_TOKEN_LONGO" \
     https://api.seudominio.com.br/produtos
```

---

## Passo 8 - Console (opcional)

Se precisar rodar algo manualmente (re-seed, inspecao), use a aba Console do servico:

```bash
node src/database/seeds/index.js   # re-popular (idempotente)
ls -la /data                       # conferir o arquivo do banco
```

---

## Passo 9 - Trocar os produtos de exemplo pelos reais

Os seeds trazem autopecas de exemplo apenas para a API nao ficar vazia. Quando a Furlan/ATS enviar os produtos reais, ha duas formas:

- Via API: enviar cada produto por `POST /produtos` (aceita JSON ou o formato `produtos` em form-urlencoded). Veja a documentacao (`API_REFERENCE`).
- Via seed: substituir o conteudo de `src/database/seeds/produtos.js` pelos dados reais e rodar `node src/database/seeds/produtos.js` no Console (ou um novo deploy).

---

## Passo 10 - Backup do banco

Como e um unico arquivo, o backup e simples. No host da VPS (via SSH), agende um cron diario:

```bash
# Exemplo: copia diaria as 3h para /root/backups
0 3 * * * cp /etc/easypanel/projects/furlan/api/volumes/furlan-data/furlan.db /root/backups/furlan-$(date +\%F).db
```

---

## O que entregar ao Shopping de Precos

1. URL base: `https://api.seudominio.com.br`
2. Credenciais: `username`, `password` e o token (que eles enviam em `X-Client` ou `X-API-Key`).
3. A documentacao: `API_REFERENCE.html` (navegavel), `API_REFERENCE.pdf` (para anexar) e/ou `API_REFERENCE.md`.

Sugestao: envie as credenciais por um canal seguro (gerenciador de senhas ou mensagem que expira), nunca no mesmo e-mail da documentacao.

---

## Atualizacoes futuras (auto deploy)

Depois que estiver tudo funcionando, ative o Auto Deploy na aba do servico. A partir dai, todo `git push` para a branch `main` dispara um novo deploy automaticamente. O volume `/data` preserva os dados entre deploys.

---

## Solucao de problemas

- Build falha no better-sqlite3: o Dockerfile ja instala as ferramentas de compilacao no stage de build. Se ocorrer, confira os logs de build no EasyPanel.
- `/health` responde mas endpoints protegidos dao 401: confira se `API_USERNAME`, `API_PASSWORD` e `API_KEY` no Environment batem com o que voce esta enviando, e refaca o deploy (o seed de auth sincroniza o usuario com essas variaveis a cada boot).
- Dados sumiram apos deploy: o volume do Passo 5 nao foi configurado ou o `DB_PATH` nao aponta para `/data`.
- Certificado nao emitido: confirme o registro DNS A do dominio apontando para o IP da VPS e tente novamente.
