# Backend rules

## Where code goes

| Code | File | Must not |
|---|---|---|
| HTTP: read the request, send the response | `*.routes.ts` | Contain rules, or use a repository |
| Input checks | `*.schemas.ts` (Zod), called through `validate()` | Depend on stored data or today's date |
| Business rules | `*.service.ts` | Import Express, `pg` or a real repository |
| SQL | `*.repository.ts` | Decide anything: return `null` and let the service choose the error |

Everything is connected in `app.ts`. Features (`orders/`, `auth/`) do not import each other.

## Adding an endpoint

Work in this order: schema, repository function (if it needs data), service function, route, tests,
then the table in `docs/api.md`. Copy the shape of `changeStatus`, which passes through every layer.

## Database

- Change the schema with a new numbered file in `migrations/`, with both `-- Up Migration` and
  `-- Down Migration`. Never edit an existing one, because it has already run on other machines.
- Values always go in as `$1`, `$2`. Only fixed text written in the repository, such as `ORDER_BY`, may
  be placed inside a query.
- A new sort order needs an entry in `SORT_OPTIONS`, a line in `ORDER_BY` ending in `id`, and an index
  with the same columns. Without the index, it reads the whole table.
- Lists are always paged in SQL. Never load every row and filter in JavaScript.
- An update that depends on what was read repeats that condition in its `WHERE`, as `updateStatus`
  does. No matching row means someone else got there first, which is a 409.
- For performance work, measure with `npm run db:benchmark` on a separate database holding a million
  orders. Do not guess.

## Tests

- Rules go in `test/unit/`, using the fake repository from `setUp()`.
- SQL, status codes and sign-in go in `test/api/`, against real PostgreSQL. Never mock the database
  there.
- Today is fixed at `2026-03-10` in both.
