const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config');
const db = require('./db');
const { notFound, errorHandler } = require('./middleware/error');
const { asyncHandler } = require('./utils/errors');

const catalog = require('./routes/catalog');

const app = express();

// Render (y otros proxies) envían X-Forwarded-For: necesario para el rate limit
if (config.NODE_ENV === 'production') app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    // Peticiones sin Origin (Postman, curl, servidor a servidor) se permiten
    origin: (origin, cb) => cb(null, !origin || config.allowedOrigins.includes(origin)),
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 86400,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) =>
  res.json({ name: 'Recetario Colombiano API', version: '2.0.0', health: '/api/health' })
);

app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok', db: 'ok' });
    } catch {
      res.status(503).json({ status: 'error', db: 'unreachable' });
    }
  })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', catalog.categories);
app.use('/api/regions', catalog.regions);
app.use('/api/ingredients', catalog.ingredients);
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api', require('./routes/interactions'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
