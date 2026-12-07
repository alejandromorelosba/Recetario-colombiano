const db = require('../db');
const { HttpError } = require('./errors');

async function assertRecipeExists(id) {
  const { rows } = await db.query('SELECT 1 FROM recipe WHERE id_recipe = $1', [id]);
  if (!rows.length) throw new HttpError(404, 'Receta no encontrada');
}

async function ratingSummary(idRecipe) {
  const { rows } = await db.query(
    `SELECT ROUND(AVG(puntos), 1)::float8 AS promedio_puntos,
            COUNT(*)::int AS total_calificaciones
       FROM calificacion WHERE id_recipe = $1`,
    [idRecipe]
  );
  return rows[0];
}

// Estructura única de paginación para todos los listados
const pageInfo = (page, limit, total) => ({ page, limit, total, pages: Math.ceil(total / limit) });

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');

module.exports = { assertRecipeExists, ratingSummary, escapeLike, pageInfo };
