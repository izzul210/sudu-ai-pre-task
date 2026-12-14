# API

[Back to the README](../README.md)

Every endpoint except sign-in and health needs an `Authorization: Bearer <token>` header.

| Endpoint | Purpose | Success | Errors |
|---|---|---|---|
| `POST /api/auth/login` | Exchange a username and password for a token | 200 | 400, 401, 429 |
| `GET /api/orders` | List orders, one page at a time | 200 | 400, 401 |
| `POST /api/orders` | Create an order | 201 | 400, 401 |
| `PATCH /api/orders/:id` | Change an order's status | 200 | 400, 401, 404, 409 |
| `GET /api/health` | Check that the API is running | 200 | |

`GET /api/orders` accepts `status`, `search`, `sort` (`-priority`, `dueDate`, `-quantity` or `-id`),
`page` and `pageSize` (up to 100).

## Example

```bash
TOKEN=$(curl -s localhost:4000/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"manager","password":"demo1234"}' | grep -o '"token":"[^"]*' | cut -d'"' -f4)

curl -X PATCH localhost:4000/api/orders/2 -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' -d '{"status":"In Progress"}'
```

## Errors

Every error has the same shape, and `details` names each field at fault:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some fields are missing or invalid.",
    "details": [{ "field": "quantity", "message": "Quantity must be greater than zero." }]
  }
}
```

## Order status

```mermaid
stateDiagram-v2
    direction LR
    [*] --> Pending
    Pending --> InProgress: Start
    InProgress --> Pending: Move to pending
    InProgress --> Completed: Complete
    Completed --> InProgress: Reopen
    InProgress: In Progress
```

The API rejects any other step with a 409. Each order comes with its `allowedTransitions`, so the
frontend shows the right buttons without keeping its own copy of these rules.

## Priority score (mock AI)

Each open order gets a score from 0 to 100: 60% for how soon it is due and 40% for its quantity.
Overdue orders always score at least 75, where "High" begins. This is a fixed formula, **not a
trained model**. It marks the place where a model would plug in (see
[Background work and AI](scalability.md#background-work-and-ai)).

The score is saved with the order, so that sorting by it stays fast. It is set when an order is
created or changes status, and refreshed for all open orders when a new day starts at the plant.
