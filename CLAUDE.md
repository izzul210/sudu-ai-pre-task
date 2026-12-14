# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

A production order dashboard: an Express API (`backend/`), a Vue 3 app (`frontend/`) and PostgreSQL in
Docker. `backend/CLAUDE.md` and `frontend/CLAUDE.md` hold the rules for each side. The reasons behind
them are in `docs/backend-principles.md` and `docs/frontend-principles.md`. Read the matching guide
before a design decision.

## Commands

```bash
npm run db:up          # start PostgreSQL (port 5434), needed by the app and the API tests
npm run dev            # migrate, seed if empty, then run the API (4000) and the web app (5180)
npm run check          # lint, type check and all tests. Run before calling any work finished.
npm run test:unit      # every test that needs no database

# One file, or one test by name
npm test -w backend -- test/unit/order.service.test.ts
npm test -w backend -- test/api/orders.test.ts -t "sorts by"
npm test -w frontend -- test/OrderForm.test.ts
```

- `npm run db:reset` deletes every order and user. Ask first.
- `npm run dev` is often already running in the user's terminal. Do not stop it. Use other ports and a
  separate database for your own checks.
- API tests create and drop their own databases, so they never touch development data.

## How the parts fit together

These connections span several files, and are easy to break by changing only one of them.

- **Order status.** The allowed steps live only in `backend/src/orders/order-status.ts`. Every order is
  sent with its `allowedTransitions`, and the frontend turns those into buttons. Never repeat the
  steps in the frontend. The status *names* do exist in three places that must match:
  `order-status.ts`, a `CHECK` in the migrations, and `frontend/src/api/types.ts`.
- **Priority.** The formula is the SQL function `priority_score()`. The score is saved in
  `orders.priority_score` so it can be indexed, which means every query that inserts an order or
  changes its status, quantity or due date must set it again. `priority-refresh.ts` refreshes open
  orders when a new day starts. The score of 75 is both the minimum for overdue orders (SQL) and the
  start of "High" (`order.service.ts`).
- **"Today" is the plant's calendar day**, from `lib/plant-date.ts`, and is passed in as an argument.
  Never use `new Date()` or SQL `current_date` for due dates. Due dates are `YYYY-MM-DD` text
  everywhere.
- **Errors.** The backend throws the helpers in `lib/errors.ts`, and one handler formats them. In the
  frontend, `api/http.ts` turns them into an `ApiError`, whose `details` name the form field at fault.
- **API types are copied by hand** into `frontend/src/api/types.ts`. Change both sides together.

## Rules for every change

- `eslint.architecture.js` enforces the layers. If it blocks you, move the code to the layer its
  message names. Do not disable the rule or add an exception without asking.
- Ask before adding a dependency. `README.md` ("Technical choices") explains what was left out and why.
- A change in behaviour comes with a test that fails without it.
- Keep `README.md` and `docs/` true. The README stays short, so put detail in `docs/` and link
  to it. If you close a gap listed under "Where we fall short", remove it from the list.
- `README.md` has an "AI Usage Log" that summarises each step. `docs/ai-prompts.md` has the prompts. Add
  one that shapes the project word for word, and never invent or reword a prompt.
- Comments and interface text use plain words. Comments explain why, not what.
