# Session Handoff — DHCW Single Record Design System

Read this at the start of every AI-assisted session. Update it at the end.  
For the full log of design language changes, see `design-language-backlog.md`.

**This file answers "where are we?" — it is organised by date.** For "what do we
know about framework X?", see `docs/engineering/known-issues.md`, which is
organised by topic. When a checkpoint below records a lesson rather than a
status, promote it there too: nobody reads back through two thousand dated lines
before writing MAUI, so a finding filed only here is a finding lost.

---

## Start here — next session

> **2026-12-08 (WISDM design, DS docs, governance):** main is current after
> this handoff merges. Read the **2026-12-08 checkpoint** first. Three things
> that change how you work:
> - **Attribution rule (CLAUDE.md, "Attribution in commits and pull requests").**
>   Commits are authored as `Chuk-DCHW <chukwunonso.nweke@wales.nhs.uk>`; only
>   code changes get one `Co-Authored-By: Claude` line; no session links. Set
>   `git config user.name/user.email` at the start of a session.
> - **Only design-system work goes in the repo.** Adoption designs (WISDM, WCP,
>   WCP Mobile) stay in Figma unless they set a global rule or component.
> - **npm token expires around 7 Mar 2027.** Renewal steps in
>   `docs/engineering/known-issues.md` (Build & CI).

