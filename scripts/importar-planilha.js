#!/usr/bin/env node
'use strict';

/**
 * Importador de produtos a partir de planilha (OPCIONAL).
 *
 * Este script e apenas uma conveniencia. A API funciona perfeitamente sem ele:
 * qualquer cliente pode cadastrar produtos chamando POST /produtos diretamente
 * (ver API_REFERENCE). Use este script se quiser carregar muitos produtos de
 * uma planilha de uma vez.
 *
 * Formatos aceitos:
 *   - .xlsx  (template oficial "Relatorio.xlsx" com abas Produtos/Variacoes/Atributos)
 *            Requer o pacote "xlsx": rode  npm install  (inclui devDependencies).
 *   - .csv   (uma planilha de produtos; nao requer dependencia extra)
 *
 * As colunas sao reconhecidas por nome, com aliases. Funciona tanto com o
 * template oficial quanto com o relatorio do ERP (ex.: CODIGO/DENOMINACAO...).
 *
 * Uso:
 *   node scripts/importar-planilha.js <arquivo> [opcoes]
 *
 * Opcoes:
 *   --url=http://localhost:3000     URL base da API (padrao: API_BASE_URL ou localhost:3000)
 *   --user=usuario                  usuario (padrao: API_USERNAME do .env)
 *   --pass=senha                    senha   (padrao: API_PASSWORD do .env)
 *   --token=token                   X-Client (padrao: API_KEY do .env)
 *   --batch=500                     produtos por requisicao (padrao 500)
 *   --sheet=Produtos                aba de produtos no xlsx (padrao: Produtos, ou a 1a)
 *   --dry-run                       apenas valida e mostra o que seria enviado, sem POST
 *
 * Exemplos:
 *   node scripts/importar-planilha.js Relatorio.xlsx --url=https://api.seudominio.com.br
 *   node scripts/importar-planilha.js produtos.csv --dry-run
 */

const fs = require('fs');
const path = require('path');

// Carrega .env do projeto, se existir (para pegar credenciais padrao).
try { require('dotenv').config(); } catch (e) { /* dotenv opcional */ }

// ---------- Parsing de argumentos ----------
const args = process.argv.slice(2);
const arquivo = args.find((a) => !a.startsWith('--'));
const opt = {};
args.filter((a) => a.startsWith('--')).forEach((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  opt[k] = v === undefined ? true : v;
});

if (!arquivo) {
  console.error('Uso: node scripts/importar-planilha.js <arquivo.xlsx|.csv> [--url= --user= --pass= --token= --batch= --dry-run]');
  process.exit(1);
}
if (!fs.existsSync(arquivo)) {
  console.error(`Arquivo nao encontrado: ${arquivo}`);
  process.exit(1);
}

const BASE = (opt.url || process.env.API_BASE_URL || 'http://localhost:3000').replace(/\/$/, '');
const USER = opt.user || process.env.API_USERNAME;
const PASS = opt.pass || process.env.API_PASSWORD;
const TOKEN = opt.token || process.env.API_KEY;
const BATCH = parseInt(opt.batch, 10) || 500;
const DRY = !!opt['dry-run'];

if (!DRY && (!USER || !PASS || !TOKEN)) {
  console.error('Credenciais ausentes. Informe --user --pass --token ou defina API_USERNAME/API_PASSWORD/API_KEY no .env.');
  process.exit(1);
}

// ---------- Normalizacao de cabecalhos ----------
function norm(s) {
  return String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '') // remove acentos
    .toLowerCase().trim().replace(/\s+/g, ' ');
}

