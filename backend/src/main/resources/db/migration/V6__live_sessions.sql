CREATE TABLE live_sessions (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES accounts(id),
    media_path text NOT NULL UNIQUE,
    credential_hash text NOT NULL,
    state text NOT NULL CHECK (state IN ('CREATED','CONNECTING','LIVE','ENDING','ENDED','FAILED','EXPIRED')),
    expires_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_sessions_owner ON live_sessions (owner_id, created_at DESC);
CREATE INDEX live_sessions_expiry ON live_sessions (expires_at, state);
