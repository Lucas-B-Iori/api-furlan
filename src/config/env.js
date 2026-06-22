'use strict';

/**
 * Leitura e validacao das variaveis de ambiente.
 * Lanca erro descritivo no boot se alguma variavel obrigatoria estiver ausente.
 */

require('dotenv').config();

const REQUIRED = ['API_USERNAME', 'API_PASSWORD', 'API_KEY'];

const missing = REQUIRED.filter((key) => !process.env[key] || process.env[key].trim() === '');
if (missing.length > 0) {
  throw new Error(
    `Variaveis de ambiente obrigatorias ausentes: ${missing.join(', ')}. ` +
      `Crie um arquivo .env (use .env.example como base).`
  );
}

const env = {
  PORT: parseInt(process.env.PORT, 10) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  DB_PATH: process.env.DB_PATH || './furlan.db',

  API_USERNAME: process.env.API_USERNAME,
  API_PASSWORD: process.env.API_PASSWORD,
  API_KEY: process.env.API_KEY,

  RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60000,
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,

  VERSION: '1.0.0',
};

module.exports = env;
