CREATE TABLE IF NOT EXISTS demos (
  id uuid PRIMARY KEY,
  state jsonb NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '7 days'
);
CREATE TABLE IF NOT EXISTS files (
  demo uuid REFERENCES demos(id) ON DELETE CASCADE,
  id uuid NOT NULL,
  bytes bytea NOT NULL,
  PRIMARY KEY (demo,id)
);
CREATE INDEX IF NOT EXISTS demos_expiry ON demos(expires_at);
-- Only immutable, synthetic artwork is shared by digest. Its task handles remain scoped to a demo.
CREATE TABLE IF NOT EXISTS editions (
 digest text PRIMARY KEY,
 bytes bytea NOT NULL
);
