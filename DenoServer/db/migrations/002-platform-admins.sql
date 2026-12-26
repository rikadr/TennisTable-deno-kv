-- Adds the table for platform admins and the first platform admin.
-- Write your own username and password in the INSERT before you run it one time
-- in the Supabase SQL editor. Do not save the password in the editor or in git.

BEGIN;

-- Can manage all tenants. Has no relation to the users of a tenant.
CREATE TABLE platform_admins (
  username   TEXT PRIMARY KEY,
  password   TEXT NOT NULL, -- bcrypt hash
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON platform_admins TO service_role;

-- Supabase has pgcrypto in the schema "extensions".
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
INSERT INTO platform_admins (username, password)
VALUES ('YOUR_USERNAME', extensions.crypt('YOUR_PASSWORD', extensions.gen_salt('bf', 10)));

-- Stops the script if you did not write your own values.
DO $$
BEGIN
  IF EXISTS (
    SELECT FROM platform_admins
    WHERE username = 'YOUR_' || 'USERNAME' OR password = extensions.crypt('YOUR_' || 'PASSWORD', password)
  ) THEN
    RAISE EXCEPTION 'Write your own username and password in the INSERT';
  END IF;
END $$;

COMMIT;

NOTIFY pgrst, 'reload schema';

-- Check the result:
SELECT username, created_at FROM platform_admins;
