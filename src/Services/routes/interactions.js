// Comentarios, calificaciones y favoritos (interacciones de los usuarios con las recetas)
const express = require('express');
const db = require('../db');
const schemas = require('../utils/schemas');
const { HttpError, asyncHandler, parseId } = require('../utils/errors');
const { assertRecipeExists, ratingSummary } = require('../utils/queries');
const { authenticate, optionalAuth } = require('../middleware/auth');

const router = express.Router();

// ===================== COMENTARIOS =====================

// GET /api/recipes/:id/comments?page=&limit=
router.get(
  '/recipes/:id/comments',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { page, limit } = schemas.pagination.parse(req.query);
    await assertRecipeExists(id);

    const [list, count] = await Promise.all([
      db.query(
        `SELECT c.id_comment, c.user_comment, c.create_time, u.id_user, u.username
           FROM comment c JOIN app_user u ON u.id_user = c.id_user
          WHERE c.id_recipe = $1
          ORDER BY c.create_time DESC, c.id_comment DESC
          LIMIT $2 OFFSET $3`,
        [id, limit, (page - 1) * limit]
      ),
      db.query('SELECT COUNT(*)::int AS total FROM comment WHERE id_recipe = $1', [id]),
    ]);
    const total = count.rows[0].total;
    res.json({ data: list.rows, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  })
);

// POST /api/recipes/:id/comments
router.post(
  '/recipes/:id/comments',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { user_comment } = schemas.comment.parse(req.body);
    await assertRecipeExists(id);

    const { rows } = await db.query(
      `INSERT INTO comment (user_comment, id_user, id_recipe)
       VALUES ($1, $2, $3)
       RETURNING id_comment, user_comment, create_time`,
      [user_comment, req.user.id_user, id]
    );
    res.status(201).json({ ...rows[0], id_user: req.user.id_user, username: req.user.username });
  })
);

// DELETE /api/comments/:id  (autor del comentario o admin)
router.delete(
  '/comments/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { rows } = await db.query('SELECT id_user FROM comment WHERE id_comment = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'Comentario no encontrado');
    if (rows[0].id_user !== req.user.id_user && req.user.role !== 'admin') {
      throw new HttpError(403, 'No puedes eliminar el comentario de otro usuario');
    }
    await db.query('DELETE FROM comment WHERE id_comment = $1', [id]);
    res.status(204).end();
  })
);

// ===================== CALIFICACIONES =====================

// GET /api/recipes/:id/rating
router.get(
  '/recipes/:id/rating',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await assertRecipeExists(id);
    const summary = await ratingSummary(id);
    let my_rating = null;
    if (req.user) {
      const { rows } = await db.query(
        'SELECT puntos FROM calificacion WHERE id_user = $1 AND id_recipe = $2',
        [req.user.id_user, id]
      );
      my_rating = rows[0]?.puntos ?? null;
    }
    res.json({ ...summary, my_rating });
  })
);

// PUT /api/recipes/:id/rating   { "puntos": 1..5 }  (crea o reemplaza tu calificación)
router.put(
  '/recipes/:id/rating',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { puntos } = schemas.rating.parse(req.body);
    await assertRecipeExists(id);

    await db.query(
      `INSERT INTO calificacion (id_user, id_recipe, puntos) VALUES ($1, $2, $3)
       ON CONFLICT (id_user, id_recipe) DO UPDATE SET puntos = EXCLUDED.puntos`,
      [req.user.id_user, id, puntos]
    );
    res.json({ ...(await ratingSummary(id)), my_rating: puntos });
  })
);

// DELETE /api/recipes/:id/rating
router.delete(
  '/recipes/:id/rating',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    await db.query('DELETE FROM calificacion WHERE id_user = $1 AND id_recipe = $2', [
      req.user.id_user,
      id,
    ]);
    res.json({ ...(await ratingSummary(id)), my_rating: null });
  })
);

// ===================== FAVORITOS =====================

// GET /api/favorites
router.get(
  '/favorites',
  authenticate,
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT r.id_recipe, r.title, r.imagen, r.intro, c.category_name, g.region_name,
              f.create_time AS saved_at
         FROM favoritos f
         JOIN recipe   r ON r.id_recipe   = f.id_recipe
         JOIN category c ON c.id_category = r.id_category
         JOIN region   g ON g.id_region   = r.id_region
        WHERE f.id_user = $1
        ORDER BY f.create_time DESC`,
      [req.user.id_user]
    );
    res.json(rows);
  })
);

// PUT /api/favorites/:idRecipe  (idempotente)
router.put(
  '/favorites/:idRecipe',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.idRecipe, 'ID de receta');
    await assertRecipeExists(id);
    await db.query(
      `INSERT INTO favoritos (id_user, id_recipe) VALUES ($1, $2)
       ON CONFLICT (id_user, id_recipe) DO NOTHING`,
      [req.user.id_user, id]
    );
    res.json({ id_recipe: id, is_favorite: true });
  })
);

// DELETE /api/favorites/:idRecipe
router.delete(
  '/favorites/:idRecipe',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.idRecipe, 'ID de receta');
    await db.query('DELETE FROM favoritos WHERE id_user = $1 AND id_recipe = $2', [
      req.user.id_user,
      id,
    ]);
    res.json({ id_recipe: id, is_favorite: false });
  })
);

module.exports = router;
