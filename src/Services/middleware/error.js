const { ZodError } = require('zod');
const config = require('../config');
const { HttpError } = require('../utils/errors');

const CONSTRAINT_MESSAGES = {
  uq_app_user_username: 'El nombre de usuario ya está en uso',
  uq_app_user_email: 'El correo ya está registrado',
  recipe_ingredients_pkey: 'Hay ingredientes repetidos en la receta',
  uq_cooking_step: 'Hay pasos con el mismo orden en la receta',
  category_category_name_key: 'Ya existe una categoría con ese nombre',
  region_region_name_key: 'Ya existe una región con ese nombre',
  ingredient_ingredient_name_key: 'Ya existe un ingrediente con ese nombre',
};

function notFound(req, res) {
  res.status(404).json({ error: `Ruta no encontrada: ${req.method} ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Datos inválidos',
      details: err.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })),
    });
  }
  if (err instanceof HttpError) {
    return res
      .status(err.status)
      .json({ error: err.message, ...(err.details && { details: err.details }) });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON inválido en el cuerpo de la petición' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Cuerpo de la petición demasiado grande' });
  }

  // Errores de PostgreSQL
  if (err.code === '23505') {
    return res
      .status(409)
      .json({ error: CONSTRAINT_MESSAGES[err.constraint] || 'Ya existe un registro con esos datos' });
  }
  if (err.code === '23503') {
    const enUso = /is still referenced/i.test(err.detail || '');
    return enUso
      ? res.status(409).json({ error: 'No se puede eliminar: el registro está en uso' })
      : res
          .status(400)
          .json({ error: 'Referencia inválida: la categoría, región o ingrediente no existe' });
  }
  if (['22P02', '22003', '22001'].includes(err.code)) {
    return res.status(400).json({ error: 'Valor inválido o fuera de rango' });
  }

  if (config.NODE_ENV !== 'test') console.error('Error no controlado:', err.message);
  res.status(500).json({ error: 'Error interno del servidor' });
}

module.exports = { notFound, errorHandler };
