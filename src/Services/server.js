const app = require('./app');
const config = require('./config');
const db = require('./db');

const server = app.listen(config.PORT, '0.0.0.0', () => {
  console.log(`API Recetario Colombiano escuchando en el puerto ${config.PORT} (${config.NODE_ENV})`);
});

function shutdown(signal) {
  console.log(`${signal} recibido, cerrando...`);
  server.close(async () => {
    await db.pool.end().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
