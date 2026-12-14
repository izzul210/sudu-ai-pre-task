-- Up Migration

-- Mock "AI" priority from 0 to 100: closer due dates and larger quantities score higher.
--
--   60%  urgency: 1 when due today or overdue, falling to 0 at 30 days away
--   40%  size:    0 for a single unit, rising to 1 at 10,000 units. Logarithmic, so going from 10 to
--                 100 units counts as much as going from 100 to 1,000
--
-- An overdue order never scores below 75, where the API's "High" level starts, however small it is.
--
-- This is a transparent rule, not a trained model. It lives in the database so that a page of
-- results can be sorted by it without loading every order into the API first.
-- Completed orders have no priority, so the result is NULL.
CREATE FUNCTION priority_score(quantity integer, due_date date, status text, today date)
RETURNS integer
LANGUAGE sql IMMUTABLE PARALLEL SAFE
RETURN CASE
  WHEN status = 'Completed' THEN NULL
  ELSE greatest(
    CASE WHEN due_date < today THEN 75 ELSE 0 END,
    round(
        60 * least(1, greatest(0, 1 - (due_date - today) / 30.0::float8))
      + 40 * least(1, log(quantity::float8) / log(10000::float8))
    )
  )::integer
END;

-- Down Migration

DROP FUNCTION priority_score(integer, date, text, date);
