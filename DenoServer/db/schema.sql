-- Supabase Postgres schema for TennisTable
-- Shared database — all deployments use client_id to isolate data

-- client_id in the other tables holds tenants.id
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

-- Can manage all tenants. Has no relation to the users of a tenant.
CREATE TABLE platform_admins (
  username   TEXT PRIMARY KEY,
  password   TEXT NOT NULL, -- bcrypt hash
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON platform_admins TO service_role;

CREATE TABLE events (
  client_id TEXT NOT NULL,
  time      BIGINT NOT NULL,
  stream    TEXT NOT NULL,
  type      TEXT NOT NULL,
  data      JSONB,
  PRIMARY KEY (client_id, time)
);

CREATE TABLE users (
  client_id TEXT NOT NULL,
  username  TEXT NOT NULL,
  password  TEXT NOT NULL,
  role      TEXT NOT NULL DEFAULT 'user',
  PRIMARY KEY (client_id, username)
);

CREATE TABLE live_game (
  client_id TEXT PRIMARY KEY,
  state     JSONB NOT NULL
);

CREATE TABLE key_value (
  client_id TEXT NOT NULL,
  key       TEXT NOT NULL,
  value     JSONB NOT NULL,
  PRIMARY KEY (client_id, key)
);
