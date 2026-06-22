'use strict';

/**
 * Monta a aplicacao Express (sem listen). Separado de server.js p/ testes.
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const env = require('./config/env');
const logger = require('./middleware/logger');
const auth = require('./middleware/auth');
const errorHandler = require('./middleware/errorHandler');
const { success, error } = require('./helpers/response');

const authRoutes = require('./routes/auth');
const protectedRoutes = require('./routes/index');
const { listarEndpoints } = require('./routes/docs');

function buildApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  const limiter = rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/health' || req.path === '/' || req.path === '/docs',
    handler: (req, res) =>
      res.status(429).json(error('Limite de requisicoes excedido. Tente novamente em instantes.')),
  });
  app.use(limiter);
  app.use(logger);

  app.get('/health', (req, res) => {
    res.json({ status: true, versao: env.VERSION, ambiente: env.NODE_ENV, timestamp: new Date().toISOString() });
  });
  app.get('/', (req, res) => res.json(success(listarEndpoints())));
  app.get('/docs', (req, res) => res.json(success(listarEndpoints())));

  app.use('/auth', authRoutes);

  app.use(auth);
  app.use('/', protectedRoutes);

  app.use((req, res) => {
    res.status(404).json(error(`Rota nao encontrada: ${req.method} ${req.originalUrl}`));
  });
  app.use(errorHandler);

  return app;
}

module.exports = buildApp;
