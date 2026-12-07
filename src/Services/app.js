const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const { version } = require('../../package.json');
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
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Filename'],
    maxAge: 86400,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/', (req, res) =>
  res.json({ name: 'Recetario Colombiano API', version, health: '/api/health' })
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

// Límite general por IP (el de login/registro es más estricto, en routes/auth.js)
app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 600,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.NODE_ENV === 'test',
    message: { error: 'Demasiadas peticiones, inténtalo de nuevo en un momento' },
  })
);

app.use('/api/auth', require('./routes/auth'));
app.use('/api/categories', catalog.categories);
app.use('/api/regions', catalog.regions);
app.use('/api/ingredients', catalog.ingredients);
app.use('/api/recipes', require('./routes/recipes'));
app.use('/api/users', require('./routes/users'));
app.use('/api/images', require('./routes/images'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api', require('./routes/interactions'));

app.use(notFound);
app.use(errorHandler);

module.exports = app;
