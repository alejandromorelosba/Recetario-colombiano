const express = require('express');
const db = require('../db');
const schemas = require('../utils/schemas');
const { HttpError, asyncHandler, parseId } = require('../utils/errors');
const { escapeLike, pageInfo } = require('../utils/queries');
const { optionalAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

// Campos escalares editables de una receta (lista blanca usada al armar el UPDATE)
const RECIPE_FIELDS = [
  'title', 'imagen', 'intro', 'history', 'side_dish', 'curiosities', 'servings',
  'id_category', 'id_region',
];

const SORTS = {
  recent: 'r.create_time DESC',
  title: 'r.title ASC',
  rating: 'promedio_puntos DESC NULLS LAST, r.create_time DESC',
};

// ---------- helpers ----------
async function replaceIngredients(client, idRecipe, items) {
  await client.query('DELETE FROM recipe_ingredients WHERE id_recipe = $1', [idRecipe]);
  for (const it of items) {
    let idIngredient = it.id_ingredient;
    if (!idIngredient) {
      const { rows } = await client.query(
        `INSERT INTO ingredient (ingredient_name) VALUES ($1)
         ON CONFLICT (ingredient_name) DO UPDATE SET ingredient_name = EXCLUDED.ingredient_name
         RETURNING id_ingredient`,
        [it.ingredient_name]
      );
      idIngredient = rows[0].id_ingredient;
    }
    await client.query(
      `INSERT INTO recipe_ingredients (id_recipe, id_ingredient, quantity, unit, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [idRecipe, idIngredient, it.quantity ?? null, it.unit ?? null, it.note ?? null]
    );
  }
}

async function replaceSteps(client, idRecipe, steps) {
  await client.query('DELETE FROM recipe_cooking_method WHERE id_recipe = $1', [idRecipe]);
  for (const [i, s] of steps.entries()) {
    await client.query(
      `INSERT INTO recipe_cooking_method
         (id_recipe, step_order, cooking_description, cooking_time_min, cooking_img)
       VALUES ($1, $2, $3, $4, $5)`,
      [idRecipe, s.step_order ?? i + 1, s.cooking_description, s.cooking_time_min ?? null, s.cooking_img ?? null]
    );
  }
}

async function getRecipeDetail(id, user) {
  const [recipe, ingredients, steps, rating, mine] = await Promise.all([
    db.query(
      `SELECT r.id_recipe, r.title, r.imagen, r.intro, r.history, r.side_dish, r.curiosities, r.servings,
              r.create_time, r.update_time,
              c.id_category, c.category_name, g.id_region, g.region_name,
              u.id_user AS id_author, u.username AS author
         FROM recipe r
         JOIN category c ON c.id_category = r.id_category
         JOIN region   g ON g.id_region   = r.id_region
         JOIN app_user u ON u.id_user     = r.id_author
        WHERE r.id_recipe = $1`,
      [id]
    ),
    db.query(
      `SELECT i.id_ingredient, i.ingredient_name, ri.quantity::float8 AS quantity, ri.unit, ri.note
         FROM recipe_ingredients ri
         JOIN ingredient i ON i.id_ingredient = ri.id_ingredient
        WHERE ri.id_recipe = $1
        ORDER BY i.ingredient_name`,
      [id]
    ),
    db.query(
      `SELECT id_cooking_method, step_order, cooking_description, cooking_time_min, cooking_img
         FROM recipe_cooking_method WHERE id_recipe = $1 ORDER BY step_order`,
      [id]
    ),
    db.query(
      `SELECT ROUND(AVG(puntos), 1)::float8 AS promedio_puntos, COUNT(*)::int AS total_calificaciones
         FROM calificacion WHERE id_recipe = $1`,
      [id]
    ),
    user
      ? db.query(
          `SELECT EXISTS (SELECT 1 FROM favoritos WHERE id_user = $1 AND id_recipe = $2) AS is_favorite,
                  (SELECT puntos FROM calificacion WHERE id_user = $1 AND id_recipe = $2) AS my_rating`,
          [user.id_user, id]
        )
      : Promise.resolve(null),
  ]);

  if (!recipe.rows[0]) throw new HttpError(404, 'Receta no encontrada');

  return {
    ...recipe.rows[0],
    total_time_min: steps.rows.reduce((sum, st) => sum + (st.cooking_time_min || 0), 0),
    ingredients: ingredients.rows,
    steps: steps.rows,
    ...rating.rows[0],
    ...(mine && mine.rows[0]),
  };
}

// ---------- rutas ----------

// GET /api/recipes?search=&category=&region=&sort=recent|title|rating&page=&limit=
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const q = schemas.recipeListQuery.parse(req.query);

    const where = [];
    const params = [];
    if (q.search) {
      params.push(`%${escapeLike(q.search)}%`);
      where.push(`r.title ILIKE $${params.length}`);
    }
    if (q.category) {
      params.push(q.category);
      where.push(`r.id_category = $${params.length}`);
    }
    if (q.region) {
      params.push(q.region);
      where.push(`r.id_region = $${params.length}`);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const totalRes = await db.query(`SELECT COUNT(*)::int AS total FROM recipe r ${whereSql}`, params);
    const total = totalRes.rows[0].total;

    const listParams = [...params, q.limit, (q.page - 1) * q.limit];
    const { rows } = await db.query(
      `SELECT r.id_recipe, r.title, r.imagen, r.intro, r.servings, r.create_time,
              c.id_category, c.category_name, g.id_region, g.region_name,
              ROUND(AVG(k.puntos), 1)::float8 AS promedio_puntos,
              COUNT(k.id_user)::int AS total_calificaciones,
              (SELECT COALESCE(SUM(m.cooking_time_min), 0)::int
                 FROM recipe_cooking_method m WHERE m.id_recipe = r.id_recipe) AS total_time_min
         FROM recipe r
         JOIN category c ON c.id_category = r.id_category
         JOIN region   g ON g.id_region   = r.id_region
         LEFT JOIN calificacion k ON k.id_recipe = r.id_recipe
         ${whereSql}
        GROUP BY r.id_recipe, c.id_category, g.id_region
        ORDER BY ${SORTS[q.sort]}
        LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    res.json({
      data: rows,
      pagination: pageInfo(q.page, q.limit, total),
    });
  })
);

// GET /api/recipes/:id  (si envías token, incluye is_favorite y my_rating)
router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    res.json(await getRecipeDetail(id, req.user));
  })
);

