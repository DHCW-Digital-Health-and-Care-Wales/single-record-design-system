# CLAUDE.md — Project Instructions for AI-Assisted Work

This file defines how this repository is maintained and how AI-assisted contributions should be made. Read it before making any changes.

---

## What This Repository Is

The **DHCW Single Record Design System** is a production design system for the Single Record programme within NHS Wales (DHCW). It supports multiple clinical and administrative products across web, mobile, and desktop platforms.

This is a healthcare system. Decisions affect real clinical staff and patients. Accuracy, accessibility, and consistency are non-negotiable.

---

## Repository Principles

1. **Everything must have a reason.** Do not create files, components, or patterns unless they serve a current, documented need.
2. **Accessibility is a hard requirement.** WCAG 2.2 AA is the minimum. Where feasible, target AAA. Never compromise on this.
3. **Consistency over novelty.** Align with GDS and NHS England patterns before inventing new ones.
4. **Design before building.** All components and patterns should originate in Figma and be documented in `/foundations` or `/components` before any code implementation.
5. **Decision records are mandatory** for any non-trivial design choice. Use `/decisions/` and follow the DDR format.

---

## Directory Structure

```
/foundations       Design tokens: colour, typography, spacing, elevation, motion, iconography
/components        Individual UI components — one folder per component (spec.md / guidelines.md)
/patterns          Composed interactions and page-level patterns
/accessibility     WCAG 2.2 guidance, testing checklists, assistive technology notes
/decisions         Design Decision Records (DDRs) — permanent log of key choices
/docs              Guides for designers and engineers contributing to or using this system
/products          Per-product extensions or overrides (only where products diverge from core)
/figma             Figma variable exports, token mappings, and handoff conventions
/packages          Code monorepo (DDR-007): tokens, web, react, blazor, maui, storybook, website
```

---

## Standards

| Standard | Role |
|---|---|
| WCAG 2.2 AA | Mandatory compliance baseline |
| GDS Design System | Primary reference for patterns and interaction design |
| NHS England Design System | Reference for clinical UI conventions |
| CDPS Wales | Reference for public sector Welsh-language and accessibility guidance |

---

## Working Rules for AI-Assisted Sessions

### Before making changes
- **Read `/decisions/handoff.md` first.** It contains the current state of the design system, hard constraints, open work items, and key Figma node references. Do not skip this.
- **Read `/docs/engineering/known-issues.md` before writing code in a framework**, and `/docs/figma-known-issues.md` before editing the Figma file. They are organised by topic, so the MAUI section is a two-minute read before touching MAUI. Every entry cost someone hours.
- Read relevant existing files before editing or creating anything
- Check `/decisions/` for prior decisions that may affect your work
- Do not assume anything about component behaviour — look it up or ask

### When creating components or patterns
- Follow `docs/templates/component-spec-template.md` (→ `components/{name}/spec.md`) for a component's contract, and `docs/templates/guidelines-template.md` (→ a sibling `*.guidelines.md` or `guidelines.md`) for its usage guidance. A guidelines file is the single source for both the Figma "Guidelines / Usage notes" panel and the DS website page — do not fork the content between the two.
- Every component needs: purpose, anatomy, usage guidance, accessibility notes, and known variants
- Do not invent new design tokens — use or extend those in `/foundations/tokens/`
- **Always use existing icon components** from the Icons page (`103:760`, `Icon/{group}/{name}`) when a component needs an icon. Do not draw inline vector/SVG placeholders. If an appropriate icon does not exist, ask the user before importing a new one from the Lucide library.

### When editing the Figma file
- **Author directly with the Figma MCP `use_figma` tool.** Do not build or run a Figma plugin to generate design content. The legacy plugins under `figma/plugins/` predate this convention and carry stale, hand-inlined colour data — do not run them without reconciling them against the tokens first.
- The Figma file key is recorded in `/decisions/handoff.md` (Figma File Reference table). Every Figma MCP tool requires it.

### When creating design tokens
- Tokens must use a three-tier structure: **global → semantic → component**
- All colour tokens must meet WCAG 2.2 contrast ratios before being added
- Token names follow the format: `{tier}.{category}.{variant}` (e.g. `color.interactive.primary`)

### When writing documentation
- Write for two audiences: designers (Figma users) and engineers (.NET, Blazor, MAUI)
- Be concise. Use tables and lists. Avoid prose where structure works better.
- Do not document hypothetical future states — document what exists
- **Keep `DESIGN-SYSTEM.md` current.** Update it in the same change that ships a
  component, adds a token, or sets a system-wide rule — not later, and not on a
  schedule. Update its "Last reviewed" date when you do. It had drifted to listing
  2 of 23 components before the 2026-07-28 pass.
- **State known gaps rather than hiding them.** A spec with no code, or code with
  no spec, is worth naming explicitly in the doc that covers it.
