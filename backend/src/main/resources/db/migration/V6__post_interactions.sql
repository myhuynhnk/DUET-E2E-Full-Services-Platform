CREATE TABLE post_likes (
    account_id uuid NOT NULL REFERENCES accounts(id),
    post_id uuid NOT NULL REFERENCES posts(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, post_id)
);
CREATE INDEX post_likes_by_post ON post_likes (post_id);

CREATE TABLE post_bookmarks (
    account_id uuid NOT NULL REFERENCES accounts(id),
    post_id uuid NOT NULL REFERENCES posts(id),
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (account_id, post_id)
);
CREATE INDEX post_bookmarks_by_account ON post_bookmarks (account_id, created_at DESC);

CREATE TABLE post_comments (
    id uuid PRIMARY KEY,
    post_id uuid NOT NULL REFERENCES posts(id),
    author_id uuid NOT NULL REFERENCES accounts(id),
    body text NOT NULL,
    idempotency_key uuid NOT NULL,
    idempotency_version text NOT NULL,
    body_fingerprint text NOT NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (author_id, post_id, idempotency_key)
);
CREATE INDEX post_comments_page ON post_comments (post_id, created_at DESC, id DESC);
