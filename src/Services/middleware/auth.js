const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');
const { HttpError, asyncHandler } = require('../utils/errors');

async function resolveUser(req) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return null;

  let payload;
  try {
    payload = jwt.verify(token, config.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'Token inválido o expirado');
  }
  // Se consulta la BD en cada petición: un usuario borrado o con otro rol se refleja de inmediato
  const { rows } = await db.query(
    'SELECT id_user, username, email, role, create_time FROM app_user WHERE id_user = $1',
    [payload.sub]
  );
  if (!rows[0]) throw new HttpError(401, 'Usuario no encontrado');
  return rows[0];
}

const authenticate = asyncHandler(async (req, res, next) => {
  const user = await resolveUser(req);
  if (!user) throw new HttpError(401, 'Autenticación requerida');
  req.user = user;
  next();
});

// Si hay un token válido, rellena req.user; si no, sigue como anónimo.
const optionalAuth = asyncHandler(async (req, res, next) => {
  try {
    req.user = (await resolveUser(req)) || null;
  } catch (err) {
    if (!(err instanceof HttpError)) throw err;
    req.user = null;
  }
  next();
});

const requireAdmin = [
  authenticate,
  (req, res, next) =>
    req.user.role === 'admin' ? next() : next(new HttpError(403, 'Solo para administradores')),
];

module.exports = { authenticate, optionalAuth, requireAdmin };
