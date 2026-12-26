-- Adds the tenants table and one row for each client that exists today.
-- Run it one time in the Supabase SQL editor. It does not change other tables.

BEGIN;

CREATE TABLE tenants (
  id                    TEXT PRIMARY KEY,
  slug                  TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name                  TEXT NOT NULL,
  title                 TEXT NOT NULL DEFAULT 'Tennis🏆💔Table',
  favicon               TEXT NOT NULL DEFAULT '🏓',
  theme                 TEXT NOT NULL DEFAULT 'default',
  game_limit_for_ranked INTEGER NOT NULL DEFAULT 5 CHECK (game_limit_for_ranked >= 0),
  status                TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- No policies: only the secret key of the server has access.
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
-- Supabase does not always give the secret key access to a new table.
GRANT SELECT, INSERT, UPDATE ON tenants TO service_role;

-- The data of Skimore has the client_id 'tryvann'.
INSERT INTO tenants (id, slug, name, title, favicon, theme, game_limit_for_ranked) VALUES
  ('optio',       'optio',       'Optio',       'Tennis🏆💔Table',            '🏓', 'optio',       30),
  ('tryvann',     'skimore',     'Skimore',     'SKIMORE - Ping pong klubb', '❄',  'skimore',     5),
  ('deepinsight', 'deepinsight', 'Deepinsight', 'Deepinsight - bordtennis',  '🔮', 'deepinsight', 5);

-- Clients that have data but are not in the list above get the default look.
-- Asplan Viak is no longer a client. Its data stays, but it gets no tenant.
INSERT INTO tenants (id, slug, name)
SELECT client_id, trim(BOTH '-' FROM regexp_replace(lower(client_id), '[^a-z0-9]+', '-', 'g')), client_id
FROM (SELECT client_id FROM events UNION SELECT client_id FROM users) AS clients
WHERE client_id <> 'asplanviak'
ON CONFLICT (id) DO NOTHING;

COMMIT;

-- Check the result:
SELECT id, slug, name, theme, game_limit_for_ranked, status FROM tenants ORDER BY id;
