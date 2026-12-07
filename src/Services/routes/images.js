// Imágenes de recetas guardadas en PostgreSQL (persisten en Render, sin disco).
// Subida:  POST /api/images con el archivo en el cuerpo (Content-Type image/jpeg|png|webp)
const express = require('express');
const db = require('../db');
const { HttpError, asyncHandler, parseId } = require('../utils/errors');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB
const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

// Se comprueba el contenido real (firma del archivo), no solo el Content-Type que declara el cliente
function detectMime(buf) {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

const urlFor = (id) => `/api/images/${id}`;

// POST /api/images  (admin)
router.post(
  '/',
  requireAdmin,
  express.raw({ type: TYPES, limit: MAX_BYTES }),
  asyncHandler(async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new HttpError(415, 'Envía la imagen con Content-Type image/jpeg, image/png o image/webp');
    }
    const mime = detectMime(req.body);
    if (!mime) throw new HttpError(400, 'El archivo no es una imagen JPG, PNG o WebP válida');

    let filename = 'imagen';
    try {
      filename = decodeURIComponent(req.get('x-filename') || 'imagen');
    } catch {
      /* nombre inválido: se usa el predeterminado */
    }
    filename = filename.replace(/[\\/]/g, '_').slice(0, 255) || 'imagen';

    const { rows } = await db.query(
      `INSERT INTO image (filename, mime_type, size_bytes, data, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id_image, filename, mime_type, size_bytes, create_time`,
      [filename, mime, req.body.length, req.body, req.user.id_user]
    );
    res.status(201).json({ ...rows[0], url: urlFor(rows[0].id_image) });
  })
);

// GET /api/images  (admin) — galería, sin los bytes
router.get(
  '/',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const { rows } = await db.query(
      `SELECT i.id_image, i.filename, i.mime_type, i.size_bytes, i.create_time,
              (SELECT COUNT(*)::int FROM recipe r
                WHERE r.imagen = '/api/images/' || i.id_image::text) AS used_by
         FROM image i ORDER BY i.create_time DESC, i.id_image DESC LIMIT 200`
    );
    res.json(rows.map((r) => ({ ...r, url: urlFor(r.id_image) })));
  })
);

// GET /api/images/:id  (público). El id nunca cambia de contenido → caché larga.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const { rows } = await db.query('SELECT mime_type, data FROM image WHERE id_image = $1', [id]);
    if (!rows[0]) throw new HttpError(404, 'Imagen no encontrada');
    res.set({
      'Content-Type': rows[0].mime_type,
      'Cache-Control': 'public, max-age=31536000, immutable',
      // helmet bloquea por defecto que otro origen (el frontend) cargue el recurso
      'Cross-Origin-Resource-Policy': 'cross-origin',
    });
    res.send(rows[0].data);
  })
);

// DELETE /api/images/:id  (admin) — no se borra si alguna receta la usa
router.delete(
  '/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const used = await db.query('SELECT COUNT(*)::int AS n FROM recipe WHERE imagen = $1', [urlFor(id)]);
    if (used.rows[0].n > 0) {
      throw new HttpError(409, `La imagen la usan ${used.rows[0].n} receta(s): cámbiala primero`);
    }
    const { rowCount } = await db.query('DELETE FROM image WHERE id_image = $1', [id]);
    if (!rowCount) throw new HttpError(404, 'Imagen no encontrada');
    res.status(204).end();
  })
);

module.exports = router;
