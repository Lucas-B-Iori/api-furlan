'use strict';

/**
 * Loga cada requisicao (metodo, rota, status, tempo) e persiste em logs_requisicao.
 * A persistencia ocorre no evento 'finish' da resposta para capturar o status final.
 */

const db = require('../config/database');
const env = require('../config/env');

// Prepare preguicoso: a tabela pode ainda nao existir no momento em que este
// modulo e carregado (depende da ordem de require x runSchema).
let insertLog = null;
function getInsertLog() {
  if (!insertLog) {
    insertLog = db.prepare(
      `INSERT INTO logs_requisicao (metodo, rota, ip, usuario, status_http, tempo_ms)
       VALUES (@metodo, @rota, @ip, @usuario, @status_http, @tempo_ms)`
    );
  }
  return insertLog;
}

function logger(req, res, next) {
  const inicio = process.hrtime.bigint();

  res.on('finish', () => {
    const fimNs = process.hrtime.bigint();
    const tempoMs = Number(fimNs - inicio) / 1e6;

    const registro = {
      metodo: req.method,
      rota: req.originalUrl,
      ip: req.ip,
      usuario: req.usuario ? req.usuario.username : null,
      status_http: res.statusCode,
      tempo_ms: Math.round(tempoMs),
    };

    try {
      getInsertLog().run(registro);
    } catch (e) {
      if (env.NODE_ENV !== 'test') {
        console.error('[logger] falha ao gravar log:', e.message);
      }
    }

    if (env.NODE_ENV === 'development') {
      console.log(
        `${registro.metodo} ${registro.rota} -> ${registro.status_http} (${registro.tempo_ms}ms)`
      );
    }
  });

  next();
}

module.exports = logger;
