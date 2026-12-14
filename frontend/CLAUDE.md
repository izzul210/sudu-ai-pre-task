# Frontend rules

## Where code goes

- `api/` talks to the server. `fetch` is used only in `api/http.ts`.
- `stores/` hold what several components share, and are the only callers of `api/orders` and `api/auth`.
- `components/` receive props and emit events. Only `AppHeader`, `OrderToolbar` and `OrderForm` use a
  store. Ask before adding another.
- What only one component needs, such as half-typed text, stays in that component.

## Data

- After a change, reload the list. Do not edit `orders` by hand, because sorting, counts and paging
  would be wrong.
- Keep the `latestLoad` check in `stores/orders.ts`. It stops a slow old answer replacing a newer one.
- Form checks only save a round trip. The API decides, and its field errors must still be shown.

## Interface

- Handle every state: first load, reloading, empty, no match, failed. Reloading keeps the old rows.
- Busy buttons use `aria-disabled` and ignore clicks. Never use `disabled`, which drops keyboard focus.
- When an action removes the button that was pressed, move focus somewhere sensible, as `changeStatus`
  in `DashboardView.vue` does.
- Never show meaning by colour alone. Yellow, blue and green lamps are for status, and red is for
  overdue or failed.
- Use the colour variables in `styles/base.css`. Some components, mostly on dark backgrounds, still have
  their own colour values. Do not copy that: add a named variable instead. Keep other styles `scoped`.
- The explicit `role` attributes in `OrderTable.vue` look redundant but are needed: the card layout on
  small screens makes browsers forget it is a table.
- Prefer what the browser provides, such as `<dialog>`, over a library.
- Look at visible changes in a browser at 375 and 1280 pixels wide. Nothing may scroll sideways.

## Tests

Find things by text, label or role, and check what a person would see or what was emitted. Mock
`../src/api/orders`, never the store.
