// Pruebas con la base de datos simulada (mock de ../src/db): no necesitan PostgreSQL.
jest.mock('../src/Services/db', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
  pool: { end: jest.fn() },
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../src/Services/db');
const app = require('../src/Services/app');

const tokenFor = (id) => jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '1h' });
const USER_ID = '8a972af7-56a2-4bac-be53-962f5e94893d';
const authUser = (role) => ({
  rows: [{ id_user: USER_ID, username: 'kuro', email: 'kuro@test.com', role }],
});

beforeEach(() => jest.resetAllMocks());

describe('Salud y rutas', () => {
  test('GET /api/health responde ok cuando la BD responde', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ '?column?': 1 }] });
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'ok' });
  });

  test('GET /api/health responde 503 si la BD falla', async () => {
    db.query.mockRejectedValueOnce(new Error('down'));
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(503);
  });

  test('CORS: el preflight de la subida de imágenes permite Authorization y X-Filename', async () => {
    const res = await request(app)
      .options('/api/images')
      .set('Origin', 'http://localhost:1234')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'authorization,content-type,x-filename');
    expect(res.status).toBe(204);
    expect(res.headers['access-control-allow-origin']).toBe('http://localhost:1234');
    expect(res.headers['access-control-allow-headers']).toMatch(/X-Filename/i);
  });

  test('CORS: un origen no autorizado no recibe cabeceras CORS', async () => {
    const res = await request(app).get('/api/health').set('Origin', 'http://sitio-malo.com');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  test('GET / anuncia la versión de package.json (fuente única)', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.version).toBe(require('../package.json').version);
    expect(res.body.version).toMatch(/^\d+\.\d+\.\d+$/);
  });

  test('ruta inexistente devuelve 404 en JSON', async () => {
    const res = await request(app).get('/api/nada');
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/no encontrada/i);
  });
});

describe('Autenticación', () => {
  test('registro rechaza contraseñas cortas', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'kuro', email: 'kuro@test.com', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.details[0].campo).toBe('password');
    expect(db.query).not.toHaveBeenCalled();
  });

  test('registro correcto devuelve usuario y token sin exponer el hash', async () => {
    db.query.mockResolvedValueOnce({
      rows: [{ id_user: USER_ID, username: 'kuro', email: 'kuro@test.com', role: 'user' }],
    });
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'kuro', email: 'KURO@test.com', password: 'clave12345' });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.role).toBe('user');
    expect(JSON.stringify(res.body)).not.toMatch(/password/i);
    // el correo se guarda en minúsculas y la clave como hash
    const params = db.query.mock.calls[0][1];
    expect(params[1]).toBe('kuro@test.com');
    expect(params[2]).not.toBe('clave12345');
  });

  test('registro con correo duplicado devuelve 409', async () => {
    db.query.mockRejectedValueOnce(
      Object.assign(new Error('dup'), { code: '23505', constraint: 'uq_app_user_email' })
    );
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'kuro', email: 'kuro@test.com', password: 'clave12345' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/correo/i);
  });

  test('login con contraseña incorrecta devuelve 401', async () => {
    const hash = await bcrypt.hash('la_correcta', 4);
    db.query.mockResolvedValueOnce({
      rows: [{ id_user: USER_ID, username: 'kuro', email: 'kuro@test.com', role: 'user', password_hash: hash }],
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'kuro@test.com', password: 'otra_clave' });
    expect(res.status).toBe(401);
  });

  test('login correcto devuelve token', async () => {
    const hash = await bcrypt.hash('la_correcta', 4);
    db.query.mockResolvedValueOnce({
      rows: [{ id_user: USER_ID, username: 'kuro', email: 'kuro@test.com', role: 'user', password_hash: hash }],
    });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'kuro@test.com', password: 'la_correcta' });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.password_hash).toBeUndefined();
  });

  test('GET /api/auth/me exige token', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/auth/me con token válido devuelve el usuario y su actividad', async () => {
    db.query
      .mockResolvedValueOnce(authUser('user'))
      .mockResolvedValueOnce({ rows: [{ favorites: 2, comments: 1, ratings: 3 }] });
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('kuro');
    expect(res.body.stats).toEqual({ favorites: 2, comments: 1, ratings: 3 });
  });

  test('cambiar contraseña con la actual incorrecta devuelve 400', async () => {
    const hash = await bcrypt.hash('la_correcta', 4);
    db.query
      .mockResolvedValueOnce(authUser('user'))
      .mockResolvedValueOnce({ rows: [{ password_hash: hash }] });
    const res = await request(app)
      .put('/api/auth/password')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`)
      .send({ current_password: 'otra_clave', new_password: 'nueva_clave_123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/actual/i);
  });

  test('actualizar perfil con nombre inválido devuelve 400', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app)
      .put('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`)
      .send({ username: 'a b' });
    expect(res.status).toBe(400);
  });

  test('token manipulado devuelve 401', async () => {
    const res = await request(app).get('/api/auth/me').set('Authorization', 'Bearer abc.def.ghi');
    expect(res.status).toBe(401);
  });
});

