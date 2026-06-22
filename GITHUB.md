# Subir o codigo para o GitHub (opcional)

O deploy atual NAO depende do GitHub (foi feito por upload de zip no EasyPanel).
Ter o codigo no GitHub serve para: backup/versionamento e habilitar auto-deploy.

## 1. Criar o repositorio (no site do GitHub)

- Acesse github.com > New repository.
- Nome: furlan-api (sugestao).
- Visibilidade: Private (recomendado; o .env nao vai junto, mas private e mais seguro).
- NAO marque "Add a README" / .gitignore / license (deixe vazio, para o push ficar limpo).
- Create repository. Copie a URL (ex.: https://github.com/SEU_USUARIO/furlan-api.git).

## IMPORTANTE (Windows): erro "Filename too long"

A pasta do Cowork e muito profunda e o Windows limita caminhos a 260 caracteres,
o que faz o "git init" falhar com "Filename too long". A solucao e copiar o
projeto para um caminho curto e rodar o Git de la:

```powershell
# estando dentro da pasta furlan-api atual:
robocopy . C:\furlan-api /E /XD node_modules .git
cd C:\furlan-api
```

Depois siga o passo 2 normalmente. Use C:\furlan-api como a pasta do projeto.

---

## 2. Enviar o codigo (no seu computador)

Abra um terminal NA PASTA do projeto (furlan-api) e rode:

```bash
git init
git add .
git commit -m "API Furlan - versao de homologacao"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/furlan-api.git
git push -u origin main
```

Pre-requisitos: ter o Git instalado e estar logado no GitHub (na primeira vez ele pede login/token).

O .gitignore ja impede de subir: node_modules, .env e arquivos .db. As credenciais NUNCA vao para o repositorio.

## 3. (Opcional) Auto-deploy no EasyPanel

Depois que o codigo estiver no GitHub:

- No EasyPanel, servico "api" > Fonte > aba Github.
- Conecte sua conta GitHub e selecione o repositorio furlan-api, branch main.
- Salve e, na pagina do servico, ative o Auto Deploy.
- A partir dai, todo "git push" para main dispara um novo deploy automaticamente.
  O volume /data preserva os dados entre deploys.

## Observacao sobre Vercel / GitHub Pages

- A API (Node + SQLite em volume) NAO roda em Vercel nem GitHub Pages, porque
  precisa de um servidor com disco persistente. O EasyPanel e o lugar correto e
  ja esta funcionando. Nao migre a API para Vercel/GitHub.
- Apenas a pagina de documentacao (API_REFERENCE.html) e estatica e poderia ser
  publicada no GitHub Pages ou Vercel, se quiser um link publico para a doc.
