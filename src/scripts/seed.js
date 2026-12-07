// Carga en la base la receta "Arroz con pollo" que antes estaba escrita a mano en HTML,
// junto con su imagen. Es idempotente: si la receta ya existe, no hace nada.
// Uso:  npm run seed [-- correo_del_admin@ejemplo.com]
const fs = require('fs');
const path = require('path');
const db = require('../Services/db');

const ROOT = path.join(__dirname, '..', '..');
const data = require('../../database/seed-data/arroz-con-pollo.json');

async function byName(client, table, idCol, nameCol, name) {
  const found = await client.query(`SELECT ${idCol} AS id FROM ${table} WHERE ${nameCol} = $1`, [name]);
  if (found.rows[0]) return found.rows[0].id;
  const ins = await client.query(`INSERT INTO ${table} (${nameCol}) VALUES ($1) RETURNING ${idCol} AS id`, [name]);
  return ins.rows[0].id;
}

(async () => {
  try {
    const exists = await db.query('SELECT 1 FROM recipe WHERE title = $1', [data.title]);
    if (exists.rows.length) {
      console.log(`La receta "${data.title}" ya existe: no se hace nada.`);
      return;
    }

    const email = process.argv[2];
    const author = await db.query(
      email
        ? `SELECT id_user FROM app_user WHERE lower(email) = lower($1)`
        : `SELECT id_user FROM app_user WHERE role = 'admin' ORDER BY create_time LIMIT 1`,
      email ? [email] : []
    );
    if (!author.rows[0]) {
      console.error('No hay un administrador. Regístrate y ejecuta: npm run make-admin -- tu_correo@ejemplo.com');
      process.exitCode = 1;
      return;
    }

    await db.withTransaction(async (client) => {
      // Imagen -> tabla image
      const file = path.join(ROOT, data.image_file);
      const bytes = fs.readFileSync(file);
      const img = await client.query(
        `INSERT INTO image (filename, mime_type, size_bytes, data, created_by)
         VALUES ($1, 'image/jpeg', $2, $3, $4) RETURNING id_image`,
        [path.basename(file), bytes.length, bytes, author.rows[0].id_user]
      );

      const idCat = await byName(client, 'category', 'id_category', 'category_name', data.category);
      const idReg = await byName(client, 'region', 'id_region', 'region_name', data.region);

      const rec = await client.query(
        `INSERT INTO recipe (title, imagen, intro, history, side_dish, curiosities,
                             id_author, id_category, id_region)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id_recipe`,
        [data.title, `/api/images/${img.rows[0].id_image}`, data.intro, data.history,
         data.side_dish, data.curiosities, author.rows[0].id_user, idCat, idReg]
      );
      const id = rec.rows[0].id_recipe;

      for (const name of data.ingredients) {
        const ing = await client.query(
          `INSERT INTO ingredient (ingredient_name) VALUES ($1)
           ON CONFLICT (ingredient_name) DO UPDATE SET ingredient_name = EXCLUDED.ingredient_name
           RETURNING id_ingredient`,
          [name]
        );
        await client.query(
          'INSERT INTO recipe_ingredients (id_recipe, id_ingredient) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, ing.rows[0].id_ingredient]
        );
      }
      for (const [i, text] of data.steps.entries()) {
        await client.query(
          `INSERT INTO recipe_cooking_method (id_recipe, step_order, cooking_description)
           VALUES ($1, $2, $3)`,
          [id, i + 1, text]
        );
      }
      console.log(`Receta "${data.title}" creada (id ${id}) con ${data.ingredients.length} ingredientes y ${data.steps.length} pasos.`);
    });
  } catch (err) {
    console.error('Error en la siembra:', err.message);
    process.exitCode = 1;
  } finally {
    await db.pool.end();
  }
})();