describe('Recetas', () => {
  test('GET /api/recipes devuelve lista paginada', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [{ total: 25 }] })
      .mockResolvedValueOnce({ rows: [{ id_recipe: 1, title: 'Bandeja paisa' }] });
    const res = await request(app).get('/api/recipes?search=ban&page=2&limit=10');
    expect(res.status).toBe(200);
    expect(res.body.pagination).toEqual({ page: 2, limit: 10, total: 25, pages: 3 });
    // el término de búsqueda viaja como parámetro (no concatenado al SQL)
    expect(db.query.mock.calls[0][1]).toEqual(['%ban%']);
    expect(db.query.mock.calls[0][0]).not.toMatch(/ban/);
  });

  test('GET /api/recipes rechaza limit fuera de rango', async () => {
    const res = await request(app).get('/api/recipes?limit=500');
    expect(res.status).toBe(400);
  });

  test('GET /api/recipes/abc devuelve 400', async () => {
    const res = await request(app).get('/api/recipes/abc');
    expect(res.status).toBe(400);
  });

  test('POST /api/recipes sin token devuelve 401', async () => {
    const res = await request(app).post('/api/recipes').send({});
    expect(res.status).toBe(401);
  });

  test('POST /api/recipes con usuario normal devuelve 403', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app)
      .post('/api/recipes')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`)
      .send({ title: 'Ajiaco', id_category: 1, id_region: 1 });
    expect(res.status).toBe(403);
  });

  test('POST /api/recipes como admin valida el cuerpo', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const res = await request(app)
      .post('/api/recipes')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`)
      .send({ title: '', id_category: 'x' });
    expect(res.status).toBe(400);
    expect(db.withTransaction).not.toHaveBeenCalled();
  });
});

describe('Interacciones', () => {
  test('calificar con puntos fuera de 1-5 devuelve 400', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app)
      .put('/api/recipes/1/rating')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`)
      .send({ puntos: 9 });
    expect(res.status).toBe(400);
  });

  test('un usuario no puede borrar el comentario de otro (403)', async () => {
    db.query
      .mockResolvedValueOnce(authUser('user'))
      .mockResolvedValueOnce({ rows: [{ id_user: 'c2d1a1f4-3b5e-4d7a-9c1e-2f8b6a4d9e10' }] });
    const res = await request(app)
      .delete('/api/comments/5')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`);
    expect(res.status).toBe(403);
  });

  test('favoritos exige autenticación', async () => {
    const res = await request(app).get('/api/favorites');
    expect(res.status).toBe(401);
  });
});

// ====================== Panel administrativo ======================
const OTHER_ID = 'c2d1a1f4-3b5e-4d7a-9c1e-2f8b6a4d9e10';
const asUser = () => ({ Authorization: `Bearer ${tokenFor(USER_ID)}` });

