const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const config = require('../config');
const db = require('../db');
const schemas = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/errors');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.NODE_ENV === 'test',
  message: { error: 'Demasiados intentos, inténtalo de nuevo en unos minutos' },
});

const signToken = (user) =>
  jwt.sign({ sub: user.id_user, role: user.role }, config.JWT_SECRET, {
    expiresIn: config.JWT_EXPIRES_IN,
  });

const publicUser = ({ id_user, username, email, role }) => ({ id_user, username, email, role });

// POST /api/auth/register
router.post(
  '/register',
  limiter,
  asyncHandler(async (req, res) => {
    const { username, email, password } = schemas.register.parse(req.body);
    const passwordHash = await bcrypt.hash(password, 10);

    const { rows } = await db.query(
      `INSERT INTO app_user (username, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id_user, username, email, role`,
      [username, email, passwordHash]
    );
    const user = rows[0];
    res.status(201).json({ user: publicUser(user), token: signToken(user) });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  limiter,
  asyncHandler(async (req, res) => {
    const { email, password } = schemas.login.parse(req.body);

    const { rows } = await db.query(
      `SELECT id_user, username, email, role, password_hash
         FROM app_user WHERE lower(email) = lower($1)`,
      [email]
    );
    const user = rows[0];
    const ok = user && user.password_hash && (await bcrypt.compare(password, user.password_hash));
    if (!ok) throw new HttpError(401, 'Correo o contraseña incorrectos');

    res.json({ user: publicUser(user), token: signToken(user) });
  })
);

// GET /api/auth/me
router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

module.exports = router;
