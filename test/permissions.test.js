// Matriz de permisos: cada ruta protegida se prueba como anónimo, usuario normal y administrador,
// y se comprueban tokens manipulados. Valida que la seguridad la aplica el BACKEND.
jest.mock('../src/Services/db', () => ({
  query: jest.fn(),
  withTransaction: jest.fn(),
  pool: { end: jest.fn() },
}));

const request = require('supertest');
const jwt = require('jsonwebtoken');
const db = require('../src/Services/db');
const app = require('../src/Services/app');

const ID = '8a972af7-56a2-4bac-be53-962f5e94893d';
const OTHER = 'c2d1a1f4-3b5e-4d7a-9c1e-2f8b6a4d9e10';
const SECRET = process.env.JWT_SECRET;
const token = (opts = {}, secret = SECRET) => jwt.sign({ sub: ID }, secret, { expiresIn: '1h', ...opts });

// Primera consulta = el usuario autenticado según la BD; las demás devuelven vacío
function asRole(role) {
  db.query.mockReset();
  db.withTransaction.mockReset();
  db.withTransaction.mockResolvedValue(1);
  db.query
    .mockResolvedValueOnce({ rows: [{ id_user: ID, username: 'kuro', email: 'k@t.com', role }] })
    .mockResolvedValue({ rows: [], rowCount: 0 });
}
function anon() {
  db.query.mockReset();
  db.query.mockResolvedValue({ rows: [], rowCount: 0 });
}
const call = (m, p, tok) => {
  const r = request(app)[m](p);
  if (tok) r.set('Authorization', `Bearer ${tok}`);
  return ['post', 'put'].includes(m) ? r.send({}) : r;
};

const ADMIN_ONLY = [
  ['post', '/api/categories'], ['put', '/api/categories/1'], ['delete', '/api/categories/1'],
  ['post', '/api/regions'], ['put', '/api/regions/1'], ['delete', '/api/regions/1'],
  ['post', '/api/ingredients'], ['put', '/api/ingredients/1'], ['delete', '/api/ingredients/1'],
  ['post', '/api/recipes'], ['put', '/api/recipes/1'], ['delete', '/api/recipes/1'],
  ['get', '/api/stats'], ['get', '/api/users'],
  ['put', `/api/users/${OTHER}/role`], ['delete', `/api/users/${OTHER}`],
  ['get', '/api/images'], ['post', '/api/images'], ['delete', '/api/images/1'],
];
const LOGGED_IN = [
  ['get', '/api/auth/me'], ['put', '/api/auth/me'], ['put', '/api/auth/password'],
  ['post', '/api/recipes/1/comments'], ['delete', '/api/comments/1'],
  ['put', '/api/recipes/1/rating'], ['delete', '/api/recipes/1/rating'],
  ['get', '/api/favorites'], ['put', '/api/favorites/1'], ['delete', '/api/favorites/1'],
];
const PUBLIC = [
  ['get', '/api/health'], ['get', '/api/categories'], ['get', '/api/regions'], ['get', '/api/ingredients'],
  ['get', '/api/categories/1'], ['get', '/api/recipes'], ['get', '/api/recipes/1'],
  ['get', '/api/recipes/1/comments'], ['get', '/api/recipes/1/rating'], ['get', '/api/images/1'],
];

describe.each(ADMIN_ONLY)('solo admin: %s %s', (method, path) => {
  test('anónimo → 401', async () => { anon(); expect((await call(method, path)).status).toBe(401); });
  test('usuario normal → 403', async () => { asRole('user'); expect((await call(method, path, token())).status).toBe(403); });
  test('admin → pasa el control de acceso', async () => {
    asRole('admin');
    const s = (await call(method, path, token())).status;
    expect([401, 403]).not.toContain(s);
  });
});

describe.each(LOGGED_IN)('requiere sesión: %s %s', (method, path) => {
  test('anónimo → 401', async () => { anon(); expect((await call(method, path)).status).toBe(401); });
  test('usuario normal → pasa el control de acceso', async () => {
    asRole('user');
    expect([401, 403]).not.toContain((await call(method, path, token())).status);
  });
});

describe.each(PUBLIC)('público: %s %s', (method, path) => {
  test('anónimo → no se exige sesión', async () => {
    anon();
    expect([401, 403]).not.toContain((await call(method, path)).status);
  });
});

describe('tokens manipulados o inválidos (sobre una ruta de admin)', () => {
  const casos = {
    'firmado con otro secreto': () => token({}, 'otro_secreto_distinto_de_mas_de_32_caracteres!!'),
    'vencido': () => token({ expiresIn: -10 }),
    'sin firma (alg none)': () => `${Buffer.from('{"alg":"none","typ":"JWT"}').toString('base64url')}.${Buffer.from(JSON.stringify({ sub: ID, role: 'admin' })).toString('base64url')}.`,
    'basura': () => 'esto.no.es.un.jwt',
  };
  test.each(Object.keys(casos))('%s → 401', async (nombre) => {
    anon();
    expect((await call('get', '/api/stats', casos[nombre]())).status).toBe(401);
  });

  test('token válido de un usuario eliminado → 401', async () => {
    db.query.mockReset();
    db.query.mockResolvedValueOnce({ rows: [] });
    expect((await call('get', '/api/stats', token())).status).toBe(401);
  });

  test('el rol dentro del token NO se respeta: manda la base de datos', async () => {
    asRole('user'); // la BD dice "user" aunque el token afirme "admin"
    const falso = jwt.sign({ sub: ID, role: 'admin' }, SECRET, { expiresIn: '1h' });
    expect((await call('get', '/api/stats', falso)).status).toBe(403);
  });

  test('sin prefijo Bearer → 401', async () => {
    anon();
    const res = await request(app).get('/api/stats').set('Authorization', token());
    expect(res.status).toBe(401);
  });
});

describe('inyección y entradas hostiles', () => {
  test('SQL en el buscador viaja como parámetro, nunca en la consulta', async () => {
    anon();
    db.query.mockResolvedValueOnce({ rows: [{ total: 0 }] }).mockResolvedValueOnce({ rows: [] });
    const evil = "'; DROP TABLE recipe; --";
    const res = await request(app).get('/api/recipes').query({ search: evil });
    expect(res.status).toBe(200);
    expect(db.query.mock.calls.every(([sql]) => !sql.includes('DROP TABLE'))).toBe(true);
    expect(db.query.mock.calls[0][1][0]).toContain('DROP TABLE');
  });
  test('JSON malformado → 400 (no 500)', async () => {
    anon();
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    expect(res.status).toBe(400);
  });
  test('cuerpo gigante → 413', async () => {
    anon();
    const res = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(2 * 1024 * 1024) });
    expect(res.status).toBe(413);
  });
  test('ID de ruta no numérico → 400', async () => {
    anon();
    expect((await request(app).get('/api/recipes/1;DROP')).status).toBe(400);
  });
  test('las respuestas de error no revelan trazas ni SQL', async () => {
    db.query.mockReset();
    db.query.mockRejectedValue(Object.assign(new Error('relation "secret_table" does not exist at /srv/app/db.js:42'), { code: '42P01' }));
    const res = await request(app).get('/api/categories');
    expect(res.status).toBe(500);
    expect(JSON.stringify(res.body)).not.toMatch(/secret_table|\/srv\/app|stack/i);
  });
  test('cabeceras de seguridad presentes (helmet)', async () => {
    anon();
    const res = await request(app).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['strict-transport-security']).toBeDefined();
  });
});
