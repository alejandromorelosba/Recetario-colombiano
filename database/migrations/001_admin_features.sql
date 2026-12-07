-- =====================================================================
-- Migración 001 — funciones del panel administrativo
-- Idempotente: se puede ejecutar varias veces. Pegar en el SQL Editor de Supabase
-- (o psql) sobre una base que YA tiene el esquema inicial.
-- =====================================================================

-- Datos curiosos de la receta (uno por línea)
ALTER TABLE recipe ADD COLUMN IF NOT EXISTS curiosities text;

-- Imágenes de recetas, guardadas en la base de datos (persisten en Render,
-- que no conserva archivos en disco). Se sirven por GET /api/images/:id
CREATE TABLE IF NOT EXISTS image (
  id_image     integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  filename     varchar(255) NOT NULL,
  mime_type    varchar(50)  NOT NULL,
  size_bytes   integer      NOT NULL,
  data         bytea        NOT NULL,
  created_by   uuid,
  create_time  timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_image_mime CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT fk_image_user FOREIGN KEY (created_by)
    REFERENCES app_user (id_user) ON UPDATE CASCADE ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS idx_image_created ON image (create_time DESC);

-- Categoría usada por la página "Aperitivos"
INSERT INTO category (category_name, category_description)
VALUES ('Aperitivos', 'Pasabocas y entradas para compartir')
ON CONFLICT (category_name) DO NOTHING;
