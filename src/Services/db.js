const { Pool } = require('pg');
const config = require('./config');

// Supabase exige SSL; en local (localhost) no hace falta.
const isLocal = /@(localhost|127\.0\.0\.1)/.test(config.DATABASE_URL);
const useSsl = config.DB_SSL ? config.DB_SSL === 'true' : !isLocal;

const pool = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

pool.on('error', (err) => {
  // Nunca se imprime DATABASE_URL
  console.error('Error inesperado en el pool de PostgreSQL:', err.message);
});

const query = (text, params) => pool.query(text, params);

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTransaction };
