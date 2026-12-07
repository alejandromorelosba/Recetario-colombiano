-- =====================================================================
-- Seguridad en Supabase para esta arquitectura
--
-- La API (Express) se conecta con el rol "postgres" y maneja sus propios usuarios
-- (bcrypt + JWT). Por eso NADIE más debe poder tocar las tablas desde internet:
-- se activa RLS sin políticas (deniega todo a anon/authenticated) y se retiran
-- los permisos. El rol postgres ignora RLS, así que la API no se ve afectada.
--
-- Ejecutar DESPUÉS del esquema. Reemplaza a recetario_colombiano_supabase_rls.sql.
-- Es seguro en PostgreSQL normal (si no existen los roles de Supabase, los omite).
-- =====================================================================

-- Si ejecutaste el archivo RLS anterior, desvincula de Supabase Auth
-- (si no, el registro por la API falla):
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN
    EXECUTE 'DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users';
  END IF;
END $$;
ALTER TABLE app_user DROP CONSTRAINT IF EXISTS fk_app_user_auth;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'app_user','category','region','recipe','ingredient','recipe_ingredients',
    'recipe_cooking_method','comment','favoritos','calificacion','image'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
  END IF;
END $$;
