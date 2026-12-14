# Frontend principles

The ideas behind the frontend code, what each one means, and where to see it. Read the first section,
then use the rest as a reference. The backend has [its own guide](backend-principles.md).

- [Follow one click](#follow-one-click)
- [Organising the code](#organising-the-code): layers, components, shared state, types
- [Staying correct](#staying-correct): server rules, late answers, errors
- [Easy to use](#easy-to-use): feedback, mistakes, one clear next step
- [Accessible to everyone](#accessible-to-everyone)
- [One design language](#one-design-language)
- [Staying fast](#staying-fast)
- [Staying testable](#staying-testable)
- [How we keep to this](#how-we-keep-to-this)
- [Where we fall short](#where-we-fall-short)

## Follow one click

A manager presses **Start** on order 2. This is what happens:

| Step | File | Its one job |
|---|---|---|
| 1 | [`OrderTable.vue`](../frontend/src/components/OrderTable.vue) | Report that the button was pressed. It changes nothing itself. |
| 2 | [`DashboardView.vue`](../frontend/src/views/DashboardView.vue) | Ask the store to make the change, then show the result. |
| 3 | [`stores/orders.ts`](../frontend/src/stores/orders.ts) | Send the change, then reload the list. |
| 4 | [`api/orders.ts`](../frontend/src/api/orders.ts) | Know the address and format of the request. |
| 5 | [`api/http.ts`](../frontend/src/api/http.ts) | Send it with the sign-in token, and turn failures into readable messages. |

The new list goes into the store, and Vue updates every part of the page that uses it: the table, the
status counts and the paging. Then the changed row is highlighted, a message offers **Undo**, and
keyboard focus returns to the order.

**Data flows down and events flow up.** Components receive data from above and report what the user
did. Only the store changes the list.

## Organising the code

### 1. Separate the layers

**Components** show things, **stores** hold shared data, and the **API files** talk to the server.
`fetch` appears once in the whole project, in `http.ts`, and only the stores call the order and
sign-in requests.

**Why:** if the API changes, the components do not. If the design changes, the data code does not.

### 2. Keep most components simple

Most components only receive data and report events. `OrderTable`, `StatusBoard`, `PaginationNav`,
`PriorityMeter` and `ToastMessage` know nothing about the store or the API:

```ts
const props = defineProps<{ counts: Record<OrderStatus, number>; selected: OrderStatus | null }>();
const emit = defineEmits<{ select: [status: OrderStatus | null] }>();
```

A few connect to a store, where passing everything through would only add noise: the two views, the
header, the toolbar and the order form.

**Why:** a simple component can be reused, tested with a few lines, and understood alone.

### 3. Share only what needs sharing

The list, filters and page number are in the Pinia store, because several components need them. What
someone is typing in the form stays in the form. Whether the side panel is open stays in the panel.

**Why:** the more that is shared, the harder it is to know what changed it.

### 4. Let types catch mistakes

Components, stores and API calls share the types in [`api/types.ts`](../frontend/src/api/types.ts).
A misspelled status or a missing field is reported before the code runs.

## Staying correct

### 5. The server has the final say

The form checks for common mistakes, so people get an answer at once. The API checks everything
again, and its messages appear next to the right field.

The frontend does not decide which status can follow which. Each order arrives with its
`allowedTransitions`, and the table shows one button for each.

After every change the list is loaded again instead of guessed, so counts, order and paging are
always right.

### 6. Ignore answers that arrive too late

Someone types "va", then "valve". If the answer for "va" arrives last, it must not replace the answer
for "valve". Each load gets a number, and only the newest may update the page:

```ts
const thisLoad = ++latestLoad;
const { data, meta } = await api.listOrders(this.query);
if (thisLoad !== latestLoad) return;
```

The search also waits for a short pause in typing, so one word does not become five requests.

### 7. Plan for every state

A list is not only "loaded". Each of these has its own screen:

| State | What people see |
|---|---|
| First load | "Loading orders…" |
| Loading again | The old rows stay, and fade slightly if it takes a moment |
| No orders at all | How to add the first one |
| Nothing matches the filters | A **Clear filters** button |
| Failed | What went wrong, and a **Try again** button |
| Session expired | The sign-in page, with the reason |

## Easy to use

### 8. Make the next step obvious

- Each row has one main button. The step back is there, but quieter.
- The most urgent orders come first.
- The status counts are also the filter, so there is one thing to learn instead of two.

### 9. Make mistakes cheap

- A status change can be undone from the message that confirms it.
- Closing the order form keeps what was typed.
- Good news disappears by itself. Errors stay until they are dismissed.
- Error messages say what happened to which order, such as "PO-00018 was not changed."

## Accessible to everyone

### 10. Use what the browser already does well

The side panel is a native `<dialog>`. The browser keeps focus inside it, closes it on Escape and
returns focus to the button that opened it. Buttons are real buttons, and the table is a real table.

### 11. Work without a mouse, and without colour

| Need | What we do |
|---|---|
| Keyboard only | Everything can be reached, focus is always visible, and it returns to the order after a change |
| Screen reader | Every field has a label, buttons name their order ("Start PO-00011, Injection-moulded cap"), and messages are read out |
| Colour blindness | Status is shown by text and by which lamp is lit, not only by colour |
| Touch | Controls are at least 44 pixels high on touch screens |
| Motion sensitivity | Animations are off when the device asks for less motion |

### 12. Fit the screen

The same HTML is a table on a desktop and a set of cards on a tablet or phone. Nothing scrolls
sideways down to 320 pixels.

## One design language

### 13. Decide once, reuse everywhere

Colours, corners and fonts are named once, in [`base.css`](../frontend/src/styles/base.css). Shared
pieces such as buttons and fields are styled there too. Each component keeps its other styles to
itself (`<style scoped>`), so changing one cannot break another.

Colour has a meaning. Yellow, blue and green lamps show status, like the signal lights on factory
machines. Red means overdue or failed. Blue also marks the main action. Everything else is grey.

## Staying fast

### 14. Load little

- One page of 20 orders at a time. The server does the searching and sorting.
- About 37 KB of compressed JavaScript for the whole app, including Vue.
- No UI library, icon library or router, because one page does not need them.
- Fonts are bundled, so nothing loads from a third party.

## Staying testable

### 15. Test what people see

The tests press buttons and read text, as a person would. They do not check how a component works
inside, so it can be rewritten without breaking them.

They focus on where bugs would hurt: the order table, form checks, late answers, conflicts, and
messages that disappear at the wrong time.

## How we keep to this

- **Checked automatically:** [`eslint.architecture.js`](../eslint.architecture.js) fails `npm run lint`
  when code breaks the layers, such as a component that calls the API directly. TypeScript and the tests cover much of the rest.
- **Guidance:** [`frontend/CLAUDE.md`](../frontend/CLAUDE.md) gives AI assistants the rules that need judgement.
  People can use it as a checklist for reviews.

## Where we fall short

| Principle | The gap | The fix |
|---|---|---|
| Types catch mistakes | The API's types are copied by hand, so they can drift from the backend. | Generate them from an OpenAPI description. |
| Test what people see | No test in the project opens a real browser. | Add a few Playwright tests for the main journeys. |
| Plan for every state | Refreshing the page clears the filters, and a filtered list cannot be shared as a link. | Keep the filters in the web address. |
| Simple components | `DashboardView` handles messages, highlighting and focus as well as layout. | Move these into a small reusable function (a composable). |
| One design language | Some colours, mostly on dark backgrounds, are written in components instead of `base.css`. | Give them names in `base.css`. |
| Share only what is needed | The counter for late answers sits outside the store, where it is easy to miss. | Cancel the old request instead. |
| Safe sign-in | The token is in `sessionStorage`, where an injected script could read it. | Use an `HttpOnly` cookie. |
| Ready for other languages | All text is in English, inside the components. | Move it to translation files if the product needs it. |
