-- Up Migration

-- The score depends on today's date, so working it out while sorting meant reading every order on
-- every request. It is now saved with the order, where it can be indexed. It is set when an order is
-- created or changes status, and refreshed once a day.
ALTER TABLE orders ADD COLUMN priority_score smallint;

-- One row that records the last day the scores were refreshed for, so that only one API server does
-- the work. The first server to start after this migration fills in the scores.
CREATE TABLE priority_refresh (
  only_row      boolean PRIMARY KEY DEFAULT true CHECK (only_row),
  refreshed_for date    NOT NULL DEFAULT '-infinity'
);
INSERT INTO priority_refresh DEFAULT VALUES;

-- Sorting by priority. Open orders come first, so this also serves Pending and In Progress.
CREATE INDEX orders_priority_idx ON orders (priority_score DESC NULLS LAST, due_date, id);
-- Sorting by quantity.
CREATE INDEX orders_quantity_idx ON orders (quantity DESC, id);
-- Finding text anywhere in a product name, which an ordinary index cannot do.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX orders_product_name_idx ON orders USING gin (product_name gin_trgm_ops);

-- Down Migration

DROP INDEX orders_product_name_idx;
DROP EXTENSION pg_trgm;
DROP INDEX orders_quantity_idx;
DROP INDEX orders_priority_idx;
DROP TABLE priority_refresh;
ALTER TABLE orders DROP COLUMN priority_score;
