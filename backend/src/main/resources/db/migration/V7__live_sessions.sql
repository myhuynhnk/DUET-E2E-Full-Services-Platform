CREATE TABLE live_sessions (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL REFERENCES accounts(id),
    media_path text NOT NULL UNIQUE,
    credential_hash text NOT NULL,
    whip_location text,
    state text NOT NULL CHECK (state IN ('CREATED','CONNECTING','LIVE','ENDING','ENDED','FAILED','EXPIRED')),
    expires_at timestamptz NOT NULL,
    lease_expires_at timestamptz NOT NULL,
    last_heartbeat_at timestamptz,
    ingest_verified_at timestamptz,
    ended_at timestamptz,
    termination_attempts int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX live_sessions_owner ON live_sessions (owner_id, created_at DESC);
CREATE INDEX live_sessions_expiry ON live_sessions (expires_at, state);
