require('dotenv').config({ quiet: true });
const { z } = require('zod');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string({ error: 'DATABASE_URL es obligatoria' }).min(1, 'DATABASE_URL es obligatoria'),
  JWT_SECRET: z
    .string({ error: 'JWT_SECRET es obligatorio (mínimo 32 caracteres)' })
    .min(32, 'JWT_SECRET debe tener al menos 32 caracteres'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  FRONTEND_URL: z.string().default('http://localhost:1234'),
  DB_SSL: z.enum(['true', 'false']).optional(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error('Configuracion invalida (revisa tus variables de entorno):');
  parsed.error.issues.forEach((i) => console.error(` - ${i.path.join('.')}: ${i.message}`));
  process.exit(1);
}

const config = parsed.data;
config.allowedOrigins = config.FRONTEND_URL.split(',')
  .map((o) => o.trim().replace(/\/+$/, ''))
  .filter(Boolean);

module.exports = config;
