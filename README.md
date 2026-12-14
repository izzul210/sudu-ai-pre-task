# Production Order Dashboard

A dashboard where manufacturing managers view, create and update production orders. It is a module
for an ERP platform, built with Vue 3, Node.js and PostgreSQL. It includes all three optional
extras: JWT sign-in, a mock AI priority score and a live demo.

**Live demo:** <https://sudu-ai-pre-task.vercel.app>. Sign in as **manager** with the password
**demo1234**. The first sign-in can take a minute or more, because the free API server sleeps when
nobody is using it.

![The dashboard, listing production orders by priority](docs/screenshot.png)

**More detail:** [API](docs/api.md) · [Scalability](docs/scalability.md) ·
[Deployment](docs/deployment.md) · [Backend principles](docs/backend-principles.md) ·
[Frontend principles](docs/frontend-principles.md)

## Setup

You need **Node.js 22.13 or newer** and **Docker** (for PostgreSQL).

```bash
git clone https://github.com/izzul210/sudu-ai-pre-task.git
cd sudu-ai-pre-task
npm install
npm run db:up     # starts PostgreSQL in Docker, on port 5434
npm run dev       # creates the tables, adds demo data, starts the API and the web app
```

Open <http://localhost:5180> and sign in as **manager** with the password **demo1234**. No `.env` file
is needed. To change a port, the database or the plant's time zone, copy `.env.example` to `.env`.

| Command | What it does |
|---|---|
| `npm run check` | Runs lint, type checks and all tests (needs `npm run db:up`) |
| `npm run test:unit` | Runs only the tests that need no database |
| `npm run build` | Builds both apps for production |
| `npm run db:reset` | Deletes all orders and users, then adds the demo data again |
| `npm run db:down` | Stops PostgreSQL and keeps its data |

## Technical choices

| Choice | Why, and what it costs |
|---|---|
| **PostgreSQL** | Handles many API servers writing at once, which SQLite does not. Needs Docker locally. |
| **Plain SQL with `pg`**, no ORM | There are few queries, and the important ones use PostgreSQL features. Row types are written by hand, so with many more tables an ORM would pay off. |
| **`node-pg-migrate`** | Schema changes are numbered SQL files, with a lock so two servers cannot migrate at once. |
| **TypeScript and Zod** | Mistakes show up before the code runs. One Zod schema gives both the input checks and the type. |
| **Express 5 and Pinia** | Both suggested in the brief. Express 5 also handles errors in async code by itself. |
| **JWT**, lasting 8 hours | Any API server can check a token without shared storage, but a token cannot be revoked early. |
| **Vitest** | One test tool for both apps. |

Smaller libraries: `helmet` (security headers), `express-rate-limit` (password guessing), `pino` (logs)
and Barlow (a bundled font). The order form uses the browser's own `<dialog>`, not a library.

The token is kept in `sessionStorage`, where an injected script could read it. For production I would
move it to an `HttpOnly` cookie with CSRF protection.

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[Vue components] --> Store[Pinia stores] --> Client[API client]
    end
    subgraph API[Express API]
        Routes[Routes<br>HTTP and validation] --> Service[Service<br>business rules] --> Repo[Repository<br>SQL]
    end
    Client -->|JSON and JWT| Routes
    Repo --> DB[(PostgreSQL)]
