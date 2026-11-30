ALTER TABLE orders DROP CONSTRAINT orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check CHECK (status IN ('PENDING','PAID','CANCELLED','EXPIRED'));
-- Existing orders are left unchanged; only new orders receive a deadline.
ALTER TABLE orders ADD COLUMN expires_at timestamptz;
CREATE INDEX orders_expiry ON orders (expires_at) WHERE status = 'PENDING' AND expires_at IS NOT NULL;
