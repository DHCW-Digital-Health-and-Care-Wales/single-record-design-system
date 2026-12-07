# Pagination

> Links to move between pages of a long table or list, with a line saying which
> results are on screen.

| | |
|---|---|
| **Type** | Component |
| **Status** | Draft — Figma only, no code yet |
| **Reference** | [`spec.md`](spec.md) |
| **Figma** | Pagination page (`7529:17323`) |
| **Related standards** | GDS "Pagination" · NHS England "Pagination" · WCAG 2.2 AA (SC 2.4.4, 2.4.7, 2.5.8, 1.4.3) |
| **Last updated** | 2026-12 |

---

## When to use

- **A table or list too long to scan on one screen**, such as a patient's contact
  history or documents, where people usually want the most recent items first.
- **Results with a known total**, so the result count can say "of 97".

## When not to use

- **Fewer than about 25 rows.** Show them all; paging a short list only hides rows.
- **When people need to compare across the whole set** (sorting by a column and
  reading down it). Filter the set down instead, or show everything.
- **Steps in a form.** That is a [progress indicator](../progress-indicators/), not pagination.
- **Moving between two related records** (previous and next patient). That is a
  different pattern; pagination is for pages of one result set.

## How it works

- **Result count first** — "Showing 41 to 50 of 97 contacts" on the left, links on
  the right. Use the real noun (contacts, documents, appointments), not "results",
  where you know it.
- **Previous and Next are words, with a chevron** — never chevrons on their own.
  Leave out Previous on the first page and Next on the last page, rather than
  showing them disabled.
- **The current page is marked, not linked** — a filled box, and
  `aria-current="page"` in code.
- **Shorten long runs with an ellipsis** — always show the first page, the last
  page, and the pages either side of the current one: 1 … 4 **5** 6 … 10.
- **Ten rows per page by default** for clinical tables. Keep the page size the
  same across a product.
- **Newest first** unless the table says otherwise, so page 1 is what most people
  need.

## Options

| Option | Use when |
|---|---|
| Current page: First | On page 1. No Previous |
| Current page: Middle | Any page between. Previous and Next both shown |
| Current page: Last | On the last page. No Next |
| Show result count (on / off) | Off only when the count is already shown above the table |
| Show go to page (on / off) | Long result sets, more than about 10 pages, where people jump to a known page rather than step through. Off by default |

## Do & don't

| Do | Don't |
|---|---|
| Put pagination directly under the table it controls | Put it above the table only, where it scrolls away from the last row |
| Keep the same sort and filters when moving between pages | Reset the sort when someone moves to page 2 |
| Move focus to the top of the table after a page change | Leave focus on a link that no longer exists |

## Accessibility

- **Landmark** — wrap the links in `<nav aria-label="Pagination">`. If a page has two
  paginated tables, name each one ("Contact history pages").
- **Current page** — `aria-current="page"` on the current number. It is not a link.
- **Link names** — each number link reads "Page 5"; the visible text can stay "5".
  Previous and Next keep their words.
- **Ellipsis** — not focusable, hidden from screen readers (`aria-hidden="true"`).
- **Target size** — every link is at least 44 by 44 pixels (`Size/Touch/44`),
  well above WCAG 2.5.8's 24.
- **Focus** — the `Border/Focus` ring, outside the link, as on buttons.
- **Go to page** — a visible "Go to page" label tied to a number input
  (`inputmode="numeric"`), and a Go button. An out-of-range number shows the field
  error "Enter a page number from 1 to 57" and does not move.
- **Announce the change** — after loading a new page, move focus to the table's
  heading or caption so a screen reader user hears where they are.

## Content

- **Sentence case** — "Previous", "Next", "Showing 1 to 10 of 27 contacts".
- **"to", not a dash** — "1 to 10", which screen readers read correctly.
- **No "Page 1 of 10"** on its own — the result count says more.

## Frameworks

| Framework | Status | Where |
|---|---|---|
| Web (HTML/CSS) | Not built | — |
| React | Not built | — |
| Blazor / .NET | Not built | — |
| .NET MAUI | Not planned | Phone tables load more on scroll instead |

## Related

- [Table](../table/guidelines.md) — the component pagination sits under
- GDS: Pagination · NHS England: Pagination
