-- =====================================================================
-- Recetario Colombiano - Esquema COMPLETO (PostgreSQL 13+ / Supabase)
-- Para una base NUEVA. Si ya tienes el esquema inicial, ejecuta solo
-- database/migrations/001_admin_features.sql
-- Convenciones: minusculas, snake_case (Postgres convierte a minusculas
-- los nombres sin comillas, por eso se evita CamelCase).
-- NOTA: no incluye CREATE DATABASE (en Supabase la base ya existe).
-- =====================================================================

-- ---------------------------------------------------------------------
-- Funcion auxiliar: actualiza update_time en cada UPDATE
-- (reemplaza ON UPDATE CURRENT_TIMESTAMP de MySQL)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_update_time()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.update_time := now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------
-- app_user  (antes: User; "user" es palabra reservada en PostgreSQL)
-- id_user es UUID para coincidir con auth.users de Supabase.
-- password_hash es opcional: con Supabase Auth las credenciales las
-- gestiona Supabase y esta columna no se usa.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS app_user (
  id_user        uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
  username       varchar(45)  NOT NULL,
  email          varchar(120) NOT NULL,
  password_hash  varchar(255),
  role           text         NOT NULL DEFAULT 'user',
  create_time    timestamptz  NOT NULL DEFAULT now(),
  CONSTRAINT ck_app_user_role CHECK (role IN ('user', 'admin'))
);
-- Unicos sin distinguir mayusculas/minusculas
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_user_username ON app_user (lower(username));
CREATE UNIQUE INDEX IF NOT EXISTS uq_app_user_email    ON app_user (lower(email));

COMMENT ON COLUMN app_user.password_hash IS 'Solo si se usa autenticacion propia: guardar HASH (bcrypt/argon2), nunca texto plano';

-- ---------------------------------------------------------------------
-- category
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS category (
  id_category           integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  category_name         varchar(60) NOT NULL UNIQUE,
  category_description  varchar(255)
);

-- ---------------------------------------------------------------------
-- region
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS region (
  id_region    integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  region_name  varchar(60) NOT NULL UNIQUE
);