// Mapa: cabecalho normalizado -> campo canonico do POST /produtos
const ALIASES = {
  sku: ['sku', 'codigo', 'cod', 'codigo produto'],
  Titulo: ['titulo', 'denominacao', 'nome', 'descricao curta'],
  Descricao: ['descricao', 'especificacao', 'descricao completa'],
  Marca: ['marca'],
  EAN: ['ean', 'gtin', 'codigo de barras'],
  Estoque: ['estoque', 'saldo', 'qtd', 'quantidade', 'qtd estoque'],
  Categoria: ['categoria'],
  PrecoCusto: ['preco de custo', 'custo'],
  Preco: ['preco de venda', 'preco varejo', 'preco', 'valor', 'preco venda'],
  PesoKg: ['peso (kg)', 'peso', 'peso kg'],
  AlturaCm: ['altura (cm)', 'altura'],
  LarguraCm: ['largura (cm)', 'largura'],
  ComprimentoCm: ['comprimento (cm)', 'comprimento'],
  Origem: ['origem', 'origem mercadoria'],
  CSOSN: ['csosn'],
  NCM: ['ncm'],
  CEST: ['cest'],
  Imagens: ['imagens', 'imagem', 'fotos', 'imagens (separado por ;)'],
  UnidadeMedida: ['unidade', 'unidade de medida', 'un'],
  Garantia: ['dias garantia', 'garantia'],
  // Campos do template oficial que viram atributos (a API nao tem coluna propria):
  _CodFabricante: ['cod fabr.', 'cod fabr', 'codigo fabricante', 'codigo do fabricante'],
  _CodEmpresaFat: ['codigo empresa faturamento'],
  _FabricacaoPropria: ['fabricacao propria'],
  _BloquearEstoque: ['bloquear estoque'],
  _EnderecoEstoque: ['endereco estoque'],
};

function construirMapaColunas(headers) {
  const mapa = {}; // indice da coluna -> campo canonico
  headers.forEach((h, i) => {
    const n = norm(h);
    for (const [campo, lista] of Object.entries(ALIASES)) {
      if (lista.includes(n)) { mapa[i] = campo; break; }
    }
  });
  return mapa;
}

function vazio(v) {
  return v === null || v === undefined || String(v).trim() === '';
}
function numero(v) {
  if (vazio(v)) return undefined;
  const f = Number(String(v).replace(',', '.'));
  return Number.isNaN(f) ? undefined : f;
}

function montarProduto(linhaObj) {
  // linhaObj: { campoCanonico: valor }
  const p = {};
  const atributos = [];
  for (const [campo, val] of Object.entries(linhaObj)) {
    if (vazio(val)) continue;
    if (campo === 'sku') continue; // SKU e setado separadamente no main
    if (campo.startsWith('_')) {
      const nomeAttr = {
        _CodFabricante: 'Codigo Fabricante',
        _CodEmpresaFat: 'Codigo Empresa Faturamento',
        _FabricacaoPropria: 'Fabricacao Propria',
        _BloquearEstoque: 'Bloquear Estoque',
        _EnderecoEstoque: 'Endereco Estoque',
      }[campo] || campo.replace(/^_/, '');
      atributos.push({ Tipo: nomeAttr, Valor: String(val).trim() });
      continue;
    }
    if (['Estoque'].includes(campo)) { const n = numero(val); if (n !== undefined) p[campo] = Math.trunc(n); continue; }
    if (['Preco', 'PrecoCusto', 'PesoKg', 'AlturaCm', 'LarguraCm', 'ComprimentoCm', 'Origem'].includes(campo)) {
      const n = numero(val); if (n !== undefined) p[campo] = n; continue;
    }
    if (campo === 'Imagens') {
      p.Imagens = String(val).split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
      continue;
    }
    p[campo] = String(val).trim();
  }
  if (atributos.length) p.Atributos = atributos;
  return p;
}

// ---------- Leitura do arquivo ----------
function lerCsv(file) {
  const txt = fs.readFileSync(file, 'utf8');
  const linhas = txt.split(/\r?\n/).filter((l) => l.length);
  const sep = (linhas[0].match(/;/g) || []).length > (linhas[0].match(/,/g) || []).length ? ';' : ',';
  const parseLinha = (l) => {
    const out = []; let cur = ''; let dentro = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (c === '"') { if (dentro && l[i + 1] === '"') { cur += '"'; i++; } else dentro = !dentro; }
      else if (c === sep && !dentro) { out.push(cur); cur = ''; }
      else cur += c;
    }
    out.push(cur); return out;
  };
  const headers = parseLinha(linhas[0]);
  const rows = linhas.slice(1).map(parseLinha);
  return { headers, rows };
}

function lerXlsxAba(file, sheetName) {
  let XLSX;
  try { XLSX = require('xlsx'); }
  catch (e) {
    console.error('Para ler .xlsx e necessario o pacote "xlsx". Rode: npm install   (ou use um arquivo .csv).');
    process.exit(1);
  }
  const wb = XLSX.readFile(file);
  const nome = sheetName && wb.Sheets[sheetName] ? sheetName : wb.SheetNames[0];
  const ws = wb.Sheets[nome];
  const matriz = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null });
  const headers = (matriz[0] || []).map((h) => h);
  const rows = matriz.slice(1).filter((r) => r.some((c) => !vazio(c)));
  return { headers, rows, abas: wb.SheetNames, wb, XLSX };
}

// ---------- HTTP ----------
async function postLote(produtos) {
  const auth = Buffer.from(`${USER}:${PASS}`).toString('base64');
  const resp = await fetch(`${BASE}/produtos`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${auth}`,
      'X-Client': TOKEN,
    },
    body: JSON.stringify({ produtos }),
  });
  const txt = await resp.text();
  let body; try { body = JSON.parse(txt); } catch (e) { body = txt; }
  return { ok: resp.ok, status: resp.status, body };
}

// ---------- Main ----------
(async () => {
  const ext = path.extname(arquivo).toLowerCase();
  let headers, rows;

  if (ext === '.csv') {
    ({ headers, rows } = lerCsv(arquivo));
  } else if (ext === '.xlsx' || ext === '.xls') {
    ({ headers, rows } = lerXlsxAba(arquivo, opt.sheet || 'Produtos'));
  } else {
    console.error('Extensao nao suportada. Use .xlsx ou .csv');
    process.exit(1);
  }

  const mapa = construirMapaColunas(headers);
  const reconhecidas = Object.values(mapa);
  if (!reconhecidas.includes('sku')) {
    console.error('Nao encontrei uma coluna de SKU/Codigo na planilha. Cabecalhos lidos:', headers);
    process.exit(1);
  }
  if (!reconhecidas.includes('Titulo')) {
    console.error('Aviso: nao encontrei coluna de Titulo/Denominacao. O cadastro exige Titulo.');
  }

  console.log(`Arquivo: ${arquivo}`);
  console.log(`Colunas reconhecidas: ${reconhecidas.join(', ')}`);
  console.log(`Linhas de dados: ${rows.length}`);

  const produtos = [];
  const ignoradas = [];
  rows.forEach((r, idx) => {
    const linhaObj = {};
    Object.entries(mapa).forEach(([ci, campo]) => { linhaObj[campo] = r[ci]; });
    // SKU pode estar como 'sku' (canonico em minusculo)
    const sku = linhaObj.sku;
    const prod = montarProduto(linhaObj);
    if (sku && !vazio(sku)) prod.SKU = String(sku).trim();
    if (vazio(prod.SKU) || vazio(prod.Titulo)) {
      ignoradas.push({ linha: idx + 2, motivo: 'SKU ou Titulo ausente' });
      return;
    }
    produtos.push(prod);
  });

  console.log(`Produtos validos: ${produtos.length} | ignorados: ${ignoradas.length}`);
  if (ignoradas.length) console.log('  (primeiros ignorados):', ignoradas.slice(0, 5));

  if (DRY) {
    console.log('\n[dry-run] Exemplo do 1o produto que seria enviado:');
    console.log(JSON.stringify(produtos[0], null, 2));
    console.log('\n[dry-run] Nada foi enviado.');
    return;
  }

  if (!produtos.length) { console.log('Nada a enviar.'); return; }

  let enviados = 0, erros = 0;
  for (let i = 0; i < produtos.length; i += BATCH) {
    const lote = produtos.slice(i, i + BATCH);
    try {
      const r = await postLote(lote);
      if (r.ok) {
        enviados += lote.length;
        console.log(`Lote ${Math.floor(i / BATCH) + 1}: ${lote.length} produtos -> HTTP ${r.status} OK (total ${enviados}/${produtos.length})`);
      } else {
        erros += lote.length;
        console.error(`Lote ${Math.floor(i / BATCH) + 1}: HTTP ${r.status} ERRO ->`, typeof r.body === 'object' ? r.body.mensagem || r.body : r.body);
      }
    } catch (e) {
      erros += lote.length;
      console.error(`Lote ${Math.floor(i / BATCH) + 1}: falha de conexao ->`, e.message);
    }
  }

  console.log(`\nConcluido. Enviados: ${enviados} | com erro: ${erros}`);
  process.exit(erros ? 2 : 0);
})();
