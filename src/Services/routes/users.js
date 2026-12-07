// Administración de usuarios y roles (solo admin). La seguridad se valida aquí, en el backend.
const express = require('express');
const db = require('../db');
const schemas = require('../utils/schemas');
const { HttpError, asyncHandler } = require('../utils/errors');
const { escapeLike, pageInfo } = require('../utils/queries');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(requireAdmin);

// GET /api/users?search=&role=&page=&limit=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = schemas.userListQuery.parse(req.query);
    const where = [];
    const params = [];
    if (q.search) {
      params.push(`%${escapeLike(q.search)}%`);
      where.push(`(u.username ILIKE $${params.length} OR u.email ILIKE $${params.length})`);
    }
    if (q.role) {
      params.push(q.role);
      where.push(`u.role = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const total = (
      await db.query(`SELECT COUNT(*)::int AS total FROM app_user u ${whereSql}`, params)
    ).rows[0].total;

    const listParams = [...params, q.limit, (q.page - 1) * q.limit];
    const { rows } = await db.query(
      `SELECT u.id_user, u.username, u.email, u.role, u.create_time,
              (SELECT COUNT(*)::int FROM comment      c WHERE c.id_user = u.id_user) AS comments,
              (SELECT COUNT(*)::int FROM calificacion k WHERE k.id_user = u.id_user) AS ratings,
              (SELECT COUNT(*)::int FROM favoritos    f WHERE f.id_user = u.id_user) AS favorites,
              (SELECT COUNT(*)::int FROM recipe       r WHERE r.id_author = u.id_user) AS recipes
         FROM app_user u ${whereSql}
        ORDER BY u.create_time DESC
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );
    res.json({
      data: rows,
      pagination: pageInfo(q.page, q.limit, total),
    });
  })
);

// PUT /api/users/:id/role  { role: 'user' | 'admin' }
router.put(
  '/:id/role',
  asyncHandler(async (req, res) => {
    const id = schemas.uuid.parse(req.params.id);
    const { role } = schemas.userRole.parse(req.body);
    // Un admin no puede quitarse su propio rol: así siempre queda al menos un administrador
    if (id === req.user.id_user) throw new HttpError(400, 'No puedes cambiar tu propio rol');

    const { rows } = await db.query(
      `UPDATE app_user SET role = $1 WHERE id_user = $2
       RETURNING id_user, username, email, role, create_time`,
      [role, id]
    );
    if (!rows[0]) throw new HttpError(404, 'Usuario no encontrado');
    res.json(rows[0]);
  })
);

// DELETE /api/users/:id  (borra en cascada sus comentarios, favoritos y calificaciones)
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = schemas.uuid.parse(req.params.id);
    if (id === req.user.id_user) throw new HttpError(400, 'No puedes eliminar tu propia cuenta');
    try {
      const { rowCount } = await db.query('DELETE FROM app_user WHERE id_user = $1', [id]);
      if (!rowCount) throw new HttpError(404, 'Usuario no encontrado');
    } catch (err) {
      if (err.code === '23503') {
        throw new HttpError(409, 'El usuario es autor de recetas: elimínalas o conserva la cuenta');
      }
      throw err;
    }
    res.status(204).end();
  })
);

module.exports = router;
