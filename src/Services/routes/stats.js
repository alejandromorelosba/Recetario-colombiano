// Estadísticas generales para el dashboard (solo admin)
const express = require('express');
const db = require('../db');
const { asyncHandler } = require('../utils/errors');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const [totals, byCategory, byRegion, topRated, mostFavorited, newUsers, recentComments, signups] =
      await Promise.all([
        db.query(
          `SELECT (SELECT COUNT(*)::int FROM app_user)                          AS users,
                  (SELECT COUNT(*)::int FROM app_user WHERE role = 'admin')     AS admins,
                  (SELECT COUNT(*)::int FROM recipe)                            AS recipes,
                  (SELECT COUNT(*)::int FROM category)                          AS categories,
                  (SELECT COUNT(*)::int FROM region)                            AS regions,
                  (SELECT COUNT(*)::int FROM ingredient)                        AS ingredients,
                  (SELECT COUNT(*)::int FROM comment)                           AS comments,
                  (SELECT COUNT(*)::int FROM calificacion)                      AS ratings,
                  (SELECT COUNT(*)::int FROM favoritos)                         AS favorites,
                  (SELECT COUNT(*)::int FROM image)                             AS images,
                  (SELECT ROUND(AVG(puntos), 1)::float8 FROM calificacion)      AS avg_rating`
        ),
        db.query(
          `SELECT c.category_name AS label, COUNT(r.id_recipe)::int AS value
             FROM category c LEFT JOIN recipe r ON r.id_category = c.id_category
            GROUP BY c.id_category ORDER BY value DESC, label`
        ),
        db.query(
          `SELECT g.region_name AS label, COUNT(r.id_recipe)::int AS value
             FROM region g LEFT JOIN recipe r ON r.id_region = g.id_region
            GROUP BY g.id_region ORDER BY value DESC, label`
        ),
        db.query(
          `SELECT r.id_recipe, r.title, ROUND(AVG(k.puntos), 1)::float8 AS promedio_puntos,
                  COUNT(*)::int AS total_calificaciones
             FROM recipe r JOIN calificacion k ON k.id_recipe = r.id_recipe
            GROUP BY r.id_recipe ORDER BY promedio_puntos DESC, total_calificaciones DESC LIMIT 5`
        ),
        db.query(
          `SELECT r.id_recipe, r.title, COUNT(*)::int AS total_favoritos
             FROM recipe r JOIN favoritos f ON f.id_recipe = r.id_recipe
            GROUP BY r.id_recipe ORDER BY total_favoritos DESC, r.title LIMIT 5`
        ),
        db.query(
          `SELECT id_user, username, email, role, create_time
             FROM app_user ORDER BY create_time DESC LIMIT 5`
        ),
        db.query(
          `SELECT c.id_comment, c.user_comment, c.create_time, u.username,
                  r.id_recipe, r.title AS recipe_title
             FROM comment c
             JOIN app_user u ON u.id_user = c.id_user
             JOIN recipe   r ON r.id_recipe = c.id_recipe
            ORDER BY c.create_time DESC, c.id_comment DESC LIMIT 5`
        ),
        db.query(
          `SELECT to_char(d::date, 'YYYY-MM-DD') AS label, COUNT(u.id_user)::int AS value
             FROM generate_series(current_date - 29, current_date, interval '1 day') d
             LEFT JOIN app_user u ON u.create_time::date = d::date
            GROUP BY d ORDER BY d`
        ),
      ]);

    res.json({
      totals: totals.rows[0],
      recipes_by_category: byCategory.rows,
      recipes_by_region: byRegion.rows,
      top_rated: topRated.rows,
      most_favorited: mostFavorited.rows,
      new_users: newUsers.rows,
      recent_comments: recentComments.rows,
      signups_30d: signups.rows,
    });
  })
);

module.exports = router;