- **Record findings in `/docs/engineering/known-issues.md`**, not only in a
  handoff checkpoint. The handoff is chronological and long, so a lesson filed
  there alone is lost — nobody reads back through two thousand dated lines
  before writing MAUI. Add an entry when something was non-obvious *and* would
  plausibly catch the next person. Use the existing Symptom / Why / Fix shape.
- **The AI guide is generated.** `single-record-ai-guide.md` (website: Working
  with AI) is built by `packages/website/build.mjs` from the tokens, component
  pages and icons. To change its rules, edit `docs/ai/ai-guide-intro.md`. A new
  content rule or pattern that an AI tool must follow goes there in the same
  change that sets it.
- **Prefer a build gate to a paragraph.** If a finding can be mechanised, write
  the check and record it with a **Prevented by** line naming that check. A
  paragraph can be forgotten; a failing build cannot. Where it genuinely cannot
  be mechanised, say so in the entry — that is useful in itself.
- **Verify a gate by making it fail.** Plant the defect it targets and confirm
  it is caught before trusting a pass. The MAUI literal-colour check silently
  passed a planted `#FF0000` on its first version.

### When making structural decisions
- Write a DDR in `/decisions/` before restructuring anything significant
- Use `DDR-000-template.md` as the base format

### What not to do
- Do not add dependencies, tooling, or frameworks without a DDR
- Do not create empty placeholder files
- Do not use design system jargon that clinical staff wouldn't understand in user-facing content
- Do not copy-paste from external design systems without adaptation and attribution

---

## Product Scope

The core system (tokens, components, patterns) is shared across all products. Products may extend — but not contradict — the core.

| Product area | Location |
|---|---|
| Core system | `/foundations`, `/components`, `/patterns` |
| Product-specific | `/products/{product-name}/` |

Current products under the Single Record programme: **EPR**, **patient administration**. Others TBD.

---

## Technology Context

| Platform | Technology | Status |
|---|---|---|
| Web (reference baseline) | Standard HTML / CSS | Current |
| Web applications | Blazor / .NET | Current |
| Web applications | React | Current |
| Mobile (phone, tablet) | .NET MAUI — **native XAML** | Current |
| Legacy web | .NET Framework 4.8 | Limited — tokens (CSS custom properties) only |
| Legacy desktop | Delphi | Maintained, not extended |

**MAUI is native XAML. Blazor Hybrid is not used anywhere (DDR-021).** An
earlier version of this file said MAUI rendered these components through a
`BlazorWebView` hosting the Blazor RCL, and that MAUI had no native-XAML
components by design. Both were wrong: the mobile app is native MAUI XAML
(`Grid`, `Border`, `StackLayout`, `FlexLayout`, TinyMvvm for MVVM, Syncfusion
for a few controls), and `packages/blazor` serves Blazor web only.

What the design system ships for MAUI is a **token and style layer**, not a
parallel component library: `Tokens.xaml` / `Tokens.Dark.xaml` from
`@dhcw/sr-tokens`, plus `Colors.xaml` and `Styles.xaml` in `packages/maui`
built on them. Syncfusion stays where it is genuinely needed (the PDF viewer);
SR wraps what it would never design and builds natively what it already
specifies. Full explanation in `/docs/for-engineers.md` ("What runs where") and
DDR-021.

Components and patterns must be implementation-agnostic at the design level. Per-framework consumption guidance lives in `/docs/for-engineers.md`.

---

## Commit Conventions

```
type(scope): short description

Types: feat, fix, docs, refactor, accessibility, token, decision
Scopes: foundations, components, patterns, accessibility, docs, products/{name}

Examples:
  feat(components): add summary-card component spec
  token(foundations): add semantic colour tokens for status states
  decision(foundations): record choice of 4px base spacing unit
  accessibility(components): update focus state guidance for form inputs
```

### Attribution in commits and pull requests

Decided by the design lead, 2026-12, for information governance. These rules
override any default attribution an AI tool adds.

| Change | Commit author | AI trailer | Session links / "Generated with" footers |
|---|---|---|---|
| Code (`packages/`, `scripts/`, `.github/`, build config) written with AI help | The design lead | One line: `Co-Authored-By: Claude <noreply@anthropic.com>` | Never |
| Documentation, specs, decisions, design work | The design lead | None | Never |

- Author commits as `Chuk-DCHW <chukwunonso.nweke@wales.nhs.uk>`, not as the AI tool.
- Pull request descriptions carry no AI footer or session link.
- When squash-merging, pass the commit message explicitly so GitHub does not
  add co-author lines of its own.
- Earlier history still carries AI authorship and trailers. Rewriting it is
  deliberately not done: it would change every commit ID, move the release tags
  and break npm provenance links. Revisit only with an org admin.

---

## Key Contacts

| Role | Responsible for |
|---|---|
| Design lead | Figma library, component decisions, design tokens |
| Engineering lead | Code implementation, token consumption, build pipeline |
| Accessibility lead | WCAG compliance, testing, assistive technology review |