// POST /api/recipes  (admin)
router.post(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const data = schemas.createRecipe.parse(req.body);

    const id = await db.withTransaction(async (client) => {
      const { rows } = await client.query(
        `INSERT INTO recipe
           (title, imagen, intro, history, side_dish, curiosities, servings, id_author, id_category, id_region)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING id_recipe`,
        [
          data.title, data.imagen ?? null, data.intro ?? null, data.history ?? null,
          data.side_dish ?? null, data.curiosities ?? null, data.servings ?? null,
          req.user.id_user, data.id_category, data.id_region,
        ]
      );
      const idRecipe = rows[0].id_recipe;
      await replaceIngredients(client, idRecipe, data.ingredients);
      await replaceSteps(client, idRecipe, data.steps);
      return idRecipe;
    });

    res.status(201).json(await getRecipeDetail(id, req.user));
  })
);

// PUT /api/recipes/:id  (admin) — si envías ingredients o steps, reemplazan a los existentes
router.put(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const data = schemas.updateRecipe.parse(req.body);

    const sets = [];
    const params = [];
    for (const f of RECIPE_FIELDS) {
      if (data[f] !== undefined) {
        params.push(data[f]);
        sets.push(`${f} = $${params.length}`);
      }
    }
    if (!sets.length && data.ingredients === undefined && data.steps === undefined) {
      throw new HttpError(400, 'No se enviaron campos para actualizar');
    }

    await db.withTransaction(async (client) => {
      params.push(id);
      const { rowCount } = await client.query(
        `UPDATE recipe SET ${[...sets, 'update_time = now()'].join(', ')}
          WHERE id_recipe = $${params.length}`,
        params
      );
      if (!rowCount) throw new HttpError(404, 'Receta no encontrada');
      if (data.ingredients !== undefined) await replaceIngredients(client, id, data.ingredients);
      if (data.steps !== undefined) await replaceSteps(client, id, data.steps);
    });

    res.json(await getRecipeDetail(id, req.user));
  })
);

// DELETE /api/recipes/:id  (admin) — borra en cascada pasos, ingredientes, comentarios, etc.
router.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { rowCount } = await db.query('DELETE FROM recipe WHERE id_recipe = $1', [id]);
    if (!rowCount) throw new HttpError(404, 'Receta no encontrada');
    res.status(204).end();
  })
);

module.exports = router;
