// Prueba de punta a punta contra un servidor y una BD REALES (usa datos de prueba).
// 1) Inicia la API:  npm start      2) En otra terminal:  npm run smoke
// Variable opcional: API_URL (por defecto http://localhost:3000)
const db = require('../src/db');

const BASE = process.env.API_URL || 'http://localhost:3000';
let passed = 0;
let failed = 0;

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

function check(name, cond, extra = '') {
  if (cond) { passed++; console.log(`  ok   ${name}`); }
  else { failed++; console.log(`  FAIL ${name} ${extra}`); }
}

(async () => {
  const sfx = Date.now().toString(36);
  console.log(`Probando ${BASE}\n`);

  // --- Usuarios
  const adm = await call('POST', '/api/auth/register', {
    body: { username: `admin_${sfx}`, email: `admin_${sfx}@test.com`, password: 'clave12345' },
  });
  check('registro admin 201', adm.status === 201, JSON.stringify(adm.body));
  await db.query(`UPDATE app_user SET role = 'admin' WHERE email = $1`, [`admin_${sfx}@test.com`]);
  const login = await call('POST', '/api/auth/login', {
    body: { email: `admin_${sfx}@test.com`, password: 'clave12345' },
  });
  check('login admin 200 con rol admin', login.status === 200 && login.body.user.role === 'admin');
  const A = login.body.token;

  const usr = await call('POST', '/api/auth/register', {
    body: { username: `user_${sfx}`, email: `user_${sfx}@test.com`, password: 'clave12345' },
  });
  const U = usr.body.token;
  check('registro duplicado 409', (await call('POST', '/api/auth/register', {
    body: { username: `OTRO_${sfx}`, email: `USER_${sfx}@test.com`, password: 'clave12345' },
  })).status === 409);
  check('login mala clave 401', (await call('POST', '/api/auth/login', {
    body: { email: `user_${sfx}@test.com`, password: 'incorrecta1' },
  })).status === 401);

  // --- Catálogos
  const cats = await call('GET', '/api/categories');
  const regs = await call('GET', '/api/regions');
  check('categorías y regiones precargadas', cats.body.length >= 5 && regs.body.length >= 6);
  const idCat = cats.body[0].id_category;
  const idReg = regs.body[0].id_region;
  check('usuario normal no crea categorías (403)', (await call('POST', '/api/categories', {
    token: U, body: { category_name: 'Hack' },
  })).status === 403);
  const newCat = await call('POST', '/api/categories', { token: A, body: { category_name: `Cat_${sfx}` } });
  check('admin crea categoría 201', newCat.status === 201);
  check('categoría duplicada 409', (await call('POST', '/api/categories', {
    token: A, body: { category_name: `Cat_${sfx}` },
  })).status === 409);

  // --- Recetas
  const created = await call('POST', '/api/recipes', {
    token: A,
    body: {
      title: `Ajiaco ${sfx}`, intro: 'Sopa bogotana', history: 'Tradicional', servings: 4,
      id_category: idCat, id_region: idReg,
      ingredients: [
        { ingredient_name: `Papa criolla ${sfx}`, quantity: 500, unit: 'g' },
        { ingredient_name: `Guasca ${sfx}`, note: 'al gusto' },
      ],
      steps: [
        { cooking_description: 'Hervir las papas', cooking_time_min: 20 },
        { cooking_description: 'Agregar el pollo', cooking_time_min: 30 },
      ],
    },
  });
  check('admin crea receta 201', created.status === 201, JSON.stringify(created.body));
  const R = created.body.id_recipe;
  check('detalle trae 2 ingredientes y 2 pasos', created.body.ingredients?.length === 2 && created.body.steps?.length === 2);
  check('pasos numerados 1 y 2', created.body.steps?.map((s) => s.step_order).join() === '1,2');

  check('usuario normal no crea receta (403)', (await call('POST', '/api/recipes', {
    token: U, body: { title: 'x', id_category: idCat, id_region: idReg },
  })).status === 403);
  check('categoría inexistente 400', (await call('POST', '/api/recipes', {
    token: A, body: { title: 'x', id_category: 99999, id_region: idReg },
  })).status === 400);
  check('ingrediente repetido en receta 409', (await call('POST', '/api/recipes', {
    token: A, body: {
      title: `Dup ${sfx}`, id_category: idCat, id_region: idReg,
      ingredients: [{ ingredient_name: 'Sal' }, { ingredient_name: 'Sal' }],
    },
  })).status === 409);

  const list = await call('GET', `/api/recipes?search=${encodeURIComponent('ajiaco ' + sfx)}`);
  check('búsqueda por título (ILIKE)', list.status === 200 && list.body.data.length === 1 && list.body.pagination.total === 1);
  check('filtro por categoría y región', (await call('GET', `/api/recipes?category=${idCat}&region=${idReg}`)).body.data.length >= 1);
  check('búsqueda con % no rompe', (await call('GET', '/api/recipes?search=%25')).status === 200);

  // --- Interacciones
  const cm = await call('POST', `/api/recipes/${R}/comments`, { token: U, body: { user_comment: '¡Deliciosa!' } });
  check('usuario comenta 201', cm.status === 201 && cm.body.username === `user_${sfx}`);
  const cl = await call('GET', `/api/recipes/${R}/comments`);
  check('lista comentarios con username', cl.body.data[0]?.username === `user_${sfx}` && cl.body.pagination.total === 1);
  check('admin no es autor pero puede borrar (204)', (await call('DELETE', `/api/comments/${cm.body.id_comment}`, { token: A })).status === 204);
  check('comentar receta inexistente 404', (await call('POST', '/api/recipes/999999/comments', { token: U, body: { user_comment: 'x' } })).status === 404);

  await call('PUT', `/api/recipes/${R}/rating`, { token: U, body: { puntos: 5 } });
  const r2 = await call('PUT', `/api/recipes/${R}/rating`, { token: A, body: { puntos: 3 } });
  check('promedio (5+3)/2 = 4', r2.body.promedio_puntos === 4 && r2.body.total_calificaciones === 2);
  const r3 = await call('PUT', `/api/recipes/${R}/rating`, { token: U, body: { puntos: 1 } });
  check('re-calificar reemplaza (no duplica)', r3.body.total_calificaciones === 2 && r3.body.promedio_puntos === 2);
  check('puntos=6 rechazado 400', (await call('PUT', `/api/recipes/${R}/rating`, { token: U, body: { puntos: 6 } })).status === 400);

  check('agregar favorito', (await call('PUT', `/api/favorites/${R}`, { token: U })).body.is_favorite === true);
  check('favorito idempotente', (await call('PUT', `/api/favorites/${R}`, { token: U })).status === 200);
  check('lista de favoritos', (await call('GET', '/api/favorites', { token: U })).body.length === 1);
  const det = await call('GET', `/api/recipes/${R}`, { token: U });
  check('detalle con token trae is_favorite y my_rating', det.body.is_favorite === true && det.body.my_rating === 1);
  const detAnon = await call('GET', `/api/recipes/${R}`);
  check('detalle anónimo sin is_favorite', detAnon.status === 200 && detAnon.body.is_favorite === undefined);
  check('quitar favorito', (await call('DELETE', `/api/favorites/${R}`, { token: U })).body.is_favorite === false);

  // --- Actualizar / borrar
  const upd = await call('PUT', `/api/recipes/${R}`, {
    token: A, body: { title: `Ajiaco santafereño ${sfx}`, steps: [{ cooking_description: 'Paso único' }] },
  });
  check('actualizar título y reemplazar pasos', upd.status === 200 && upd.body.steps.length === 1 && upd.body.ingredients.length === 2);
  check('PUT vacío 400', (await call('PUT', `/api/recipes/${R}`, { token: A, body: {} })).status === 400);
  check('borrar categoría en uso 409', (await call('DELETE', `/api/categories/${idCat}`, { token: A })).status === 409);
  check('borrar categoría sin uso 204', (await call('DELETE', `/api/categories/${newCat.body.id_category}`, { token: A })).status === 204);
  check('borrar receta 204', (await call('DELETE', `/api/recipes/${R}`, { token: A })).status === 204);
  check('receta borrada da 404', (await call('GET', `/api/recipes/${R}`)).status === 404);
  const orphan = await db.query('SELECT COUNT(*)::int AS n FROM calificacion WHERE id_recipe = $1', [R]);
  check('cascada: sin calificaciones huérfanas', orphan.rows[0].n === 0);

  // --- Limpieza de datos de prueba
  await db.query('DELETE FROM app_user WHERE email LIKE $1', [`%_${sfx}@test.com`]);
  await db.query('DELETE FROM ingredient WHERE ingredient_name LIKE $1', [`% ${sfx}`]);
  await db.pool.end();

  console.log(`\nResultado: ${passed} correctas, ${failed} fallidas`);
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error('Error en la prueba:', e);
  await db.pool.end().catch(() => {});
  process.exit(1);
});
