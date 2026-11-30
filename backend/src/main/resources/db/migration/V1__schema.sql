CREATE TABLE accounts (
    id uuid PRIMARY KEY,
    email text UNIQUE,
    display_name text NOT NULL,
    password_hash text
);
CREATE TABLE identities (
    provider text NOT NULL,
    subject text NOT NULL,
    account_id uuid NOT NULL REFERENCES accounts(id),
    PRIMARY KEY (provider, subject)
);
CREATE TABLE kiosks (
    id uuid PRIMARY KEY,
    owner_id uuid NOT NULL UNIQUE REFERENCES accounts(id),
    name text NOT NULL
);
CREATE TABLE products (
    id uuid PRIMARY KEY,
    kiosk_id uuid NOT NULL REFERENCES kiosks(id),
    name text NOT NULL,
    price bigint NOT NULL CHECK (price BETWEEN 1 AND 100000000),
    stock int NOT NULL CHECK (stock >= 0),
    image_key text
);
CREATE TABLE posts (
    id uuid PRIMARY KEY,
    author_id uuid NOT NULL REFERENCES accounts(id),
    caption text NOT NULL,
    video_key text NOT NULL,
    product_id uuid REFERENCES products(id),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX posts_feed ON posts (created_at DESC, id DESC);
CREATE TABLE orders (
    id uuid PRIMARY KEY,
    buyer_id uuid NOT NULL REFERENCES accounts(id),
    request_id uuid NOT NULL,
    total bigint NOT NULL DEFAULT 0 CHECK (total >= 0),
    payment_method text NOT NULL CHECK (payment_method IN ('QR','MOMO')),
    status text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING','PAID')),
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (buyer_id, request_id)
);
CREATE TABLE order_items (
    order_id uuid NOT NULL REFERENCES orders(id),
    product_id uuid NOT NULL REFERENCES products(id),
    product_name text NOT NULL,
    unit_price bigint NOT NULL CHECK (unit_price > 0),
    quantity int NOT NULL CHECK (quantity > 0),
    PRIMARY KEY (order_id, product_id)
);

CREATE INDEX orders_by_buyer ON orders (buyer_id, created_at DESC, id DESC);
