BEGIN;

-- A grant records that a signed-in website user authorized the Chrome extension from
-- /extension/authorize. The browser session cookie is never copied into the extension:
-- the page hands over a single-use code, which the extension exchanges for a refresh token.
-- Only SHA-256 hashes of refresh tokens and codes are stored. Access tokens are signed
-- with AUTH_SECRET, live 15 minutes and are checked against this table on every request,
-- so revocation (logout) is immediate.
CREATE TABLE IF NOT EXISTS extension_grants (
  id uuid PRIMARY KEY,
  user_id text NOT NULL,
  client_id text CHECK (client_id IS NULL OR client_id ~ '^[a-p]{32}$'),
  label text,
  token_hash text UNIQUE CHECK (token_hash IS NULL OR token_hash ~ '^[0-9a-f]{64}$'),
  previous_hash text CHECK (previous_hash IS NULL OR previous_hash ~ '^[0-9a-f]{64}$'),
  rotated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_used_at timestamptz,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);
CREATE INDEX IF NOT EXISTS extension_grants_user ON extension_grants(user_id,created_at DESC);

-- Codes expire after five minutes and are consumed by the exchange transaction.
CREATE TABLE IF NOT EXISTS extension_codes (
  code_hash text PRIMARY KEY CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  grant_id uuid NOT NULL REFERENCES extension_grants(id),
  client_id text,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
CREATE INDEX IF NOT EXISTS extension_codes_grant ON extension_codes(grant_id);

COMMIT;
