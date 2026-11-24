// Pruebas con la base de datos simulada (mock de ../src/db): no necesitan PostgreSQL.
jest.mock('../src/db', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
  pool: { end: jest.fn() },
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const db = require('../src/db');
const app = require('../src/app');

const tokenFor = (id) => jwt.sign({ sub: id }, process.env.JWT_SECRET, { expiresIn: '1h' });
const USER_ID = '11111111-1111-1111-1111-111111111111';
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

  test('GET /api/auth/me con token válido devuelve el usuario', async () => {
    db.query.mockResolvedValueOnce(authUser('user'));
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenFor(USER_ID)}`);
    expect(res.status).toBe(200);
    expect(res.body.user.username).toBe('kuro');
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
      .mockResolvedValueOnce({ rows: [{ id_user: '22222222-2222-2222-2222-222222222222' }] });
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