> **2026-11-24 (WISDM design, continued):** main is current; nothing is waiting
> to merge after this handoff. Since 11-12: an AI-assisted social history
> prototype (G1–G3), a WISDM **Trends** page (A3) with its own card heading,
> the **Stat Card** gained a trend icon, a unit and `Change` by meaning, *Get the
> files* was reorganised by technology (#148), and the Blazor NuGet was verified
> by pack + a real consumer build. Open DS items are listed in the 2026-11-24
> checkpoint. Read it before WISDM or Stat Card work.
>
> **2026-11-12 (WISDM design session; branch `claude/upbeat-ptolemy-snz2c5`):**
> WISDM concepts live in the **DESIGN CONCEPTS — Diabetes view + DCN switch**
> section (`6491:5137`) on *Adoption WISDM* (`5304:10523`); the design lead has
> since edited and rearranged it, so read the canvas, not this note, for layout.
> Two library changes came out of it: **`Progress/Timeline` has optional
> `Action 1` / `Action 2` links** (Figma only — CSS/React gap recorded in the
> progress-indicators spec), and **every `Icon/*` is one vector named `Icon`**
> (fixes colour lost on swap; `foundations/iconography.md`, known-issues
> "Icons"). Any icon imported from now on needs the same merge before publishing.
> See the 2026-11-12 checkpoint below.
>
> **State (2026-11-09):** **0.6.0 is released.** Merged to `main` in #145: the
> safeguarding / patient-safety icons, two MAUI library fixes, `{sr:Icon}`, the
> WCP mobile prototype and the smoke gate.
> - **npm:** `@dhcw/sr-tokens`, `sr-icons`, `sr-web`, `sr-react` are all `0.6.0`
>   on `latest`, confirmed on the registry; the published `sr-icons` carries
>   both `clinical/safeguarding` (`user-shield`) and `clinical/patient-safety`.
> - **NuGet:** `DHCW.SingleRecord.Maui` and `DHCW.SingleRecord.Blazor` 0.6.0 —
>   the design lead ran *Publish the .NET packages to GitHub Packages* with
>   `v0.6.0`. Not verified from a session: the org feed needs org credentials.
> Start a fresh branch from `main` for the next piece of work.
>
> **2026-11-07:** the first prototype APK closed on launch. Cause was in the
> **NuGet library**, not the prototype: `SrStyles` merged by type could not see
> `SrColors` (known-issues). Fixed in `build-nuget.mjs`; shipped in 0.6.0.
> Second device finding: XAML icons drew blank (`StaticResource` string on
> `Path.Data`); new `{sr:Icon …}` extension, docs and website snippets updated.
> Footer on the sign-in screens follows the design lead's redraw (text links
> and dots, no icons). New CI gate `packages/maui/smoke`. Products on NuGet
> 0.5.0 have the crash and blank icons until they take 0.6.0.
>
> **2026-11-09 (build 31 on App Live):** launches, icons draw. Then, from the
> design lead: no build label on screen; PIN dots and keypad fit small phones;
> inline PIN errors and a success banner on Home instead of modals; **five
> wrong PINs log the user out** (design lead's call); bell removed; logo truly centred; Android's Entry
> underline removed (known-issues).
>
> **Next up:** design work (new session). Open from this session: check
> prototype build 33 on a small phone on App Live; the Loop update for the
> engineers (drafted 2026-11-04) can now announce 0.6.0.
>
> **Content work is now a system of its own.** Read `docs/content/data-standards.md`
> (rules, each sourced), `docs/content/demo-patients.md` (use these in every
> design) and **DDR-037** (published sources supersede UI Standards v1.3; no
> board to ask, questions are settled by research). `build:site` fails on a
> content error; the **content-checker** agent checks Figma.
>
> **Releasing:** merging updates the website by itself (the org mirror rebuilds
> hourly). npm and NuGet do **not**: run *Release packages* (tick
> `publish_npm`), then *Publish the .NET packages to GitHub Packages* (that is
> its name in the Actions list; it does **not** start by itself when *Release
> packages* creates the tag, because a tag made by one workflow never triggers
> another), by hand in the DHCW org repo's Actions,
> with the tag, **after** the merge has reached the mirror. Bump versions and
> the CHANGELOG first (see the 0.4.0 commit). NuGet 0.4.0 not confirmed run.
>
> **The deck session is presentation-only.** The session that built Deck 4
> (clinical assurance slides, Figma page `3303:585`) is kept for slide edits
> in Figma only: **no code changes, no commits, no pushes, no PRs** from it.
> Figma-to-code work happens in new sessions like this one.
>
> **Slide copy rule (design lead, 2026-10-09):** no em dashes in slide text.

**Open from the content work (2026-11-02), in order:**

A. ~~Hyphenated dates in Figma~~ **Done 2026-11-04:** 73 dates on the three
   pages now `24 Apr 2026`. New icons `clinical/safeguarding` and custom
   `action/watchlist-off` shipped in 0.5.0 (custom icons live in
   `foundations/iconography/custom/`).
B. **Staff names in Figma** are `Rhys Fidler`; v1.3 #6 (`SURNAME, First`) stands
   until a newer source (DDR-037). Change in the UEC "Last updated…" rows and
   the header.
C. **"Accident & Emergency"** in UEC tracking-grid site names: the Data
   Dictionary writes "Accident and Emergency" (19 items). Keep "&" only if it
   is the site's official name. Design lead to confirm.
D. **Demographics screen** (`5962:341`): pick Sex or Gender for the demographic
   record (Core Reference Data stores them separately); the screen currently
   shows Sex.
E. **Run the content checker on the other pages** (Adoption WISDM `5304:10523`,
   Adoption WCP `2294:7825`, Website `4591:62574`, the Patterns pages). Use
   `node scripts/figma/build-check-in-figma.mjs <page id>`; table cells now
   read as values, not tabs.
F. **UI standards review:** set dispositions from
   `docs/ui-standards-review/content-evidence.md`; most content items can now be
   decided without anyone else.
G. **Content checker as a Figma plugin** (design lead's plan): reuse
   `scripts/content-rules.mjs` unchanged; it has no dependencies.
H. **Coded dot on tabs.** The Figma Menu Tab has a Dot option (2026-10-29);
   code (CSS, React) does not.
I. **Watch** for the Data Dictionary's new platform and new DSCNs; refresh with
   `node scripts/fetch-data-dictionary.mjs`.

**Older items, still open:**

1. **The remaining stale "Menu Item" usage-notes frames.** Every component page
   that still has one is showing guidance for a Menu Item — state variants,
   badge counts, leading icons — on a page with none of those. Each needs a
   `guidelines.md` first; the markdown is the work, the panel is one command:
   ```
   node scripts/guidelines-to-figma.mjs components/<name>/guidelines.md \
     --figma-script --page=<pageId> --replace=<staleNodeId>
   ```
2. **Re-base the dialog pattern frames onto `Modal` — Small (380).** Size
   decided 2026-09-25: the 400px frames move to `Modal` Small. Next after item 1.
3. **Badge — code shipped 2026-09-25; Figma component still to do.** Figma
   draws the pill inside the nav item block (`665:21099`) and the tab set
   (`817:7219`). Needs a `Badge` component, a page for it, and both hosts
   re-pointed. The header bell has **no** count, by decision.
4. **Match score** — pending. What it communicates has to be settled before
   anything is drawn.
5. **Status indicator — neutral dash.** Figma's `Status indicator/neutral`
   (`2000:4542`) has 6 instances, all in the Status column of a "Test results"
   table (two copies, frames `3229:57126` and `3971:22553`): alone on a row with
   nothing flagged, and trailing the other marks. Reads as "no result flagged".
   Design lead is checking the original intent before code gains a `neutral`
   variant (and its accessible label) and the Icons-page section proceeds.
6. **Patient search — Advanced variant has content errors** (Figma
   `2845:8594`, page `3037:25472`). Surname and Forename placeholders are
   swapped; "Forename Searching Methods" lists See and treat / Rapid
   assessment / Triage (copied triage options); date of birth placeholder is
   `dd-mm-yy` (two-digit year). Fix before it is shown to clinicians. The
   page's usage-notes frame (`3037:25474`) is also a stale Menu Item panel.

7. **Progress timeline tag in Figma** is still a bespoke 10px pill; code uses
   the shared Tag. Swap to `Tags/status` small.
8. **Tabs in dark mode:** the hover label and the 3px selected indicator are
   still `Interactive/Primary` (about 2.1:1 on a dark card). Needs a call from
   the design lead.
9. ~~Release workflow gap~~ **Done 2026-10-12:** `release-packages.yml` now
   fails first if the tag is not `v<version>` (known-issues entry added).
10. ~~Bootstrap~~ **Done 2026-10-12:** "Using with Bootstrap" section on the
    How to use page. Checked against the stylesheet (only `sr-` classes, no
    element resets); not yet tested in a browser alongside Bootstrap.

**New finding, not fixed:** the selected **primary** tab's label is
`interactive/primary` text on the dark page — **~2.2:1** in dark mode. Needs a
token decision (the link colour is one candidate), so it was left alone.
**Resolved 2026-09-30:** the selected primary tab and the stepper's current
step both go white in dark mode (design lead's call). The progress bar's fill against its track (1.38:1 in dark) was
accepted as is — the number beside the bar carries the value.

Done or dropped 2026-09-25: the empty Notifications page is deleted; the theme
switcher is not needed; **the footer in dark mode is resolved** — Figma now
binds it to `section-cards`, matching code (changed by the design lead, not
re-verified in the file by this session).

**Before any destructive Figma edit, re-count instances yourself.** Twice this
session a count from a previous step was wrong, and both times the guard in the
delete script — not the plan — is what caught it.

---

## Checkpoint — 2026-12-08 (Pagination; Get the files split; WISDM cards; governance)

**Merged to main:** #150 Pages deploy retry · #151 *Get the files* split into a
chooser plus one page per technology, React "Start here" for zero-knowledge
teams, zoom icons · #152 Pagination spec and guidelines · this handoff with the
npm token runbook and the attribution rule.

**Design system (repo + Figma):**

| Item | State |
|---|---|
| **Pagination** | Figma page `7529:17323`: `Pagination` (`7551:67`, First/Middle/Last, `Show result count`, `Show go to page`), `Pagination/Item` (`7549:12`), `Pagination/Step` (`7549:37`), examples `7551:68`. Variables only. Spec + guidelines in `components/pagination/`. **No code yet** (web CSS, React, website page are next) |
| **Icons** | `action/zoom-in`, `action/zoom-out` added (repo + Figma, 150 icons). `Icon/nav/home` had been renamed "overnight" and missed the 11-12 merge; fixed, and all 48 Button variants now bind the icon stroke to the label colour (figma-known-issues) |
| **Link** | Its `LeadingIcon` was an empty frame; now a real icon with an `Icon` instance-swap property (chevron-left default, eye for "View") |
| **Content checker** | A capital after `?` or `!` now starts a sentence, as after `.` |
| **Get the files** | `get-the-files.html` is a chooser; per-technology pages `get-the-files-{html,react,blazor,maui,dotnet-access}.html`, indented in the sidebar |

**WISDM / WCP adoption (Figma only, Adoption WISDM `5304:10523`, Adoption WCP `2294:7825`):**
renamed "clinical note" to **"consultation note"** throughout; D3 Documents
table (`7439:40694`) for uploaded files; D3a upload modal + empty and two error
states; D4 document view with zoom, annotations (form opens at the top, panel
collapsible: D4a adding, D4b hidden) and an AI-generated foot ulcer photo
labelled as such; Contact history as a 10-row table (timeline kept hidden);
Attendance column on My appointments; **Recent observations** card set
(`6643:29882`, quick edit records new readings); CGM time-in-range card on
Charts (A3 `7108:10690`); **Diabetes technology** and **Social status** cards
and a summarised **Reviews due** card on the landing view (`6983:10105`);
legacy WCP modals tidied (`7243:259`). Slides: *PRESENTATION-SLIDES* Deck 6
(`51:5916`) — add the WCP feedback screenshot and the feedback form link.

**Open:**
1. Pagination in code (web CSS, React), then a website page.
2. Smoking status disagrees across WISDM cards: Social status says current
   smoker (form E3), Reviews due and the old summary said otherwise.
3. Button instances swapped before the icon fix keep the wrong icon colour
   until re-swapped; a file-wide sweep was offered, not run.
4. PR descriptions: session links removed from 95 PRs, but this session's
   GitHub connection re-adds a generic "Generated by Claude Code" footer on any
   edit. Removing it needs the design lead's own account. History rewrite of
   AI authorship deliberately not done (CLAUDE.md).
5. Error summary exists only as a drawn frame (`5421:27`), not a component.
6. CGM data has no form source yet (design lead cannot add form fields
   without approval); Diabetes technology card likewise.

---

## Checkpoint — 2026-11-24 (WISDM Trends page; AI prototype; Stat Card; Get the files)

**Design system changes (Figma unless stated)**

| Change | Where | Code status |
|---|---|---|
| Stat Card `Trend` type: `Show trend icon` + `Trend icon` swap (trend-up/down), `Show unit`, text props (Title, Value, Unit, Change, Period), and `Change` = Worse / Better / Neutral, chosen by **clinical meaning, not direction** | `431:11996` | Gap: code colours `deltaTone` by sign; no unit or icon. Recorded in `components/stat-card/spec.md` |
| `WISDM/Trends card heading`: title inside the white card, Heading S, Interactive/Primary. Trends page only; the Diabetes view keeps `WISDM/Card header` (grey bar) | `7125:10995` | Product component, no code |
| `WISDM/AI field note`: Suggested / Inferred / Accepted / Not found, for fields an AI tool filled from free text | `6818:7256` | Prototype only |
| *Get the files* reorganised by technology, with one shared "Get access to the .NET feed" section (classic token with `read:packages`, SSO authorisation, token as password, 401 checklist); same steps in the Blazor package README | website, `packages/blazor` | Merged in #148. The README reaches feed installs only from the next NuGet release |

**Verified:** `DHCW.SingleRecord.Blazor` 0.6.0 packs with .NET 10, passes the
publish workflow's content check, and a fresh Blazor app installs it and
publishes every stylesheet to `_content/DHCW.SingleRecord.Blazor/css/`. Whether
0.6.0 is on the org feed was not checked (needs org credentials).

**Open DS items**

1. `Progress/Bar` Segmented is fixed at 5 segments. The Trends page's 9-segment
   care-processes bar is a **detached** copy. Needs a segment-count property or
   fill-width segments.
2. Stat card in code: take `better` / `worse` / `neutral` instead of inferring from
   the sign; add unit and trend icon.
3. Timeline `Action 1/2` links (11-12) are still Figma-only.
4. Next NuGet release (0.6.1+) ships the new Blazor README; until then point
   developers at the website's feed-access section.

**WISDM (Adoption WISDM page, section `6491:5137`)**

- **G1–G3** (`6821:9524`, `6821:9632`, `6821:9740`): AI-assisted social history in
  the DCN (notes box sent to the AI, suggested / inferred / accepted fields).
  Open: what is sent to Azure OpenAI (IG, clinical safety), and saving with
  unaccepted suggestions.
- **A3 · Trends** (`7108:10690`): summary band (diagnosis, diagnosed, treatment,
  complications, last annual review, setting) → 6 trend stat cards → three
  columns by priority: glucose / HbA1c / body measurements · care plan / risk
  scores · reviews due / appointments and team. Medication card removed
  (summarised in the band). All values are demo data.
- Diabetes view cards: Tests gained HbA1c (POCT, boronate affinity), FBC, CRP,
  antibodies, C-peptide; Problem list gained hypertension and asthma.

**Talking points for the working group** (assumptions drawn into A3)

- Which boards send capillary glucose, ketones and ward observations to the CDR?
  CGM data is in vendor clouds, not the CDR.
- Individual HbA1c / BP targets as structured fields (Care plan, marked
  *Proposed field*).
- May WISDM calculate QRISK3 and KFRE (licensing; DCB0129/0160, possible medical
  device)? KFRE shown as *Not calculated* when eGFR ≥ 60.
- Hypo plan and sick day rules: recorded anywhere digital on the ward?
- Inpatient diabetes team referrals: digital or phone/paper?

---

## Checkpoint — 2026-11-12 (WISDM concepts; timeline actions; icons as one vector)

**WISDM (diabetes module, opens inside WCP).** Figma only, section `6491:5137`.
Concepts agreed or explored with the design lead:

| Topic | Where it landed |
|---|---|
| Two views, one switcher | "Diabetes view" (cards, was "web view") ↔ "Diabetes clinical note" (DCN, the full form). Segmented control under the WISDM header |
| Cards filtered by encounter | Encounter = **diabetes service type** (Adult, Antenatal, Paediatric, Transition). Unused cards collapse to slim rows at the bottom, not hidden |
| Quick edit vs full form | Card-level **Quick edit** (ghost button) edits in place. **Open full form** only on cards tied to one form section; Diabetes summary and Contact history have Quick edit only. No "In full form: …" location line |
| Card building blocks | Local `WISDM/Card header` `6491:5146`, `WISDM/Card row` `6491:5138`, `WISDM/Card result row` `6491:5141` |
| DCN entry point | Separate page before the form: **My appointments** (Continue note on own drafts, View note on final → Single Record document view `3197:15228`) and **Contact history** (View comment only; "None" in the table, link omitted in the timeline). Start-new-note panel option sits first, left-aligned |
| New note | Opens on Admin details with **no patient details section** (WCP banner already shows them) |
| Contact history card | Comment column with **View**; footer `57 contacts · ‹ Page 1 of 12 › · View all` |
| View comment dialog | DS `Modal` Medium; comment shown as written, line breaks kept |
| Recent observations | Waist circumference in **cm**; waist-to-height ratio (NICE) offered, not added |

Open for the design lead: real encounter → card mapping; whether WCP passes the
encounter on launch; who counts as "my" appointment (author assumed); whether a
DDR is wanted for multi-column fields inside DCN sections (departs from the GOV.UK
one-column rule).

**`Progress/Timeline` actions.** Booleans `Action 1` / `Action 2` (off by default)
show exposed `Link` instances under the tag; the Actions row follows `Action 1`.
Code has no equivalent yet — gap recorded in `components/progress-indicators/spec.md`.

**Icons are one vector named `Icon`.** Swapping an icon lost its colour on some
paths because icons were 2–11 layers all named `Vector`. All 147 merged **into
their first vector** (id kept, so existing overrides survived — verified on
Adoption Mobile, plus a swap test through every icon). Dots drawn as 1.5px
zero-length lines became 0.25px-radius circles at 1px. Theme icons were hard-coded
black; now `Text/Primary`. `watchlist-off` rebuilt from its repo SVG (no knockout).
Do **not** use flatten / outline stroke / union on icons: each creates a new node
and drops instance overrides.

---

## Checkpoint — 2026-11-06 (safeguarding icon; WCP mobile onboarding prototype)

**Icons.** `clinical/safeguarding` is now Lucide `user-shield`; its old glyph
(`shield-user`) is `clinical/patient-safety`. 148 icons. Figma: `6312:465`
renamed to `Icon/clinical/patient-safety`; new `Icon/clinical/safeguarding`
`6446:463`; both tiles on the Icon Preview grid. CHANGELOG *Unreleased* says who
must rename. Only one Figma instance existed (the preview tile), so no design used
the old meaning.

**WCP mobile prototype** (`products/wcp-mobile/prototype/`, native MAUI): the
ONBOARDING/DASHBOARD row of section `5443:23238` as a tap-through. Splash, login,
simulated Microsoft sign-in, create PIN, unlock (shown on resume), home, profile,
side menu. Consumes `DHCW.SingleRecord.Maui` by ProjectReference, merged by type:
the first consumer of the library as a product would use it. The testbed workflow
now also publishes `wcp-prototype.apk` (dispatch uploads it) and checks both APKs
for a launcher activity.

- **Compiled here, not on a device.** .NET 10 and the maui-android workload install
  in a cloud session; the Android SDK does not. A plain `net10.0` compile check
  (known-issues) found three faults before CI. The APK itself is CI only.
- **Departures from Figma** (README table): no imitation Microsoft sign-in;
  Log out not red (destructive is for deletion); sentence case; a fictional staff
  member, `BEVAN, Alys`, instead of the designer's own details. The frames need
  the same fixes.
- **Gates widened:** `verify-xaml.mjs` covers the prototype (App.xaml keys count as
  shipped); `check-content.mjs --prototype` reads XAML. Both verified by planting faults.
- Testbed `AddDebug` removed: a Debug dispatch could not compile.

**Open:** a surface token for the keypad keys (Figma binds `Border/Default` as a
fill); specs for the PIN pad, quick-action circle, attention row and side menu;
safe-area behaviour on Android 15 to check on App Live.

---

## Checkpoint — 2026-11-02 (content rules, demo patients, content checker, v0.5.0)

Shipped across PRs #138 to #142:
- **Search `with-scan`** (web, React); **tab counts**: `countType: 'new'`,
  Badge `99+`; Menu Tab in Figma gained Count text and Dot options.
- **Working with AI** page and a generated `single-record-ai-guide.md`.
- **Icon dots 1.5px**, drawn as four crossing strokes (a small stroked circle
  renders hollow in Chromium; known-issues entry).
- **Content rules** sourced from the NHS Wales Data Dictionary v4.25, DSCNs and
  the NHS digital service manual (copies in `docs/reference/`); **demo
  patients** with a build check; **content checker** (rules as dependency-free
  code; site build gate; Figma agent; in-Figma runner for big pages).
- Website and prototype content fixed (0 errors). Figma: patient data and
  components fixed (156 changes), then 197 sentence-case fixes on Single
  Record App, Adoption Mobile and Adoption UEC.
- **DDR-037**: published sources supersede UI Standards v1.3.

Lessons, also in `docs/figma-known-issues.md`: `getVariableByIdAsync` needs the
full `VariableID:` id or the binding silently fails; the MCP runtime skips
hidden instance children unless `figma.skipInvisibleInstanceChildren = false`.

---

## Checkpoint — 2026-10-19 (mobile adaptations in Figma; icon, patterns, banner action in code)

**Code (branch `claude/ds-handoff-continuation-4l37r1`):**
- `action/backspace` icon (Lucide `delete`) for on-screen keypads. 145 icons. Added to the Figma Icons page as `Icon/action/backspace` (`5864:474`).
- Patient banner action renamed **View patient record** (Figma has "View Patient record"; code uses sentence case — fix the capital P in Figma).
- `patterns/patient-search/guidelines.md`, `patterns/dialogs/guidelines.md`, and website pages for both. No live previews yet.

**Figma (Adaptations Mobile page `5443:23237`), drafts for the mobile app:** home (DS) and a "what needs me now" home concept (`5838:2943`); patient search entry, invalid, results, advanced (full length), advanced results with collapsed criteria; indicators sheet; scan flow (permission, camera torch off/on, not recognised, confirm patient, more than one match); documents with count, filter, end of list, filter sheet, filtered, no matches, no documents, loading, could not load; Tests merged sort-and-filter sheet and filters applied. New local components: `Patient card / Mobile` (`5769:1365`) and `Bottom sheet / Mobile` (`5777:2062`). Both need `spec.md` and `guidelines.md` once indicator meanings and content rules are settled.

**Open:** clinical indicator meanings (design lead investigating); content rules session with WISB/DSCN (session pack is a Claude Doc); "Containing" vs "Starts with"; Local health board vs All Wales scope; Bottom sheet needs a content slot.

---

## Checkpoint — 2026-10-12 (v0.4.0 released; slides; Patient Banner page)

- **v0.4.0** on npm (`latest`) for tokens, icons, web, react. Changelog lists
  the breaking changes: `.sr-badge` replaces the nav/tab badge classes, and
  `schedule/overnight` is gone.
- **Website:** the Patient Banner pattern page no longer bleeds to the
  sidebar; `.showcase--wide` (16px preview padding) replaced `--bleed`.
- **Slides (Figma only, no repo files):** `5637:5240` UX audit findings (seven
  numbered cards), `5637:12347` competitive analysis ("Old habits, new
  standards"; vendor names left off on purpose), `5641:12516` standards and
  guidance ("Built on recognised standards").

---

## Checkpoint — 2026-09-30 (Text/Selected token, banner icons in Figma)

- **New semantic token `text/selected`** (Figma `Text/Selected`,
  `VariableID:5545:20`): Blue/800 in light, White in dark. For the label of
  the selected or current item. Code: `--sr-color-text-selected`, also in
  `Tokens.xaml`. Tabs and the stepper use it instead of the two dark-mode
  overrides added earlier today.
- **Figma rebound to it:** Menu Tab `Level=Primary, State=Active` (both
  orientations), `Progress/Stepper` Current (3), `Progress/Vertical Step`
  Current (2), `Progress/Stepper Compact` Current. Hover labels and secondary
  pills unchanged. 4 Active-tab instances on the `Website` page override the
  label to Info Blue/300 (code-panel tabs on navy) — deliberate, left.
- **Notification Banner (`2561:21695`):** Error variants swapped to
  `Icon/status/error-circle`, bound to Status/Error. Success icons were bound
  to Text/Primary (white on the pale green in dark mode) — now Status/Success.
  Warning was already Yellow/700 in Figma; code now matches (5.68:1).

---

## Checkpoint — 2026-09-30 (Tabs dark label, banner icons)

- **Tabs:** the selected primary tab's label is `text/primary` (white) in dark
  mode, as the stepper's is. `check:contrast` now has no open findings.
  Still blue in dark: the hover label on an unselected tab, and the 3px
  selected indicator (2.07:1, under the 3:1 a state indicator wants). Not
  changed — raise with the design lead.
- **Notification banner:** the website previews had no icons, although the
  spec makes the icon required (severity must not be colour alone). They now
  show one per severity, and React `NotificationBanner` draws it from
  `severity` when `icon` is not passed.
- ~~Figma defect: Error banners used `Icon/status/info`~~ — fixed later the
  same day (checkpoint above).
- **Inset text is neutral by design** (no icon, no status colour) — its page
  says so; not a gap.

---

## Checkpoint — 2026-09-30 (Progress indicators — dark label, Figma tidy-up)

- **Code:** the current step's label is `text/primary` (white) in dark mode.
  Asserted by `check:contrast`. The bar-fill-on-track pair moved from open
  finding to accepted exception. The Tabs pair is still open.
- **Figma, page `1736:12775`:**
  - `Progress/Stepper` (`1746:92`): the three `State=Progress` variants renamed
    to `Done, First` (`1746:38`), `Upcoming, Middle` (`4634:70963`) and
    `Upcoming, Last` (`1746:87`). State is now Done · Current · Error · Upcoming.
    Description updated. 9 instances followed automatically.
  - Current marker number (`2000:4684`) bound to `Text/On Fill`, not
    `Text/Inverse`.
  - Pending timeline ring (`2000:4688`) moved to `Border/Strong`.
  - Error hint on the three Error variants set to the Caption text style (was
    10px).
  - `Progress/Tab` renamed **`Progress/Stepper Compact`** (DDR-036, now
    Accepted).
  - Samples: step 2 numbered "2"; the duplicate vertical step is now
    "Attendance recorded"; the duplicate horizontal frame (`5529:43873`) is now
    the error example (Patient ✓ · Attendance ! · Triage · Review and submit).
  - The stale Menu Item usage panel `1736:12850` replaced by
    `Guidelines/Progress indicators` (`5539:210`), generated from
    `guidelines.md`.
- **Found and fixed:** `guidelines-to-figma.mjs --figma-script` emitted a script
  that could not parse (a `'\n'` inside the generator's template literal became a
  real newline). The generator now compiles its output before printing it.
  Known-issues has the entry.

---

## Checkpoint — 2026-09-29 (Progress indicators in code)

- **Shipped:** `progress-indicators.css` (`.sr-progress`, `.sr-stepper` with
  `--vertical` / `--compact`, `.sr-timeline`); React `ProgressBar`, `Stepper`,
  `Timeline`; web stories; website page `components/progress-indicators.html`;
  `guidelines.md`; spec updated with a "Code" section. No MAUI styles.
- **Built from the composed samples** (`5529:44147`), not the building blocks,
  which carry Figma-variable plumbing (`Progress/Indicators`, `Progress/Bars`,
  `Progress`) that has no code equivalent and needs none.
- **Stepper Tab is not a Tabs variant** — DDR-036 (Proposed). It is
  `Stepper layout="compact"`. Tabs spec cross-references it.
- **Done / error markers reuse the Status indicator**, as Figma instances it.
  The error disc is held on `status/error` in both modes, because the shared
  indicator's `error-on-page` goes pink in dark and fails under a white glyph.
- **Departures from Figma** are tabled in the spec (Text/On Fill on the current
  marker, Caption for the 10px hint, the shared Tag in the timeline,
  Border/Strong for the pending ring).
- **Contrast:** eight pairs asserted; two dark-mode open findings added (see
  "New finding" above). Pending-ring assertion verified by planting
  Border/Default and confirming the gate fails.
- **Gates that caught things this session:** the internal-reference check (a DDR
  number on a public page), `check:snippets` (Blazor state classes interpolated
  as `--@State`; two modifier classes with no CSS), `check:type`
  (`font-size: 0` to hide a number — the markup now omits it instead).

---

## Checkpoint — 2026-09-29 (Clinical assurance deck — Figma only)

- **Deck 4: Clinical Assurance & Patient Safety Product Clinic** — 18 slides
  (1280×720, `CA-S1`…`CA-S18`, speaker notes beneath each) on the
  Presentation slides page `3303:585`, below Deck 3. Built with `use_figma`;
  **no repo files**. Uses live instances of Patient Banner, Patient search
  (Quick only), icons and status indicators.
- **Deck edits belong to the original deck session**, not code sessions. That
  session changes slides only — never code or GitHub.
- Eight `Image · <name>` frames were left for the design lead to fill by hand:
  `mcp.figma.com` upload was refused by the environment network policy
  (now allow-listed for new sessions).
- Sources used: `docs/reference/dhcw-ui-standards-v1.3.md` p.20 (banner) and
  p.39–41 (icons) — one "!" glyph with five meanings, colour-only "R" tiles and
  match triangles, WCP roundel used as an icon.

---

## Checkpoint — 2026-09-25 (Badge is one component; seven dark-mode text failures fixed)

- **Badge shipped in code**: `.sr-badge`, `Badge` (React), spec, guidelines,
  story, website page. Replaces `.sr-nav__item-badge` and `.sr-tabs__badge`.
  The badge owns the look; navigation and tabs own placement and hiding.
- **Nav counts were never announced.** The nav item's `aria-label` replaced its
  content. The label now carries the count ("Referrals, 20 items") in React,
  the story and the website.
- **Seven rules put `text/inverse` on `interactive/primary`**: 2.26:1 in dark.
  Nav badge, selected date-picker day, search submit, pressed segmented option,
  selected select option, selected secondary tab, dark-blue count tag. All now
  `text/on-fill`. **New gate `check:on-fill`**, verified by planting the defect
  back into `badge.css`. `check:contrast` could not catch this: it checks token
  pairs, not which token the CSS uses. Filed in `known-issues.md`.
- `npm run check` green (79 contrast pairs, 0 open); `build:site` and
  `check:snippets` green. Dark mode confirmed with a screenshot.

---

## Session round-up — 2026-09-16 → 2026-09-24

Read the dated checkpoints below for detail. This is the shape of it.

### Shipped

| | |
|---|---|
| **Notification banner** | The two Figma sets merged into one (8 variants, 3 booleans), all 15 instances re-pointed, old set deleted — then built: `.sr-notification-banner`, `NotificationBanner`, spec, guidelines, website page, Figma panel |
| **Avatar** | Component, spec, guidelines, web + React + stories, website page, Figma panel — and a **2.95:1 WCAG failure in the Figma component fixed** |
| **Error summary** | `.sr-error-summary`, `ErrorSummary`, guidelines, website page, Figma frame + panel. Reclassified pattern → **component** (DDR-035) |
| **Modal** | Guidelines written, spec moved off "In development", `Dialog` set deleted and rebuilt as pattern frames, Result dialog pattern written |
| **DDR-034** | Modal / Notifications / Error-Warning classified; the bell moved to Header; `Form field / Message` renamed |
| **DDR-035** | `status.error-on-page` — a dark-safe error red — and the error-summary reclassification |
| **Icons** | `theme/` group added (light, dark, system); `schedule/overnight` removed; 5 of 8 mobile requests met from the existing set |

### Four gates added, each because something real got through

| Gate | Caught |
|---|---|
| `check:css-vars` | `var(--spacing-3)` does not exist — **the notification banner shipped with no padding and no gap** |
| Avatar + banner + summary contrast pairs | 2.95:1 initials, 1.04:1 dark-mode banner text, 2.14:1 form errors |
| `guidelines-to-figma --figma-script` | Emits the whole panel builder, so the collapsed-text-node bug cannot recur |
| React snippet tag scanner | A prop holding JSX hid **every attribute after it** from the check |

**Every one was verified by planting the defect and confirming a non-zero exit.**
That is the habit worth keeping: a gate nobody has seen fail is a gate nobody
has tested.

### The through-line

Most of this session's findings were **not** design decisions — they were
things that had been shipping wrong and that nothing looked at:

- 26 Blazor components documented that do not exist (previous session, same shape)
- A banner with no padding, because a token name was *nearly* right
- Every field error in the system at 2.14:1 in dark mode
- An avatar failing AA since it was drawn
- A `Dialog` set contradicting its own DDR, with zero instances
- `form-validation.md` citing two components that never existed

The pattern: **the design system's own documentation and design file were
asserting things nobody had checked.** The gates now check them. Where a check
could not be mechanised, the entry says so.

### Where the checks stand

`npm run check` green. `check:contrast`: **77 pairs, 0 open findings** — the
first time this session, after DDR-035 closed the destructive link. Website
builds at 36 pages. 144 icons, 12 domains, 29 web components.

---

## Checkpoint — 2026-09-24b (Theme icons imported; two of the eight requests already existed)

The MAUI developer sent eight hand-written XAML path strings. **Two already ship**
and three more were dropped, so three were imported.

| He asked for | Outcome |
|---|---|
| `SrIconStatusAlert` | **Already ships** as `SrIconStatusWarning` — character-for-character identical |
| `SrIconScheduleUrgent` | **Already ships** as `SrIconScheduleAppointment` — same Lucide `calendar-clock`, his is a slightly-off hand redraw |
| `SrIconNavChevronsDown` / `Up` | **Dropped** — the existing single `nav/chevron-down` / `-up` serve the need |
| `SrIconStatusMatchScore` | **Parked** — a filled full-bleed triangle is not an icon in this set. If it is needed it is a component, and what it communicates has to be settled first |
| `SrIconThemeLight` / `Dark` / `System` | **Imported** as a new `theme/` group — `theme/dark` is the plain moon |

`schedule/urgent` is a particularly good one to know about: the generator's own
notes record that it **was** `schedule/urgent`, then briefly `schedule/priority`,
and was renamed because both read as severity and collide with clinical urgency
(`status/critical`). He has independently re-proposed a name the set already
rejected for a reason.

### The `theme/` group, and the duplicate the gate caught

Three icons, and the group exists because light, dark and follow-the-OS are the
options of one control and only mean anything together.

**`theme/dark` is the plain Lucide `moon`, and `schedule/overnight` is gone.**

`check:icons` first rejected the plain moon, because `schedule/overnight` held
it and DDR-029 allows a shared glyph only when both readings are the same
object. `moon-star` was used instead. The design lead then pointed out the
simpler resolution: **`schedule/overnight` had no use at all.** Checked before
removing — no component, no prototype, no website page, and its only Figma
instance was the icon preview grid documenting the set. Removed, so `theme/dark`
takes the plain moon, which is the mark every user already recognises.

If an overnight-stay icon is ever needed, **`moon-star` is free and is the
better fit**: the star reads as "nights", not "night mode".

> Worth keeping: the gate was right that a collision existed, and wrong about
> which side should move. A check can tell you two things collide; only a person
> can tell you which one nobody was using.

`check:icons` also caught `DESIGN-SYSTEM.md` asserting "142 icons" and suggested
the better fix itself: point at `foundations/iconography/catalogue.md`, which is
generated and cannot drift. Done — the hardcoded counts in the MAUI sections went
too.

The three exist in the Figma file as well, as components on the Icons page, so
design and code are in step.

### Still open for the mobile work

- **A theme switcher is not just three icons.** Dark mode here is opt-in via
  `data-theme` and there is no switcher component or guidance. If mobile is
  building one, web and mobile will otherwise end up with different models of
  what "System" means.
- **Match score** — needs a definition before it can be anything.

---

## Checkpoint — 2026-09-24 (DDR-035: a dark-safe error red; error summary is a component)

### The dark-safe red was a form-wide failure, not three workarounds

Three pieces of work had each recorded their own workaround for the same wall.
Looking properly, the problem was much wider: **every inline field error and
every invalid control border in the system** — Input, Select, Search, Date
input, Date picker, Time select, Checkbox — used `status.error` on a surface
that flips with the mode. That is **2.14:1 on the dark page and 1.97:1 on a dark
card**. No gate caught it because no pair asserted it.

`status.error-on-page` — **Red/700 light, Red/300 dark** — is the fix.
`status.error` keeps its real role: the colour for use *on* `status.error-surface`,
which stays light in both modes.

**Red/400 is the trap.** It looks like the obvious answer and misses AA text on
both dark surfaces (4.31 / 3.95 against 4.5). Red/300 clears both (6.07 / 5.57).
The hand-rolled `[data-theme="dark"]` override in `error-summary.css` had used
Red/400 for a 3:1 *border* — correct there, and wrong the moment anyone reused
it for text. That override is gone; the token does the work.

`status.error` was deliberately **not** made mode-aware. `status.info`,
`status.success` and `status.warning` are all "the colour for the matching
`-surface`" and all mode-stable for the same reason; making one of four behave
differently is a trap, not a fix.

**34 declarations across 11 stylesheets** migrated line by line, not by pattern
— tint-backed uses (banner, tags, the pills on `status.error-surface`) stayed
put. Four new assertions cover error text and control borders, page and card,
both modes, verified by re-pointing the dark value back at Red/700.

**`check:contrast` now reports zero open findings**, for the first time. The
destructive link moved off `interactive/destructive` — a FILL colour, white sits
on it, 2.84:1 as text on the dark page — onto the new token.

`Status/Error On Page` also exists as a Figma variable now, with both modes set.

### The error summary is a component

Reclassified from DDR-032's pattern ruling. By that ruling's own test the modal
(Button + Icon) and the banner (Icon + Button) are patterns too, and both are
components. It has **one fixed anatomy, it is instantiated on its own, and its
behaviour must be identical everywhere or it is wrong** — a component
guarantees that; a reassembled pattern is one that quietly drops the focus
management. Now `components/error-summary/` and on the Components nav. The
*usage* guidance stays a pattern in `patterns/forms/form-validation.md`.

### Open, in the order they are worth doing

1. **Icons for the mobile app.** The request is to map what the mobile
   developer needs onto the existing 142-icon set and only add where genuinely
   necessary. Needs his SVGs and the list of uses — see the note to the design
   lead.
2. **The remaining stale "Menu Item" usage-notes frames** — each needs a
   `guidelines.md` first; the panel is then one command.
3. **Re-base the dialog pattern frames onto `Modal`** (pick a size per pattern).
4. **Unify `.sr-nav__item-badge` and `.sr-tabs__badge`** behind one Badge.
5. **Delete the empty Notifications page.**
6. **Status indicator's section on the Icons page**, and the footer in dark mode.

---

## Checkpoint — 2026-09-23b (Error summary ships; a gate for undefined custom properties)

### The error summary

`patterns/error-summary/guidelines.md`, `.sr-error-summary`, `ErrorSummary`,
stories, a Patterns page on the website, a drawn frame on the Errors page and a
`Guidelines/Error summary` panel. It was the largest remaining hole: GDS and NHS
England both require it past a couple of fields and nothing here provided one.

**The behaviour is the pattern**, so the component owns it — focus on
appearance and again whenever the set of errors changes, links that move focus
*into* the field, and a fallback to the first focusable descendant where a field
cannot take focus itself.

**It is deliberately untinted**, and the good reason is not the obvious one.
Status surfaces stay light in dark mode, which is what forces banner text onto
the severity colour. The summary sits on the page surface, which flips with the
mode, so its heading and links use ordinary text and link colours and are
correct in both. Links take `interactive/link` rather than the error red,
because `status/error` is 2.14:1 on the dark page. The border and icon step up
to `Red/400` under `[data-theme="dark"]` — the `Yellow/700` move from
`tags.css` — because **no dark-safe red semantic token exists**, which remains
the open finding it shares with the destructive link.

### A bug shipped the day before, and the gate that now catches it

The notification banner used `var(--spacing-3)` and `var(--spacing-4)`. **Those
do not exist** — the scale is `--space-N`, and `--spacing-*` is a different,
sparser set (`--spacing-component-md`). **The banner rendered with no padding
and no gap**, and every gate passed: `check:ds` looks for literals, `check:type`
at typography, `check:contrast` resolves colours, `check:snippets` resolves
classes. An undefined custom property makes the declaration invalid and the
browser drops it silently.

`scripts/check-css-vars.mjs` (`npm run check:css-vars`, wired into
`npm run check`) now requires every `var(--x)` in the component stylesheets to
resolve; `var(--x, 8px)` passes, because a fallback is deliberate. Verified by
restoring the broken declaration and confirming a non-zero exit naming both.

**The lesson worth keeping:** a token name that is *nearly* right is worse than
one that is obviously wrong, because it reads correctly in review. Two scales
whose names differ by two letters will keep producing this.

### `form-validation.md` described components that do not exist

It called the summary an `alert-banner` — which is the exact confusion the
pattern exists to prevent — and the inline message an `inline-error` component.
Neither exists. It also put the inline message *above* the control with a red
left border and a `color.text.error` token; the shipped fields render it after
the control, with a border plus inset shadow, on `status/error`. Corrected, with
the error recorded in place rather than quietly overwritten.

### A classification worth revisiting

DDR-032 ruled the error summary a **pattern** because it composes Link, the
field-message anatomy and focus management. By that test the modal (Button +
Icon) and the banner (Icon + Button) are patterns too, and both are components.
It has one fixed anatomy, it is instantiated on its own, and its behaviour has
to be identical everywhere or it is wrong — which is what a component
guarantees and a pattern does not. It ships under `patterns/` as ruled; the
code is a single implementation either way, so re-ruling it is cheap.

### Open, in the order they are worth doing

1. **The remaining stale "Menu Item" usage-notes frames** — each needs a
   `guidelines.md` first; the panel is then one command.
2. **Re-base the dialog pattern frames onto `Modal`** (pick a size per pattern).
3. **Unify `.sr-nav__item-badge` and `.sr-tabs__badge`** behind one Badge.
4. **A dark-safe red.** Three separate pieces of work have now hit it: the
   destructive link, the banner, and the error summary's border. It is one
   colour decision and it would close all three.
5. **Delete the empty Notifications page.**
6. **Status indicator's section on the Icons page**, and the footer in dark mode.

---

## Checkpoint — 2026-09-23 (Modal guidelines; Avatar and Banner on the website)

Three things shipped, and one gate turned out to have a hole in it.

- **`components/modal/guidelines.md`** — DDR-008 named two dialog patterns and
  the base component had a spec but no guidelines, so it had neither a Figma
  panel nor website guidance. Its `Guidelines/Modal dialog` panel is generated
  and has replaced the stale Menu Item boilerplate on that page.
- **`components/avatar.html`** — leads with the rule that matters clinically
  (an avatar identifies a colleague, never a patient) and documents the 2.95:1
  correction so it stops being folklore.
- **`components/notification-banner.html`** — holds its two boundaries: against
  inset text, which is the page rather than an event, and against the error
  summary, which is interactive and moves focus.

Both are in the side nav and in `SITE_COMPONENT_CSS`, so their previews are
styled. Site builds at 35 pages; `npm run check` green.

### The React snippet gate could not see past a JSX prop

`checkReactSnippet` found the end of an opening tag with `indexOf('>')`. A prop
holding a JSX element — `icon={<Icon name="…" />}` — ends that scan at the
**nested** element's bracket.

The false positive (reporting `name` as a banner prop) was the visible half.
**The invisible half was worse: every attribute after the nested element was
never scanned**, so a genuinely wrong prop there passed silently. Fixed with
`openingTagEnd()`, which tracks quotes and brace depth, plus
`blankBraceExpressions()`, which blanks the contents of each `{…}` before the
attribute regex runs — finding the tag end alone is not enough, because a
space-prefixed `name=` inside the braces still matches.

**Verified by planting `bogusprop="x"` after the nested element** — the position
the old scan could never reach — and confirming a non-zero exit. Filed in
`docs/engineering/known-issues.md`.

The internal-reference gate separately caught a `DDR-032` citation written into
public page copy. Decision records are internal; the point is now made in the
reader's terms.

### Open, in the order they are worth doing

1. **Error summary** — a new pattern, still the real gap behind the Errors page,
   and now the largest single hole in the system.
2. **The remaining stale "Menu Item" usage-notes frames.** Each page needs a
   `guidelines.md` first — the panel is generated from it, so the markdown is
   the work and the panel is one command:
   `node scripts/guidelines-to-figma.mjs components/<name>/guidelines.md --figma-script --page=<id> --replace=<id>`
3. **Re-base the dialog pattern frames onto `Modal`** (pick a size per pattern
   first — they are drawn at 400px and Modal offers 380/480).
4. **Unify `.sr-nav__item-badge` and `.sr-tabs__badge`** behind one Badge.
5. **Delete the empty Notifications page.**
6. **Status indicator's section on the Icons page**, the destructive link's
   dark-mode colour, and the footer in dark mode.

---

## Checkpoint — 2026-09-22 (Avatar ships; the banner ships; usage notes are generated, not transcribed)

### Avatar — and a WCAG failure in the Figma component

`components/avatar/{spec,guidelines}.md`, `packages/web/src/avatar/`,
`packages/react/src/avatar/`, stories, and `Guidelines/Avatar` in Figma.
18 variants, 12 live instances across four pages — a component in real use.

**The Figma component failed contrast.** Initials were `Cyan/700` with
`Text/Inverse`: white on Cyan/700 is **2.95:1**, against the 4.5:1 SC 1.4.3
wants for 14px text. `Text/Inverse` was also the wrong token — it is relative to
the MODE and flips to near-black in dark, while an avatar fill stays saturated
in both, which that token's own description warns about. Now
`interactive/primary` + `text/on-fill` at **8.04:1**.

**The header had it right all along**, so this was Figma drifting from code
rather than the reverse. Two more bindings were raw hex: the presence dot was
`#007f3b` — `Green/600`, the value `status/success` was raised *away from* — and
the placeholder circles were a raw `Blue/200`.

**`Text/On Fill` did not exist as a Figma variable at all.** The code token has
shipped for months with no design-side counterpart. Created.

### Notification banner ships, and the design has a latent dark-mode bug

`.sr-notification-banner` + `NotificationBanner`, matching the merged set.
Severity picks the announcement: error/warning `role="alert"`,
information/success `role="status"`.

**Writing it surfaced a bug Figma also has.** Status *surfaces* stay light in
dark mode; `text/primary` flips to white; so neutral body text on a status
surface is **1.04–1.10:1** in dark. **No neutral semantic token stays dark in
both modes** — `text/primary` and `text/inverse` are exact opposites and
`text/secondary` flips too. Title and body therefore take the severity colour
and differ by weight, which is what `tags.css` already does. Warning takes
`Yellow/700`, whose token description literally reads *"Warning banner/pill text
colour"*.

Figma draws the body as `Text/Primary`, so the bug is latent there. The file is
light-mode only, so nobody had seen it. **`check:contrast` caught it on the
first run of the new pairs** — not a review.

### Usage notes are now generated end to end

The `Sample Usage notes` frames across the file are all the same stale **"Menu
Item — Usage notes"** boilerplate — state variants, badge counts, leading icons
— on pages that have none of those things. Avatar's and the banner's have been
replaced with real `Guidelines/*` panels built from their `guidelines.md`.

**The first hand-written builder collapsed every text node to a 1px thread** —
a TEXT node defaults to `WIDTH_AND_HEIGHT`, which ignores `FILL`. Rather than
write the fix down, `guidelines-to-figma.mjs --figma-script` now emits the
**whole builder** with the sizing order baked into its `addText()` helper. It
used to emit only the panel JSON, leaving the builder to be hand-written every
time — which is precisely how it got hand-written wrongly. Filed in
`docs/figma-known-issues.md`.

```
node scripts/guidelines-to-figma.mjs components/<name>/guidelines.md \
  --figma-script --page=<pageId> --replace=<staleNodeId>
```

### Code coverage of the pages worked on

| Page | Spec | Guidelines | Web | React | Figma panel |
|---|---|---|---|---|---|
| Avatar | ✅ | ✅ | ✅ | ✅ | ✅ |
| Notification banner | ✅ | ✅ | ✅ | ✅ | ✅ |
| Inset text | ✅ | ✅ | ✅ | ✅ | ✅ |
| Link | ✅ | ✅ | ✅ | ✅ | ✅ |
| Modal | ✅ | — | ✅ | ✅ | — |
| Status indicator | — (a style, DDR-032) | — | ✅ | ✅ | — |
| Form field / Message | — (a building block) | in `form-fields.md` | in 6 components | in 6 components | — |

### Open, in the order they are worth doing

1. **Website pages for Avatar and Notification banner** — both have guidelines
   and code but no `components/*.html` page yet.
2. **Modal guidelines** — it has a spec and ships, but no guidelines file, so it
   has no Figma panel and no website guidance.
3. **Error summary** — still the real gap behind the Errors page.
4. **The remaining stale "Menu Item" usage-notes frames.** Every page that has
   one needs a `guidelines.md` first — the panel is generated from it.
5. **Re-base the dialog pattern frames onto `Modal`** (size decision first).
6. **Unify `.sr-nav__item-badge` and `.sr-tabs__badge`** behind one Badge.
7. **Delete the empty Notifications page.**
8. **Status indicator's section on the Icons page**, the destructive link's
   dark-mode colour, and the footer in dark mode.

---

## Checkpoint — 2026-09-21c (DDR-034 implemented; status.error ships)

All four decisions from DDR-034 are now done in the file and the repo.

### `status.critical` → `status.error`, with an alias

`status.error` / `status.error-surface` are canonical in both modes.
`status.critical` / `status.critical-surface` remain as aliases resolving to
them, so `--sr-color-status-critical` still emits and no consumer of
`@dhcw/sr-tokens` breaks. Aliases go at the next major.

109 references across 33 hand-written files moved. Generated output — Blazor
`wwwroot` CSS, MAUI `Colors.xaml`/`Icons.xaml`, `packages/tokens/build` —
regenerates off the JSON and was rebuilt. Figma's variables renamed; bindings
verified unchanged. `check:contrast` asserts the pair under the new name and
**was verified by planting `color.red.200` and confirming a non-zero exit**.

Two things deliberately left alone: `StatCard`'s `accent="critical"` prop, which
is component API not a token, and `sr.icon.color.critical`, a namespace DDR-034
did not rule on.

### The `Dialog` set is gone, losslessly

Its ten variants were **detached into pattern frames** before the delete, so all
the example copy survives — "Override clinical alert?", the result summary rows,
the processing state. Their nested Button and Icon instances stayed instances,
which is exactly what "composed from existing components" is supposed to mean.
Zero instances re-verified on a full page load first.

**Still open, and not mechanical:** re-basing those frames onto `Modal`
instances with content in its slot. The Confirmation patterns are drawn at
400px; `Modal` offers Small 380 and Medium 480. Picking a size per pattern — or
adding one — is a design call, so they are detached copies for now.

### The rest

- **`Warning Messages` → `Form field / Message`**, page retitled **Errors**, and
  described as a building block that must never be placed alone. All 15
  instances on the Checkbox, Radios and Select pages verified intact. **Not
  deleted** — those three pages draw their own error state with it.
- **`Notification Icon` → `Header / Notification bell`**, moved to the Header
  page where all 4 of its instances already were. The Notifications page is now
  empty and named `[EMPTY — delete]` — **a page delete is left for a human**.
- **Both the Modal and Dialogs headings** said `NOTIFICATION BANNERS`. Fixed.
- **`components/modal/spec.md`** moved off "In development"; it ships in web and
  React.
- **`patterns/dialogs/result-dialog.md`** written — DDR-008 named two patterns
  and only confirmation had ever been documented.

### Open, in the order they are worth doing

1. **The notification banner in code** — `.sr-notification-banner`. The set is
   stable and the naming is settled.
2. **Error summary** — a new pattern, still the real gap behind the Errors page.
3. **Re-base the dialog pattern frames onto `Modal`** (size decision first).
4. **Unify the two code badges** — `.sr-nav__item-badge` and `.sr-tabs__badge`
   are one mark implemented twice, and `.sr-header__notification` has none.
5. **Delete the empty Notifications page.**
6. **Status indicator's section on the Icons page** — last DDR-032 item with
   nothing shipped.
7. **The destructive link's dark-mode colour**, and **the footer in dark mode**.

---

## Checkpoint — 2026-09-21b (DDR-034: Modal, Notifications, Error/Warning messages)

Three more pages classified, same test as DDR-032, plus a second test that
decided all three: **where are the instances?**

| Set | Instances | Verdict |
|---|---|---|
| `Modal` `3807:36855` | 1 | **Component** — DDR-008 already said so |
| `Dialog` `2612:3330` | **0** | **Delete** — it is DDR-008's pattern list built as a variant matrix, the exact thing that DDR rejected |
| `Notification Icon` `817:7235` | 4, all `Badge=None` | **Misnamed.** The unit is a **Badge**, not "Notifications" |
| `Warning Messages` `1517:13667` | 15, all `Type=Error`, **all on DS doc pages** | **Neither** — confirmed. Stays as `Form field / Message` |

**The usage test earned its place.** "Is it in use?" was answered three times by
counting instances rather than reasoning about it. `Dialog` looked like a real
component and had never been placed once. `Warning Messages` looked in use and
is only ever the artwork the Checkbox/Radio/Select pages draw their own error
state with — not on a single product screen. Neither fact was visible from the
canvas.

### What follows, none of it done yet

- **Delete `Dialog`; rebuild the Dialogs page as pattern frames** from `Modal`
  instances using its `Modal Content` slot. Zero instances, so it is a safe
  delete — but re-run the page-reachable count first, per 2026-09-21.
- **Both the Modal and Dialogs pages are titled `NOTIFICATION BANNERS`** —
  copy-paste leftovers on two live pages.
- **`patterns/dialogs/` has only `confirmation-dialog.md`.** DDR-008 names two
  patterns; Result has no write-up.
- **`components/modal/spec.md` says "In development"** while `Modal` ships in
  `packages/web/src/modal/`.
- **Rename the Notifications page** and fold its content into Header/Icons.
  Do not publish a Notifications component page. If a notification centre is
  ever wanted it is a **pattern**, and nothing for it exists.
- **Unify the two code badges.** `.sr-nav__item-badge` and `.sr-tabs__badge` are
  independent implementations of one mark, and `.sr-header__notification` has no
  badge at all. Shipping the Figma set as-is would make a third.

### `Status/Critical` → `Status/Error`, additively

The open item from the banner merge, now decided in DDR-034 §4. The **token** is
the misnamed one: `status.critical` is what six form components use for an
ordinary invalid field, and a mistyped NHS number is not a critical event.

But it is load-bearing — **249 occurrences across 57 files**, and
`--sr-color-status-critical` is public API of `@dhcw/sr-tokens` v0.3.0. So:
add `status.error` as canonical, keep `status.critical` as a **deprecated
alias** emitting both custom properties, migrate internal usage, drop the alias
at the next major.

**Done on 2026-09-21.** `status.error` / `status.error-surface` are canonical in
both light and dark; `status.critical` / `status.critical-surface` remain as
aliases that resolve to them, so `--sr-color-status-critical` still emits and no
consumer breaks. 109 internal references across 33 hand-written files moved to
the new name; Blazor CSS, MAUI `Colors.xaml` and the token build output
regenerated off it. Figma's `Status/Critical` and `Status/Critical Surface`
variables were renamed to `Status/Error` and `Status/Error Surface` — bindings
verified unchanged before and after.

`check:contrast` now asserts the pair under the new name, and **the gate was
verified by planting `color.red.200` and confirming a non-zero exit** (1.57:1
against the 4.5:1 it needs) before restoring.

Two things deliberately NOT renamed: `StatCard`'s `accent="critical"` prop,
which is component API and not a token, and `sr.icon.color.critical`, which is a
separate namespace DDR-034 did not rule on.

---

## Checkpoint — 2026-09-21 (The banner merge is finished — and the 2026-09-17 instance count was wrong)

### Correction to the checkpoint below

The 2026-09-17 entry says six live instances and nine "orphaned subtrees". **The
nine were live screens.** They sit inside a `Screen Content` SLOT (`462:6196`) on
a `Page Template` component, which a `page.loadAsync()` sweep does not reach, and
on a page that is not fully loaded `.parent` stops at `null` — which is what made
them look off-canvas. Four of them are on `Single Record App`.

Nothing was lost, because the delete script recounted instead of trusting the
write-up and aborted. **That is the lesson worth keeping: put the guard in the
destructive script, not in the plan.** A plan that says "check first" is a
paragraph; a script that throws is a gate. Both failure modes are now in
`docs/figma-known-issues.md`.

### The merge is complete

All eight steps of `docs/figma-banner-and-error-messages.md` are done.
`Notification Banner` (`2561:21695`) is the only banner set in the file;
`Notification Banner/Variants` is deleted.

```
Severity    = Information | Success | Warning | Error   (variant)
Placement   = Inline | Global                           (variant)
Title       = boolean, default ON
Dismissible = boolean, default off
Actions     = boolean, default off
```

All 15 instances were re-pointed with their text preserved. Severity came from
each instance's own fill/stroke override, not from guesswork:

| Message | n | Mapped to |
|---|---|---|
| "Clinical Reminder: NEWS Score > 3 — Suspect SEPSIS…" | 5 | **Error** · Inline |
| "Total previous attendances…" | 4 | Information · Inline |
| "Investigations recorded here have not been operationally requested…" | 4 | Warning · Inline |
| "Barcode scanning…" | 2 | Information · Inline · Dismissible on |

The sepsis mapping was the design lead's explicit call. Their icon changed from a
warning triangle to the error circle, which is the collapse doing its job.

### `Title` had to be added, and that is a finding

The plan specified two booleans. A third was needed: the old set had **no title
layer**, and all 15 live banners are title-less. Without `Title` the merge would
have forced a heading onto fifteen real screens. **When merging two sets, the
union of their anatomy is the component — a layer one set lacks is a property,
not an omission to paper over.** The same applied to `Close` and `Actions`, which
existed on only some variants and had to be normalised across all eight before
the booleans could bind.

### Two things the swap broke

- **Four banners silently lost their text.** They had never overridden the body —
  they rendered the *old component's default*, which does not survive a swap.
  Caught by diffing rendered text before and after; restored with styled runs so
  the bold lead-ins survived. Filed in known-issues.
- **One fill was on `Info Blue/50`**, a global token, where the rest use
  `Status/… Surface`. Re-pointed.

Accepted cosmetic change: the sepsis banner wraps to two lines at 651px, because
the merged set has 16px horizontal padding against the old 12px. Both parent
modals were screenshotted; neither breaks.

### Two decisions left open

1. **`Placement = Inline | Global` is a mismatched pair.** `Inline` describes how
   it sits, `Global` how much it covers. `Inline`/`Full-width` or `Local`/`Global`
   would be consistent. Cheap now, expensive once it ships in three frameworks.
2. **`Severity=Error` binds to `Status/Critical`.** No `Status/Error` variable
   exists. Axis value and token name disagree about the same colour.

### Open, in the order they are worth doing

1. **The banner in code** — `.sr-notification-banner`, now that the set is one
   and stable. Settle the `Placement` naming first.
2. **Error summary** — a new pattern, the real gap behind the Errors page.
3. **Status indicator's section on the Icons page** — last DDR-032 item with
   nothing shipped.
4. **The destructive link's dark-mode colour** — open finding in
   `check-contrast.mjs`, two options written out.
5. **The footer in dark mode** — a real Figma-vs-code disagreement.

---

## Checkpoint — 2026-09-17 (The banner sets are one set; the instances recorded their severity after all)

### Where the notification banner merge now stands

`docs/figma-banner-and-error-messages.md` is still the doc to open, and its step
table now records state. **Steps 1 to 6 are done.** `Notification Banner`
(`2561:21695`) is one set of eight variants with two variant axes and two
booleans:

```
Severity = Information | Success | Warning | Error     (Critical merged into Error)
Placement = Inline | Global                            (Global = square corners)
Dismissible = boolean, default off
Actions     = boolean, default off
```

Verified by instancing all eight, toggling both booleans on, and confirming the
Close and Actions layers appeared in every one. The temp frame was removed.

**Steps 7 and 8 are still the design lead's, but step 7 shrank.** The plan
assumed picking a severity per instance would be judgement, because the old
`Variants` set never recorded one. It turns out every live instance *overrode its
fill and stroke to a status token*, and that override is the severity. The
recommendation table is in the plan doc.

### Step 1's finding: six instances, one page

Swept all 61 pages. Six live instances of `Notification Banner/Variants`, **all
on `Adaptations UEC`**, none nested inside another instance. Nothing in `PAGES`,
`PATTERNS` or any component page touches either set — the "live instances sitting
on real screens" the plan warned about are one page's worth.

Five of the six are the same message: *"Clinical Reminder: NEWS Score > 3 —
Suspect SEPSIS"*, all bound to `Status/Critical`. **That is the one place this
merge changes meaning on a real screen** — they are the patient-safety case
Critical existed for, and DDR-032's argument says they become Error. It is the
decision worth making deliberately rather than scripting.

### Two things the merge exposed

- **`ComponentNode.instances` over-reports.** It said 15 where the sweep found 6.
  The other nine are in orphaned subtrees whose root frame has a `null` parent —
  not on the canvas, unreachable by any sweep. Step 8's "zero instances" gate has
  to mean zero *page-reachable* instances or it can never be satisfied. Filed in
  `docs/figma-known-issues.md` with the filter snippet.
- **`Severity=Error` binds to `Status/Critical`.** There is no `Status/Error`
  variable. After the collapse the axis value and the token name disagree about
  the same colour. Left flagged, not renamed — a variable rename has its own
  blast radius.

### The five variants were not built alike

Information and Success had a `Close` and no `Actions`; Warning, Error and
Critical had `Actions` and no `Close`. A boolean cannot bind to a layer that is
not there, so both layers were added everywhere before steps 5 and 6. The cloned
Actions rows carried Error's red and were re-pointed to `Status/Info` and
`Status/Success`. Worth knowing before adding a boolean to any other set in this
file: **check the anatomy is uniform first, or the property binds to four of
eight variants and nobody notices.**

### Still open, in the order they are worth doing

1. **Banner steps 7 and 8** — six instances, table in the plan doc.
2. **The banner in code** — `.sr-notification-banner`, now that the set is one.
3. **Error summary** — a new pattern, the real gap behind the Errors page.
4. **Status indicator's section on the Icons page** — last DDR-032 item with
   nothing shipped.
5. **The destructive link's dark-mode colour** — open finding in
   `check-contrast.mjs`, two options written out.
6. **The footer in dark mode** — a real Figma-vs-code disagreement, not an
   oversight. See the 2026-09-16 checkpoint.

---

## Checkpoint — 2026-09-16 (Inset text ships; the code windows were fiction; DDR-033 restores the dark teal)

### Start here if you are picking up the notification banner

**The plan is written and is `docs/figma-banner-and-error-messages.md`.** Eight
steps, in order, for merging `Notification Banner/Severity` (`2561:21695`) and
`Notification Banner/Variants` (`2561:21735`) into one set — they are two
properties of one component, not two components (DDR-032). Read it before
touching either set: the order matters, because renaming a property detaches
every instance bound to it and deleting a set orphans its instances.

**Steps 3 and 7 are the design lead's, not an agent's.** Both re-point *live*
instances sitting on real screens in `PAGES` and `PATTERNS`, and the old set
never recorded a severity — so deciding whether a given banner was meant to be
Warning-Inline or Error-Global is a judgement per instance. Step 1 (find and
list every instance of both sets first) can and should be done for them before
they start. Steps 2, 4, 5, 6 and 8 are mechanical.

The same doc carries the Errors-page repurposing: error/warning messages are
neither a component nor a pattern but shared form-field anatomy, and the real
missing piece is an **error summary**, which is a pattern and is still unbuilt.

### Inset text shipped — the third of DDR-032's five

`components/inset-text/{spec,guidelines}.md`, `packages/web/src/inset-text/`,
`packages/react/src/inset-text/`, stories, a DS website page, and Figma
`Guidelines/Inset text` (`5287:20`). The page's generic "Sample Usage notes"
boilerplate (menu items, badge counts, icon placeholders) was removed rather
than rewritten, as on the Link page.

Narrowed as decided: neutral `Surface/Subtle` with a 4px `Border/Strong` bar,
and **no icon, no heading, no buttons, no status colour**. The boundary is one
sentence and it is worth keeping in those words:

> **Inset text is part of the page. A banner is an event.**

### The code windows on the website documented software that does not exist

The single biggest finding of this session, and it had been shipping for months.

**The Blazor tab offered 26 component names across 47 references** — `SrSelect`,
`SrRadio`, `SrHeading`, `SrTable`, `SrIcon` and the rest. **None of them ship.**
`@dhcw/sr-blazor` packs stylesheets; a Blazor consumer writes markup with the
`sr-*` classes exactly as an HTML consumer does, which `packages/blazor/README.md`
has said correctly all along. Even `SrButton` lives in the preview gallery, which
is never packed. Every Blazor snippet is now Razor markup.

**The React tab invented a typography API** — `Heading`, `Text`, `List`,
`Divider`, `Label`, `Hint`, `Fieldset`, `Table.Column`. Type is a style, not a
component: the class carries the size and the tag carries the document
structure.

`scripts/check-snippets.mjs` now reads the built pages back and fails on a class
absent from the built stylesheet, a React component `@dhcw/sr-react` does not
export, or an `Sr…` component `@dhcw/sr-blazor` does not pack — snippets and
rendered previews alike. Wired into `build:site` and `build:pages`. It found
`sr-radio--card-fill` on its first run; the class ships as `--card-filled`.

**Checked against the BUILT css, not the sources.** A class defined in a file
nobody imports is still a broken snippet.

### DDR-033 — the dark-mode small-card teal is restored, and is text-only

The design lead asked where the Cyan/850 dark-mode stat-card surface had gone.
It had gone in DDR-026, on two stated grounds of which only one was a ground:
the focus ring at 1.23:1 was real; *"turned every stat card saturated teal under
a navy section card"* was an aesthetic preference written down as a finding,
over a binding the Figma file has always carried on all ten Stat Card variants.

Two things were also true and unrecorded: **the web stat card never consumed the
token at all** (it was on `section-cards`, same value, so nothing looked wrong),
and **four stylesheets had drifted onto it** — checkbox and radio card variants,
the search menu, the footer — none of which Figma binds there.

**The constraint that actually governs it:** Cyan/850 is mid-luminance, so
nothing reads on it but white (4.87:1). `text/secondary` 3.56:1, `border/strong`
1.90:1, `border/default` 1.05:1, `interactive/primary` 1.31:1, focus ring
1.23:1 — none fixable by picking a different stop, because there is no room
above it or below it.

So it is back, redefined as **text-only**. The stat card consumes it and its
secondary lines go white via `text/on-fill` (hierarchy by size: 24/14/12). The
four control-bearing stylesheets moved to `section-cards` — a zero-pixel change
at the time, since both tokens held the same value.

**Enforced, not just written:** `check:contrast` fails if any stylesheet outside
the allowed set references `--sr-color-surface-small-cards`. It is a usage rule,
so a pair-check cannot express it — and a paragraph would not have held, given
the token was already re-pointed once on taste and four stylesheets drifted onto
it with nobody deciding.

**The lesson worth carrying:** when a decision record gives two reasons, check
whether both are reasons. This one shipped because an aesthetic judgement was
laundered into a finding and nobody re-read it. The MAUI README and testbed
notes both repeated *"almost certainly not intended"* for months; both are now
corrected.

### Two smaller fixes

- **`check:ds` was failing on `main`.** The status indicator's neutral dash was
  a hand-copied path — the fourth inline SVG in a file whose other three are
  two-tone filled marks genuinely outside the icon set. It now draws
  `action/remove` from the set, so it cannot drift when the icon is redrawn.
  The stylesheet gives it the family's stroke weight.
- **`guidelines-to-figma.mjs` kept the `>`** on a blockquote nested inside a
  list item: that branch is guarded by `startsWith('>')` and an indented
  blockquote never starts with one. `assertNoMarkdown()` now catches a surviving
  marker, matched as space-angle-space so `<blockquote>` is not a false positive.

### Open, in the order they are worth doing

1. **Notification banner** — see the top of this checkpoint.
2. **Error summary** — a new pattern, the real gap behind the Errors page.
3. **Status indicator's section on the Icons page** — the last DDR-032 item
   with nothing shipped. It is a style, not a component page.
4. **The destructive link's dark-mode colour** — an open finding in
   `check-contrast.mjs` with two options written out. Design lead decides.
5. **The footer in dark mode.** Figma binds it to `Surface/Small Cards`, which
   is now the teal. Code moved it to `section-cards` because the footer carries
   buttons, and `interactive/primary` is 1.31:1 on the teal. Either Figma is
   re-pointed or the footer's buttons are rethought — it is a real disagreement
   between file and code, not an oversight.

---

## Checkpoint — 2026-09-14 (Link ships; DDR-032 classifies five pages; card spacing)

### Link is the first of the five (DDR-032) to ship

`components/link/{spec,guidelines}.md`, `packages/web/src/link/`,
`packages/react/src/link/`, a DS website page, and Figma `Guidelines/Link`
(`5197:20`). The stale "Menu Item — Usage notes" copy on that page was removed
rather than rewritten — the 360-wide notes panels are being pruned from the file.

**The spec was wrong in four places and is corrected.** It claimed 36 variants
across three types including `Inverse` and cited node `1633:320`, which no longer
exists; the set is `1636:21236` with 24 and no Inverse. It described the sizes as
Heading XS / Label / Caption; they are Body M / Body S / Caption. It described a
GDS yellow focus background; the set draws a `Border/Focus` stroke. And it asked
for a 44×44 target, which is neither the WCAG 2.2 figure nor what anything drew.

### Three measured findings, all from computing the pairs rather than looking

| Pair | Light | Dark |
|---|---|---|
| `interactive/link` on the page | 6.36 | 9.14 |
| `interactive/primary-hover` as hover text | 12.09 | **1.47** |
| `interactive/destructive` as link text | 4.64 | **2.84** |

So **hover cannot be a colour change** — no token darkens in light and lightens
in dark. Hover thickens the underline instead, which is GDS's own treatment and
needs no new token. And **destructive is light-mode only**, recorded as the
system's first `open` finding in `check-contrast.mjs`, with two ways out: a new
`interactive/destructive-on-dark`, or dropping the type and requiring a Button
for destructive flows, which is what GDS and NHS England do.

**Target size was the third.** The base link is inline with no padding, so it
does not disturb the line box of its paragraph — but that left the standalone
sizes at 24/20/16px line boxes, two under the 24px SC 2.5.8 minimum. Vertical
padding on the size modifiers grows the hit area without moving the line, and
lands on 32/28/24 — the same heights the Figma chips draw. The 4px padding in
the set was doing this job all along.

### Two more findings in the set itself, for a Figma pass

- `Type=Destructive, Size=Large` is drawn in Heading XS while
  `Type=Default, Size=Large` is Body M — same size, different weight.
- Destructive hover binds the raw `Red/800` primitive, which has no dark value,
  so it opts out of dark mode silently (DDR-026).
- The set has no inline variant at all; every variant is a padded standalone
  chip, though a link inside a sentence is the common case.

### The `:where()` fix on the website's page-copy rules

`:not(.showcase__preview *)` was costing (0,1,0) of specificity it never meant
to, pushing every page-copy rule above the site's own component rules. Every
`.card` on the site was rendering its heading at 16px with a 28px top margin
instead of the 20px and 0 its rule asks for. `:not(:where(…))` excludes the same
elements and adds nothing.

## Checkpoint — 2026-09-11 (seven Guidelines frames; six stale usage-notes panels replaced)

### Seven `Guidelines/*` frames, generated rather than transcribed

Input, Tags, Select, Checkbox, Radios, Search and Tabs each now carry the same
607-wide panel the Buttons page already had (`5023:45530`), sourced from that
component's `guidelines.md` so the markdown stays the single source.

| Frame | Page | Node |
|---|---|---|
| `Guidelines/Input` | Input | `5142:50` |
| `Guidelines/Tags` | Tags | `5147:40` |
| `Guidelines/Select` | Select | `5148:97` |
| `Guidelines/Checkbox` | Checkbox | `5149:132` |
| `Guidelines/Radio` | Radios | `5150:184` |
| `Guidelines/Search` | Search | `5151:109` |
| `Guidelines/Tabs` | Tabs | `5152:44` |

**The transcription is now a script, not a careful read.** `scripts/guidelines-to-figma.mjs`
turns a `guidelines.md` into the panel's sections — one section per `##`/`###`,
tables flattened to bullets, Do/Don't tables split into paired bullets, and the
Frameworks / Related / Engineering sections dropped because a designer reading
the canvas cannot act on them. Rebuilding a panel after a markdown edit is one
command and one `use_figma` call, which is the whole point: a hand transcription
is a fork the moment the markdown moves.

The frames were built by **cloning `Guidelines/Footer` (`4380:33550`)** rather
than constructing nodes — the clone carries every variable binding and text
style, so none of the colour plumbing had to be repeated. Clone, rename, resize
the section list, set the text. That is the cheapest route for the next one too.

### Six pages were carrying someone else's usage notes

Input, Tags, Select, Checkbox, Radios and Search each had a `Sample Usage notes`
frame that was a **verbatim copy of "Menu Item — Usage notes"** — wrong title,
wrong properties, wrong icon instructions. The Stat Card page (`1711:13643`)
still has one; it is the last.

All six now carry a correct `{Name} — Usage notes` panel, rebuilt from the Tabs
one and filled from each set's real `componentPropertyDefinitions`. They answer
a different question from the Guidelines panel — *how do I drive this component
in Figma* rather than *when should I use it* — and each ends with a pointer to
the Guidelines frame and to the markdown behind it.

**Note for whoever touches them next:** the usage-notes frames use raw fills,
not variable-bound ones, so their own "Dark mode" section does not apply to
them. Inherited from the Tabs original. Not fixed here; worth fixing when one is
next opened.

### Page layout now matches the Buttons page

All seven pages were laid out with the documentation frame at `-37, 2887` and
the component sets starting at `x = 650`, matching `1318:14904`. Component sets
were shifted right to clear the 607-wide panel; relative positions and all `y`
values were preserved. Verified afterwards: no top-level node on any of the
seven overlaps another.

### Stat card shipped as a component (DDR-031)

Reviewed, specified, built and published. `components/stat-card/{spec,guidelines}.md`,
`packages/web/src/stat-card/`, `packages/react/src/stat-card/`, and a DS website
page at `components/stat-card.html`. Figma `Guidelines/Stat Card` is `5164:60`
and `Stat Card — Usage notes` is `5164:91`, which retires the **last** Menu Item
copy in the file.

**It is a component; a dashboard built from a row of them is a pattern.** Fixed
anatomy, no composition, one job. It is also deliberately not interactive — no
role, no handler, no hover — because a `div` with a click handler is neither a
link nor a button.

**Five `Type` variants are three layouts.** `Title Top`, `Title_Hint` and
`Trend` are one layout with nothing, with a supporting line, and with a
supporting line carrying a change; whether there is a third line is content, not
a type of card. `Count Top` → Value first, `Single line` → Inline. `Border`
becomes `Accent`, because it draws a 4px left bar and not a border.

**The Figma set has NOT been restructured.** Renaming a property detaches live
instances in the product files, so it needs a deliberate pass with those files
open. The set and the code differ until then, and `spec.md` says where.

**Two surfaces disagreed about the accent bar and the disagreement is resolved.**
Figma draws one navy bar; the Case Note Tracking prototype recolours it amber
and red per status. The rule: the accent is emphasis, and may only reinforce
something the supporting line already says in words — colour alone is SC 1.4.1.
The prototype passes today because its notes read "Pending Receipt" and
"Requires attention"; the rule makes that deliberate rather than lucky.

**The contrast gate caught three real defects in the new component**, all in
dark mode, all invisible in light: `Interactive/Primary` as the label is 2.07:1
on the dark card surface, and the status colours as bare delta text are 1.85:1
and 1.97:1 — they are pinned to their light-mode step by design, because status
*surfaces* stay light in dark mode. Fixed in the component, not the assertion:
the label is `Text/Primary`, and the delta carries its own status surface as a
small chip, which is a pair the system already asserts and already passes.

### Lessons promoted to `docs/engineering/known-issues.md`

Strip inline markdown only once a wrapped line is whole — emphasis that opens on
one physical line and closes on the next survives a per-line strip. Now gated by
`assertNoMarkdown()` inside the generator.

A colour pair that passes on the page can fail on a card. Everything in a stat
card sits on `Surface/Section Cards`, which is white in light mode and dark navy
in dark — so "it looked fine" is a light-mode statement.

---

## Checkpoint — 2026-08-13/14 (v0.2.0 shipped; MAUI compiles and publishes; two DDRs)

### State: released and merged, nothing mid-flight

Everything below is on `main`. No open PRs from this session, no pending CI.
PRs #106, #107, #108 all merged, all green before merging (see "PRs merged
this session" below if a merge needs auditing).

### What shipped

- **9 logo variants extracted from Figma** (`fillGeometry` over MCP — the
  `figma.com` domain is blocked by this environment's egress proxy, so
  `download_assets` cannot be used; `use_figma` reading path geometry is the
  only working route). `figma/assets/` went from 5 files to 14. `@dhcw/sr-web`
  exports them as data URIs and as real files under `@dhcw/sr-web/logos`.
  Gaps that remain and need Figma work, not code: **WNCR has no navy mark**
  (its dark variant uses strokes, unliftable), **UEC has no mark at all**
  (unfilled vector icons, live-text lockups).
- **Icon stroke 2px → 1px, DDR-023.** Figma had already moved (121/125
  components at 1px) — code was the outlier. Applied everywhere: source SVGs,
  `icons.js`, `sprite.svg`, MAUI `Icons.xaml`, 10 hand-inlined website chrome
  icons. **Do not touch `Icon/warnings/*`** (error/warning/check/determinate)
  — those are filled state badges, a different species, correctly excluded.
  Confirmed with design lead before any Figma change.
- **3 new icons**: `action/star`, `schedule/bookmark`, `file/pin`. Verified
  against upstream Lucide geometry, not just Figma coordinates.
- **DDR-022**: when to wrap a third-party component on web vs. build native.
  Test is behavioural complexity, not component importance. Select stays
  hand-built; Menu/Tabs/Autocomplete blocked on one library evaluation.
- **`DHCW.SingleRecord.Maui` NuGet package**: authored, then actually
  **compiled for the first time** in CI (`build-maui-testbed.yml`) — it had
  shipped in #106 as XML-validated-only, never built. Compiled clean on
  first try. Retargeted `net8.0` → `net10.0` (nothing here can build net8.0;
  CI runs .NET 10). TFMs are conditional on host OS — Linux can only build
  `-android`, so a **complete multi-platform pack needs macOS or Windows**.
- **DDR-024**: publish MAUI to GitHub Packages, npm stays on tarballs. The
  two ecosystems hit GitHub Packages' constraints in opposite directions —
  see the DDR or the message drafts below for the full reasoning. Publish
  workflow (`publish-nuget.yml`) runs on `macos-latest`, gates on tag-matches-
  version and nupkg-contents (targets file, 11 brand marks, all 3 TFM
  assemblies present), **has never actually run** — needs a `dry_run: true`
  dispatch as its first real trial before anyone trusts it.
- **v0.2.0 released**: all 5 packages bumped together (not 0.1.2 — the 1px
  stroke change is visible in every product, warrants a minor with teeth).
  One-command upgrade script added to release notes + CHANGELOG (rewrites
  both the tag AND the filename half of each URL — hand-editing either half
  alone produces a 404).

### Two real bugs found by verifying, not by reading

Both are worth knowing about as a category, not just as fixed instances —
they're the same failure shape and it will recur if version bumps are ever
done by hand again.

1. **Release workflow hardcoded `0.1.0` in the URLs it advertises.** Packages
   moved to 0.1.1, nothing noticed, a release would have published 4 dead
   links while the release page looked healthy. Fixed: version now read from
   `packages/tokens/package.json`, all 4 packages checked for agreement.
2. **Internal workspace ranges left at `^0.1.1` after the 0.2.0 bump.**
   Caret ranges on 0.x versions are minor-locked — `^0.1.1` does NOT accept
   `0.2.0`. `npm ci` fell through to the public registry looking for
   `@dhcw/sr-icons`, got a 404 (it's never been published there). Local
   builds never caught this because `node_modules` was already linked; only
   a clean `npm ci` fails. **Caught by CI on the first push, not by any local
   check** — which is exactly why `scripts/check-versions.mjs` now exists
   (`npm run check:versions`, wired into `npm run check`). It also caught
   its own author's first-pass mistake: a hand-written
   `packages/*/package.json` glob silently missed
   `products/case-note-tracking/prototype`, a workspace that lives outside
   `packages/`. Second pass drives off the `workspaces` array in root
   `package.json` instead.

**Lesson for next session, if version numbers move again:** run
`npm run check:versions` before pushing, and `rm -rf node_modules && npm ci`
at least once — `npm install` alone will not catch a broken workspace link
because it reuses what's already resolved.

### PRs merged this session

| PR | What | CI before merge |
|---|---|---|
| #106 | Logos, DDR-022, DDR-023 (icon stroke), 3 new icons, MAUI NuGet authored (unbuilt) | Green |
| #107 | MAUI package compiled + packed in CI for first time; DDR-024 authored; publish workflow added; release-workflow version-hardcoding bug fixed | Green |
| #108 | v0.2.0 bump across all 5 packages; upgrade one-liner; version-drift bug found + fixed + gated | Green (after one failed run, fixed and re-pushed — see above) |

### Messages drafted, not yet sent

User asked for three comms, drafted to files in this session's scratchpad
(not committed to the repo — copy into email/Slack/Teams as needed):

- MAUI dev: why brand marks can't go in `Icons.xaml`, use the NuGet package's
  `MauiImage` marks instead.
- Web/React devs: how installation works, what changed in v0.2.0, the
  two-halves URL trap on upgrade.
- Core team/manager: current npm distribution mechanism explained in plain
  terms, why GitHub Packages doesn't work for npm (auth-on-every-install +
  scope-must-equal-org, both hard blockers), recommends npmjs.org instead,
  cites `nhsuk-frontend` as live precedent (verified via web search — it is
  real and unscoped on npmjs.org). **One explicit open item in that message:
  whether the `@dhcw` scope is available on npmjs.org has not been checked.**
  That's the one thing blocking turning this into an actual proposal/DDR.

### Open items, ranked by what blocks what

1. **Check `@dhcw` scope availability on npmjs.org.** Five-minute check
   (`npm org ls dhcw` or search npmjs.com). Blocks writing a real DDR for the
   npm-registry move. Nobody has done this yet — the recommendation to the
   core team is sound reasoning but stops short of this one fact.
2. **`publish-nuget.yml` has never run.** Dry-run it before the first real
   MAUI release tag.
3. **MAUI `StrokeThickness` scaling below 24px is unverified** — no .NET SDK
   in this environment, so it's a documented open question
   (`docs/engineering/known-issues.md`), not a tested answer. First engineer
   with a device should confirm or correct it.
4. **Four stray Figma icon stroke weights turned out to be a non-issue**
   (filled badges, not outlines — see DDR-023) but the underlying
   `Icon/warnings/*` group still has **no counterpart in the code icon set**.
   Whether filled state badges belong in the icon set at all is an open
   design question, not an engineering one.
5. **WNCR and UEC brand marks remain incomplete** in Figma (see "What
   shipped" above) — needs design work, not code.
6. **Whether `v0.1.1` was ever actually released on the public mirror is
   unconfirmed.** This repo shows only `v0.1.0`; the CHANGELOG documents
   `v0.1.1` as shipped; the mirror repo isn't in this session's GitHub scope.
   Doesn't block v0.2.0 (clean bump either way) but worth a human glancing at
   the mirror's releases page.

---

## Checkpoint — 2026-08-11 (the real lockup ships; five Guidelines frames in Figma)

### The logo placeholder was half a problem, not a whole one

The 2026-06-27 note said the logo was a neutral placeholder pending an export.
That was only true of the icon mark. **The official GIG Cymru / NHS Wales / DHCW
full lockup was already committed** at `figma/assets/` in navy, white and mono,
and had been for some time — the website masthead was using it while
`packages/web` still drew a hand-made square-and-diamond.

- `logoFullSrc` is now the real lockup. `packages/web/build-logo.mjs` generates
  `src/assets/logo.js` from `figma/assets/`, mirroring the
  `packages/icons/build.js` pattern; wired into `build:web` / `build:site` /
  `build:pages`. Data URIs stay, because logo.js is consumed by three loaders
  that agree on nothing else (Storybook/Vite, the website's plain-Node
  `build.mjs`, and the React stories).
- `figma/assets/README.md` was wrong — it documented two filenames that do not
  exist and omitted all three that do. Corrected, and it now carries the audit.

### `logoSymbolSrc` is now the real mark — lifted as geometry, not downloaded

The icon-only mark is no longer a placeholder. It could not be *downloaded*
(see below), but it did not need to be: `use_figma` returns a vector node's own
`fillGeometry` over the MCP channel, and that is not an asset fetch. The twelve
paths, fill colour (`#325083` light, `#ffffff` dark) and `NONZERO` winding rule
were copied verbatim off `Type=Icon, Subgroup=dhcw` into
`figma/assets/dhcw-symbol-{blue,white}.svg`. It is the authored artwork, not a
crop of the lockup and not a redraw, so the brand rule on `270:2850` holds.

`build-logo.mjs` now emits `logoSymbolSrc` (navy) and a new
`logoSymbolInverseSrc` (white) from those two files, inlined as `utf8` SVG data
URIs — smaller than base64 and legible in a diff. The build throws if a source
SVG contains a single quote, which would break the generated string literal.

**The same route is open for any remaining variant that is pure vector.** It
will not work for the full lockups, which contain raster and live text.

### The other 15 variants still cannot be exported from here

Figma's Logos set (`270:2850`) holds **20 variants** — 5 subgroups (`dhcw`,
`nhs_wales`, `wcp`, `wncr`, `UEC`) × Icon/Full × light/dark. Five are in the
repo. The other 15 cannot be exported from the coding environment: **outbound
access to `www.figma.com` is denied by the environment network policy**, so the
MCP asset URLs return HTTP 403 at download (`curl` gives `CONNECT tunnel failed,
403`; the proxy status endpoint names the host). The MCP tools themselves work
fine — it is only the asset fetch that is blocked.

Three ways forward: lift the geometry over MCP as above (works only for pure
vector artwork), enable `figma.com` egress on the environment, or export the 15
by hand and commit them. The last two need a human. **Do not work around it by
cropping a mark out of a lockup** — Figma's own note on `270:2850` says "do not
stretch, rotate, recolour, or crop", and the icons are separately drawn assets
with their own spacing.

Blocked on this: no product subgroup (`nhs_wales`, `wcp`, `wncr`, `UEC`) has any
asset at all, so no co-brand or product mark can render. Four Figma
fixes are also needed *before* export, not after — live text in `wcp/Full` and
`wncr/Icon/light` must be outlined, `nhs_wales/Icon/light` has a broken fill,
and the `wcp`/`wncr` lockups differ in width between colour modes
(`docs/engineering/logo-tokens-recommendations.md`).

### Five `Guidelines/*` frames built, mirroring `Guidelines/Colours`

Icons, Logos, Navigation, Header and Footer, each on its own page, each sourced
from that topic's `guidelines.md` so the markdown stays the single source:

| Frame | Page | Node |
|---|---|---|
| `Guidelines/Icons` | Icons | `4328:45` |
| `Guidelines/Logos` | Branding | `4329:26` |
| `Guidelines/Navigation` | Navigation | `4330:796` |
| `Guidelines/Header` | Header | `4331:167` |
| `Guidelines/Footer` | Footer | `4331:236` |

The pattern from `3468:9073`, for the next one: outer frame 607 wide, VERTICAL
auto-layout, radius 4, fill `Surface/Section Cards`; a 40px `hdr` bar filled
`Interactive/Secondary` with `Heading XS` text at 16/12; a body frame with 16px
padding and 11px gap holding, per section, a `Heading XS` heading in
`Interactive/Primary` (fixed 20px), a `Body S` bullet block in `Text/Primary`,
and a 1px `Border/Default` divider.

**`components/logos/guidelines.md` was written this session** — it did not
exist, so the Logos frame had no source. It is the first `guidelines.md` for a
foundation rather than a component.

### Lesson promoted to `docs/figma-known-issues.md`

A wrapping text block keeps its **creation** height if `textAutoResize='HEIGHT'`
is set before `layoutSizingHorizontal='FILL'` — the height is computed once,
against a ~20px-wide node, and filling the width afterwards never re-measures.
The first Icons frame came back with plausible node IDs and a completely
overlapping layout. Set the width first, then `NONE` → `resize` → `HEIGHT`. The
cheap guard is to `return` the heights and take a `screenshot()` in the same
`use_figma` call.

---

## Checkpoint — 2026-08-10 (MAUI icons; a testbed app; the cyan finding confirmed)

### The `#12A3C9` contrast finding is confirmed — it was the top open item

Computed independently while building the Figma mobile home screen, which draws
the avatar as `Cyan/700` filled with white initials:

| Pair | Ratio | AA needs |
|---|---|---|
| white on `cyan.700` `#12a3c9` | **2.95:1** | 4.5:1 normal, 3:1 large — **fails both** |
| white on `interactive.primary` `#325083` | 8.04:1 | passes |

So item 1 of the 2026-08-06 checkpoint is answered: the finding holds. The
testbed uses `Interactive/Primary`. **Figma `554:6606` still needs the same
correction**, as does anywhere else the app fills with `Secondary` /
`DHCWBackgroundClickable`.

Every other pair on that screen passes — 15 of 16 checked, including both
appointment tags, the link on the page background, and the selected-day pill.

### `Icons.xaml` — 120 icons as XAML geometry

`packages/maui` had no icon story at all. It now generates one from
`foundations/iconography/svg/`, the same source as the web set.

**Geometry, not images.** MAUI rasterises SVG at build time via `<MauiImage>`,
but bakes the colour into the PNG. These are `stroke="currentColor"` outlines
that must take a token and follow the theme, so they ship as path data on a
`Path` where `Stroke` is an ordinary bindable property.

**The bug worth remembering.** Several icons are drawn from multiple `<path>`
elements. Concatenating them into one geometry is only safe if each subpath opens
with an *absolute* moveto — **30 of the 120 open with a relative one**, which is
measured from the previous subpath's end point and silently displaces the shape.
The first fix (upper-case the leading `m`) was worse: in `m12 5 7 7-7 7` the
trailing pairs are implicit *relative* linetos inherited from the lowercase
moveto, so `M` turns a chevron into a different shape entirely. The correct
normalisation rewrites the moveto absolute and re-attaches the remainder under an
explicit relative `l`.

`verify-icons.mjs` walks both forms and compares the absolute points they visit,
so this cannot regress silently. Verified by planting the naive fix: 40 icons
fail, with the wrong coordinates printed.

### Two elevation tokens had been silently dropped from `Colors.xaml`

`ElevationRaised` and `ElevationOverlay` are emitted by `@dhcw/sr-tokens` as
multi-line self-closing `<Shadow …/>` elements. `build.mjs`'s parser was
line-anchored and matched neither, so both vanished without a word — 208
resources where 210 were expected. The parser now carries any keyed element
through verbatim, preserving attribute alignment, and asserts that a
value-less element which *differs* between light and dark fails the build rather
than being unified wrongly. The stat cards needed `ElevationRaised`, which is how
this surfaced.

### `packages/maui/testbed` — a MAUI app to put the layer on a device

Figma `554:6606` (Page Template, Viewport=Mobile) built as native XAML: header,
GMC link, four stat cards, the Today's Appointments card with its week strip and
five rows, and the five-destination bottom bar.

**BrowserStack App Live takes an `.apk`/`.ipa`, not a file you open.** There is no
HTML that would answer any of the questions worth asking, since none of them are
about HTML. Two routes to a binary, in `testbed/README.md`:

1. **GitHub Actions** — `.github/workflows/build-maui-testbed.yml`, manual
   dispatch, uploads `sr-testbed.apk`. Nothing to install. It also fails if the
   committed generated XAML has drifted from what the generator produces.
2. **Local macOS** — JDK 17 + Android SDK + `maui-android` workload, commands
   given.

The **More** tab is a diagnostics page and is where the value is: theme switch,
live Android font scale, the type ladder, every stock control under its implicit
style only, status treatments, the 16 themed semantics as light/dark swatch
pairs, and all 120 icons with names. Diary / Patients / Messages are inert
because the design specifies no screen for them.

**Still not compiled.** No .NET SDK in this environment. What *is* verified:
`verify-xaml.mjs` checks every consuming XAML file for well-formedness, missing
`StaticResource` and `StyleClass` references, and literal colours — proven
against four planted faults, each caught with the right line number. Wired into
`npm run check`.

### The `Style` vs `StyleClass` trap on Label

Worth knowing before writing more MAUI: an explicit `Style` on a `Label`
**replaces** the implicit `Label` style, silently dropping the font family, the
themed text colour and the disabled visual state. `StyleClass` composes on top of
it and takes a list (`StyleClass="Caption,Muted"`). The testbed uses `StyleClass`
throughout for exactly this reason. The README documented `<sr:Colors />` for
merging, which needs an `x:Class` these dictionaries deliberately do not have —
it would never have compiled. Corrected to `Source=`.

### Three Figma slips on `554:6606`, implemented corrected rather than copied

| Slip | What the testbed does |
|---|---|
| Avatar filled `Cyan/700`, white initials — 2.95:1 | `Interactive/Primary`, 8.04:1 |
| Section card fixed at 440px, fifth row clipped mid-row | Card sizes to content, page scrolls |
| Code Connect maps all five tags `Tag type="Blue"` while three render green | Blue for Physical, green for Virtual, as drawn |

Also: the frame is a **mobile** frame using **`SR Typography/Desktop/*`** styles
throughout. The values it draws happen to match the mobile scale for the sizes
used, so nothing renders wrong, but the bindings are to the wrong set.

### Open for you

1. **Run the testbed and look at it.** Everything above is static verification.
2. **Fix `554:6606`'s avatar** and audit the app for other `#12A3C9` fills.
3. **Bundle `Roboto-Medium.ttf`.** SR's `label` and `heading-xs` are 500 weight
   and MAUI has no medium `FontAttributes`, so both currently render regular. The
   bottom bar's current destination is distinguished by colour alone as a result.
4. **Add a `surface.header` semantic.** Chrome is neither a card nor the page
   background; `Surface/Section-cards` stands in and happens to be right in both
   modes, which is why nobody noticed.
5. **`surface.small-cards` is `#0c7b99` in dark mode** — the stat cards turn
   saturated teal under a navy section card. Passes contrast at 4.87:1, so not a
   defect, but almost certainly not intended. A concrete instance for the dark
   mode reconciliation pass.
6. **Promote `Stat Card` and `Dashboard/Row cards`.** Both are Figma components
   with no spec and no implementation, composed by hand in the testbed. The week
   strip is a third candidate.
7. iOS needs Roboto bundled or every style falls back to San Francisco — the one
   thing an Android build cannot tell you.

---

## Checkpoint — 2026-08-07 (SrDocumentViewer specification; maui-skills installed)

### SrDocumentViewer specification completed

Wrote the design specification and usage guidelines for the PDF viewer wrapper that the mobile app needs:

- **`components/document-viewer/spec.md`**: Full technical contract. Documents the API (properties `SourceStream`, `EnableTextSelection`, `ZoomLevel`; methods `GoToPage`, `NextPage`, `PreviousPage`, `Dispose`; events `DocumentLoaded`, `PageChanged`, `DocumentLoadFailed`), security model (in-memory PDF handling, validation requirements, text-selection controls for sensitive documents), theming via `AppThemeBinding` to SR tokens, and disposal guarantees (explicit disposal required to release Syncfusion resources — no garbage-collection-only cleanup).

- **`components/document-viewer/guidelines.md`**: Usage guidance. When to use (viewing PDFs already in the app); when not to use (large files, non-PDF formats); mobile-only scope; theming; accessibility (PDFs are not screen-reader traversable; provide transcripts for clinical sensitivity); frameworks table.

### Decision: Syncfusion wrapping scope

**Confirmed:** only `SfPdfViewer` is wrapped. Other Syncfusion controls (`SfTextInputLayout`, `SfCheckBox`, `SfExpander`, `SfBadgeView`, `SfTabItem`) are built natively using SR's token and style layer, per DDR-021. This leaves ~94% of the mobile app's styling and ~0% of its colouring touching Syncfusion.

### Developer handoff

A Syncfusion-licensed developer can now implement `SrDocumentViewer` using:
1. The spec (properties, methods, events, memory/disposal model)
2. The guidelines (when to use, theming approach)
3. The existing `packages/maui/Colors.xaml` and `Styles.xaml` for token values
4. maui-skills (installed this session) for reference patterns on file handling and native wrapping

No further design work is needed before implementation.

### Open — for the design lead

1. **Verify the cyan.700 / #12A3C9 contrast finding** from the last checkpoint — flagged as highest priority.
2. **Test at 200% font scale** on BrowserStack App Live once the mobile team has compiled their MAUI app against `packages/maui`.
3. `PatientHomePage.xaml` references `NWISBlack`, `NWISBlackDark`, `NWISGrey` not found in supplied `Colors.xaml` — app-specific concern; verify it does not affect DS delivery.

---

## Checkpoint — 2026-08-06 (MAUI is native XAML — DDR-021 corrects a wrong assumption)

### Correction: MAUI does not use Blazor Hybrid, and never did

**The 2026-08-04c checkpoint below is wrong on this point.** It recorded, as a
settled finding, that "MAUI is the mobile target; Blazor Hybrid is *how* the MAUI
app draws these components (a `BlazorWebView` hosting the same Blazor RCL the web
uses)." That was never verified against the real app, and it is not true.

The mobile app (`WCPMobile.Maui`) is **native MAUI XAML**: `Grid`, `Border`,
`StackLayout`, `FlexLayout`, TinyMvvm for MVVM, Syncfusion for `SfExpander` /
`SfBadgeView`, and an existing native component set (`DemographicsHeader`,
`AdmissionControl`, `CustomLoadingSpinner`, `TemplateHeaderFooterStandard`). No
`BlazorWebView` anywhere. Evidence: a sample screen plus the app's `Colors.xaml`
and `Styles.xaml`, all supplied by the design lead.

**How far it spread, and what is now fixed:** 29 MAUI code tabs on the website
printed "MAUI renders the Blazor component through Blazor Hybrid" and then showed
*Blazor* markup — worse than nothing, because copying it into a MAUI page gets
you a component that does not exist in XAML. All 29 replaced. Also corrected:
`CLAUDE.md`, `docs/for-engineers.md` ("What runs where", rewritten), DDR-020 §1
(the Blazor RCL had been routed to NuGet for "Blazor web **and** MAUI"),
`components/table/guidelines.md`, and `packages/maui/README.md`.
`docs/engineering/visual-studio-preview.md` is flagged at the top: its Blazor web
host half is still correct, its MAUI Blazor Hybrid half is not.

**Two MAUI tabs turned out to be genuinely correct** and were kept and extended
rather than blanked — the colour-usage and focus-ring examples on the Colour
page, which show real XAML `{StaticResource Sr…}` bindings and a
`VisualStateManager` focus state.

### What limited the damage

`packages/maui` never contained code, so there was nothing to unwind. And
`@dhcw/sr-tokens` already emits `build/xaml/Tokens.xaml` and `Tokens.Dark.xaml` —
**209 keys including 29 SR semantic ones**, PascalCased for XAML, light and dark
genuinely differing (`SrColorTextPrimary` is `#212b32` light, `#ffffff` dark).
That package's README said it was blocked on XAML token output; it is not.

### DDR-021 — what the design system ships for MAUI

Decided with the design lead over this session:

- **Replace, don't reconcile.** SR tokens are the source of truth; the app's
  `Colors.xaml` is replaced outright. Aliasing would carry a real accessibility
  defect forward under a new name.
- **Take their idiom, not their palette.** Their `Styles.xaml` already uses every
  correct MAUI mechanism — implicit styles, `AppThemeBinding`,
  `VisualStateManager`, `StyleClass`, keyed intent styles. SR adopts all of them
  so the file reads like MAUI, and changes only what the values point at.
- **`blue.800` `#325083` stays `interactive.primary`.** The DHCW organisational
  navy `#2C3E72` is **not** added to SR's palette (design lead's call). Chrome
  that used it maps to `navy.900` `#1B294A`, which the SR Header already uses.
- **Type base moves to 14/20; caption 12/16 is the floor.** The app's implicit
  `Label` was 12px — SR's *caption* size — which is why a 10px `Micro` class
  existed. `Micro` is deleted and its work goes to caption, making that text
  larger. 12px is already below GDS and NHS England (both 14px smallest), so
  there is no latitude left below it.
- **Syncfusion stays, wrapped narrowly.** Wrap what SR would never design
  (`SfPdfViewer` → `SrDocumentViewer`); build natively what SR already specifies
  (`SfTextInputLayout`, `SfCheckBox`, `SfExpander`, `SfBadgeView`, `SfTabItem`).
  Only 3 of ~50 styles and 0 of ~50 colours in the app touch Syncfusion, so
  ~94% of this work needs no licence. DevExpress was checked and is trial-only,
  not free.

### The finding that outranks everything else here

**`Secondary` / `DHCWBackgroundClickable` is `#12A3C9` — byte-identical to SR's
`cyan.700`** — and is used as a filled button surface with white text throughout
the app. That is **2.95:1**, failing WCAG 2.2 AA for normal text (4.5:1) *and*
large text (3:1). SR's own `brand.accent` token description already forbids
exactly this: *"Never use as a filled surface with text on top."* And because SR
uses `cyan.700` as `border.focus` (DDR-006), adopting SR focus rings over a cyan
fill would make focus invisible on the controls that most need it.

**Verify this independently before acting on it**, but if it holds it is an
accessibility fix that should not wait for the rest of the MAUI work.

### Open for you

1. **Confirm the `#12A3C9` contrast finding.** Highest priority.
2. `PatientHomePage.xaml` references `NWISBlack`, `NWISBlackDark`, `NWISGrey` —
   none of which exist in the `Colors.xaml` supplied. Either there is a second
   dictionary or that screen throws at parse time.
3. The `ExpanderView.Header` / `.Content` / `.Arrow` styles use class selectors
   that are not Syncfusion syntax, while the screen uses `syncfusion:SfExpander`.
   There may already be a non-Syncfusion expander, which would shrink the
   Syncfusion surface further.
4. **Token-source duplication, needs sign-off:** the four semantic border colours
   are declared twice — `color.border.*` in `foundations/tokens/border.json` and
   `sr.color.border.*` in `semantic/color.json` — so every build emits both
   `ColorBorderSubtle` and `SrColorBorderSubtle` (and both CSS forms). Only
   `packages/web/src/button/button.css` consumes the unprefixed one. Left alone
   deliberately: it is a token-structure change. The MAUI layer will use the
   `Sr`-prefixed keys only.
5. ~~**Next artefact: `packages/maui/Styles.xaml`.**~~ **Built — see below.**
6. **Test at 200% font scale.** `FontAutoScalingEnabled` defaults to `true` on
   `Label`. Every text-bearing SR style now uses `MinimumHeightRequest` rather
   than `HeightRequest`, but that is an assertion until someone runs it.

### `packages/maui` now ships (same session)

**`Colors.xaml`, generated** by `packages/maui/build.mjs` from the tokens. It
exists as its own file for a reason worth knowing: `Tokens.xaml` and
`Tokens.Dark.xaml` carry the **same key names** with different values. That
suits swapping dictionaries at runtime, but the app themes with
`AppThemeBinding`, which needs both values reachable at once — merging both
files is a key collision. `Colors.xaml` carries every key once plus a `Dark`
twin for the **16** semantics that actually differ; primitives are identical in
both modes and are not duplicated.

**`Styles.xaml`, hand-authored.** Typography, surfaces, buttons, form fields,
status treatments. Implicit styles for stock controls, keyed styles for intent
(`ButtonSecondary` / `ButtonGhost` / `ButtonDestructive`), `StyleClass` for the
type scale, `VisualStateManager` for states. Type base is Body S 14/20 with
Caption 12/16 as the floor.

**The build is a conformance gate**, wired into `npm run check`: it fails if
`Styles.xaml` references a resource that does not exist, or hard-codes a colour
(hex or named). `Transparent` stays allowed — it is the absence of a colour, not
a choice of one. Both checks were verified against deliberate failures; the
first version of the literal-colour check silently passed a planted `#FF0000`,
because XAML puts the value in `Value="…"` rather than on a named colour
attribute.

**The website's MAUI tabs are checked the same way** (the DDR-021 promise):
every `{StaticResource …}` in a MAUI snippet must resolve against what
`@dhcw/sr-maui` ships, or `build:site` fails. Verified against a planted typo.
Real XAML now on Buttons, Input (both track the switcher live), the typography
headings and labels, and the Switch. The rest stay on an honest interim note.

**Not compiled.** All of it is validated as well-formed XAML with every
reference resolving, which catches typos and drift but says nothing about
layout. The design lead has **BrowserStack** access — App Live is the cheapest
way to close that gap, and it removes the need for local emulators or a Mac.
BrowserStack is weaker as a *public preview link* (sessions are per-user and it
is not built to embed); Appetize remains the option if the DS website ever wants
a live mobile embed.

---

## Checkpoint — 2026-08-04f (DDR-020 distribution; React snippets checked)

### DDR-020: how the design system is distributed

Written because publishing is a decision, not a task — it fixes the package
names, the registry and the update path for everyone downstream. **Status is
Proposed**, not Accepted: it needs governance sign-off before anything is
published.

The decision in one line: **public npm for the web packages, NuGet for the
Blazor RCL, one version number across all of them, released by git tag through
CI.**

**Amended 2026-08-05 — the `@dhcw` scope is not ours to take.** DHCW is
building its own design system and Single Record is a programme within DHCW.
An npm scope is one global name owned by one account and scopes cannot nest, so
registering `@dhcw` from here would claim the organisation's name on a public
registry on their behalf. The naming decision now comes *before* the publishing
decision and cannot be made unilaterally. Preferred outcome: DHCW registers
`@dhcw` as an npm Organization and adds Single Record as a team with publish
rights to `single-record-*` names, so both design systems live in one DHCW
namespace. Fallback: a scope this programme owns outright, accepting that
moving later is a breaking rename. Third option, often the right one while the
name is unresolved: do not publish yet — the download page and
`npm install github:…` already work, and a wrong name published publicly is
much harder to undo than a delay.

The point most likely to be missed, and the reason the DDR is not just about
npm: **there are two first-class web targets.** React is approved and is what
Case Note Tracking will be built in, with further products likely; Blazor is
equally current and MAUI renders those same Blazor components. npm serves
React, the tokens, the icons and the CSS; NuGet serves the Blazor library.
Answering only the npm half leaves the Blazor estate where it started.

Public over a private Azure Artifacts feed, because every alternative puts a
credential between a developer and their first install — an `.npmrc` token on
every machine and a service connection in every pipeline. For teams with no
design-system capacity that is where adoption stops, and the fallback is
pasting CSS into their own repo, which is the outcome the system exists to
prevent. The privacy a private feed buys is worth little: the package contains
colours, spacing, markup and accessibility guidance, no patient data and no
internal anything. GDS and NHS England both publish publicly.

**Do this next, in order** (none of it is code):
1. **Agree the scope with DHCW's design-system owner.** Blocking: it decides
   the package names, and renaming after publishing breaks every consumer.
2. Governance sign-off that the system may be published publicly.
3. An npm automation token as a repo secret, publish-scoped.
4. Decide NuGet for the Blazor RCL — it can differ from the npm answer, since
   .NET teams already have Azure DevOps credentials and the friction argument
   does not apply the same way.

DDR-020 carries a step-by-step runbook for the publish itself. Step 2 of it —
rename everything in one commit before anything is published — is the one that
is free today and expensive later.

`decisions/README.md`'s index had drifted to listing 3 of 19 DDRs; it is
regenerated from each file's own front matter and now lists all 20.

### The React snippets on the website were wrong

Found while answering "how do I locate the Button React snippet". The Button
page said `<Button variant="primary">`. **The component's prop is `type`** —
copying that snippet gave a button that silently ignored the variant. Three
more: `SegmentedControl label` (it is `ariaLabel`), `Navigation state` /
`onToggle` (they are `collapsed` / `onCollapseToggle`), and the Table page
showed the *Blazor* component name in the React tab with a `selectedId` prop
React does not have.

All fixed, and the build now prevents recurrence: it reads each component's
destructured props out of its own source and fails if a snippet uses one that
does not exist. The Button snippet is assembled in the browser from the
variant/size switches, so it never passes through `codePanel()` — there is an
explicit assertion beside `BUTTON_SCRIPT` covering it, and that is the only
snippet on the site built client-side.

The check is deliberately shallow: it cannot tell you a *value* is wrong, only
that a prop does not exist. That is the failure that actually happens.

### Where to find a component's React code

Three places, most useful first: the **React tab** on the component's page
(Buttons' updates live as you change variant and size), the source at
`packages/react/src/<component>/<Component>.jsx`, and Storybook, which has the
interactive controls.

---

## Checkpoint — 2026-08-04e (sidebar 248px; the web package now ships files)

### Sidebar reconciled to 248px

Closed the open question that had been sitting in
`components/navigation/guidelines.md`. The component shipped at 220px while
`foundations/grid-and-layout.md` derived its EPR content zones from 248px — the
width the Figma grid frame and the Figma nav item block (`665:21099`) are both
drawn at. Both moved together, in one change:

| | Was | Now |
|---|---|---|
| `.sr-nav` width | 220px | **248px** |
| EPR content zone @ 1440 | 1220px | **1192px** |
| EPR content zone @ 1280 | 1060px | **1032px** |

"Appointments" no longer truncates when a row carries both a badge and a
chevron — that 4px was the symptom that surfaced the discrepancy. Prototype
re-checked at 1280 and 1440: no overflow, layout unaffected.

### "CSS/JS files needed for the web assets" — Morgan Rowe

The feedback was correct and the diagnosis is worth recording, because the gap
was invisible from inside the repo.

**What was wrong.** A developer could read a component's source in the
prototype's Code panel, but there was nothing to *install*. `packages/web`
shipped 21 separate component stylesheets and a `package.json` whose `main`
pointed at `src/index.css` — **a file that did not exist**. Nothing is published
to npm. So the honest answer to "where are the CSS and JS files?" was "there
aren't any".

(The React `src/` is not empty — 48 files are committed. Anyone seeing it empty
was looking at a different branch or at the DHCW mirror before a sync.)

**What now exists.** `npm run build:web` writes `packages/web/dist/`:

| File | For |
|---|---|
| `single-record.css` | Everything, flattened: font, tokens, typography utilities, all 21 components. One `<link>`, no tooling. |
| `single-record-dark.css` | Dark-mode token overrides, opt-in, loaded second. |
| `icons.js` | Icon set as an ES module. |
| `sprite.svg` | Icon set as an SVG sprite, for consumers with no JS build step. |
| `components/*.css` | One component at a time. |

Concatenation and file copies only — no bundler, so no new dependency and no
DDR. The component list is read from the directory rather than hand-maintained,
so a new component cannot be added and left out of the bundle. `dist/` is
committed, like the token and icon builds, so the files can be taken straight
from GitHub.

The site serves the same files from a new **Get the files** page under Get
Started, and the website build now *fails* if `packages/web/dist` is missing
rather than publishing dead links. `build:site` and `build:pages` run
`build:web` first.

**Two real bugs found by actually consuming the output:**

- `packages/web/package.json` `main` pointed at a non-existent file. Fixed, and
  `src/index.css` now exists as an `@import` manifest for bundler consumers.
- Sprite `<symbol>`s carried only a `viewBox`. These icons are stroke-drawn
  outlines, so a `<use>` reference inherited the SVG defaults (fill black, no
  stroke) and rendered *nothing*. The presentation attributes now live on the
  symbol. Verified by building a page from the dist files alone and serving it
  over HTTP.

**Verify it the same way next time:** copy `dist/single-record.css` and
`dist/sprite.svg` into an empty folder, write a plain HTML page against them,
and serve it over HTTP (not `file://` — a cross-file `<use>` is blocked there
and fails silently). If it renders, a consumer can use it.

### Open for you

1. **npm publishing is still not done**, and it is a decision, not a task: it
   fixes the package names, the registry (public npm vs an Azure Artifacts
   feed) and the update path for everyone downstream. Worth a DDR. Until then
   the download page and `npm install github:...` are the supported routes.
2. **React ships as JSX source, and that is normal.** Any React setup compiles
   JSX as part of its own build. A pre-built browser file is only needed by a
   project with no build step at all, which is served by the CSS plus plain
   markup instead. React is a first-class target — Case Note Tracking is being
   built in it.
3. `dist/` is committed, so it will show up in diffs on any CSS change. That is
   the cost of letting people download without building.

---

## Checkpoint — 2026-08-04d (one page width; navigation previews; rail overflow)

### One page shape, and it is wider

Pages came in two shapes: an 800px column, or a "wide" one that *also* dropped
`.layout`'s 1280px cap. On a widescreen monitor that meant some pages ran past
the masthead while their neighbours sat still — which is what the reader
noticed. The `wide` flag is gone; every documentation page now uses the same
column.

The cap moved 1280 → **1440px** (XLarge, from the grid foundation) on the
layout, masthead and site footer together, so they still line up and a
widescreen gets the extra column instead of more margin. Two supporting rules:

- **Prose keeps a measure.** `.content > p/ul/ol/blockquote/dl` cap at 72ch —
  filling a 1160px column with text would give a 110-character line.
- **Showcases are full-bleed** to the page gutter (a variable, so it still
  works at the 20px mobile padding). This is not decoration: the Patient
  Banner's demographics grid drops to one column below roughly 1230px of banner
  width, so the 80px of reading gutter was the difference between documenting
  the two-column pattern and documenting its reflow. Every showcase does it, so
  previews are the same width on every page.

### Navigation

- **Previews take their height from the menu.** A fixed frame height had put a
  scrollbar inside the example, so the reader scrolled a sidebar inside a page
  to see the destinations being described.
- **The icon-only rail no longer scrolls sideways.** Its labels are tooltips
  positioned outside the 48px width, and `.sr-nav__body` sets `overflow-y:
  auto` — which per the overflow spec forces `overflow-x` to `auto` too. The
  hidden tooltips counted toward scroll width (144px of content in a 48px
  rail), so the rail grew a horizontal scrollbar, and a *shown* tooltip would
  have been clipped by the same container. Fixed by not making the collapsed
  body a scroll container. **The width is not the problem** — 48px is the Figma
  width and a tooltip is deliberately wider than the rail it belongs to. Where
  a product has more destinations than fit the rail's height, the 108px state
  is the one that scrolls cleanly with its labels in flow.
- **Tooltips no longer inherit the row's ellipsis.** `.sr-nav__item-label` sets
  `overflow: hidden; text-overflow: ellipsis` for the expanded row; the tooltip
  exists to show the name in full, so it overrides both.

### Still open

- **"Appointments" truncates by 4px** in the expanded 220px sidebar when it
  carries a badge and a chevron. That is the visible symptom of the open
  question already recorded in `components/navigation/guidelines.md`: the
  sidebar is 220px but `foundations/grid-and-layout.md` specifies 248px for the
  EPR content zones, and the Figma item building block (`665:21099`) is 248px
  wide. Not fixed here because the note says, correctly, that the two must be
  reconciled together — nudging padding to hide the ellipsis would bury the
  question rather than answer it.
- Grids page still overflows 15px at 390px. Pre-existing.

---

## Checkpoint — 2026-08-04c (Navigation + Toggles pages; send-from-tag; MAUI clarified)

### The code packages are the source of truth for what gets published

Stated plainly because it now governs how work is done here: the versions in
`packages/web`, `packages/react` and `packages/blazor` are what will be
published, and the DS website renders those same files. So **a fix found on the
website is a fix to the package**, never a patch on the site. Three this
session went that way — BottomNav's hover colour, Navigation's icon-only width,
and `Input`'s calendar/time value handling — and none of them are website code.

The corollary: where the site has to change a component to document it (the
Navigation previews are boxed, because the component is `100vh` by design),
that override is scoped to a named class and declared on the page in a callout.
It is the only one.

### This session

- **Navigation has a page** (Figma `1307:16983`): Sectioned expanded, rail, and
  icon-only, each with what it is for. It had full code and guidelines and no
  page at all.
- **Toggles replaces the Toggle switch page.** Switch and Segmented control are
  published together because Figma's `1414:16858` groups them and the first
  decision is which one you need — "is this on?" versus "which of these?". Two
  components in code, one guidelines document (`components/toggles/`).
- **Navigation icon-only was 72px in code, 48px in Figma and in its own
  guidelines.** Now 48px.
- **BottomNav**: rest is Text/Secondary, hover *and* current are
  Interactive/Link. Hover had been Text/Primary — darker than rest, which reads
  as the control switching off under the cursor.
- **Case Note Tracking: Send now offers the volume's earlier tags.** A tag is a
  standing request carrying the same facts a Send collects, so starting a Send
  on a tagged volume opens on a chooser (Figma `450:19231`, Case Notes Tracking
  file): the tags most-recent-first, an OR, and "start blank". Continue carries
  the chosen tag's values into the form, with a note saying where they came
  from, and "Back to tags" returns. A volume with no tags opens straight on the
  form — a chooser with one option is a click for nothing.
- **MAUI / Blazor Hybrid is written down** in `docs/for-engineers.md` ("What
  runs where") and summarised in `CLAUDE.md`. Short version: MAUI is the mobile
  target; Blazor Hybrid is *how* the MAUI app draws these components (a
  `BlazorWebView` hosting the same Blazor RCL the web uses). They are not
  alternatives. The Azure Blazor web host is a separate preview convenience and
  can be retired after publication without touching MAUI.
- **Dark mode is provisional, on purpose** — recorded in `DESIGN-SYSTEM.md`
  under Colour. The dark tokens build but have not been reconciled against the
  light-mode semantic assignments, which are still moving. One deliberate pass
  once they hold still; not piecemeal.

### Component fixes found through the above

- `Input` type=calendar and type=time were the only Input types that dropped
  `...rest`, so `value` / `defaultValue` / `onChange` never reached DatePicker
  or TimeSelect. A pre-filled date rendered as an empty placeholder.
- `RadioGroup` gained `hideLegend`, matching `hideLabel` on Input and Checkbox.
- `publicise()`'s empty-section pruner deleted any heading immediately followed
  by another heading, which silently removed "Type: Switch" and "Type:
  Segmented control" from the Toggles page. It now prunes only where the next
  heading is at the same or a higher level.
- `inline()` had no emphasis rule, so `*submit*` printed its asterisks.
- `.content a` painted every BottomNav tab blue in the preview, hiding the fact
  that only the current tab is blue.

### Open for you

1. Grids page still overflows 15px at 390px. Pre-existing, verified against a
   clean tree.
2. `components/toggles/` and `components/breadcrumbs/` have guidelines but no
   `spec.md`.
3. The tag→send prefill covers "I am working with", Location, Holder and
   Clinic/TCI date. Send date and time are deliberately left blank: a tag says
   when the notes are *wanted*, not when they are being sent.
4. `NOTE_TAGS` is mock data on two of the five volumes. There is no tagging
   action that writes to it — Tag Notes still just closes.
5. Still outstanding: Figma `448:8806` shows "Create new batch"; three
   prototype-local components await a second consumer.

---

## Checkpoint — 2026-08-04b (website page structure; two new components; banner alignment)

### The website was restyling the components it documents

One root cause behind three separate complaints. `packages/website/site.css`
styles page copy with `.content h2`, `.content th`, `.content p` and so on —
selectors that also match component markup rendered inside a showcase preview,
at a higher specificity than the component's own class rules.

| Symptom | Cause | Fix |
|---|---|---|
| Patient Banner's name sat ~40px below the alert cards, in every variant | `.content h2 { margin: 40px 0 12px }` (0,1,1) beat `.sr-patient-banner__name { margin: 0 }` (0,1,0) | page-copy rules now carry `:not(.showcase__preview *)` |
| Tables on the site did not look like the Table component — heavy rule under the header row | `.content th { border-bottom: 2px solid Border/Strong }`, the site's own invention | doc tables restyled to match Figma `1363:22598` (tinted header, no rule, 8px padding); `.sr-table` excluded outright |

If a site rule needs to reach a heading or a paragraph, it must exclude
`.showcase__preview` descendants. That preview area is the component, not
page copy.

### Everything else this session

- **Page titling set.** The category eyebrow is now the 12px caption variant
  with a 4px gap to the `h1` — one titling set, not two lines of furniture.
  Header, Footer, Tables and Patient Banner had **no `h1` at all**; they now
  have one, plus a lede. Their guidelines' own leading `# Title` is stripped
  (`stripLeadingH1`) so the title is not printed twice.
- **Header page reorganised** to the same shape as Patient Banner: `Type:
  Desktop 1` / `Desktop 2` / `Mobile`, each a heading and a description
  *before* its example. Previously three near-identical bars appeared with
  their explanations underneath.
- **Footer page now shows the Mobile type.** Figma `1322:15480` puts both bars
  on the Footer page, so the site does too — rendered from the existing
  `BottomNav` component, under `Type: Mobile`, with the reason it is a separate
  component stated rather than hidden.
- **Two components documented and published:** Breadcrumbs
  (`components/breadcrumbs.html`) and Toggle switch (`components/switch.html`).
  Both already had code in `packages/web` and `packages/react` with no
  guidelines and no page — code nobody could find. Breadcrumbs also gained the
  `Back` type from Figma `1307:19303`, which the implementation had omitted.
- **Collapsed Fill banner keeps its tint.** Its count pills were outlined in
  both types, so a Fill banner appeared to become a Border banner on collapse
  (Figma `1711:15585`).
- **Components sidebar is alphabetical**, and the section link opens the first
  entry. Six entries is past the point where build order is findable.
- **Prototype card** carries one sentence about what the product is, then the
  status. The per-screen build detail lives here, in this handoff, not on a
  card. The prototype's own control bar now reads "Back to design system".
- **Masthead search could not shrink** (`flex: none; width: 240px`), so between
  1001px — where the masthead stops wrapping — and roughly 1150px it was pushed
  past the right edge and scrolled *every page on the site* sideways by 84px.
  Now `flex: 0 1 240px`.

### Open for you

1. **Grids page still overflows 15px at 390px.** Pre-existing, verified against
   a clean tree; not introduced here. `.table-wrap` already has `contain: paint`
   and the wrapper measures inside the column, so the source is elsewhere on
   that page — it is the only page that does it.
2. **Neither new component has a `spec.md`** — guidelines only, matching
   Header/Footer. The twelve-components-without-a-spec gap in
   `DESIGN-SYSTEM.md` is unchanged.
3. `BottomNav` is reachable only through the Footer page. That matches the
   Figma file's own structure; revisit if products start treating it as a
   component in its own right.
4. The Toggle switch page's disabled examples are static markup. Storybook has
   the interactive states.
5. Still outstanding from the previous checkpoint: Figma `448:8806` shows
   "Create new batch"; three prototype-local components await a second consumer.

### Commands that must pass

`npm run check` (typography 0/0, design-system 16/16 baseline), `npm run
build:site` (19 pages), and `npm run build -w @dhcw/case-note-tracking-prototype`.
No horizontal overflow at 390 / 768 / 1024 / 1440 on any page except the Grids
page at 390 noted above.

---

## Checkpoint — 2026-08-04 (SendIT batch flow; footer rule; four DS fixes)

### Where the Case Note Tracking prototype stands

| Screen | State |
|---|---|
| Dashboard | Built |
| Patient Search | Built (quick, advanced, results) |
| Case notes (single patient) | Built — reached only from Patient Search's "View" |
| My Requests | Built — cross-patient, All/Sent/Received tabs |
| SendIT | Built — new batch, existing batch, find, approve, send |
| ReceiveIT · TagIT · Settings | Nav entries only, no screen |

### SendIT (Figma 192:4901 · 341:9165 · 341:9673 · 279:22906 · 287:23848 · 448:8420 · 448:8806)

Find case notes on the left, build the batch on the right, approve and send
from the footer. Volumes sit at `Pending` until the approval modal's Send is
confirmed — before that the batch is an editable list, not a dispatch.

- **Creation is a gate.** Nothing below the settings card exists until "Create
  new batch" is pressed: that press assigns the batch number, so there was
  nothing for a batch reference to refer to before it. Pressing it again over
  a batch with unsent notes asks first (reuses `ConfirmModal`).
- **Existing Batch** asks one question — which batch — and shows nothing else
  until answered. The field is an `Autocomplete` with a chevron, so it takes a
  number read off a printed label as readily as one picked from the list.
  "Create new batch" is not shown in this mode: the batch already exists.
- **One patient at a time** in the finder. A new search replaces the patient
  showing, so the checkbox list never spans two people and "Select all" always
  means one patient's volumes. Volumes already added stay in the batch, which
  is still cross-patient.
- **The two panels match height** — one task split in half; a short finder
  beside a tall summary read as two unrelated cards. Below Desktop they stack
  and the rule stops applying.
- **Approval modal** — banner has the two variants from `445:8419` (amber and
  leading with the instruction while blocked; green and leading with the state
  once acknowledged). Warning detail panel has both states from `445:8402`;
  every row's warnings cell is clickable, not only the ones with warnings, so
  selecting a clean row answers "this one is fine" rather than leaving the
  previous row's warnings on screen.
- **Data is logical, not the Figma's placeholder rows**: the case-note number
  belongs to the *patient* (one case record, volumes numbered within it), so a
  patient's volumes carry their number and stay with them. Two patients in the
  fixture, because a batch is genuinely cross-patient.

### Design-system fixes this session — all found via the prototype

- **The Footer is on every screen, pinned.** Persistent chrome, not page
  content: the version has to be reachable everywhere, and a bar that comes
  and goes reads as a layout bug. A screen with no committing action gets the
  bar with the version alone — `Footer` no longer falls back to a generic
  Save / Mark-as-complete pair, which would put two dead buttons on every
  read-only screen. Pinning is `position: sticky`, not `fixed`, so the bar
  stays in its own column and stops at the sidebar without the component
  needing to know the sidebar's width. **The guidelines said the opposite**
  ("Not on read-only or list screens…") and are corrected.
- **`Footer` takes an `actions` slot** — its guidelines require labels to name
  the screen's specific action, which fixed labels could not honour.
- **`.sr-table-wrap` did not contain a wide table.** `overflow-x: auto`
  scrolled the table but did not stop it extending the *page's* horizontal
  scroll. Every consumer had been working around it by nesting the table in a
  second `overflow-x: auto` ancestor; SendIT's batch summary, which does not,
  scrolled the page 72px at 390px. Fixed with `contain: paint`.
- **`DatePicker` / `TimeSelect` had hard widths** (220px / 140px) that could
  not shrink, overflowing any narrower container — this is what put a
  horizontal scrollbar in the Send / Receive / Tag modals. Now `max-width`.
- **`Autocomplete` can be marked `required`, and has a chevron.** It was the
  one form field that could not say it was required, and without the chevron
  its options could only be discovered by typing.

### The website build fails on a prototype's missing component

Each `PROTOTYPES` entry carries a hand-maintained `components` list and the
embed ships only what is listed, so using a component nobody added built
cleanly and broke at runtime *on the published site*. The build now collects
what each prototype imports from `@dhcw/sr-react` and throws if the list does
not cover it. It caught `Footer` and then `Autocomplete` in the same session.

### Open — for the design lead

1. **`448:8806` (opened existing batch) still shows "Create new batch"**,
   carried over from the New Batch frame it was copied from. Omitted here: in
   that mode the batch already exists, and a button that would create a second
   one — discarding the one just opened — is not what the screen is for.
2. **`BottomNav` has no website page.** Footer's Figma `Mobile` type
   (`665:16526`) is the bottom tab bar, already built as `BottomNav`, not a
   scaled-down Footer. Footer's page says so; `BottomNav` still needs its own.
3. **No Menu/Dropdown, Tabs, or destructive-confirmation component.** The row
   action menu, My Requests' tabs and `ConfirmModal` are local to the
   prototype (`products/case-note-tracking/prototype/src/shared/`). Promote
   each once a second consumer needs it.
4. **Tables** still need alignment work against `1354:18055` — deferred.
5. **Button text size** — `DESIGN-SYSTEM.md` says `label` (14/20/500) but
   `button.css` renders 16/24. Flagged, not changed unilaterally.

### Next session, start here

- `npm run check` (typography + conformance), `npm run build:site`, and
  `npm run build -w @dhcw/case-note-tracking-prototype` must all pass. Baselines
  are typography 0 and conformance 16 — both are ceilings, not targets.
- ReceiveIT and TagIT are the obvious next screens; both are nav entries with
  no Figma flow linked yet.

---

## Checkpoint — 2026-08-03 (later — grids, barcode scan, responsive)

### Grids synced from Figma — the repo doc was wrong, the tokens were right

`foundations/grid-and-layout.md` described a six-step `xs / sm / md / lg / xl /
2xl` scale with its own gutter and margin values. That scale **never existed**
in `foundations/tokens/breakpoints.json`, which has always carried the five
named breakpoints in Figma's *SR Grid & Layout System* (`289:301`). So the doc
was the stale artefact, not the tokens — nothing in code had to change.

Rewritten from Figma, and the DS website Grids page (a placeholder until now)
is real: `packages/website/build.mjs` `gridsBody()` renders the breakpoint
table, the three grid types as live CSS-grid ribbons, the EPR grid, the
spacing-token map and platform guidance. Breakpoint values are read from
`tokens-flat.json` at build time and printed beside each token name, so that
table cannot drift from what ships.

**Two things carried over as drawn, both needing a decision:**

1. **EPR sidebar is 248px in the grid spec; `Navigation` is 220px** in the DS
   master (`725:8903`), in the product adaptation (`125:5362`) and in
   `navigation.css`. The three content-zone widths (1192px / 1032px) are
   derived from 248px and are therefore 28px out against the component as
   built. Either the grid page moves to 220px or the component grows — do not
   change one side alone.
2. **MAUI desktop margin is 48px** on Figma's platform card, matching none of
   the web margins (40 / 64 / 80). Possibly deliberate for MAUI, possibly
   stale.

### Barcode scan moved into the search field, and made to behave like a scanner

The scan control now sits inside the search input at its trailing edge (new
`trailingAction` prop on `Input` — its anatomy comment already promised a
trailing slot). Scanning populates the field **and runs the search**, because
real scanners are HID devices: they type into the focused field and send
Enter. There is no button in the real flow; the visible trigger is a stand-in
for hardware this prototype does not have.

**It never auto-opens a patient, including when exactly one row returns.**
Given the known duplicate records in the source system, "one result" is not
proof of one patient, and auto-opening would let a scan put a record on screen
with no human step in between. Landing on the list costs one click and keeps
the choice with the clinician. When more than one row matches, the results
panel says so explicitly and names duplicates as the reason — at the point of
choosing, which is where it changes behaviour.

### Responsive

The prototype and the Header now work at every DS breakpoint. Verified with no
horizontal overflow at 1440 / 1280 / 1024 / 900 / 420 / 390.

- Below Large: stat cards and quick actions go 4-across → 2-across.
- Below Desktop: dashboard panels stack; header search flexes instead of its
  fixed 280px.
- Below Tablet: single column throughout; the sidebar stops being a sticky
  full-height rail and becomes a normal-flow strip (100vh of nav on a phone is
  the whole screen); header hides the org/Cymraeg **words**.
- Media queries use literal pixel values because CSS media queries cannot read
  `var()`. That is the one place raw numbers are unavoidable, and they are
  commented with the token they correspond to.

**Two bugs this surfaced, both fixed:**
- Hiding the header labels with a bare `span` selector also hid the globe
  icon, because `<Icon>` renders a `<span>` — an empty button remained. Now
  `> span:not(.sr-icon)`.
- `.panel` overflowed the viewport at 420px: grid items default to
  `min-width: auto`, so wide content pushes the track past its `1fr` share.
  Needs an explicit `min-width: 0`.

### Website navigation

Patterns now behaves like Components: the top-nav entry opens the first
pattern directly and the overview page is gone. With one pattern it was a card
pointing at the only sibling already in the sidebar.

---

## Checkpoint — 2026-08-03 (patient search, patient banner pattern, header fixes)

### Patient Search screen — built (Figma `2:4437` quick · `2:3927` advanced · `2:4068` results)

`products/case-note-tracking/prototype/src/PatientSearch.jsx`, reachable from
the nav and from the dashboard's Patient Search quick action.

- **Quick vs Advanced is a `SegmentedControl`**, not a link or a disclosure.
  It switches between two ways of doing one task, both of which stay on the
  page. Advanced **adds** fields below the shared search bar rather than
  replacing it, so a user who has already typed an identifier does not lose it
  when they widen the search.
- All three states verified in a real browser: quick (empty), advanced
  (expanded fields + both radio groups), and results.

### Four Figma slips found on those screens — implemented corrected, not copied

Each of these would have shipped a defect if transcribed literally. Flagging
rather than silently absorbing, because the Figma file still needs fixing:

| Screen | Slip | What the prototype does |
|---|---|---|
| `2:3927` advanced | Surname field's placeholder reads "Enter forename"; Forename's reads "Enter surname" — transposed | Placeholders match their labels |
| `2:3927` advanced | "Forename Searching Methods" lists **See and treat / Rapid assessment / Triage** — triage categories pasted from another screen | Mirrors the surname methods (Containing / Exact Match / Sounds Like) |
| `2:4068` results | **Two columns both headed "Birth date"**. The second is populated only on the Deceased row | Second column is headed "Date of death" |
| `2:4068` results | Surname/Forenames transposed on several rows (Surname "JANE", Forenames "DOE"); every row reads Sex "Male", including AVA and JANE | Names un-transposed, sexes corrected |

### Three DS gaps this screen exposed — all filled

- **Radio had no code.** The Figma component set exists and
  `components/form-fields.md` already documents its `Required` marker, but
  there was no `packages/web/src/radio/` or React wrapper — so a single-select
  group was unbuildable. Added `radio.css` + `Radio.jsx` + `RadioGroup.jsx`,
  deliberately kept structurally identical to the Checkbox trio (same 20px
  control, 28px label offset, focus ring, error treatment; round instead of
  square, dot instead of tick). Native `<input type="radio">`, so arrow-key
  roving focus is the browser's, not reimplemented. **Still no `spec.md`.**
- **`Button` could not submit a form.** Its `type` prop is the visual variant,
  and the native attribute was hardcoded to `"button"`, so a Button inside a
  `<form>` did nothing. Added `htmlType` (defaults to `"button"`, so nothing
  changes for existing callers).
- **`Input` had no way to hide a label.** The search bars here show no visible
  label, and a placeholder is not an accessible name — it also vanishes on
  typing. Added `hideLabel`, which renders the label visually-hidden rather
  than dropping it. `label` remains required.
  - Side effect worth knowing: `.sr-visually-hidden` is now defined in **both**
    `table.css` and `input.css`. Each component stylesheet is independently
    importable, so a shared utility has to be duplicated until there is a
    foundations stylesheet to hold it. Extract when a third component needs it.

### Patient Banner pattern — now on the DS website

- `components/patient-banner/guidelines.md` (new) + a page at
  `patterns/patient-banner.html` rendering **all four Figma variants**
  (`1711:15585`): Fill/Border × Expanded/Collapsed, from the real CSS contract.
  Patterns gained a sidebar and an overview card; it was a placeholder before.
- Both types documented as **live**, with a "choosing between Fill and Border"
  table. Recorded plainly that this choice has never been user-tested and that
  keeping both is provisional.
- The page renders `wide`, because the banner is a 1280px strip — in the
  default reading column its name row wraps and the action stack collides with
  the demographics, which misrepresents the pattern.
- **Pre-existing wart fixed in passing:** `accessibilityTable()` emitted
  `<h2>Accessibility</h2>`, colliding with the prose `## Accessibility` section
  every `guidelines.md` carries — two identical h2s on one page. Retitled to
  "Accessibility requirements", which also de-duplicates the Tables page.

### Header fixes

- `desktop-2` bar was 80px against the sidebar's 64px logo block; now 64px, so
  the two bottom rules form one continuous line.
- The "strange dropdown chevron" beside the language switcher was the **org
  switcher rendering with an empty label** (the prototype passes `org=""`).
  It is now omitted entirely when there is no org, rather than showing a
  control that opens nothing.
- Search moved from the far left to sit with the utility cluster —
  `justify-content` was `space-between`, which pushed them apart.

### Quick-action interaction states

Now mirror the DS Button: cyan-tint hover with primary border, solid navy on
`:active`, SR cyan focus ring. The permanent "selected" state on Patient
Search is gone — these are actions, not a choice set.

**Design-lead question answered:** navy is the **pressed** state, not hover.
It reads as "committed/selected", and firing it on mouseover makes every pass
of the cursor across a row of four look like a selection. The cyan tint is
what the DS already uses for secondary and ghost button hover.

---

## Checkpoint — 2026-07-31 (later still, design review pass on the dashboard)

Design lead reviewed the first dashboard pass. Three pieces of feedback, all
actioned, plus a new Figma reference: the **Case Note Tracking adaptation of
the sidebar nav, `125:5362`** in `U0Ugs6bG1KLzrrWdnxqcZO`.

- **The product nav has only TWO states**, confirmed from `125:5362`:
  `State=Expanded` (220px) and `State=Collapsed` (108px rail). There is **no
  48px icon-only variant** in the product adaptation. The prototype's collapse
  toggle now goes Expanded ⇄ rail. The DS component still carries the
  icon-only state (it exists on the DS master, `3569:15850` / `2212:7613`,
  with the hover+focus tooltip from the earlier checkpoint) — products opt in,
  and this one hasn't. Worth knowing if the earlier "might need to knock the
  icon-only state off" question comes back: for this product it is already
  moot.
- **The rail stacks icon ABOVE label, centred — it is not a truncated row.**
  The earlier implementation had it as a horizontal icon+label row with an
  ellipsis, which was simply wrong; both the product adaptation and the DS
  master (item heights of 44 on a 60px pitch, and hugging widths of 47-94px,
  which only make sense for a centred stack) show the vertical form. Rail
  labels drop to 12px so the longest ("Patient Search") fits the 92px content
  box without truncating. Fixed in `navigation.css`.
- **Typography was a step too large throughout.** Root cause was a missing
  base `font-size` on `body` in the prototype, so every element without an
  explicit size inherited the browser's 16px default — row text, quick-action
  labels and panel copy all rendered at 16px instead of Body S. Base is now
  14/20 per DDR-015, which is the right default for this table- and data-dense
  system. Separately the page title dropped from 28/36 to **20/28** and the
  stat values from 28/36 to **24/32**.
- **Spacing loosened** in the sidebar (52px item pitch: 36px item + 16px gap,
  per `125:5361`), quick-action cards (64px min height, single-line
  descriptions — the copy was shortened because a wrapped second line breaks
  the row), stat cards, panels and the attention/transit rows.
  **Watch out:** bumping `.app__main`'s *horizontal* padding to 24px squeezed
  the casenote table enough to wrap cell text onto two lines. It is back at
  16px horizontally (24px vertically), and `.notes` gained `overflow-x: auto`
  so a wide data table scrolls rather than reflows.
- **The sidebar now fills the full viewport height and sticks.** It was
  collapsing to content height, leaving grey page background below "Log Out".
  Cause: `.sr-nav` had `height: 100%`, which inside an auto-height flex row
  resolves against an indefinite height and gives up. Now
  `position: sticky; top: 0; height: 100vh` on the component itself (Figma
  draws the sidebar full-frame-height in every variant, so this is component
  behaviour, not a consumer layout choice), and `.app` uses
  `align-items: flex-start` so stretch doesn't defeat the sticky.

### Two DS-vs-product spec discrepancies — flagged, not silently resolved

Both were resolved in favour of the **product adaptation**, because that is
the reference the design lead handed over and it is the one the prototype
renders. Neither is obviously "the" right answer and both are worth a
decision:

| Thing | DS master (`x5fwyefxxgD03csz8ld7SZ`) | Product (`U0Ugs6bG1KLzrrWdnxqcZO`) | Taken |
|---|---|---|---|
| Sidebar header height | 80px (`665:20955`) | 64px (`125:5361`) | **64px** — it also aligns the sidebar's bottom rule with the 64px Header bar's, which 80px visibly did not |
| Linear nav item gap | 8px, 44px pitch (`1317:24167`) | 16px, 52px pitch (`125:5361`) | **16px** |

Sectioned nav keeps its items flush (36px pitch, `665:20955`) since its
section labels already do the separating — the 16px gap is scoped to
`.sr-nav--linear`.

### Resolved on review

The dashboard's page title read "Patient Search" while the current nav item
was Dashboard. Carried over verbatim from Figma at first rather than quietly
corrected; design lead confirmed it was a slip in the design, so the
prototype now titles the screen **"Dashboard"**. Figma node `2:3875` still
has the old text and needs the same correction.

---

## Checkpoint — 2026-07-31 (later, dashboard home screen, same branch)

Started the item flagged "not done" at the end of the previous checkpoint:
the Dashboard-as-home-screen prototype from Figma node `2:3875` (file
`U0Ugs6bG1KLzrrWdnxqcZO`).

- **Prototype restructured into a shell + two views**, rather than building
  the dashboard as a second disconnected prototype. `App.jsx` now holds one
  persistent `Navigation` (Type=Linear, matching the flat sidebar actually
  shown on `2:3875` — no section labels, unlike the Sectioned nav used
  elsewhere) and a `view` state (`'dashboard' | 'case-notes'`) that swaps
  between two extracted components: new `Dashboard.jsx` (the home screen) and
  `CaseNotes.jsx` (the table view that used to be all of `App.jsx`, unchanged
  apart from losing its own `Navigation` instance). Clicking "Dashboard" or
  "Patient Search"/"My Requests" in the nav calls `onSelect` to switch views —
  verified in a real headless-Chromium render, not just by reading the code.
- **Dashboard.jsx** composes `Header` (variant `desktop-2`), 4 stat cards, a
  quick-actions row, and two panels ("Needs attention", "In transit") — all
  read off the real node tree (`get_metadata`) and the rendered screenshot,
  matched side by side and confirmed close. No coded "Stat Card" or
  "Dashboard section" component exists in `@dhcw/sr-react` — this composes
  `Tag`/`Icon`/`Header` plus local layout in `app.css`, the same pattern
  `CaseNotes.jsx` already uses for its `.filters`/`.notes` wrappers, not a new
  DS component invented outside Figma.
- **Figma MCP gotcha worth recording:** the short instance-local ids
  `get_metadata` prints for a nested tree (e.g. `0:353` for "Stat Card") are
  **not independently resolvable** — calling `get_design_context`/
  `get_metadata` again with just that bare id returns unrelated content
  elsewhere in the file (in this session, `0:303` resolved to a "SendIT" nav
  building block, not the "Header bar" it was nested under). Only the
  fully-qualified instance path (`I2:3875;...;125:4980`, as returned inline
  inside a `get_design_context` call on an ancestor) is safe to reuse.
  Re-running `get_metadata` on the known-good top node (`2:3875`) each time
  was the reliable path; the screenshot (`enableBase64Response: true`, since
  the Figma asset host is still egress-blocked here, same as prior sessions)
  supplied the actual card copy/numbers that the metadata tree doesn't carry
  for leaf instances with no overrides.
- **Sandpack embed build gained multi-file support.** `buildSandpackFiles()`
  in `packages/website/build.mjs` previously only ever emitted a single
  `/App.js` — now it walks the entry file's own local `./*.jsx` sibling
  imports (the same queue-and-rewrite approach `assembleDesignSystemFiles`
  already used for `@dhcw/sr-react` internals), so `Dashboard.jsx`/
  `CaseNotes.jsx` both ship into the embed as their own files. `Header` added
  to the prototype's `components` list. **Verified**: `npm run build:site`,
  a real `vite build` of the prototype package, and a headless-Chromium
  screenshot of `vite preview` all pass — including clicking the collapse
  toggle (rail ⇄ icon-only) and clicking a nav item to switch views.
- **Not carried over:** Patient Search and My Requests both currently open
  the same casenote table as a stand-in (there's no dedicated Patient Search
  screen yet); SendIT/ReceiveIT/TagIT are nav entries with no screen at all.
  The dashboard's "Patient Search" H1 heading and "Quick actions" label are
  copied faithfully off the Figma screen as found, including the apparent
  mismatch between the page title and the Dashboard nav item being current —
  not something this session's job was to silently correct.

---

## Checkpoint — 2026-07-31 (case note nav, branch `claude/case-note-nav-prototype-8409gg`)

Picked up the "nav bar missing from the casenote view" item from the previous
checkpoint, plus the design lead's follow-up: they wanted the two Figma links
below understood before the nav bar just gets dropped in.

- **`Navigation/Sidebar/Desktop` (`725:8903`, file `x5fwyefxxgD03csz8ld7SZ`) has
  6 variants, confirmed directly in Figma (`get_metadata`), not assumed:**
  `Type=Sectioned`/`Type=Linear` × `State=Expanded`/`Collapsed` (108px, rail)/
  `Collapsed 2` (48px, icon-only). Linear is a flat list — no section labels,
  no dividers — for simpler single-level navigation; Sectioned groups items
  under labels (PATIENTS, CLINICAL, ...). Neither collapsed state in Figma has
  any hover-triggered content; "Collapsed 2" simply never shows a label.
- **Accessibility call on icon-only hover-reveal — made, not deferred.** The
  question raised was whether revealing the item's label on hover, for the
  48px icon-only rail, is safe to keep or needs to be dropped. Verdict: **keep
  it, but the reveal must fire on `:hover` AND `:focus-visible`, never hover
  alone.** A hover-only reveal fails WCAG 2.2 SC 1.4.13 (Content on Hover or
  Focus) and effectively SC 2.1.1 (Keyboard) for anyone tabbing through the
  rail — they can reach `:focus-visible` but never `:hover`. This was already
  a non-issue for screen readers (`aria-label` names every item regardless of
  what's visually shown); the gap was only for sighted keyboard users. Nothing
  needs "knocking off" — it needs the focus state added, which is a CSS-only
  fix. Implemented in `navigation.css`.
- **`Navigation` (`packages/react/src/navigation/Navigation.jsx` +
  `packages/web/src/navigation/navigation.css`) now covers both types and all
  three states:**
  - `type="sectioned" | "linear"` (default sectioned). Linear flattens the
    `sections` prop into one list and drops labels/dividers — no new prop
    shape, so existing consumers of `sections` don't need to restructure data.
  - `collapsed={false | 'rail' | 'icon'}` (also accepts the old boolean `true`
    as an alias for `'icon'`, so the existing Storybook/consumer usage keeps
    working). `'rail'` = 108px, icon + visible truncated label, no
    badge/chevron/submenu. `'icon'` = 48px, icon only, label becomes a tooltip
    on hover/focus as above.
  - Storybook (`Navigation.stories.jsx`) gained `CollapsedRail`, `CollapsedIcon`
    and `Linear` stories so the two types and both collapse states are each
    independently viewable — this is the seed for the DS website Navigation
    page, which does **not exist yet** (see below).
- **Case Note Tracking prototype now has its sidebar** (the actual "next task"
  from the last checkpoint). `products/case-note-tracking/prototype/src/App.jsx`
  renders the real `Navigation` component (Sectioned/Expanded, with the
  collapse toggle wired to `'icon'`), sourced from new `NAV_SECTIONS`/
  `NAV_FOOTER` in `data.js`. `app.css` gained the flex row layout to hold it.
  `packages/website/build.mjs`'s `PROTOTYPES[0].components` gained
  `'Navigation'` so the Sandpack embed picks it up — **verified**: `npm run
  build:site` succeeds end to end, and the assembled embed file
  (`packages/website/dist/prototypes/case-note-tracking.html`) contains
  `/design-system/react/Navigation.jsx` with no bare `@dhcw/sr-web` import
  left unresolved (see the logo note below). Browser-side Sandpack execution
  itself still isn't verifiable in this sandbox (no egress to `esm.sh`, same
  standing restriction as before) — needs a real-browser check next session.
- **Gotcha hit and fixed: don't import `@dhcw/sr-web/src/assets/logo.js`
  directly from a prototype.** `assembleDesignSystemFiles()` in
  `build.mjs` only rewrites the bare `@dhcw/sr-react` import in a prototype's
  entry file — nothing rewrites arbitrary `@dhcw/sr-web` imports, so the logo
  path from `Navigation.stories.jsx` would have shipped into the Sandpack
  bundle unresolved. Used a plain text lockup (`BRAND_LOCKUP` in `App.jsx`)
  instead — same "placeholder, not the real NHS/GIG asset" reasoning as the
  logo file itself, just without the fragile import. If a future prototype
  needs the real logo, `build.mjs` needs a rewrite rule for it first.

### Not done this session — next task

1. **DS website Navigation component page.** No `components/navigation/`
   folder exists at all — no `spec.md`, no `guidelines.md`. Per CLAUDE.md this
   is a gap worth stating outright: the component has real code and Storybook
   coverage but no design-authored spec/guidelines, and no page in
   `packages/website/build.mjs`'s component list. This is exactly what the
   design lead asked to be "worked on in the DS website too" — the Storybook
   stories added this session are the raw material, not the page itself.
2. ~~**Dashboard-as-home-screen prototype.**~~ **Started same day, see the
   checkpoint above.** The design lead wants
   `https://www.figma.com/design/U0Ugs6bG1KLzrrWdnxqcZO/...?node-id=2-3875`
   (file `U0Ugs6bG1KLzrrWdnxqcZO`, instance `2:3875`, "Page Template" wrapping
   a "DASHBOARD COMPONENT" frame `0:4`) as the product's actual home screen,
   not the casenote table view. Confirmed via `get_metadata`: it's a different
   screen from the current prototype — patient search, 4 stat cards, quick
   actions (radio-card style), and two "Dashboard/Section slot" panels
   (Upcoming Appointments-shaped), all behind its own `Casenotes/Sidebar
   Navigation` instance (`0:5`). Not started — this is a new screen to build,
   not a nav-bar fix, and is the natural next PROTOTYPES-array entry once the
   nav work above lands. Login page is explicitly out of scope per the design
   lead.
3. Still open from the prior checkpoint, untouched this session: npm publish
   CI job (license sign-off still pending) and DL-029 (no
   link-on-dark-surface token).

---

## Hard Constraints — Never Override Without Explicit Permission

| Constraint | Detail |
|---|---|
| `Interactive/Primary` = Blue/800 | Do NOT scale down to Blue/700 or any other value. Key decisions on colour require explicit sign-off before applying. |
| DL-003 deferred | Active/pressed state for Primary button is unresolved. Blue/900 is taken by hover. Do not assign an active/pressed colour without sign-off. |
| Colour scale, token naming, structural changes | Require explicit user sign-off before applying, do not act on recommendations alone. |
| Token JSON is the source of truth | `foundations/tokens/**` is authoritative. The colour reference markdown is GENERATED by `scripts/sync-token-docs.mjs`. Never hand-edit the palette or semantic tables in `colour/global.md` or `colour/semantic.md`; edit the JSON and re-run the sync. |
| Published content standard | See the 2026-07-27 checkpoint. Real `sr-*` classes, NHS.UK section order in SR voice, no internal references, MS Forms feedback only, shared framework tabs, and no em dashes. |

---

## Checkpoint — 2026-07-29 (later, publishing scaffold)

### Repo visibility — resolved, decision made

`Chuk-DCHW/dhcw-single-record-design-system` (this repo) is now **private** again.
`DHCW-Digital-Health-and-Care-Wales/single-record-design-system` (the org mirror) is
now **public** — this was a deliberate decision by the repo owner, made after
confirming no secrets or credentials exist in the tree. The DS website's Prototypes
page and its StackBlitz embed point at the **org mirror**, not this repo, for exactly
this reason: whichever repo StackBlitz loads from has to be public, and the org-owned
one is the right one to expose, not a personal-namespace copy.

### The four DS packages are now publish-ready (not yet published)

`@dhcw/sr-tokens`, `@dhcw/sr-icons`, `@dhcw/sr-web`, `@dhcw/sr-react` all had
`"private": true` removed and gained `publishConfig.access: "public"`, a
`repository`/`bugs` field, and (tokens/icons) a `prepublishOnly` build step. Verified
with `npm pack --dry-run` in each package — story files are correctly excluded,
`build/` outputs are fresh, nothing extraneous ships. **Nothing has actually been
published yet** — this is scaffolding only, done ahead of the dev team's production
app needing these as real installable dependencies (their app lives in their own
repo, so workspace-symlink resolution won't reach it).

**Decided:** packages will be published to the **public npm registry**, matching the
precedent of `govuk-frontend` and `nhsuk-frontend` (both public, both MIT-licensed on
public npm). This was chosen partly because the client org is being mandated to move
from Azure DevOps to GitHub, which rules out investing in Azure Artifacts as a
registry, and GitHub Packages was rejected as an unnecessary auth-token complication
once public npm was already in play.

**Still open, needs sign-off before actually running `npm publish`:**
- **License.** No `license` field was added to any package.json and no `LICENSE`
  file exists in the repo. GDS and NHS.UK precedent is MIT, but this is a legal
  decision for whoever owns that call, not assumed here.
- **Publish workflow.** No CI step publishes these yet. When the license question is
  settled, add a GitHub Actions job (npm token stored as an org secret, triggered on
  a version tag or manual dispatch) — same shape as `mirror-to-dhcw.yml`.
- **Versioning policy.** All four are at `0.1.0` with caret-range internal
  dependencies (`^0.1.0`) so they can be bumped independently once published, rather
  than the previous exact pins that would have forced lockstep upgrades.

### DS website Prototypes section, using CodeSandbox Sandpack instead of StackBlitz — decided, not yet built

StackBlitz was ruled out for the embedded prototype preview: its full IDE chrome is
unnecessary here, and its underlying WebContainers runtime needs a commercial license
beyond light use. Replacing it with **Sandpack** (`@codesandbox/sandpack-react`, MIT),
which:
- gives a plain preview/code toggle (the actual ask, matching how Figma Make's
  switcher looks) with no unrelated IDE furniture we don't control
- takes files directly rather than cloning a GitHub repo, so it has **no dependency
  on repo visibility at all** — DL-028 goes away entirely once this is built
- bundles in the visitor's own browser via a **free hosted CodeSandbox compiling
  service** (no login, no API key) — decided as good enough here since the prototype
  never carries real patient data, only mock data. Self-hosting that compiling step
  instead is possible later with no code change if this ever needs to be fully
  offline.

**Built, same session, later.** DDR-019 records the decision. `build.mjs` gained
`assembleDesignSystemFiles()` / `buildSandpackFiles()`, which walk the real import
graph starting from each prototype's declared `components` list (following
`@dhcw/sr-react`'s actual `src/index.js` barrel, not the `package.json` "exports"
map — that map predates several components and is missing entries) and inline
exactly the react/web/icons/tokens files reached. Sandpack itself loads via ESM CDN
import (`esm.sh`) in the browser only, so `packages/website`'s own Node build gains
no dependency and keeps its "zero runtime dependencies" description accurate. Site
build verified end-to-end (`npm run build:site`); the actual Sandpack module load
could not be verified in this session's sandbox (no egress to `esm.sh`, same
restriction hit earlier for `stackblitz.com` and `github.io`) — needs a real-browser
check. DL-028 is retired, not just resolved, by this change.

---

## Checkpoint — 2026-07-27 (later, direct Figma session)

Branch `claude/design-system-record-continuation-2ouctr`. Worked **directly in Figma**
via `use_figma` this session — no plugin, no generated content. **File key:
`x5fwyefxxgD03csz8ld7SZ`** (SINGLE-RECORD-DESIGN-SYSTEM, NHS Wales enterprise). See the
Figma File Reference table below; record it there in every future session, it was
missing before and cost real time to recover.

### Colour Tokens frame (`125:5188`, Colours page `12:3270`) reconciled against the JSON

Was in better shape than the prior checkpoint's open item implied — status 700s,
`yellow-100`, the cyan focus ring and the full grey ramp were already correct. What
was actually wrong or missing, now fixed:

- **`sr.color.surface.background`** still showed `grey-100`/`#F0F4F5` from before the
  2026-06-04 change to `blue-50`/`#F4F5F8`. Corrected.
- **4 missing semantic rows** added to both light and dark tables: `interactive.disabled`,
  `text.disabled`, `border.subtle`, `border.disabled`.
- **Red/Green/Yellow/Info Blue primitive ramps** had no section at all (only selected
  stops inside Status); added all four as full 10-stop sections matching the
  Blue/Cyan/Navy/Neutral pattern.
- **Cyan-850** (`#0C7B99`) added as a 10th stop between 900 and 800 — this is an
  intentional addition (lightest cyan that still clears AA at 4.87:1 for white text),
  not a gap. The Figma **variable** already existed; only the documentation frame was
  behind.
- **`border.subtle` reordered** in both tables to match token declaration order
  (`subtle, default, strong, focus, disabled` — it had been appended last).
- **Two classes of layout defect, one pre-existing and widespread, one from this
  session's own edits:**
  - Row heights were fixed (56/60px) against wrapped usage-column text generated from
    token `$description`s, which run longer than the original hand-written copy —
    caused overlap in 6 pre-existing dark-mode rows plus every row this session added.
    Fixed by measuring text and growing rows to fit, across all 11 tables.
  - **22 alias badges across nearly every table (light and dark)** had a background pill
    narrower than its own text — e.g. `yellow-100` rendered as `yellow-10` with the final
    character unreadable against white. Pre-existing, not something this session
    introduced; found while chasing what looked like a single isolated case. Fixed
    generically: every badge resized to fit its text, alias columns widened where
    needed, usage columns shifted/rewrapped only where that was actually forced.
  - Verified with a structural sweep (clipping, vertical row overlap, horizontal
    alias/usage overflow, badge underfit) across the whole frame after every pass:
    zero problems on the final pass.

### Figma variables vs. the token JSON (open item 2, now closed)

Diffed all 78 primitive and 30 semantic (`Single Record` collection) variables against
`foundations/tokens/`. Found and fixed, with sign-off:

| Variable | Was | Now |
|---|---|---|
| `Status/Critical` (dark) | Red/600 | **Red/700** — matches light mode and the JSON; this is the AA contrast fix from the July reconciliation, which had reached the JSON and light mode but not the dark Figma variable |
| `Status/Success` (dark) | Green/600 | **Green/700** — same gap, same fix |
| `Interactive/Link` (light) | standalone duplicate `Info Blue` primitive | **`Info Blue/700`** — same resolved colour, but now points at the canonical stepped primitive instead of the duplicate the JSON already removed (`info-blue.default`) |
| `Focus Yellow` primitive | existed, unreferenced | **Deleted** — DDR-006 deprecated it and deferred removal until nothing referenced it; confirmed no variable-level references and no fill/stroke bindings on the Colours page. **Not exhaustively swept across all 51 pages in the file** — if anything elsewhere still shows a broken reference, this is why; recoverable via Figma version history. |
| standalone duplicate `Info Blue` primitive | existed, unreferenced after the repoint above | **Deleted**, same basis |

Everything else matched: all 10-step ramps, Navy's 5 steps, and 26 of 29 semantic
tokens across both modes.

### Two Figma plugins exist under `figma/plugins/` — do not use them

`colour-guide` and `colour-palette` predate this session's direct-write method and
generate design content programmatically rather than through `use_figma`. An earlier
attempt this session to keep `colour-guide`'s inlined data in sync with the token JSON
was **reverted at the user's explicit instruction** — the standing method is direct
authoring in Figma, not plugins. The `colour-guide` plugin's inlined colour data is
still stale (a `focus` `#FFEB3B` swatch, `border.focus` still aliasing the removed
`focus-yellow`, pre-reconciliation status colours) — do not run it without reconciling
first, or better, do not use it at all.

---

## Checkpoint - 2026-07-27

Branch `claude/single-record-ds-guidelines-v003fa`. Website chrome rebuilt to the
approved Figma page template, and the colour tokens reconciled end to end.

### Content standard (applies to ALL future DS content, not just Typography)

The design lead confirmed these as the standing rules for every page we write:

1. Class names in code samples are real `sr-*` names, following the established
   pattern (`sr-type-heading-l`, `sr-button--primary`). Never invent a class that
   does not exist in `packages/web/src` or the built token CSS.
2. Use the NHS.UK page's section order as the structural template, but rewrite all
   prose in Single Record's own voice. Do not carry over NHS-specific copy.
3. The published site is documentation plus copyable code, nothing about how the
   system is built or governed. No decision-record citations, no source file paths,
   no internal standards documents, no contribution or backlog language.
4. Any feedback affordance points at the Microsoft Forms "Report an issue" link.
5. Framework tabs are HTML, React, Blazor, MAUI, in that order, using the shared
   code panel. Do not introduce a second code-display convention.
6. **No em dashes anywhere.**

Rules 1, 3 and 6 are enforced mechanically: `publicise()` in
`packages/website/build.mjs` strips internal references and em dashes from any
markdown-sourced page, so internal guideline docs keep their citations while the
public site stays clean.

### Website

- **Logo fixed.** `packages/website/static/nhs-wales-logo.svg` was an incomplete
  export: GIG CYMRU, WALES and three of the four DHCW wordmark lines were simply
  not in the geometry, and being flat navy it also vanished on a navy masthead.
  Deleted. The site now uses `figma/assets/dhcw-logo-white.png`, which is complete
  and matches the Figma.
- Masthead rebuilt to the reference: navy bar, utility row (Report an issue,
  Cymraeg), logo, nav pills, search field. Sidebar is sticky and hugs its content.
- **Header search works.** Build-time index over every page (title, headings, body)
  emitted to `assets/search-index.js`; ranked results, keyboard navigation,
  prefix-aware links. Verified in a real browser.
- Dark-mode toggle removed at the design lead's request while colour is finalised.
  The dark token sheet still builds; re-enabling is a small change in `shell()`.
- Get Started gained a sidebar (SR Design System, How to use, Using figma), so
  Figma left the primary nav but stays reachable.
- Typography and Colour pages are the two worked exemplars of the content standard.

### Colour reconciliation

The token JSON is now the **single source of truth**. The reference markdown is
generated from it by `scripts/sync-token-docs.mjs`, which runs inside
`npm run build:tokens` and has a `--check` mode wired up as `npm run check:docs`.
Add that check to CI so the docs can never silently drift again.

Decisions taken (all were offered to the design lead, who did not select; these
are the conservative options and **none change what currently renders**, so any of
them can be reversed):

| Decision | What was done | Reverse by |
|---|---|---|
| `focus-yellow` | **Removed.** DDR-006 already made `cyan.700` the focus colour in both modes and deferred removal until nothing referenced it. Only two stale doc lines still did. | Re-add the primitive to `primitives/color.json` |
| `color.yellow.100` | JSON value `#FDF3D7` wins; `global.md` had a stale `#FDF6DC`. Both pass contrast, so this was a sync question only. | Change the value in the JSON |
| Navy ramp | **Left at 5 steps** and documented why. It is a narrow utility family, and adding unused steps would breach "everything must have a reason". | Add steps to the navy block |
| `info-blue.default` | **Removed.** It duplicated `info-blue.700` exactly and built to an odd `--color-info-blue-default`. | Re-add the alias |

Drift that was corrected:

- 24 primitives existed in the JSON but were undocumented: the full grey UI ramp,
  the full green and yellow ramps, and `cyan.850`.
- `status.critical` and `status.success` were documented as the 600 steps but ship
  as the 700 steps. **The 700s are correct**: 6.7:1 and 7.14:1 on white, against
  roughly 5:1 for the 600s.
- `border.md` still resolved the focus ring to the removed yellow primitive.

### Open, and what to pick up next

1. ~~**Figma colour guideline frame is NOT yet updated.**~~ **Done** - the Colour Tokens
   frame `125:5188` was reconciled directly in Figma. See the addendum below. The
   `Guidelines/Colours` panel (`3468:9073`) is a separate artifact and was not touched.
2. **Confirm the Figma variables match the cleaned tokens**, in particular that
   `yellow.100` is `#FDF3D7` in Figma and that no focus-yellow variable remains.
   Still outstanding. `get_variable_defs` needs a live selection, but the variable
   collections can be read programmatically via `use_figma`, so this no longer needs
   the design lead to be at the keyboard.
3. Remaining Styles pages to bring up to the content standard: Spacing & Elevation
   (still renders sanitised markdown rather than authored content) and Grids (still
   a "planned" status page). **Icons is now authored** (see the 2026-07-27 addendum).
4. DL-008 in the backlog: the CTA placement audit across forms and modals. The
   Button spec and the confirmation-dialog pattern were updated this session; the
   wider sweep is outstanding.
5. There is still no `sr-list` / `sr-link` / section-break utility CSS. The
   Typography page documents what the system actually does today rather than
   inventing class names. If those utilities are wanted, they need authoring in
   `packages/web/src` and a naming decision first.

### Addendum - Icons page (branch `claude/design-system-record-continuation-2ouctr`)

- **Icons page authored** (`styles/icons.html`), replacing the planned placeholder and
  following the content standard above. Every icon is rendered at build time from the
  built icon set, so the gallery cannot drift from what products consume. Name filter,
  click-to-copy tiles, live size and colour specimens.
- **Icon documentation was 13 icons behind the built set.** `foundations/iconography/
  catalogue.md` and `fetch-icons.js` both listed 106 aliases; the SVG source, which is
  the source of truth, holds 119. The extras arrived with the Figma icon sync and the
  language-toggle work and were never written back. Both are now reconciled. The stale
  `status/error` alias is recorded as `status/error-circle`; its circle-x glyph moved to
  `nav/clear`.
- **Warning icon colour is a documented accessibility exception.** Every other icon role
  clears 3:1 on a light surface. The warning role resolves to Yellow/500, a fill colour,
  and reaches 1.6:1 on white. The token is left unchanged because colour changes need
  sign-off; the page states the limit and requires a text label alongside the icon.
  **This needs a decision from the design lead** - either a darker warning role token or
  a formal DDR recording the exception.
- **Sidebar** nav column now stretches to the full height of the layout row, with the menu
  inside it doing the sticking, so the background runs the length of the page.

### Figma file key - record it, do not lose it again

**File key: `x5fwyefxxgD03csz8ld7SZ`** (SINGLE-RECORD-DESIGN-SYSTEM, NHS Wales
enterprise, Full seat). Also in the Figma File Reference table below.

Every Figma MCP tool takes a required `fileKey`, including `use_figma`, which is the
direct-write tool. It was never recorded in this repo, only bare node ids, so a session
that starts without it in the conversation cannot reach Figma at all. If a session reports
Figma as unreachable, check the MCP connection first: the symptom also appears when
continuing a session from a machine whose desktop Claude is not signed in to the Figma
account.

**Method: author directly in Figma via `use_figma`.** Do not build or run Figma plugins to
generate design content. The two plugins under `figma/plugins/` predate this and their
inlined colour data is stale, notably a `focus` `#FFEB3B` swatch and a `border.focus` that
still aliases the removed `focus-yellow`. Do not run them without reconciling them first.

### Colour Tokens frame `125:5188` reconciled in Figma

Done directly in Figma. The frame was in better shape than open item 1 implied: the status
700s, `yellow.100` `#FDF3D7`, the `cyan-700` focus ring, the full grey ramp and the whole
dark-mode table were already correct.

| Change | Detail |
|---|---|
| Corrected `surface.background` | Read `#F0F4F5` / `grey-100`; the token moved to `blue-50` `#F4F5F8` on 2026-06-04 and the frame never caught up. Swatch fill, hex label, alias label and layer names all updated. |
| 4 semantic rows added, light and dark | `interactive.disabled`, `text.disabled`, `border.subtle`, `border.disabled`. All four ship in the tokens and are bound across components but were undocumented. Cloned from existing rows so styling carries over. |
| 4 primitive ramps added | Red, Green, Yellow, Info Blue, full 10 stops each, cloned from the Neutral ramp section. Order is now Blue, Cyan, Navy, Red, Green, Yellow, Info Blue, Status, Neutral. |

**Gotchas for anyone editing this frame:**

- The `Table Body` frames have `layoutMode: NONE`. Rows are **absolutely positioned**, so a
  cloned row lands exactly on top of its template and must have its `y` set explicitly.
  Child index does not affect visual order; `y` does.
- `Section` and `Frame 1` (`1235:1719`) are vertical auto-layout and hug, so they grow on
  their own. `Main Content` (`125:5234`) and the page frame (`125:5188`) are **fixed** and
  must be grown by hand, which is why the frame is now 9397px tall.
- The first row of each table is 62px against 61px for the rest, so reordering rows moves
  that 1px divider. New rows were appended rather than inserted for this reason, which is
  why `border.subtle` sits after `border.focus` instead of in token order.
- Ramp cells carry a role label on the swatch. Stops with no assigned role have the label
  frame set to `visible = false` rather than deleted.

Verified structurally across the whole frame: no clipped frames, no overlapping siblings.

**Not done, deliberately:** `cyan.850` (`#0C7B99`) is still missing from the Cyan ramp,
which shows 9 of its 10 stops. It is referenced, not unused: dark-mode
`surface.small-cards` resolves to it. The design lead did not select it this session.

**Pre-existing defect, not introduced here:** in the dark-mode Interactive table, the usage
text on the `primary` and `primary-hover` rows is taller than the 60px rows and overlaps
into the row below. Worth a pass when someone is next in that table.

### Useful commands

```
npm run build:tokens    build tokens and re-sync the colour docs
npm run check:docs      fail if the colour docs have drifted from the JSON
npm run build:site      tokens + website
npm run build:pages     tokens + website + storybook, assembled into site-dist/
```

---

## Checkpoint — 2026-07-09

Branch `claude/single-record-ds-guidelines-v003fa`. Guidelines programme kicked off.

- **Reusable guidelines format defined** — `docs/templates/guidelines-template.md`.
  One `*.guidelines.md` per DS topic (Foundation/Component/Pattern) is the **single
  source** for both the Figma "Guidelines / Usage notes" panel (format seeded from
  node `3446:8762`) and the topic's DS-website page. Shape mirrors NHS England / GDS
  (When to use · When not to use · How it works · Do & don't · Accessibility ·
  Content · Frameworks · Clinical/DHCW notes). Framework coverage now spells out
  **Web (HTML/CSS) + React** alongside Blazor/MAUI (new SR app is likely React).
- **Typography guideline authored** (first exemplar) — `foundations/tokens/
  typography.guidelines.md`. Grounded in DDR-005 tokens; NHS/GDS structure; folds in
  carried-forward clinical requirements (zoomable relative sizing, Body M 16px min,
  sentence case) with source anchors. `typography.md` stays the token reference.
- **Design-language shift: primary-content minimum is now Body S (14px), not 16px.**
  Directed by the design lead for this table/data-heavy clinical system. Stays WCAG 2.2
  AA (no min font-size SC; resize/reflow/contrast all met). Body M (16px) preferred for
  long-form/clinical notes. Applied to `typography.guidelines.md` and the token
  reference `typography.md` (accessibility notes + Body M/S rows). **Consider a DDR** to
  formalise the divergence. Also: guideline copy switched to **bulleted** critical
  points and **em dashes removed**.
- **Guidelines panel built IN FIGMA** on the Typography page (`12:3378`). Cloned the
  former "Guidelines/Usage notes" panel format (`3446:8762`) → new
  **`Guidelines/Typography` (`3460:20`)** at x=0, y=850 (below the original, which is
  left intact as the template). Repopulated with 8 sections (When to use · Type scale ·
  Typeface & weight · Minimum size · Responsive · Hierarchy · Accessibility · Content).
  All fills variable-bound (navy header `203:92`, title Interactive/Primary `203:90`,
  body Text/Default `92:1488`, divider Grey/200 `203:103`) so dark-mode/token switches
  flow through. **Pattern to reuse for every other guidelines page.**
- **DHCW UI Standards Guide v1.3 extracted** to `docs/reference/dhcw-ui-standards-v1.3.md`
  (faithful, page-anchored `[p.N]`). Legacy WCP/eForms content standards — clinical/
  content/interaction rules are authoritative *input*; hex colours / rem sizes / the
  Appendix CSS are **superseded by tokens**. **UI-standards review project opened** at
  `docs/ui-standards-review/` (README + `standards-inventory.md` triage worksheet, 57
  standards catalogued with disposition codes).
- **Grey primitive expanded to a full 50–900 ramp — SIGNED OFF & APPLIED.** Additive
  (900/600/200/100 unchanged, no rebinding); added 800/700/500/400/300/50 anchored to
  the NHS neutral greys, incl. **Grey/500 `#768692`** for placeholder/muted use.
  Applied to `foundations/tokens/primitives/color.json`, rebuilt token outputs, updated
  the palette-frame plugin, and created the six new variables in the **Figma Primitives
  collection** (`VariableCollectionId:203:2`, single Default mode, `ALL_SCOPES` to match
  siblings). Placeholder **semantic** token deferred (user will set later) — for
  accessible placeholder *text* use Grey/600 (4.5:1); Grey/500 is for muted fills/
  borders/disabled (3.75:1, non-text).

---

## Checkpoint — 2026-07-09 (later)

- **Placeholder decision finalised.** No separate placeholder semantic token.
  Placeholder text defers to **`Text/Secondary` (Grey/600, 4.5:1+ AA)**; distinguish an
  entered value (`Text/Default` Grey/900) from a placeholder by lightness. `Grey/500`
  (#768692) is disabled/muted/non-text only. **Deleted the `Text/Placeholder` Figma
  variable** (`3417:22607`) — verified unused on Input/Select pages first. To be written
  up fully in the Input and Select guidelines.
- **Colour guideline authored** — `foundations/tokens/colour/colour.guidelines.md`
  (single source) and the **`Guidelines/Colours` Figma panel (`3468:9073`)** repopulated
  (8 bulleted sections incl. the placeholder decision). Same clone-and-repopulate pattern.
- **Typography Figma frame (`89:3074`) synced to the 14px direction** — Body M usage →
  "Long-form reading, prose, clinical notes"; Body S usage → "Primary content in tables
  and data-dense views; supporting text; form values".
- **Colour-tokens frame (`125:5188`) — grey grid NOT yet extended.** Its primitives grey
  group is a hand-built absolute-positioned row of the 4 in-use greys (raw fills, not
  variables). Extending to the full 10-stop ramp is a two-row grid rebuild; deferred (not
  in the Figma→website pipeline path). Token JSON + Figma variables already carry the full
  ramp.
- **DS website Phase A shipped — Figma→website pipeline proven.** New `packages/website`
  (`@dhcw/sr-website`, **zero runtime deps** — self-contained md renderer in `build.mjs`).
  Generates Overview + Typography + Colour pages from the **built token artifact**
  (`packages/tokens/build`) and the single-source guideline docs. Colour page renders the
  full grey ramp (all 10 stops incl. the new ones) + semantic swatches straight from
  `tokens-flat.json`; Typography page renders the live `.sr-type-*` scale. Site chrome is
  token-bound (no hardcoded palette), dark-mode toggle wired. Root scripts: `build:site`;
  workspace added. CI: `.github/workflows/deploy-website.yml` — build+artifact on every
  push/PR (runs everywhere), Pages deploy is manual + org-guarded so it won't clobber the
  Storybook preview at root (DDR-014). Verified end to end via headless Chromium.
- **DDR-015** (primary-content min = Body S 14px) and **DDR-016** (website IA + single
  Pages publisher) written and Accepted.
- **Publishing consolidated (DDR-016).** One Pages site: **website at `/`, Storybook at
  `/storybook`**. `npm run build:pages` builds tokens → website → Storybook and assembles
  `site-dist/` via `scripts/assemble-pages.mjs`. Storybook `.storybook/main.js` now sets
  Vite `base:'./'` for subpath serving; website has a **Catalogue** nav link → `/storybook`.
  Replaced `deploy-storybook.yml` + `deploy-website.yml` with **`deploy-pages.yml`** (build
  everywhere + artifact; deploy org-guarded, never on PRs; 30-min preview cron). Verified
  end to end over HTTP — Storybook renders correctly at the subpath.
- **Colour-tokens Figma grey grid rebuilt** (`125:5188`, Neutral section `125:5524`). The
  primitives grey row is now the full 10-stop ramp in a wrapping auto-layout (2 rows), each
  cell with role label + stop + hex, legible on-swatch text (white on 900–500, dark on
  400–50). Section set to hug; the two fixed ancestor frames grown +142px so nothing clips.
- **Website grown toward Concept B.** `packages/website/build.mjs` now emits: Overview, 3
  **foundations** (Typography, Colour, **Spacing** — new `spacing.guidelines.md` + live
  `--space-*` scale & radius), a **Button component page** with **variant + size + framework
  switchers** (Web/React/Blazor/MAUI) driving a live `button.css` preview and copyable code,
  and a **token translator** (Tools) — client-side, no external calls: pastes CSS, matches
  `#hex` by CIELAB ΔE and `px` against the 4px grid into Exact / Close / No-match buckets
  (verified: `#325083`→blue-800 ΔE0, `#ff4400`→no-match ΔE21.7). Site CSS moved to
  `packages/website/site.css`. All token-bound, dark-mode toggle. Verified via headless Chromium.
- **Still open:** gated release publish (build from release tag, DDR-014); more components;
  Welsh-language toggle; translator file-upload + CSV/JSON export; DDR for Website IA is DDR-016.
- **Tables guideline — seed content (to formalise).** Two content rules captured for a future
  Tables guideline (component `components/table/`, Figma Tables page):
  - ~~**Dates: keep the legacy DHCW format `dd-Mmm-yyyy`**~~ **SUPERSEDED 2026-07-28.**
    The design lead set the system-wide rule as **`10 Mar 2026` in tables and other
    space-constrained UI, and `10 March 2026` in prose** and anywhere without a width
    constraint. This reinstates roughly the `10 Jan 2020` shape that was dropped here
    earlier, so the reversal is deliberate — do not revert to hyphens. The clinical-safety
    intent of UI Standards [p.24](../docs/reference/dhcw-ui-standards-v1.3.md#page-24) is
    unchanged: a **named month**, never an all-numeric date. See DL-022.
  - **Table headings: allow `No.` as the abbreviation for "Number"** where column width is
    tight. This is a deliberate **exception** to the general "avoid abbreviations / no full
    stops" rule (UI Standards [p.10](../docs/reference/dhcw-ui-standards-v1.3.md#page-10)),
    justified by table space constraints and limited to headings.
  Flagged, not yet built — user will return to the Tables guideline.

---

## Checkpoint — 2026-07-07

Way-of-working formalised this session (branch `claude/design-system-workflow-j4xir6`):

- **DDR-014 — Design-to-Publish Workflow.** Records the full pipeline: two export
  lanes (non-code → `main` via auto-checked PR; code → `feature/{component}` →
  PR → `main`); **read-only fast-forward mirror**, single writer on org `main`;
  **design owns the entire DS repo** (incl. `/products`), **devs own their own
  product repos** and consume + file GitHub issues; **preview** (Storybook + VS
  gallery, from `main`, cron + manual) vs **published** (DS website, from the
  release tag, gated); releases performed in the **org** repo (Gate 2). Evolution
  path noted: mirror-to-branch + CODEOWNERS when a second writer appears.
- **Preview CI wired.** `deploy-storybook.yml` gains `schedule` (every 30 min,
  tunable) + `workflow_dispatch`, and both jobs are guarded to the org repo
  (`if: github.repository == …`) so the personal repo never red-Xes on a
  scheduled run. Storybook stays at Pages root until the website ships, then
  moves to `/catalogue/` (website takes root).
- **Workflow diagram** added to the FigJam DESIGN-SYSTEM-BOARD for sharing.

### Open follow-ups from this session
- **DS website build** (Concept B) — not started. Needs its own DDRs (Website IA &
  Translator Placement; Token Translator Architecture) + the `release`-triggered
  publish workflow (deferred until the site build exists — no placeholder CI).
- ✅ **Website build brief** committed at `docs/website-build-brief.md` with the
  stale hexes corrected (`interactive.primary #325083`, `border.focus #12a3c9`,
  `text.secondary #4c6272`), Button `Warning`→`Destructive`, hosting decided per
  DDR-014, and a *Prototype & corrections* table. The concept HTML is **not**
  committed (hardcoded hex; corrections captured in the brief instead).
- ✅ **Adoption guide** landed at `docs/engineering/adopting-components.md`
  (linked from `for-engineers.md`). Feedback channel decided: **GitHub issues on
  the org repo** (matches DDR-014). Token examples corrected to the real build API
  (`--sr-color-*`, `--space-*`, `text-inverse`; MAUI `SrColor*` / `Space*`).
- ✅ **Blazor Button is now a buildable Razor Class Library.** Added
  `packages/blazor/DHCW.SingleRecord.Components.csproj` (net8.0, RCL),
  `_Imports.razor`, a shared `src/Gallery.razor` (Button variant matrix), and
  `wwwroot/css/` (copied `tokens.css`/`tokens-dark.css`/`button.css`, served at
  `_content/DHCW.SingleRecord.Components/css/…`). ⚠️ **No .NET SDK in the web
  session** — the library is authored but **not compile-verified**; if VS shows a
  build error, report it for a fix.
- ✅ **VS Blazor+MAUI preview guide** at `docs/engineering/visual-studio-preview.md`
  — answers "clone vs new project" (clone the repo), then create a Blazor Web host
  + a MAUI Blazor Hybrid host via VS templates, reference the RCL, render
  `<Gallery />`, F5. MAUI preview = the Blazor component rendered natively via
  Blazor Hybrid (no separate native-XAML Button by design, DDR-011).
- Still open: `packages/web` `main` points at a **missing `src/index.css`** (no
  aggregated CSS bundle); host apps + `preview/*.sln` are created by the user in VS.
- **Figma guidelines ↔ website guidelines** sync — to design.

---

## Checkpoint — 2026-07-03

Landed this session (branch `claude/table-icon-colors-9j96s1`, merged to main):

- **Table** (`packages/web/src/table/`, Figma 1363:22598): Info Blue/50 header, Body S cells, Border/Subtle dividers. `layout` toggle — `plain` / `kebab-left` (nav/menu2) / `icons-left` / `row-headers`. Row action / menu icons render Interactive/Primary (blue), delete red. Spec `/components/table/spec.md`.
- **Tag** (`packages/web/src/tags/` + `packages/react/src/tags/`, Figma 399:7984): Blue/Green/Red/Yellow/Grey/Outline × Default/Small, with a **closable** filter-tag variant (`.sr-tag--closable` + `.sr-tag__close`, `nav/close`). Spec `/components/tags/spec.md`.
- **Select** (`packages/web/src/select/` + React, Figma 1517:14471): custom listbox — button trigger (`aria-haspopup`), `role="listbox"`/`option`, full keyboard, 3px Cyan/700 focus ring, error/disabled, nested-menu chevron. Spec `/components/select/spec.md`.
- **Autocomplete** (`packages/web/src/autocomplete/` + React): searchable select **composed** from Input search field + Select listbox (no new tokens). Combobox ARIA, live filter, match-bolding, clear button. **A dedicated Figma component is still TBD** — this reference is the interim contract. Spec `/components/autocomplete/spec.md`.
- **Segmented control** (`packages/web/src/segmented-control/`) restyled to the Figma segment building block (2752:40): 8px-radius track, hover = Info Blue/50 wash + brand-blue text, disabled-selected = muted outline, Cyan/700 focus ring. Distinct from the Toggle Switch. React consumes the same shared CSS.
- **Status contrast fix (AA).** `Status/Critical` Red/600 → **Red/700 (#B32014)**, `Status/Success` Green/600 → **Green/700 (#006630)** in both light and dark semantic tokens. `Interactive/Destructive` unchanged (Red/600 — separate role). Token outputs rebuilt.
- **Icons:** `nav/dashboard` now used for the Dashboard nav item (was `data/table`), in web + React storybooks. New **`action/hold`** icon added. ⚠️ The Figma asset host is blocked by egress policy, so `action/hold` uses the Lucide `pause` glyph (two bars) as a faithful stand-in — **confirm it matches the Figma artwork.**

### Fixes (follow-up, after PR #49)
- **Tag refactored into two variants** matching the new Figma split: `status` (filled — Blue/Green/Red/Yellow/Grey/Outline, no close, `399:7984`) and `filter` (outline only + close — Blue/Green/Red/Yellow/**Black**, `3229:71674`). Class contract: `.sr-tag--status|--filter` + type + size. Web + React stories rebuilt (old Closable/Matrix previews removed).
- **Select hover** now distinct from active/selected: hover = Info Blue/50 wash (secondary text); keyboard-active + selected = Interactive/Primary fill (white). Matches option-items `1517:14856`.
- **React icon fixes:** Select error icon (was 24px black → 16px red), nested-option chevron on active blue (was black → white), trigger chevron, and Autocomplete search/clear icons — all now pass `size` + `color="inherit"` to `<Icon>` so the wrapper's size/colour win.

### Open follow-ups for next session
- Confirm the `action/hold` glyph vs Figma (egress-blocked).
- Autocomplete needs a dedicated Figma design to ratify the interim reference.
- **Table toolbar/filter + pagination pattern** — the natural home for the filter tags + segmented control + autocomplete. Not started (wants a Figma design first).

---

## Checkpoint — 2026-07-01

Code session — coded reference components shipped to Storybook (web `@dhcw/sr-web`
+ React `@dhcw/sr-react`), no Figma writes. All verified with axe (0
serious/critical) and screenshots against Figma.

- **Repo build fix.** Root `.gitignore` blanket-ignored `package.json`, so
  `packages/icons/package.json` had never been committed — CI/fresh clones
  couldn't resolve `@dhcw/sr-icons` and `build-storybook` failed. Removed the
  blanket rules and committed the manifest. (Closes the "Narrow root .gitignore"
  open item.)
- **Components shipped (web + React, in Storybook):** Header (Desktop 1,
  **Desktop 2** = org selector + Cymraeg, Mobile 1/2), Footer (desktop
  save/version bar), Breadcrumbs, **Bottom navigation** (mobile tab bar,
  665:16526), Navigation (expandable submenus with real children; icon-only
  collapsed rail now has `aria-label` per item — fixed 13 axe button-name
  violations; logo hidden when collapsed), **Input** (text/password/phone/
  textarea + calendar→DatePicker, time→TimeSelect), **Toggle switch**,
  **Segmented control**, **Date input** (3-field GDS/NHS), **Date picker**
  (custom calendar popover, no dep, full keyboard), **Time select**,
  **Status indicator** (filled success/error/warning).
- **Icon set synced with Figma** → 118 icons. Added globe `location/language`
  (2962:53479) + 12 outline icons (action/check·edit2·eye·eye-off·scan,
  data/grid-2x2·grid-3x3, nav/clear·dashboard·menu2, status/alert·error-circle),
  each matched to its Lucide source by sight. `status/error` (circle-x) relocated
  to `nav/clear` to match Figma. `warnings/determinate` **deferred** (purpose
  unknown); the other warnings/* ship as the StatusIndicator component.
- **DDR-012** — date/time entry: 3-field DateInput is the default for *known*
  dates (not just DOB); calendar picker only for *choosing* (scheduling); time
  is a text field or select, never a wheel. WCAG 2.2 AA applies to new internal
  tools; the 3-field pattern is the GDS/NHS design standard.
- **DDR-013** — the filled warnings/* group ships as `StatusIndicator`, colour
  driven by status tokens, geometry **derived from Lucide (ISC), not traced** —
  no licensing exposure.
- **Logo is a neutral placeholder** (`packages/web/src/assets/logo.js`, symbol +
  wordmark). The real NHS/GIG lockups are trademarked raster assets and Figma
  egress is blocked from the coding env — swap the placeholder for the official
  exported SVG/PNGs (or enable figma.com egress) when available. Header/Nav take
  the logo as a prop, so it's a one-line change per consumer.
- **Next:** Tables (queued, not started).

---

## Checkpoint — 2026-06-26

- **Desktop/mobile form-factor model decided (DDR-011).** Two orthogonal axes: **platform** = `packages/*` (incl. MAUI); **form factor** = responsive tokens/variants *inside* each platform — **no separate desktop/mobile trees**. Per-component class: **Responsive** (most; tokens only), **Adaptive** (a `Breakpoint=Desktop/Mobile` variant), **Distinct** (separate components, e.g. header/footer/nav). Web adapts responsively in one codebase; MAUI uses `OnIdiom`.
- **Typography token build fixed.** Composites were emitting `--sr-typography-*: [object Object];`. `@dhcw/sr-tokens` now generates `build/css/typography.css` — mobile-first `.sr-type-*` utility classes, desktop override at ≥1024px — and filters the composites out of the CSS/SCSS/XAML var dumps. No `[object Object]` left in the build.
- **Storybook previews all breakpoints.** `.storybook/preview.js` adds SR viewports (Mobile/Tablet/Desktop/Large/X-Large) from `breakpoints.json` and imports `typography.css`; new **Foundations → Typography** story shows the responsive scale. Build verified.
- **Dark mode is the third token-driven axis (DDR-011) and now previews for real.** Structure was already complete (`color.dark.json` → `tokens-dark.css`/scss/XAML, `[data-theme="dark"]`, Figma Dark mode). Preview was faked (a dark *background* swatch that never activated dark tokens) — replaced with a **Theme** toolbar toggle that imports `tokens-dark.css`, sets `data-theme`, and paints the canvas from tokens. axe-core now runs in both themes; theme × form factor are both togglable.
- **Spec template updated:** new **Responsive behaviour** section (form-factor class + per-breakpoint table); fixed the stale "amber focus ring" line to `Border/Focus` Cyan/700 (DDR-006).

---

## Checkpoint — 2026-06-25

- **Storybook toolchain security upgrade (DDR-010).** Dependabot raised 8 alerts (1 high, 7 moderate) — all dev-only (Vite/esbuild/uuid via Storybook), none in published packages or the deployed static site. Cleared by upgrading `packages/storybook` to **Storybook 9.1.x on Vite 7.x** (`storybook`, `@storybook/html-vite`, `@storybook/addon-a11y` → `^9.1.0`; `vite` → `^7`). `@storybook/addon-essentials` removed (folded into Storybook 9 core); `.storybook/main.js` and `preview.js` migrated (v9 `backgrounds.options` + `initialGlobals`). Verified: `npm audit` = **0 vulnerabilities**, `npm run build-storybook` builds on SB 9.1.20 / Vite 7.3.6. Lockfile pins vite 7.x + esbuild ≥ 0.25 everywhere (incl. the `@vitest/mocker` copy, deduped) — deterministic via `npm ci`, no `overrides` needed.
- **`.github/dependabot.yml` added.** Weekly npm + github-actions version-update PRs, grouped (Storybook/Vite toolchain group + batched dev minor/patch) to keep the feed signal-rich.

---

## Checkpoint — 2026-06-24

This session's accepted changes (code + docs; no Figma changes):

- **Storybook live on GitHub Pages.** Pages enabled on the DHCW org repo (Source = GitHub Actions); Storybook publishes to `https://dhcw-digital-health-and-care-wales.github.io/single-record-design-system/`. Deploy workflow (`.github/workflows/deploy-storybook.yml`) cleaned up: removed the temporary feature-branch trigger (now `main` + manual `workflow_dispatch` only); bumped `actions/checkout`/`actions/setup-node` to v5 and Node to 22 to clear Node 20 deprecation warnings. **Gotcha for next session:** mirror pushes via deploy key do NOT auto-trigger workflows on the org repo — use "Run workflow" manually after each merge to main. Personal repo has no Pages (free plan) — disable the workflow there to avoid red-X noise.
- **React Button shipped** (`packages/react/src/button/Button.jsx`): `forwardRef` wrapper around the shared `@dhcw/sr-web` `button.css`, full prop API (type/size/disabled/leadingIcon/trailingIcon). Story renders in the HTML Storybook via `createRoot` → appears as **React/Button** alongside **Components/Button**. `react`/`react-dom` added as Storybook devDeps; React glob enabled in `.storybook/main.js`. `@dhcw/sr-react` added to root workspaces.
- **Blazor Button shipped** (`packages/blazor/src/Button/SrButton.razor` + `ButtonType.cs`/`ButtonSize.cs`): Razor component, icon `RenderFragment` slots, `EventCallback<MouseEventArgs>`, consumes the same `sr-button` CSS. **Cannot render in Storybook** (needs .NET runtime) — live preview will come from the planned Blazor WASM gallery (see Open Work Items).
- **Token drift fixed.** `foundations/tokens/border.json` had `color.border.focus` still aliasing the deprecated `focus-yellow`; corrected to `{color.cyan.700}` per DDR-006. Rebuilt all token outputs; updated `border.md`. Verified all other Button-relevant tokens match the Figma variables (`1346:500`).
- **Tokens `build/` now tracked.** Removed `build/` from `packages/tokens/.gitignore` so the generated CSS/SCSS/XAML/JSON are visible in editors and version-controlled (source of truth remains `/foundations/tokens/`; re-run `npm run build:tokens` and commit after token changes). Fixed a doubled-prefix bug in the tokens README examples (`--sr-color-*`, not `--sr-sr-color-*`).

---

## Checkpoint — 2026-06-23

This session's accepted changes (in Figma, tokens, docs):

- **Notification banner** built (`2561:19825`). GDS-aligned name. 5 severity types (Information, Success, Warning, Error, Critical) + structural variants (Global/system, Inline, composed title+body+actions, Minimal). All bound to `Status/*` and `Status/* Surface`, icons from `Icon/status/*` and `Icon/warnings/*`. Critical tier is NHS-specific (above Error) for patient-safety alerts.
- **Yellow primitive scale expanded** from 2 stops (500, 100) to a full 50–900 scale, matching Red/Green. Added darker variants (`Yellow/700` `#8A5A00` for warning banner/pill text, plus 600/800/900). `Yellow/100` corrected to `#FDF3D7`, `Yellow/50` `#FFFAEB`. Applied in both `foundations/tokens/primitives/color.json` and the Figma Primitives collection.
- **Modal dialog** built (`2561:22206`). See **DDR-008**: one base `Modal dialog` component, with **Confirmation** and **Result** as composed patterns. Confirmation: Standard, Destructive, Warning, Acknowledgement, High-stakes (checkbox gate), Processing. Result: Success (simple / next-step / summary), Error. Includes usage/dev-handoff panels (when-to-use vs toast/inline banner, anatomy, accessibility, do-not, tokens). Uses `Elevation/Overlay`, `Button`, `Icon`, `Checkbox/Boxes`.
- **Packages monorepo + token build pipeline** landed earlier (DDR-007): Style Dictionary outputs CSS/SCSS/XAML/JSON from the DTCG sources. .NET 4.8 gets tokens (CSS custom properties) only — no component library; GovUk.Frontend.AspNetCore is incompatible with 4.8.
- **Storybook component catalogue** added (DDR-009). New `packages/storybook` (`@dhcw/sr-storybook`, dev-only, HTML+Vite renderer); root `package.json` adds npm workspaces. Stories live next to components in their packages. First reference component **Button** (`packages/web/src/button/`) + a **Foundations → Colour** token-showcase story ship with it, both rendering from generated `@dhcw/sr-tokens` CSS. `@storybook/addon-a11y` runs axe-core on every story. Telemetry disabled. `deploy-storybook` GitHub Action publishes the static build to GitHub Pages on push to `main` (needs one-time Settings → Pages → Source = "GitHub Actions"). Devs run `npm run storybook` (localhost:6006); everyone else uses the published URL. Build verified locally.

---

## Checkpoint — 2026-06-12

Snapshot taken as engineers were onboarded to the Figma library and this repo.

- **Required marker now on all form fields.** Checkbox (`Required#2287:0`) and Radio (`Required#2287:13`) joined Input, Select, and Search. See `/components/form-fields.md`.
- **Framework support broadened in docs.** Standard HTML/CSS (reference baseline), Blazor, React, and .NET MAUI are documented as current targets in `/docs/for-engineers.md`, with per-framework token consumption examples. Legacy **.NET Framework 4.8** added as *limited* (CSS custom properties / token values only — visual layer, no component model). Delphi noted as maintained, not extended. Tech tables in `README.md`, `DESIGN-SYSTEM.md`, and `CLAUDE.md` updated to match.
- **Concept prototypes removed.** `concept-patient-record.html` and `concept-patient-search.html` deleted from the repo root — they used hardcoded NHS colours, not design-system tokens, and were not referenced anywhere. Production patterns live in `/patterns/`.
- README status moved from "Initialising" to "Active development" with a pointer to the live component catalogue.

---

## Form fields rebound — 2026-06-04 (later in day)

Cross-cutting change applied to Input, Select, Radio, Checkbox:

- **Typography**: Label/Legend → `Label` (14/20 M), Value/Placeholder/Option text → `Body S` (14/20 R), Hint/Description/Error → `Caption` (12/16 R). 336 text nodes rebound across all sets and templates. See `/components/form-fields.md`.
- **Required boolean** added to Input and Select sets (`Required#1835:0`, `Required#1835:38`). Toggling shows an inline `*` in `Status/Critical` after the label. Pair with `aria-required` in code; the asterisk is decorative only.
- **Required boolean now on all form fields** (2026-06-12). Added to **Checkbox** (`Required#2287:0`) and **Radio** (`Required#2287:13`) — the asterisk renders after the group legend (Legend=Shown only). Each legend was wrapped in a horizontal `Label Row` to hold the inline `*`. **Search** already carried `Required#1851:50`. So Input, Select, Search, Checkbox, Radio all expose `Required` now.
- **Search variants removed from Input** (8 variants gone). The standalone `Search` component set (`1715:375`) is now canonical. For labelled/hinted search in a form, wrap a Search instance with label/hint rows.
- **Textarea variants added to Input** (4 — one per state, Label=Shown, Hint=Hidden, 120px min-height).
- See `/components/form-fields.md` for the full mapping and the Form Field wrapper as a future task.

---

## Weekly Checkpoint — 2026-06-04

This week's accepted changes (now reflected in Figma, tokens, and docs):

- **DDR-005** — typography scale cleaned to 4px grid. New desktop scale XS 16/24 · S 20/28 · M 24/32 · L 28/36 · XL 36/44. New mobile XS 16/24 · S 18/24 · M 20/28 · L 24/32 · XL 28/36. Letter-spacing aligned to Figma (`wide` 0.3, `caption` 0.2). Off-grid primitives deleted from Figma.
- **DDR-006** — focus ring changed from `Focus Yellow` (#FFEB3B) to `Cyan/700` (#12A3C9) in both modes. `focus-yellow` primitive deprecated, not yet removed.
- Dark mode `Interactive/Primary` updated to `Info Blue/600` (#0D62A3), hover to `Info Blue/800`. Supersedes the earlier Cyan/850 decision.
- New semantic tokens added: `Interactive/Disabled`, `Text/Disabled`, `Border/Disabled` (now bound across components).
- Surface/Background (light) shifted from `Grey/100` to `Blue/50` (#F4F5F8) for a slightly cooler page tone.
- Status surfaces in dark mode kept light (red.100, green.100, yellow.100, info-blue.100) — banners use light fills in both modes for contrast against the bright status colour.
- New components: **Link** component set (36 variants) — see `/components/link/spec.md`, Figma node `1633:320`.

---

## Current Design System State (as of 2026-06-04)

### Tokens in Figma
- **Primitives:** Blue, Navy, Cyan, Red, Green, Teal, White, Grey scales defined
- **Semantic (Single Record):** Interactive/Primary, Interactive/Destructive, Interactive/Disabled, Text/Default, Text/Inverse, Text/Disabled, Surface/Default, Surface/Small Cards, Border/Default, Border/Focus, Border/Disabled
- **Missing (pending sign-off):** `Border/Error` → see DL-006

### Components completed in Figma
| Component | Status | Notes |
|---|---|---|
| Button | Done | All 12 disabled variants use semantic disabled tokens. Active/pressed deferred (DL-003). |
| Input Field / Text Input | Done | Error states use `Interactive/Destructive` directly — will shift to `Border/Error` when DL-006 lands |
| Checkbox | Done | 11 variants. Checkmark is a proper vector path. All fills, strokes, text bound to variables. Error-indeterminate removed; error-checked has red border. |
| Radio | Done | Building blocks and templates variable-bound |
| Toggle Switch | Done | Focus ring is OUTSIDE stroke on Track Wrapper only (not label). 3px padding added to variant for ring clearance. |
| Select | Done | |
| Navigation / Sidebar | Done | All Nav Item instances swapped to correct component set (368:3682). 140 instances updated. |
| Breadcrumbs | Done | |
| Header / Footer | Done | |
| Tags | In progress | |
| Error/Warning Messages | In progress | |

### Icons (page 103:760)
- Library is Lucide-based, 24×24, stroke-only, all strokes bound to `VariableID:203:100` (Text/Default)
- Recently added: `Icon/action/edit2` (Lucide square-pen) — use for editing a record/document; `Icon/action/edit` (plain pen) for inline text editing
- Recently added: `Icon/status/error-circle` (circle with exclamation) — use alongside error text
- Status icons exist for: info, warning, error-circle, pending

---

## Open Work Items

### Pending sign-off before acting
| Item | What's needed |
|---|---|
| DL-006: `Border/Error` token | Create `Border/Error` → `Interactive/Destructive` → Red/600. Apply to all form error borders. Needs sign-off first. |
| DL-003: Active/pressed state | Blue/800 = default, Blue/900 = hover. Active/pressed colour TBD. Do not proceed without sign-off. |

### Ready to action (no sign-off needed)
| Item | Detail |
|---|---|
| Apply disabled tokens to remaining components | Tabs, form controls beyond Button still use primitives. Pattern: `Interactive/Disabled` (Blue/400), `Text/Disabled` (Navy/300), `Border/Disabled` (Navy/300) |
| DL-005 component audit | Desktop heading scale changed (XS=16, S=20, M=24, L=28, XL=36). Need visual check on Button, Input Field, Select, and any component using SR Typography/Desktop/Heading S–XL |
| Toggle building blocks | `_Toggle/Track` and related building blocks not yet formalised |
| ~~Destructive button type~~ **(resolved 2026-06-24)** | The red 4th button type was named `Warning` but styled red. Renamed `Warning` → `Destructive` (Figma `1346:500` + coded `.sr-button--destructive`). No amber button added — GDS/NHS have no amber button; severity nuance lives in the confirmation dialog. Modal patterns instance `Destructive` directly. See DDR-008. |
| Show/hide pattern for component parts | Decision made: boolean Component Property for optional decoration (icons, badges); variant for layout-shifting show/hide (label, hint). Hidden layers = `visible=false`, never delete. Apply consistently when building new components. |
| ~~Enable GitHub Pages for Storybook~~ **(resolved 2026-06-24)** | Pages enabled on the DHCW org repo (Source = GitHub Actions). Storybook deploys to `https://dhcw-digital-health-and-care-wales.github.io/single-record-design-system/`. Personal repo doesn't have Pages (free plan); disable the workflow there via Actions → ⋯ → Disable workflow to avoid red-X noise. Mirror pushes via deploy key don't auto-trigger workflows on the org repo — use "Run workflow" manually after each mirror. |
| ~~Narrow root `.gitignore`~~ **(resolved 2026-07-01)** | Removed the blanket `package.json`/`package-lock.json` ignore rules and committed the previously-untracked `packages/icons/package.json` (its absence was breaking CI/fresh-clone Storybook builds). Package manifests now track normally. |
| Grow Storybook coverage | Add stories alongside each new `@dhcw/sr-web` component; enable the `@dhcw/sr-react` stories glob in `.storybook/main.js` once that package has components. Storybook MCP deferred (DDR-009). |
| Blazor WASM component gallery | Scaffold a Blazor WebAssembly "gallery" app that renders `@dhcw/sr-blazor` components (starting with `SrButton`) in their full variant matrix. Deploy as a second GitHub Pages site via a `dotnet publish` workflow. **Priority: this week.** The existing Blazor product team needs a live-preview URL to evaluate adopting the design system. Pattern: static WASM output → `actions/upload-pages-artifact` → deploy. |

---

## Key Semantic Decisions (summary — full detail in DDRs)

| Decision | Rule |
|---|---|
| `Interactive/Destructive` vs `Status/Critical` | Same colour (Red/600), different roles. `Interactive/Destructive` = UI action risk (delete button, error border on forms). `Status/Critical` = clinical severity label (badge, tag). Never swap them. |
| Show/hide on components | Boolean property for optional decoration. Variant for structural layout changes. Hidden = `visible=false`, never deleted. |
| Dark mode Interactive/Primary | `Info Blue/600` (#0D62A3) — replaces the earlier Cyan/850. Hover step `Info Blue/800`. 5.1:1 with white text (AA). Do not revert. |
| Heading scale | Governed by **DDR-005** (supersedes DDR-004). Desktop XS=16/24, S=20/28, M=24/32, L=28/36, XL=36/44. Mobile XS=16/24, S=18/24, M=20/28, L=24/32, XL=28/36. All line-heights on the 4px grid; letter-spacing aligned to Figma (wide=0.3, caption=0.2). |
| Focus rings | **`Cyan/700` (DDR-006)** in both modes. OUTSIDE stroke, applied to the interactive element itself — not a wrapper frame that includes a label. The `focus-yellow` primitive is deprecated. |

---

## Figma File Reference

| Thing | Node ID | Notes |
|---|---|---|
| **File key** | `x5fwyefxxgD03csz8ld7SZ` | SINGLE-RECORD-DESIGN-SYSTEM. Required by every Figma MCP tool. NHS Wales enterprise, Full seat. |
| Icons page | 103:760 | All icon components live in "Icon Components (Lucide)" frame |
| Icon/action/edit | 189:25 | Lucide pen |
| Icon/action/edit2 | 1541:20 | Lucide square-pen (added 2026-06-04) |
| Icon/status/error-circle | 1444:20 | Circle + exclamation |
| Checkbox component | 843:14568 | 11 variants |
| Nav Item component set | 368:3682 | Use this. The old flat component 368:3681 is deprecated. |
| Sidebar Navigation | 725:8903 | 140 Nav Item instances, all pointing to 368:3682 |
| Stroke/icon colour variable | VariableID:203:100 | Text/Default — used for all icon strokes |
| Icon structure | — | Every `Icon/*` component is one VECTOR named `Icon` (2026-11-12) |
| Progress/Timeline | 1747:149 | `Action 1` / `Action 2` link slots (2026-11-12) |
| WISDM concepts section | 6491:5137 | On Adoption WISDM `5304:10523` |
| WISDM card header / row / result row | 6491:5146 / 6491:5138 / 6491:5141 | Local components for Diabetes view cards |
| Stat Card | 431:11996 | Trend icon, unit and `Change` (Worse / Better / Neutral) added 2026-11-24 |
| WISDM/Trends card heading | 7125:10995 | Trends page card title |
| WISDM/AI field note | 6818:7256 | AI suggestion states for form fields |
| WISDM A3 · Trends | 7108:10690 | Inpatient / MDT trends page |
| Border/Focus variable | VariableID:203:105 | Cyan/700 focus ring (DDR-006) |
| Link component set | 1633:320 | On the Buttons page (1318:14904), below the Button frame |
| Interactive/Destructive | VariableID:203:94 | Red/600 — error borders, destructive actions |
| Border/Disabled | VariableID:1351:22 | |
| Text/Disabled | VariableID:1351:21 | |
| Grey/800 | VariableID:3455:20 | #2C3A44 — added 2026-07-09 |
| Grey/700 | VariableID:3455:21 | #3B4E5B |
| Grey/500 | VariableID:3455:22 | #768692 — placeholder/muted |
| Grey/400 | VariableID:3455:23 | #AEB7BD |
| Grey/300 | VariableID:3455:24 | #C6CDD1 |
| Grey/50 | VariableID:3455:25 | #F7FAFA |
| Nav Type=Sectioned, State=Expanded | 665:20955 | 220px |
| Nav Type=Sectioned, State=Collapsed (rail) | 746:13066 | 108px, icon + visible label |
| Nav Type=Sectioned, State=Collapsed 2 (icon-only) | 3569:15850 | 48px |
| Nav Type=Linear, State=Expanded | 1317:24167 | 220px, flat list |
| Nav Type=Linear, State=Collapsed (rail) | 1942:7143 | 108px |
| Nav Type=Linear, State=Collapsed 2 (icon-only) | 2212:7613 | 48px |
| Case Note Tracking home-screen dashboard | 2:3875 (file `U0Ugs6bG1KLzrrWdnxqcZO`) | "Page Template" instance; DASHBOARD COMPONENT frame is `0:4` |

---

## How to Update This File

At the end of a session, update:
1. **Current Design System State** — mark anything newly completed
2. **Open Work Items** — move done items out, add new ones
3. **Key Semantic Decisions** — add any new decisions made
4. **Figma File Reference** — add new node IDs for components created

Keep entries brief. This is a handoff doc, not a changelog — the backlog and DDRs hold the full history.
