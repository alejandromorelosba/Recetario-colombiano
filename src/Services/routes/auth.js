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

// GET /api/auth/me  → usuario actual + su actividad
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT (SELECT COUNT(*)::int FROM favoritos    WHERE id_user = $1) AS favorites,
              (SELECT COUNT(*)::int FROM comment      WHERE id_user = $1) AS comments,
              (SELECT COUNT(*)::int FROM calificacion WHERE id_user = $1) AS ratings`,
      [req.user.id_user]
    );
    res.json({ user: req.user, stats: rows[0] });
  })
);

// PUT /api/auth/me  { username }
router.put(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const { username } = schemas.updateProfile.parse(req.body);
    const { rows } = await db.query(
      `UPDATE app_user SET username = $1 WHERE id_user = $2
       RETURNING id_user, username, email, role, create_time`,
      [username, req.user.id_user]
    );
    res.json({ user: rows[0] });
  })
);

// PUT /api/auth/password  { current_password, new_password }
router.put(
  '/password',
  limiter,
  authenticate,
  asyncHandler(async (req, res) => {
    const { current_password, new_password } = schemas.changePassword.parse(req.body);
    const { rows } = await db.query('SELECT password_hash FROM app_user WHERE id_user = $1', [
      req.user.id_user,
    ]);
    const hash = rows[0]?.password_hash;
    if (!hash || !(await bcrypt.compare(current_password, hash))) {
      throw new HttpError(400, 'La contraseña actual es incorrecta');
    }
    await db.query('UPDATE app_user SET password_hash = $1 WHERE id_user = $2', [
      await bcrypt.hash(new_password, 10),
      req.user.id_user,
    ]);
    res.status(204).end();
  })
);

module.exports = router;
