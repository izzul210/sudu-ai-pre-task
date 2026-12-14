# Scalability

[Back to the README](../README.md)

**The short version:** many companies share one database at first, and later are spread over several.
Splitting by customer handles more load. Splitting into microservices handles more teams, so it comes
later and for a different reason.

| Level | Companies | Setup |
|---|---|---|
| [Today](#already-in-place) | 1 | One API and one database |
| [1. Pilot](#level-1-about-10-companies) | About 10 | The same, with a company ID on every order |
| [2. Growth](#level-2-about-100-companies) | About 100 | Several API containers, one shared database with a standby |
| [3. Large](#level-3-about-1000-companies) | About 1,000 | Companies spread over several databases. The largest get their own |

## Already in place

- **Paging, filtering and sorting happen in the database.** The browser never receives more than 100
  orders at once.
- **Every sort order has a matching index**, so PostgreSQL reads only the rows it shows.
- **The API keeps no session state**, so several copies can run behind a load balancer. Saved
  priority scores are refreshed by whichever copy notices the new day first.
- **Safe shutdown and migrations**, so new versions can roll out without dropping requests.

## Tested with a million orders

The first version worked out every priority score while sorting. With a million orders, the default
view had to read all of them on every request. Migration `003` saves the score and adds three
indexes. Both versions were timed on the same data, with 95% of the orders completed:

| Query | Before | After |
|---|---|---|
| **By priority (default view)** | **193 ms** | **0.5 ms** |
| By largest quantity | 174 ms | 0.3 ms |
| Search by product name | 95 ms | 0.6 ms |
| Status counts, part of every list request | 99 ms | 28 ms |
| By due date (already had an index) | 0.6 ms | 0.3 ms |
| **List requests per second, 50 at once** | **7** | **79** |

**What it costs:** the table and its indexes grew from 202 MB to 303 MB, each write updates more
indexes, and scores need a daily refresh. Refreshing 50,000 open orders took 0.2 seconds.

To repeat the "after" column, run `npm run db:reset -- --count 1000000` and then
`npm run db:benchmark`. `npm run db:reset` brings the demo data back.

These figures come from one laptop (Apple M4) running the API, the database and the load generator
together. They are good for comparing versions, not for promising production speeds.

## Scenario: from 10 companies to 1,000

The dashboard serves **one company today**. This is how it would grow into a shared platform. The
company numbers are assumptions for planning, not SuDu AI's real figures.

| | Pilot | Growth | Large |
|---|---|---|---|
| Companies | 10 | 100 | 1,000 |
| Orders per company per day | 100 | 200 | 500 |
| Managers per company | 10 | 20 | 50 |
| **New orders per day** | 1,000 | 20,000 | 500,000 |
| **New orders per year** | 300,000 | 6 million | 150 million |
| **Storage per year** | 0.1 GB | 2 GB | 48 GB |
| **Requests per second at peak** | 4 | 70 | 1,700 |
| **Order writes per second at peak** | 1 | 10 | 260 |

Worked out from 300 working days a year, 8 hours a day, 200 requests per manager per day, three writes
per order (one create, two status changes), a peak of five times the average, and about 320 bytes per
order including indexes, as measured above.

## Can companies share one database?

Yes, as long as every index starts with the company. I compared a company with 60,000 orders in a
table of its own, and the same company in a table shared by 100 companies (6 million orders):

| Query for one company | Own table | Shared table |
|---|---|---|
| First 20 orders by priority | 0.05 ms | 0.05 ms |
| Status counts | 4.4 ms | 2.9 ms |

The shared counts are a little faster only because PostgreSQL chose the index there, and read the whole
table when it held one company. So a query's speed depends on that company's own data, not on
everyone's. Three costs remain:

- **The server is still shared.** While 12 heavy reports ran at the same time, the first 20 orders took
  0.7 ms instead of 0.07, and the counts took 10 ms instead of 3.6. Limits per company matter as much
  as indexes.
- **Writes and storage.** With five extra indexes, adding an order was about 20% slower and took 2.4
  times the space. That is a good trade, because I expect about six times more requests than writes.
- **Counting grows with the company.** An index finds the first 20 orders at once, but a count still
  reads every match. This is what slows down as a company grows:

| Orders in one company | List requests per second, including counts |
|---|---|
| 30,000 | 1,858 |
| 60,000 | 1,124 |
| 150,000 | 489 |
| 1,000,000 | 79 |

The comparisons above this table ran directly in PostgreSQL on the same laptop, in a temporary
database. They are not part of `npm run db:benchmark`, because the app has no companies yet.

## Level 1: about 10 companies

**Peak: 4 requests per second.** One API container and one database have plenty of room. The work here
is keeping companies apart, not speed.

- Add `company_id` to users and orders, and put it first in every index. The product name search index
  needs the `btree_gin` extension for this.
- Take the company from the signed-in user's token, never from the request. PostgreSQL row-level
  security adds a second barrier, so a mistake in one query cannot show another company's orders.
- Give each company its own order numbers and time zone. Shared order numbers would clash when a
  company later moves to another database.

**On AWS:** the API on ECS Fargate, PostgreSQL on RDS, and the web app on S3 and CloudFront. The API
needs a Dockerfile first.

## Level 2: about 100 companies

**Peak: 70 requests per second**, against the 1,124 measured for companies of this size. One shared
database is still enough. The risk is now that one failure, or one busy company, affects everyone.

- Run two or three API containers behind a load balancer, mainly so that one can fail.
- Add a standby database that takes over if the first one fails.
- Limit requests per company, and set a time limit on every query.
- Move the sign-in limit from memory to Redis, so the containers share it.
- Add a connection pooler. Each container opens up to 10 connections, and PostgreSQL allows 100 by
  default.
- Run AI work and large imports in a separate container, as described in
  [Background work](#background-work-and-ai).

**On AWS:** an Application Load Balancer, RDS Multi-AZ, ElastiCache and RDS Proxy.

**Move to level 3 when** the database stays busy at peak times even with good indexes, or a customer
needs its data kept apart.

## Level 3: about 1,000 companies

**Peak: 1,700 requests per second.** One database is no longer enough: companies of this size measured
489. More API containers would not help, because the database does the work.

1. **Cache the status counts first.** Keep them in Redis for a few seconds per company, because
   counting is most of the cost. Below this level a cache is not needed.
2. **Spread the companies over several databases.** Ten databases with 100 companies each would see
   about 170 requests per second each. A small lookup table says which database a company uses.
3. **Give the largest companies their own database**, and their own API containers if they need
   isolation or their contract asks for it.

```mermaid
flowchart LR
    LB[Load balancer] --> API[Shared API containers]
    LB --> Own[Own API containers]
    API -.->|which database?| Map[(Company lookup)]
    API --> S1[(Shared database<br>companies 1 to 100)]
    API --> S2[(Shared database<br>companies 101 to 200)]
    API --> B[(Own database<br>large company)]
    Own --> C[(Own database<br>largest company)]
```

Splitting only the containers would not help. They store no orders, so they would still compete for
the same database.

**What it costs:** migrations must run on every database, reports across all companies need a separate
copy of the data, and moving a company needs a tested procedure.

## Background work and AI

The score is a simple formula today. A real model would run outside the API, so that a heavy job cannot
slow down the dashboard. It needs two triggers:

- **A queue**, for orders that were just created or changed. The score is updated within seconds.
- **A schedule**, once a day, because due dates get closer even when nobody touches an order. The app
  already refreshes its scores this way.

The result is saved with the order, so the dashboard only reads it. Before saving, the job checks that
the order has not changed since it started, so an old score cannot replace a newer one. If the AI is
down, orders keep their last score.

At first, the queue can be a table in PostgreSQL. On AWS, SQS would replace it later, and EventBridge
Scheduler can start the daily job.

## Microservices: not yet

One app, one team and one kind of work do not need them. They would also not fix the first limit, which
is the database. Splitting by company (level 3) handles more load. Splitting by job, into
microservices, helps with more teams and different kinds of work.

New features, such as inventory, would start as separate folders in the same app, as `orders/` and
`auth/` are today. A part would become its own service only when:

- it needs different tools or hardware, as a real AI model might,
- its team keeps waiting for other teams before it can release, or
- its failures must not stop order entry.

The priority service would probably be first. The order service would keep the orders and announce each
change as an event:

```mermaid
flowchart LR
    Web[Web app] --> Orders[Order service] --> ODB[(Orders)]
    ODB -->|events| Bus{{Event bus}}
    Bus --> Priority[Priority service<br>AI model] --> PDB[(Copy of<br>open orders)]
    Bus --> Inventory[Inventory service] --> IDB[(Stock)]
    Priority -->|new score| Bus
    Bus -->|new score| Orders
```

- **Each service has its own database.** The priority service keeps a copy of the open orders, because
  scores change every day as due dates get closer, even when no event arrives.
- **Each event is saved together with the order**, then sent on, so a crash cannot lose one. Events may
  arrive twice or out of order, so every service must handle both.
- **Sign-in tokens** would be signed with a private key (RS256), so each service can check them without
  sharing a secret.

On AWS, this would be EventBridge with an SQS queue for each service, running on ECS Fargate.

## Other ideas

In the order I would do them:

| Idea | Why |
|---|---|
| **Time limit on queries** | One slow query cannot hold up every company. This is a small change. |
| **Measure per company** | Shows which customer or query is slow before anyone complains. It also says when to move up a level. |
| **Page with a cursor** | Asking for "orders after this one" instead of "skip 999,980 orders". With a million orders, the last page took 45 ms by skipping and 0.05 ms with a cursor. It gives up jumping to a page number. |
| **Add indexes without blocking** | Migration `003` blocks writes while it builds its indexes. On a large live table, use `CREATE INDEX CONCURRENTLY`. |
| **Import many orders at once** | New customers bring thousands of orders in a file. Accept the file, then save it in batches in the background. |
| **Archive finished orders** | Most orders are completed and rarely opened. Moving old ones out keeps counts fast and indexes small enough to stay in memory. |
| **Scale before the shift starts** | Factories start work at the same time, so add containers on a schedule, not only once the load arrives. |
| **Host near the customer** | Some customers may require their data to stay in their country. Separate databases make this possible. |

Beyond scale: a history of who changed each order and when, user roles, an `Idempotency-Key` header so
a retried "create" cannot make a duplicate, live updates between managers, an OpenAPI description that
generates the frontend's types, and tests that run on every push.
