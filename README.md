# Recetario Colombiano

Aplicación web de recetas tradicionales colombianas: catálogo con búsqueda y filtros, detalle de receta,
favoritas, calificaciones y comentarios, perfil de usuario y panel administrativo.

| Capa | Tecnología |
|---|---|
| Frontend | React 19 + Parcel (aplicación multipágina), CSS propio, responsive |
| Backend | Node.js + Express 5, JWT, bcrypt, zod, helmet, rate-limit |
| Base de datos | PostgreSQL (Supabase) |
| Móvil | Capacitor (carpeta `dist`) |

## Estructura

```
database/                 schema.sql, migrations/, supabase_security.sql, seed-data/
public/                   imágenes estáticas del sitio
src/
  *.html                  una entrada por página (Parcel las toma por glob)
  lib/                    config, api (cliente HTTP), session, auth, hooks, format   ← frontend
  componets/              NavBar, Layout, Footer, ui, catalog, descricion (tarjetas), commentarios, admin
  pages/                  home, catalog, Recipe, Aperitivos, Postres, Departamentos, Contactos,
                          login, Registrar, user, Admin (dashboard y secciones)
  Services/               API Express (app, config, db, middleware, routes, utils)    ← backend
  scripts/                seed.js, make-admin.js, smoke-test.js
test/                     pruebas Jest + Supertest (BD simulada) y test/e2e/ (Playwright en navegador)
docs/                     AUDITORIA.md y VERIFICACION.md
docs/AUDITORIA.md         informe de la auditoría inicial
```

> El frontend **nunca** importa `src/Services/*` (contiene secretos y código de Node). Su configuración
> está en `src/lib/config.js`.

## Puesta en marcha

```bash
npm install
cp .env.example .env        # completa DATABASE_URL, JWT_SECRET, etc.
```

1. **Base de datos:** en el SQL Editor de Supabase (o `psql`) ejecuta
   - base **nueva**: `database/schema.sql`, y luego `database/supabase_security.sql`;
   - base que **ya tenía** el esquema anterior: `database/migrations/001_admin_features.sql` y luego `database/supabase_security.sql`.
2. **Administrador y datos:**
   ```bash
   npm run api                                   # en otra terminal, para poder registrarte
   # regístrate en http://localhost:1234/Registrar.html y luego:
   npm run make-admin -- tu_correo@ejemplo.com
   npm run seed                                  # carga la receta "Arroz con pollo" (antes escrita a mano en HTML)
   ```
3. **Desarrollo:** `npm run dev` (API en `:3000` con recarga + frontend en `:1234`).

| Script | Qué hace |
|---|---|
| `npm run dev` | API + frontend en desarrollo |
| `npm run api` | Solo la API (`src/Services/server.js`) |
| `npm start` | Solo el frontend (servidor de Parcel) |
| `npm run build` | Compila el frontend a `dist/` |
| `npm test` | 142 pruebas del backend (incluye la matriz de permisos; no necesitan base de datos) |
| `npm run smoke` | 70 comprobaciones contra una API y una BD reales (**solo desarrollo**) |
| `npm run make-admin -- correo` | Convierte un usuario en administrador |
| `npm run seed [-- correo]` | Carga el contenido inicial (idempotente) |

## Variables de entorno

Ver `.env.example`. Las dos que importan al desplegar:

- `API_URL` (frontend): URL pública de la API. Se incrusta **al compilar**, así que hay que definirla antes de `npm run build`.
- `FRONTEND_URL` (API): origen(es) del frontend permitidos por CORS, sin `/` final.

> `DATABASE_URL` debe ser la cadena del **Session pooler** de Supabase: Render no soporta IPv6 y la conexión directa falla.
> No imprimas `DATABASE_URL` en logs y no subas `.env` a GitHub.

## Despliegue en Render

**API (Web Service):** Build `npm install` · Start `npm run api` · variables `DATABASE_URL`, `JWT_SECRET`, `FRONTEND_URL`, `NODE_ENV=production`.
Comprueba `https://TU-API.onrender.com/api/health`.

**Frontend (Static Site):** Build `npm install && npm run build` · Publish directory `dist` · variable `API_URL=https://TU-API.onrender.com`.

Las imágenes de las recetas se guardan en PostgreSQL (tabla `image`), por lo que **no se pierden** en Render, que no conserva archivos en disco.

## Pruebas

Ver `docs/VERIFICACION.md`: resultados, evidencias y cómo repetirlas (Jest, `npm run smoke`, y los recorridos en navegador de `test/e2e/`).

## Funcionalidades

**Público:** inicio, catálogo (búsqueda, categorías, región, orden, paginación), Aperitivos/Postres/Departamentos (mismo catálogo con filtro fijo), detalle con ingredientes, pasos, tiempo total, porciones, historia, acompañantes y datos curiosos.
**Usuario registrado:** favoritas, calificación 1–5, comentarios, perfil (cambiar nombre y contraseña, ver actividad).
**Administrador** (`/Admin.html`): resumen con estadísticas · CRUD de recetas con editor de ingredientes y pasos · categorías, regiones e ingredientes · usuarios y roles · galería de imágenes.

## API

Autenticación por `Authorization: Bearer <token>`. 🔒 = sesión, 🛡️ = administrador (**validado en el servidor en cada petición**).

| Ruta | Acceso |
|---|---|
| `POST /api/auth/register` · `POST /api/auth/login` | público |
| `GET/PUT /api/auth/me` · `PUT /api/auth/password` | 🔒 |
| `GET /api/categories`, `/regions`, `/ingredients` (+ `/:id`) | público |
| `POST/PUT/DELETE` sobre esos recursos | 🛡️ |
| `GET /api/recipes` (`search`, `category`, `region`, `sort`, `page`, `limit`) · `GET /api/recipes/:id` | público |
| `POST/PUT/DELETE /api/recipes` | 🛡️ |
| `GET /api/recipes/:id/comments` · `GET /api/recipes/:id/rating` | público |
| `POST /api/recipes/:id/comments` · `DELETE /api/comments/:id` (autor o admin) | 🔒 |
| `PUT/DELETE /api/recipes/:id/rating` | 🔒 |
| `GET /api/favorites` · `PUT/DELETE /api/favorites/:idRecipe` | 🔒 |
| `GET /api/images/:id` | público |
| `POST /api/images` (JPG/PNG/WebP, máx. 2 MB) · `GET /api/images` · `DELETE /api/images/:id` | 🛡️ |
| `GET /api/stats` | 🛡️ |
| `GET /api/users` · `PUT /api/users/:id/role` · `DELETE /api/users/:id` | 🛡️ |
| `GET /api/health` | público |

Errores: siempre JSON `{ "error": "mensaje" }`. Códigos: 400 datos inválidos · 401 sin sesión · 403 sin permiso · 404 · 409 duplicado/en uso · 413 archivo grande · 429 demasiados intentos.

## Seguridad

Contraseñas con bcrypt · JWT firmado · el rol se lee de la BD en cada petición (quitar el rol admin surte efecto de inmediato) ·
un admin no puede cambiar su propio rol ni borrarse · consultas parametrizadas · imágenes validadas por su firma real ·
helmet, CORS por lista blanca, límites de peticiones · RLS activado sin políticas en Supabase (solo la API accede a los datos).
