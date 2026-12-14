# Backend principles

The ideas behind the backend code, what each one means, and where to see it. Read the first section,
then use the rest as a reference. The frontend has [its own guide](frontend-principles.md).

- [Follow one request](#follow-one-request)
- [Organising the code](#organising-the-code): layers, features, dependencies, one source of truth
- [Staying correct](#staying-correct): checking input, safe updates, errors, configuration
- [Staying secure](#staying-secure)
- [Staying fast](#staying-fast)
- [Staying testable](#staying-testable)
- [Staying simple](#staying-simple)
- [How this maps to SOLID and DRY](#how-this-maps-to-solid-and-dry)
- [How we keep to this](#how-we-keep-to-this)
- [Where we fall short](#where-we-fall-short)

## Follow one request

A manager presses **Start** on order 2. The browser sends `PATCH /api/orders/2` with
`{ "status": "In Progress" }`. This is what happens:

| Step | File | Its one job |
|---|---|---|
| 1 | [`require-auth.ts`](../backend/src/auth/require-auth.ts) | Is this person signed in? If not, stop with a 401. |
| 2 | [`order.routes.ts`](../backend/src/orders/order.routes.ts) | Check the ID and status, then call the service. |
| 3 | [`order.service.ts`](../backend/src/orders/order.service.ts) | Apply the rules: does the order exist, and may Pending become In Progress? |
| 4 | [`order.repository.ts`](../backend/src/orders/order.repository.ts) | Run the SQL that saves the change. |
| 5 | [`order.routes.ts`](../backend/src/orders/order.routes.ts) | Send the updated order back as JSON. |

If any step fails, it throws an error, and
[`error-handler.ts`](../backend/src/lib/error-handler.ts) turns that into a clear response.

Most of the principles below are visible in this one journey.

## Organising the code

### 1. Separate the layers

**Routes** speak HTTP, the **service** holds the business rules, and the **repository** speaks SQL.
Each layer calls only the one below it.

```ts
// Route: no rules, no SQL
router.patch('/:id', async (req, res) => {
  const { id } = validate(orderIdSchema, req.params);
  const { status } = validate(updateStatusSchema, req.body);
  res.json({ data: await orderService.changeStatus(id, status) });
});
```

**Why:** you always know where to look. A wrong rule is in the service, and a slow query is in the
repository. Changing one rarely touches the other.

### 2. Group files by feature

Everything about orders is in `orders/`, and everything about sign-in is in `auth/`. Neither imports
the other. They meet only in [`app.ts`](../backend/src/app.ts), which connects the parts.

**Why:** two people can work on two features without getting in each other's way. It also makes it
easier to move a feature into its own service later.

### 3. Pass dependencies in

The service does not create its own database connection or read the clock. It is given both.

```ts
export function createOrderService({ repository, today }: Dependencies) { … }
```

**Why:** the service relies on a description of what storage can do (`OrderRepository`), not on
PostgreSQL itself. Tests can pass in a fake repository and a fixed date. The real ones are connected
in one place, `app.ts`.

### 4. Keep each fact in one place

The allowed status steps are written once, in
[`order-status.ts`](../backend/src/orders/order-status.ts):

```ts
const TRANSITIONS = {
  Pending: ['In Progress'],
  'In Progress': ['Completed', 'Pending'],
  Completed: ['In Progress'],
};
```

The service uses this table to accept or refuse a change. The API also sends each order's
`allowedTransitions` to the frontend, which shows the matching buttons.

In the same way, each Zod schema in [`order.schemas.ts`](../backend/src/orders/order.schemas.ts)
gives both the runtime check and the TypeScript type, so the two cannot disagree.

**Why:** when a rule changes, you change it once.

## Staying correct

### 5. Never trust input

Everything from outside is checked before it reaches the service. The database then has its own
rules, such as `CHECK (quantity > 0)`.

**Why:** the first check gives people a helpful message. The second protects the data even if a
script or another service writes to the table directly.

### 6. Make updates atomic and safe to repeat

Two managers might change the same order at the same moment. The update runs only if the status is
still the one we just read:

```sql
UPDATE orders SET status = $4 …
WHERE id = $2 AND status = $3
```

- **Atomic:** PostgreSQL handles the check and the change as one step, so nothing can slip in between.
- **No lost changes:** whoever comes second changes no rows, and gets a 409 that explains why.
- **Idempotent:** asking for a status the order already has changes nothing and still succeeds, so a
  retry is harmless.

### 7. Handle errors in one place

Code throws a named error, such as `notFound(…)` or `conflict(…)`. One handler turns it into a
response, always in the same format.

**Why:** routes stay free of `try`/`catch`, and the frontend needs to understand only one format.
Unexpected errors are logged in full, but the client sees only a general message, so internal details
never leak.

### 8. Fail early

[`config.ts`](../backend/src/config.ts) checks every setting at startup. In production, the server
refuses to start without its own database address and sign-in secret.

**Why:** a clear failure during a deploy is far better than a strange one at 2 a.m.

## Staying secure

### 9. Safe by default

| Risk | What we do |
|---|---|
| SQL injection | Values are sent separately from the SQL (`$1`, `$2`). Sort options come from a fixed list. |
| Stolen passwords | Only salted scrypt hashes are stored. |
| Password guessing | 20 failed sign-ins in 15 minutes blocks that address for the rest of the period. |
| Finding valid usernames | A wrong password and an unknown user get the same answer, after the same work. |
| Tokens in logs | Request headers are never logged. |
| Oversized requests | Bodies over 10 KB are refused. |

## Staying fast

### 10. Let the database do the data work

Filtering, sorting and paging happen in PostgreSQL, and every sort order has a matching index. The
API only ever loads the page it needs.

The priority score shows why this matters. It used to be worked out while sorting, so every request
read every order. Now it is saved and indexed, and refreshed once a day. With a million orders, the
default view went from 193 ms to 0.5 ms. The scalability page has
[the full comparison](scalability.md#tested-with-a-million-orders).

### 11. Keep the API stateless

The server remembers nothing about who is signed in. The token carries that.

**Why:** any copy of the API can answer any request, so handling more traffic can be as simple as
adding copies. The one exception today is the count of failed sign-ins, which each copy keeps itself.

## Staying testable

### 12. Test each thing at the right level

- **Unit tests** check the rules alone, with a fake repository. They need no database.
- **API tests** send real HTTP requests to the real app with a real PostgreSQL, because sorting,
  paging and conflicts depend on the SQL.

"Today" is passed in as a value, so a test written now still passes next year.

## Staying simple

### 13. Build what is needed now

There is no ORM, because there are only a handful of queries. There are no microservices, because
there is one small team and one kind of load. The structure leaves room for both. The scalability page
says [when microservices would be worth it](scalability.md#microservices-not-yet).

**Why:** every extra layer is something the next person has to learn and maintain.

## How this maps to SOLID and DRY

| Principle | In plain words | Example here |
|---|---|---|
| **S**ingle responsibility | One reason to change | Routes, service and repository are separate |
| **O**pen/closed | Add without rewriting | A new sort order is one new option and one new line in `ORDER_BY`, plus an index. TypeScript reports an error if you forget the line. |
| **L**iskov substitution | Replacements behave the same | The service works with the real repository or a fake one |
| **I**nterface segregation | Ask only for what you use | The daily priority refresh asks for one repository function, not all of them |
| **D**ependency inversion | Depend on a description, not a detail | The service depends on `OrderRepository`, not on `pg` |
| **DRY** | Do not repeat knowledge | One table of status steps, one schema per input |

## How we keep to this

- **Checked automatically:** [`eslint.architecture.js`](../eslint.architecture.js) fails `npm run lint`
  when code breaks the layers, puts SQL outside a repository, or makes one feature
  import another. TypeScript and the tests cover much of the rest.
- **Guidance:** [`backend/CLAUDE.md`](../backend/CLAUDE.md) gives AI assistants the rules that need judgement.
  People can use it as a checklist for reviews.

## Where we fall short

| Principle | The gap | The fix |
|---|---|---|
| One source of truth | Status names are repeated in the database and the frontend. The "High" cut-off of 75 is in both SQL and TypeScript. | Generate the frontend's types from an OpenAPI description. Move the cut-offs next to the formula. |
| Separate layers | The repository needs today's date on every lookup, only to work out "days until due". | Work that out in the service. |
| Fail early | Database queries have no time limit, and neither does shutdown. | Set a limit for each. |
| Safe to repeat | Creating an order twice makes two orders. | Accept an `Idempotency-Key` header. |
| Easy to trace | Request IDs restart at 1 on each server, and users never see them. | Use unique IDs and return them with each response. |
