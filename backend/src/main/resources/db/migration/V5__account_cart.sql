CREATE TABLE cart_items (
    account_id uuid NOT NULL REFERENCES accounts(id),
    product_id uuid NOT NULL REFERENCES products(id),
    quantity int NOT NULL CHECK (quantity BETWEEN 1 AND 99),
    unit_price bigint NOT NULL CHECK (unit_price > 0),
    PRIMARY KEY (account_id, product_id)
);