-- ---------------------------------------------------------------------
-- recipe
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recipe (
  id_recipe     integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title         varchar(120) NOT NULL,
  imagen        varchar(255),
  intro         text,
  history       text,
  side_dish     varchar(255),
  servings      smallint,
  create_time   timestamptz  NOT NULL DEFAULT now(),
  update_time   timestamptz  NOT NULL DEFAULT now(),
  id_author     uuid         NOT NULL,
  id_category   integer      NOT NULL,
  id_region     integer      NOT NULL,
  CONSTRAINT ck_recipe_servings CHECK (servings IS NULL OR servings > 0),
  CONSTRAINT fk_recipe_author   FOREIGN KEY (id_author)
    REFERENCES app_user (id_user) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_recipe_category FOREIGN KEY (id_category)
    REFERENCES category (id_category) ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_recipe_region   FOREIGN KEY (id_region)
    REFERENCES region (id_region) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_recipe_title    ON recipe (title);
CREATE INDEX IF NOT EXISTS idx_recipe_author   ON recipe (id_author);
CREATE INDEX IF NOT EXISTS idx_recipe_category ON recipe (id_category);
CREATE INDEX IF NOT EXISTS idx_recipe_region   ON recipe (id_region);

DROP TRIGGER IF EXISTS trg_recipe_update_time ON recipe;
CREATE TRIGGER trg_recipe_update_time
  BEFORE UPDATE ON recipe
  FOR EACH ROW EXECUTE FUNCTION set_update_time();

-- ---------------------------------------------------------------------
-- ingredient (catalogo sin repeticiones)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ingredient (
  id_ingredient    integer     GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  ingredient_name  varchar(80) NOT NULL UNIQUE
);

-- ---------------------------------------------------------------------
-- recipe_ingredients (tabla puente N:M)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recipe_ingredients (
  id_recipe      integer NOT NULL,
  id_ingredient  integer NOT NULL,
  quantity       numeric(8,2),
  unit           varchar(30),
  note           varchar(255),
  PRIMARY KEY (id_recipe, id_ingredient),
  CONSTRAINT ck_recipe_ingredients_qty CHECK (quantity IS NULL OR quantity > 0),
  CONSTRAINT fk_ri_recipe     FOREIGN KEY (id_recipe)
    REFERENCES recipe (id_recipe) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_ri_ingredient FOREIGN KEY (id_ingredient)
    REFERENCES ingredient (id_ingredient) ON UPDATE CASCADE ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS idx_ri_ingredient ON recipe_ingredients (id_ingredient);

COMMENT ON COLUMN recipe_ingredients.unit IS 'g, kg, taza, cucharada, unidad...';
COMMENT ON COLUMN recipe_ingredients.note IS 'picado, al gusto, etc.';

-- ---------------------------------------------------------------------
-- recipe_cooking_method (pasos de preparacion ordenados)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recipe_cooking_method (
  id_cooking_method    integer  GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  id_recipe            integer  NOT NULL,
  step_order           smallint NOT NULL,
  cooking_description  text     NOT NULL,
  cooking_time_min     smallint,
  cooking_img          varchar(255),
  CONSTRAINT uq_cooking_step UNIQUE (id_recipe, step_order),
  CONSTRAINT ck_cooking_step_order CHECK (step_order > 0),
  CONSTRAINT ck_cooking_time CHECK (cooking_time_min IS NULL OR cooking_time_min >= 0),
  CONSTRAINT fk_rcm_recipe FOREIGN KEY (id_recipe)
    REFERENCES recipe (id_recipe) ON UPDATE CASCADE ON DELETE CASCADE
);

COMMENT ON COLUMN recipe_cooking_method.cooking_time_min IS 'Minutos';

-- ---------------------------------------------------------------------
-- comment
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS comment (
  id_comment    integer      GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_comment  varchar(500) NOT NULL,
  create_time   timestamptz  NOT NULL DEFAULT now(),
  id_user       uuid         NOT NULL,
  id_recipe     integer      NOT NULL,
  CONSTRAINT fk_comment_user   FOREIGN KEY (id_user)
    REFERENCES app_user (id_user) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_comment_recipe FOREIGN KEY (id_recipe)
    REFERENCES recipe (id_recipe) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_comment_user   ON comment (id_user);
CREATE INDEX IF NOT EXISTS idx_comment_recipe ON comment (id_recipe, create_time);

-- ---------------------------------------------------------------------
-- favoritos (un usuario no repite la misma receta)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS favoritos (
  id_user      uuid        NOT NULL,
  id_recipe    integer     NOT NULL,
  create_time  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_user, id_recipe),
  CONSTRAINT fk_favoritos_user   FOREIGN KEY (id_user)
    REFERENCES app_user (id_user) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_favoritos_recipe FOREIGN KEY (id_recipe)
    REFERENCES recipe (id_recipe) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_favoritos_recipe ON favoritos (id_recipe);

-- ---------------------------------------------------------------------
-- calificacion (una por usuario y receta, de 1 a 5)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS calificacion (
  id_user      uuid        NOT NULL,
  id_recipe    integer     NOT NULL,
  puntos       smallint    NOT NULL,
  create_time  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (id_user, id_recipe),
  CONSTRAINT ck_calificacion_puntos CHECK (puntos BETWEEN 1 AND 5),
  CONSTRAINT fk_calificacion_user   FOREIGN KEY (id_user)
    REFERENCES app_user (id_user) ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_calificacion_recipe FOREIGN KEY (id_recipe)
    REFERENCES recipe (id_recipe) ON UPDATE CASCADE ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS idx_calificacion_recipe ON calificacion (id_recipe);

-- ---------------------------------------------------------------------
-- Vista: recetas con promedio de calificaciones
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vista_receta_resumen AS
SELECT r.id_recipe,
       r.title,
       c.category_name,
       g.region_name,
       ROUND(AVG(k.puntos), 1) AS promedio_puntos,
       COUNT(k.id_user)        AS total_calificaciones
FROM recipe r
JOIN category c ON c.id_category = r.id_category
JOIN region   g ON g.id_region   = r.id_region
LEFT JOIN calificacion k ON k.id_recipe = r.id_recipe
GROUP BY r.id_recipe, r.title, c.category_name, g.region_name;

-- ---------------------------------------------------------------------
-- Datos iniciales (se pueden ejecutar varias veces sin duplicar)
-- ---------------------------------------------------------------------
INSERT INTO region (region_name) VALUES
  ('Caribe'), ('Andina'), ('Pacifica'), ('Orinoquia'), ('Amazonia'), ('Insular')
ON CONFLICT (region_name) DO NOTHING;

INSERT INTO category (category_name, category_description) VALUES
  ('Entrada',      'Platos para abrir la comida'),
  ('Plato fuerte', 'Platos principales'),
  ('Sopa',         'Sopas, sancochos y caldos'),
  ('Postre',       'Dulces y postres'),
  ('Bebida',       'Bebidas tradicionales')
ON CONFLICT (category_name) DO NOTHING;


-- ---------------------------------------------------------------------
-- Ampliaciones para el panel administrativo (ver migrations/001)
-- ---------------------------------------------------------------------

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
