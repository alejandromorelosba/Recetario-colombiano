const express = require('express');
const db = require('../db');
const schemas = require('../utils/schemas');
const { HttpError, asyncHandler, parseId } = require('../utils/errors');
const { requireAdmin } = require('../middleware/auth');

// Genera un CRUD (lectura pública, escritura solo admin) para tablas simples.
// Los nombres de tabla/columna son constantes del código, nunca vienen del usuario.
function crudRouter({ table, idCol, cols, schema, label, countSql }) {
  const router = express.Router();
  const nameCol = cols[0];

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      // recipe_count: cuántas recetas usan el registro (el panel admin evita borrar los que están en uso)
      const { rows } = await db.query(
        `SELECT t.*, ${countSql} AS recipe_count FROM ${table} t ORDER BY t.${nameCol}`
      );
      res.json(rows);
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const id = parseId(req.params.id);
      const { rows } = await db.query(`SELECT * FROM ${table} WHERE ${idCol} = $1`, [id]);
      if (!rows[0]) throw new HttpError(404, `${label} no encontrado/a`);
      res.json(rows[0]);
    })
  );

  router.post(
    '/',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const data = schema.parse(req.body);
      const values = cols.map((c) => data[c] ?? null);
      const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');
      const { rows } = await db.query(
        `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders}) RETURNING *`,
        values
      );
      res.status(201).json(rows[0]);
    })
  );

  router.put(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = parseId(req.params.id);
      const data = schema.partial().parse(req.body);
      const sets = [];
      const params = [];
      for (const c of cols) {
        if (data[c] !== undefined) {
          params.push(data[c]);
          sets.push(`${c} = $${params.length}`);
        }
      }
      if (!sets.length) throw new HttpError(400, 'No se enviaron campos para actualizar');
      params.push(id);
      const { rows } = await db.query(
        `UPDATE ${table} SET ${sets.join(', ')} WHERE ${idCol} = $${params.length} RETURNING *`,
        params
      );
      if (!rows[0]) throw new HttpError(404, `${label} no encontrado/a`);
      res.json(rows[0]);
    })
  );

  router.delete(
    '/:id',
    requireAdmin,
    asyncHandler(async (req, res) => {
      const id = parseId(req.params.id);
      const { rowCount } = await db.query(`DELETE FROM ${table} WHERE ${idCol} = $1`, [id]);
      if (!rowCount) throw new HttpError(404, `${label} no encontrado/a`);
      res.status(204).end();
    })
  );

  return router;
}

module.exports = {
  categories: crudRouter({
    table: 'category',
    idCol: 'id_category',
    cols: ['category_name', 'category_description'],
    schema: schemas.category,
    label: 'Categoría',
    countSql: '(SELECT COUNT(*)::int FROM recipe r WHERE r.id_category = t.id_category)',
  }),
  regions: crudRouter({
    table: 'region',
    idCol: 'id_region',
    cols: ['region_name'],
    schema: schemas.region,
    label: 'Región',
    countSql: '(SELECT COUNT(*)::int FROM recipe r WHERE r.id_region = t.id_region)',
  }),
  ingredients: crudRouter({
    table: 'ingredient',
    idCol: 'id_ingredient',
    cols: ['ingredient_name'],
    schema: schemas.ingredient,
    label: 'Ingrediente',
    countSql: '(SELECT COUNT(*)::int FROM recipe_ingredients ri WHERE ri.id_ingredient = t.id_ingredient)',
  }),
};
