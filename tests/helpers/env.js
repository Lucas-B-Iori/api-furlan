'use strict';

/**
 * Configuracao de ambiente para os testes (executado via jest setupFiles,
 * antes de cada arquivo de teste). Garante:
 *  - variaveis de credenciais previsiveis
 *  - um arquivo de banco UNICO por arquivo de teste (isolamento total)
 */

const path = require('path');
const os = require('os');

process.env.NODE_ENV = 'test';
process.env.PORT = process.env.PORT || '3000';
process.env.API_USERNAME = 'furlan_user';
process.env.API_PASSWORD = 'senha_teste';
process.env.API_KEY = 'chave_teste_123';

const unico = `${process.pid}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
process.env.DB_PATH = path.join(os.tmpdir(), `furlan-test-${unico}.db`);
