ALTER TABLE live_sessions ADD COLUMN request_id uuid;
CREATE UNIQUE INDEX live_sessions_owner_request ON live_sessions(owner_id, request_id) WHERE request_id IS NOT NULL;
