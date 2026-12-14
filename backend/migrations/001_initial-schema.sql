-- Up Migration

CREATE TABLE users (
  id            integer     PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  username      text        NOT NULL UNIQUE CHECK (username = lower(username)),
  password_hash text        NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

-- The CHECK constraints repeat the API's rules on purpose: they still hold if another service or a
-- manual script writes to this table.
CREATE TABLE orders (
  id           integer     PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  product_name text        NOT NULL CHECK (length(product_name) BETWEEN 1 AND 120),
  quantity     integer     NOT NULL CHECK (quantity > 0),
  status       text        NOT NULL DEFAULT 'Pending'
                           CHECK (status IN ('Pending', 'In Progress', 'Completed')),
  due_date     date        NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Serves one status sorted by due date, and the count of orders per status.
CREATE INDEX orders_status_due_date_idx ON orders (status, due_date, id);
-- Serves all statuses sorted by due date.
CREATE INDEX orders_due_date_idx ON orders (due_date, id);

-- Down Migration

DROP TABLE orders;
DROP TABLE users;
