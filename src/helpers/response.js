'use strict';

/**
 * Helpers para montar o envelope de resposta padrao da API.
 *   Sucesso:  { status: true, quantidade: N, registros: [...] }
 *   Erro:     { status: false, mensagem: "..." }
 */

function success(registros = [], extra = {}) {
  const lista = Array.isArray(registros) ? registros : [registros];
  return { status: true, quantidade: lista.length, registros: lista, ...extra };
}

function error(mensagem, extra = {}) {
  return { status: false, mensagem, ...extra };
}

function gerarProtocolo() {
  return Date.now();
}

// Arredonda para 2 casas como NUMBER (evita drift de float).
function round2(valor) {
  const n = Number(valor);
  if (Number.isNaN(n)) return 0;
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

// Valor monetario de saida como NUMBER (ex: 380.88). Mantem null se ausente.
function money(valor) {
  if (valor === null || valor === undefined || valor === '') return null;
  const n = Number(valor);
  if (Number.isNaN(n)) return null;
  return round2(n);
}

// Igual a money, porem default 0 (a API real retorna 0 em vez de null em alguns campos).
function money0(valor) {
  const m = money(valor);
  return m === null ? 0 : m;
}

// Le um campo aceitando varias variacoes de nome (PascalCase, minusculo etc.).
function pick(obj, ...chaves) {
  if (!obj) return undefined;
  for (const c of chaves) {
    if (obj[c] !== undefined && obj[c] !== null) return obj[c];
  }
  return undefined;
}

module.exports = { success, error, gerarProtocolo, round2, money, money0, pick };
