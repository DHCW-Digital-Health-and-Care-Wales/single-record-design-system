# Pagination

**Status:** Draft — designed in Figma, not yet built in code
**Last updated:** 2026-12

Usage guidance: [`guidelines.md`](guidelines.md).

---

## Purpose

Move between pages of one long result set (a table or list) and say which results
are on screen.

## Variants

| Component | Variants | Usage |
|---|---|---|
| `Pagination` | `Current page` = First / Middle / Last | The whole bar. Booleans `Show result count` and `Show go to page`, text `Result count` |
| `Pagination/Item` | `Type` = Page, Current, Ellipsis × `State` = Default, Hover, Focus (Page only) | One page number. Text `Number` |
| `Pagination/Step` | `Direction` = Previous, Next × `State` = Default, Hover, Focus | The Previous and Next links |

## Anatomy

With `Show go to page` on, a "Go to page" label, a 64px number input (Input, label hidden) and a
small secondary Go button follow Next.

```
Showing 41 to 50 of 97 contacts          < Previous   1  …  4  [5]  6  …  10   Next >
└─ result count                          └─ step      └─ items, current filled └─ step
```

## States

| Element | State | Visual behaviour |
|---|---|---|
| Page item | Default | `Interactive/Link` text, underlined |
| Page item | Hover | `Interactive/Primary Hover` text, `Surface/Subtle` fill |
| Page item | Focus | `Border/Focus` 3px ring, outside — DDR-006 |
| Current | — | `Interactive/Primary` fill, `Text/On Fill` text, no underline. Not interactive |
| Ellipsis | — | `Text/Secondary`. Not interactive |
| Step | Default / Hover / Focus | As the page item; the chevron follows the text colour |

There is no Disabled state: Previous and Next are left out at the ends, not disabled.

## Sizing

| Element | Dimensions |
|---|---|
| Page item, step | Height `Size/Touch/44`; page items also minimum width `Size/Touch/44` |
| Chevron | 16px icon |

## Spacing

| Between | Token |
|---|---|
| Items | `Space/1` |
| Chevron and step label | `Space/1` |
| Step padding (left/right) | `Space/2` |
| Result count and links | Space between (the bar fills the table width) |
| Page links and Go to page | `Space/4` |
| Go to page label, input and button | `Space/2` |

## Responsive behaviour

| Breakpoint | Behaviour |
|---|---|
| Mobile (≤767px) | Result count above the links; only Previous, current page and Next. Not drawn yet |
| Tablet and desktop | As drawn |

## Accessibility

See [`guidelines.md`](guidelines.md#accessibility). In short: `<nav aria-label="Pagination">`,
`aria-current="page"` on the current page, "Page N" link names, ellipsis hidden, 44px targets,
focus moved to the table after a page change.

## Content Guidelines

Sentence case. "Showing 41 to 50 of 97 contacts". "Previous", "Next".

## Engineering Notes

- Not built in any framework yet. Web CSS and a React component are the next step; the
  HTML is a `<nav>` holding a `<ul>` of links.
- Page size and the current page belong in the URL (`?page=5`) so a page can be bookmarked
  and the browser's back button works.

## Do / Don't

See [`guidelines.md`](guidelines.md#do--dont).

## Related

- [`components/table/spec.md`](../table/spec.md)