describe('Administración de usuarios (solo admin)', () => {
  test('un usuario normal no puede listar usuarios (403)', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app).get('/api/users').set(asUser());
    expect(res.status).toBe(403);
  });

  test('sin token devuelve 401', async () => {
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  test('el admin lista usuarios con paginación', async () => {
    db.query
      .mockResolvedValueOnce(authUser('admin'))
      .mockResolvedValueOnce({ rows: [{ total: 1 }] })
      .mockResolvedValueOnce({ rows: [{ id_user: OTHER_ID, username: 'ana', role: 'user' }] });
    const res = await request(app).get('/api/users?search=an').set(asUser());
    expect(res.status).toBe(200);
    expect(res.body.data[0].username).toBe('ana');
    expect(db.query.mock.calls[1][1]).toEqual(['%an%']);
  });

  test('el admin no puede cambiar su propio rol (400)', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const res = await request(app)
      .put(`/api/users/${USER_ID}/role`).set(asUser()).send({ role: 'user' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/propio rol/i);
  });

  test('rol inválido o id inválido devuelven 400', async () => {
    db.query.mockResolvedValue(authUser('admin'));
    const r1 = await request(app).put(`/api/users/${OTHER_ID}/role`).set(asUser()).send({ role: 'root' });
    const r2 = await request(app).put('/api/users/no-es-uuid/role').set(asUser()).send({ role: 'user' });
    expect(r1.status).toBe(400);
    expect(r2.status).toBe(400);
  });

  test('el admin puede ascender a otro usuario', async () => {
    db.query
      .mockResolvedValueOnce(authUser('admin'))
      .mockResolvedValueOnce({ rows: [{ id_user: OTHER_ID, username: 'ana', role: 'admin' }] });
    const res = await request(app)
      .put(`/api/users/${OTHER_ID}/role`).set(asUser()).send({ role: 'admin' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('admin');
  });

  test('el admin no puede eliminarse a sí mismo (400)', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const res = await request(app).delete(`/api/users/${USER_ID}`).set(asUser());
    expect(res.status).toBe(400);
  });

  test('eliminar un autor de recetas devuelve 409', async () => {
    db.query
      .mockResolvedValueOnce(authUser('admin'))
      .mockRejectedValueOnce(Object.assign(new Error('fk'), { code: '23503' }));
    const res = await request(app).delete(`/api/users/${OTHER_ID}`).set(asUser());
    expect(res.status).toBe(409);
  });
});

describe('Imágenes', () => {
  const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);

  test('subir imagen exige ser admin', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app).post('/api/images').set(asUser())
      .set('Content-Type', 'image/png').send(PNG);
    expect(res.status).toBe(403);
  });

  test('un archivo que dice ser PNG pero no lo es se rechaza (400)', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const res = await request(app).post('/api/images').set(asUser())
      .set('Content-Type', 'image/png').send(Buffer.from('<script>alert(1)</script>'));
    expect(res.status).toBe(400);
  });

  test('tipo de contenido no permitido devuelve 415', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const res = await request(app).post('/api/images').set(asUser())
      .set('Content-Type', 'image/svg+xml').send('<svg/>');
    expect(res.status).toBe(415);
  });

  test('imagen mayor a 2 MB devuelve 413', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    const big = Buffer.concat([PNG, Buffer.alloc(3 * 1024 * 1024)]);
    const res = await request(app).post('/api/images').set(asUser())
      .set('Content-Type', 'image/png').send(big);
    expect(res.status).toBe(413);
  });

  test('el admin sube un PNG válido y recibe su URL', async () => {
    db.query
      .mockResolvedValueOnce(authUser('admin'))
      .mockResolvedValueOnce({ rows: [{ id_image: 7, filename: 'a.png', mime_type: 'image/png', size_bytes: 40 }] });
    const res = await request(app).post('/api/images').set(asUser())
      .set('Content-Type', 'image/png').set('X-Filename', encodeURIComponent('a.png')).send(PNG);
    expect(res.status).toBe(201);
    expect(res.body.url).toBe('/api/images/7');
  });

  test('GET /api/images/:id es público, con caché y CORP cross-origin', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ mime_type: 'image/png', data: PNG }] });
    const res = await request(app).get('/api/images/7');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['cross-origin-resource-policy']).toBe('cross-origin');
    expect(res.headers['cache-control']).toMatch(/immutable/);
  });

  test('no se puede borrar una imagen en uso (409)', async () => {
    db.query
      .mockResolvedValueOnce(authUser('admin'))
      .mockResolvedValueOnce({ rows: [{ n: 2 }] });
    const res = await request(app).delete('/api/images/7').set(asUser());
    expect(res.status).toBe(409);
  });
});

describe('Estadísticas', () => {
  test('un usuario normal no accede (403)', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app).get('/api/stats').set(asUser());
    expect(res.status).toBe(403);
  });

  test('el admin recibe totales y series', async () => {
    db.query.mockResolvedValueOnce(authUser('admin'));
    db.query.mockResolvedValueOnce({ rows: [{ users: 3, recipes: 5 }] });
    for (let i = 0; i < 7; i++) db.query.mockResolvedValueOnce({ rows: [] });
    const res = await request(app).get('/api/stats').set(asUser());
    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({ users: 3, recipes: 5 });
    expect(Object.keys(res.body)).toEqual(expect.arrayContaining([
      'recipes_by_category', 'recipes_by_region', 'top_rated', 'most_favorited',
      'new_users', 'recent_comments', 'signups_30d',
    ]));
  });
});
