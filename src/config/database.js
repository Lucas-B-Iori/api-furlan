'use strict';

/**
 * Conexao SQLite (better-sqlite3), singleton para toda a aplicacao.
 * - Cria o arquivo do banco se nao existir.
 * - Habilita WAL para melhor concorrencia de leitura.
 * - Ativa enforcement de foreign keys.
 *
 * O caminho do banco vem de env.DB_PATH. Em testes, cada arquivo de teste
 * define um DB_PATH unico (ver tests/helpers/env.js) antes de carregar este modulo.
 */

const path = require('path');
const Database = require('better-sqlite3');
const env = require('./env');

const dbPath = env.DB_PATH === ':memory:' ? ':memory:' : path.resolve(env.DB_PATH);

const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = db;