```

The database schema is in `backend/migrations/`, and the demo data in `backend/src/db/demo-data.ts`.

Each layer has one job, so the business rules can be tested without HTTP or a database. Lint rules
(`eslint.architecture.js`) fail when code breaks these layers, and `CLAUDE.md` gives AI assistants the
rules that a linter cannot check.

Three decisions worth explaining:

- **Two managers changing the same order.** An update runs only if the order still has the status the
  API just read. If someone else got there first, the second manager gets a 409 with an explanation,
  and nothing is overwritten.
- **What "today" means.** At 1 a.m. in Kuala Lumpur, a server on UTC still thinks it is yesterday. The
  API works out today's date in the plant's time zone, so late orders are judged correctly.
- **The priority score is a formula, not a trained model.** It is 60% due date and 40% quantity, and
  overdue orders are always High. A real model could replace it without changing the dashboard.

## Scalability

**In place now.** Paging, filtering and sorting happen in the database, and every sort order has an
index. The API keeps no session state, so several copies can run behind a load balancer.

**Tested with a million orders.** The default view first took 193 ms, because it worked out every
priority score on each request. Saving the score and indexing it brought that down to **0.5 ms**. List
requests went from 7 to 79 per second, measured on one laptop.

**Growing from one company to many.** Companies share one database first, and are spread over several
later. The company sizes behind these figures are my assumptions, not SuDu AI's numbers:

| Companies | Requests per second at peak | Setup |
|---|---|---|
| 10 | 4 | One API service on AWS ECS and one shared database, with a company ID on every order. |
| 100 | 70 | Several API containers, a standby database, limits per company, and AI work in its own container. |
| 1,000 | 1,700 | Cached status counts, and companies spread over several databases. The largest get their own. |

Sharing works because every index would start with the company. In a test with 100 companies and 6
million orders, one company's queries were as fast as in a table of its own. The server is still
shared, so a busy company can slow the others down, which is why limits come in at 100 companies.

**Microservices: not yet.** Splitting by company handles more load. Microservices help when there are
more teams or very different kinds of work, so new features would start as separate folders in the same
app. The AI priority service would probably move out first. The order service would announce changes as
events, such as `OrderCreated`, so a fault in another service does not stop order entry.

**Next improvements:** a time limit on queries, measurements per company, cursor paging for long lists,
bulk import, a history of changes, user roles, and tests on every push.

[docs/scalability.md](docs/scalability.md) has the measurements, each level in detail, the AWS services
and the diagrams.

## Testing strategy

Most effort goes where a mistake would cost the most: the business rules and the data.

| Layer | What it checks |
|---|---|
| **Backend unit tests** | Creating orders, every allowed and refused status step, validation and time zones. No database needed. |
| **Backend API tests** | Every endpoint against a real PostgreSQL, because sorting, paging, priority and conflicting updates depend on SQL. |
| **Frontend tests** | The order table, filters, form, messages, and how the store handles late answers and conflicts. |

Each API test file uses its own temporary database, and "today" is a fixed value, so tests never touch
development data or depend on the date. Full journeys in a real browser are not automated yet. I would
add a few with Playwright.

## Assumptions

- Every user is a manager with the same rights, at one company and one plant.
- New orders start as Pending and cannot be due in the past. Due today is allowed.
- Status moves one step at a time, in either direction: Pending, In Progress, Completed. A completed
  order can be reopened, because mistakes happen.
- Quantity is a whole number from 1 to 1,000,000, without units.
- Product name is free text. In a full ERP it would come from a product catalogue.
- Orders cannot be edited or deleted, because the brief asks only for status updates.

## For stakeholders

Production managers often have to piece together what to make next from spreadsheets, messages and
memory. This dashboard puts every order in one place and does the routine thinking for them: it checks
new orders for mistakes, spots the late ones, and puts the most urgent work at the top. It also stops
two people from overwriting each other's changes. This supports SuDu AI's goal of automating 80% of
routine operations in two ways. It removes everyday manual steps now, and it builds the clean,
consistent records that later automation depends on, such as suggesting schedules, reserving materials
and warning customers about delays. Managers keep the decisions that need their judgement, and spend
less time collecting information to make them.

## AI Usage Log

**Tool:** Claude Code (Claude Opus 5.5). It wrote the code, tests and documentation, and I set the
direction. This table summarises what I asked for. The exact prompts are in
[docs/ai-prompts.md](docs/ai-prompts.md).

| Step | What I asked for | What came out, and what I did with it |
|---|---|---|
| **1. Plan** | A solution to the brief, with a plan agreed before any code | It started in JavaScript with SQLite. I stopped it, then chose TypeScript and PostgreSQL, with the database in Docker. |
| **2. Build** | The backend, frontend and tests, built in stages | A working app with 98 tests. I approved the rule that overdue orders are always High priority. |
| **3. Test at scale** | A test with a million orders, to see whether the design holds | The default view was slow, at 193 ms, because it worked out every priority score on each request. |
| **4. Add indexes** | The fix, then the same test again | The score is now saved and indexed. The default view takes 0.5 ms. |
| **5. Improve the UI and UX** | A more professional interface | Status counts that work as filters, a side panel for new orders, and undo for status changes. |
| **6. Set the rules** | Guides to the backend and frontend principles, then a `CLAUDE.md` so AI-written code follows them | Two guides and three `CLAUDE.md` files. The AI added lint rules that check the structure automatically. |
| **7. Discuss scalability** | A review of my plan: share one database first, then split by company | It corrected some details, such as where a cache helps. My plan became the [scaling path](docs/scalability.md), tested with 100 companies. |
