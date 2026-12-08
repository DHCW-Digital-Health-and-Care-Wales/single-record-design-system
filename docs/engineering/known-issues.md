# Engineering — Known Issues & Workarounds

Living reference of gotchas, limitations and confirmed workarounds hit while
building the code packages. Companion to `docs/figma-known-issues.md`, which
covers the Figma side; same format, same purpose.

Each entry records **what the problem is, why it happens, and the fix**. Where a
build check now makes the mistake impossible, the entry says so — that line is
the point of the document.

---

## How to use this, and how to add to it

**Read it** before starting work in a framework you have not touched recently.
The entries are things that cost someone hours and would cost the next person
the same.

**Add to it** when you hit something that (a) was not obvious from the code or
the docs, and (b) would plausibly catch someone else. Not every bug — only the
ones with a lesson.

**Prefer a gate to a paragraph.** A check that fails the build cannot be
forgotten; a paragraph can. If a finding is mechanisable, write the check and
then record it here with a **Prevented by** line. If it is not mechanisable, say
so explicitly — that is useful information in itself.

**Where this sits relative to the other logs:**

| Document | Answers | Organised by |
|---|---|---|
| `decisions/handoff.md` | "Where are we, what is open?" | Date |
| `decisions/DDR-*.md` | "Why is it like this?" | Decision |
| **This file** | **"What do we know about framework X?"** | **Topic** |

A finding recorded only in a handoff checkpoint is effectively lost: the file is
chronological and nearly two thousand lines, so nobody reads back through it
before writing MAUI. Promote findings out of the checkpoint and into here.

---

## .NET MAUI

### An explicit `Style` on a `Label` silently drops the implicit style

**Symptom:** A label with `Style="{StaticResource Something}"` loses its font
family, its themed text colour and its disabled visual state, even though the
style only set a font size.

**Why:** In MAUI an explicit `Style` **replaces** the implicit `TargetType`
style rather than layering on it. `Styles.xaml`'s implicit `Label` style carries
`FontFamily`, the `AppThemeBinding` text colour and the `VisualStateManager`
states, and all of it goes.

**Fix:** Use `StyleClass`, which composes on top of the implicit style and takes
a list:

```xml
<Label Text="April 2026" StyleClass="FieldLabel,Muted" />
```

Reserve `Style` for types where there is no implicit style worth keeping
(`Border`, `Path`, `BoxView`).

**Prevented by:** nothing — this is a silent behavioural difference, not an
error. It needs knowing.

---

### Medium font weight is unreachable

**Symptom:** Text that should be 500 weight (`sr.typography.label`,
`sr.typography.heading-xs`) renders regular.

**Why:** MAUI's `FontAttributes` offers `None`, `Bold` and `Italic`. There is no
medium.

**Fix:** Bundle `Roboto-Medium.ttf` and register it in `MauiProgram` as its own
family, then set `FontFamily` rather than `FontAttributes`. Until that happens,
do not rely on weight alone to distinguish anything — the bottom bar's current
destination is currently carried by colour only, which is a WCAG 1.4.1 risk if
it ever becomes the sole signal.

**Status:** Open.

---

### Roboto is free only on Android

**Symptom:** An iOS or Windows build silently renders everything in the system
face despite `FontFamily="Roboto"` throughout `Styles.xaml`.

**Why:** Roboto is the Android system font. Nowhere else.

**Fix:** Bundle `Roboto-Regular.ttf` and `Roboto-Bold.ttf` in
`Resources/Fonts` and register them before adding a non-Android target.

---

### The merge syntax depends on which way you consumed the design system

**Symptom:** `<sr:Colors />` fails to compile, or `Source="…"` cannot find the
dictionary — depending on which of the two install routes you took. Both syntaxes
are correct; neither is correct for both routes.

**Why:** The element form (`<sr:SrColors />`) instantiates a *type*, which needs
an `x:Class` on the dictionary and is the only form that works across an
assembly boundary. The `Source` form is a path lookup and only works within your
own project.

**Fix:** Match the syntax to the route.

**NuGet (`DHCW.SingleRecord.Maui`)** — merge by type. The packaged dictionaries
carry an `x:Class` precisely so this works:

```xml
xmlns:sr="clr-namespace:DHCW.SingleRecord.Maui;assembly=DHCW.SingleRecord.Maui"
...
<sr:SrColors />
<sr:SrIcons />
<sr:SrStyles />
```

**Copied files** — merge by `Source`, as the stock MAUI template does. The
copies in `packages/maui/` are plain dictionaries with no `x:Class`:

```xml
<ResourceDictionary Source="Resources/Styles/Colors.xaml" />
<ResourceDictionary Source="Resources/Styles/Icons.xaml" />
<ResourceDictionary Source="Resources/Styles/Styles.xaml" />
```

**Copied files: Styles goes after Colors.** It resolves `{StaticResource
SrColor…}` against it, and merging it first fails at runtime. **NuGet:** order
no longer matters, because `SrStyles` merges `SrColors` itself (next entry).

---

### A dictionary merged by type cannot see its siblings — every NuGet consumer crashed on launch

**Symptom:** the app closes the moment it opens. The device log:
`XamlParseException: Position 49:17. StaticResource not found for key
SrColorTextPrimary`, thrown from `SrStyles.InitializeComponent` inside
`App..ctor`. Build, pack, `verify-xaml.mjs` and `aapt2` were all green. First
seen on BrowserStack with the WCP prototype, 2026-11-07, the first app ever to
consume `DHCW.SingleRecord.Maui` the way its README said to.

**Why:** `<sr:SrStyles />` calls `new SrStyles()`, and its `InitializeComponent`
resolves every `{StaticResource}` there and then, against itself only. It is
not yet in the app's merged list, so a `<sr:SrColors />` above it is invisible,
whatever the order. The copied-file route (`Source=`) loads through the parent
and works, which is why the testbed never showed it.

**Fix:** `build-nuget.mjs` merges `SrColors` inside `SrStyles`, so it is
self-sufficient. Consumers change nothing.

**Prevented by:** `packages/maui/smoke` (*Launch smoke test* in the MAUI
workflow), which constructs each dictionary alone, then the WCP prototype's
`App` and pages, on plain `net10.0`. Verified by removing the fix: it fails
with the same message as the device. `build-nuget.mjs` also fails if the merge
is missing.

**The lesson:** static checks prove a key exists somewhere, not that it is
reachable when it is needed. Constructing the thing is the only check of that.

---

### `Data="{StaticResource SrIcon…}"` draws nothing

**Symptom:** icons written in XAML are missing on the device: the header menu
and bell, the quick-action circles, the search buttons, the footer icons. Icons
set from C# appear. No error at build, at run, or in the device log. Seen on
BrowserStack with the WCP prototype, 2026-11-07, after the launch crash above was
fixed. Every MAUI snippet in our README, the website and the testbed used this form.

**Why:** `Icons.xaml` stores each icon as an `x:String` of path data. A string
resource assigned to `Path.Data` (type `Geometry`) through `StaticResource` is
not passed through the geometry type converter, so `Data` stays empty. Code that
runs `PathGeometryConverter` on the string, like the bottom bar, works.

**Fix:** `packages/maui/IconExtension.cs`, shipped in the NuGet package and the npm
files: `Data="{sr:Icon NavSearch}"` (prefix optional). It reads the string from
the app's resources and converts it.

**Prevented by:** `verify-xaml.mjs` and the website snippet check reject
`Data="{StaticResource SrIcon…}"` and unknown `{sr:Icon …}` names;
`packages/maui/smoke` fails if any `Path` on a prototype page has no `Data`.
Verified by planting the old form: both fail.

---

### `StrokeThickness` does not scale with `Aspect`, so icons thicken as they shrink

**Symptom:** An icon set to `HeightRequest="16"` looks heavier, relative to its
own size, than the same icon at 24px — and heavier than the web version.

**Why:** SVG `stroke-width` lives inside the viewBox and scales with the icon;
MAUI's `StrokeThickness` is a device-independent unit applied after `Aspect`
has scaled the geometry. `StrokeThickness="1"` is therefore 1px at *any*
`HeightRequest`, which at 16px is proportionally 1.5× what it is at 24px.

**Fix:** `StrokeThickness="1"` is correct at a 24px render, which is what the
generated header and the NuGet README document. Below that, scale it with the
size — `HeightRequest / 24` — rather than leaving it at 1.

**Not verified on a device.** This follows from how MAUI Shapes are documented
to render. It has not been confirmed on a device: a cloud session can compile
MAUI (see "MAUI can be compile-checked without the Android SDK") but cannot run it. First engineer with a device:
confirm it and replace this paragraph with what you actually see.

---

### Icons are 1px, not Lucide's 2px

**Symptom:** Icons regenerated from Lucide come back visibly heavier than the
ones in the repository, or a code sample shows `stroke-width="2"`.

**Why:** DDR-023 overrides Lucide's shipped 2px stroke with 1px, globally. The
Figma library had already moved to 1px — 121 of 125 components — and nothing
recorded it, so Figma and code drifted apart silently for some time.

**Fix:** Take the stroke from the source SVGs; never hand-write it. If you are
adding an icon from Lucide, `foundations/iconography/fetch-icons.js` already
emits `stroke-width="1"` — use it rather than copying markup off lucide.dev.

**Prevented by** `npm run build -w @dhcw/sr-icons`, which regenerates
`icons.js` and `sprite.svg` from the source SVGs, and by `verify-icons.mjs`,
which fails if the MAUI geometry stops matching those sources. Neither catches a
hand-inlined icon pasted into a page — the design-system website had ten of
those, all now corrected.

**Do not apply this to `Icon/warnings/*` in Figma.** Those four are filled state
badges, not outlines, and an audit that flags them as "stray stroke weights" is
reading them wrongly — the fill carries the meaning, and their stroke weight is
incidental. They have no counterpart in the code icon set.

---

### `Path` is ambiguous with `System.IO.Path`

**Symptom:** `error CS0104: 'Path' is an ambiguous reference`.

**Why:** `System.IO` is an implicit using, and
`Microsoft.Maui.Controls.Shapes.Path` collides with it.

**Fix:** Alias at the top of the file:

```csharp
using Path = Microsoft.Maui.Controls.Shapes.Path;
```

---

### Re-declaring `PropertyChanged` on a page kills your bindings

**Symptom:** A bound property updates in code but nothing on screen reacts.
Build shows `warning CS0114: … hides inherited member`.

**Why:** `ContentPage` already implements `INotifyPropertyChanged` via
`BindableObject`. Declaring `public new event PropertyChangedEventHandler
PropertyChanged` plus your own `OnPropertyChanged` hides the inherited pair —
XAML bindings subscribe to the *base* event, so you raise one nobody is
listening to.

**Fix:** Delete the reimplementation and call the inherited
`OnPropertyChanged()`.

**Watch for:** it is only a *warning*. The app compiles, ships, and the control
just does nothing.

---

### An XML comment may not contain `--`

**Symptom:** `error MSB4025: The project file could not be loaded. An XML
comment cannot contain '--'`. The project does not parse at all, so the error
points nowhere near your actual work.

**Why:** XML forbids `--` inside a comment body, and forbids one ending in `-`.
Easy to write the moment a comment quotes a command line, because nearly every
CLI flag starts with a double hyphen.

**Fix:** Reword. Applies to `.csproj`, `.props`, `.targets` and `.xaml` alike.

**Prevented by:** `packages/maui/verify-xaml.mjs`, which checks every XML
comment in those four file types.

---

### A MAUI project with no `Platforms/Android` builds an APK that cannot start

**Symptom:** `dotnet publish` is green, the APK is signed and installable, and
BrowserStack App Live rejects it: *"Launcher activity was not found in
AndroidManifest.xml"*.

**Why:** The MAIN/LAUNCHER intent filter is generated from
`[Activity(MainLauncher = true)]` on a `MainActivity`. With no
`Platforms/Android/MainActivity.cs` there is nothing to generate it from, and
MSBuild does not consider an app with no entry point an error.

**Fix:** Add `Platforms/Android/MainActivity.cs`, `MainApplication.cs` and
`AndroidManifest.xml`. See `packages/maui/testbed/Platforms/Android/`.

**Prevented by:** the `Verify the APK can actually launch` step in
`.github/workflows/build-maui-testbed.yml`, which runs `aapt2 dump badging` on
the built APK and fails if there is no `launchable-activity`.

---

### MAUI is native XAML — not Blazor Hybrid

The mobile estate has no `BlazorWebView` anywhere. An earlier assumption to the
contrary reached 29 code tabs on the DS website and six documents before it was
caught, and the tabs showed *Blazor* markup labelled MAUI — worse than nothing,
because copying it gives you a component that does not exist in XAML.

Full correction in **DDR-021**. `packages/blazor` serves Blazor web only.

**Prevented by:** `packages/website/build.mjs` validates every MAUI snippet's
`{StaticResource …}` references against what `@dhcw/sr-maui` actually ships.

---

### A packed MAUI TFM is `net10.0-android36.0`, not `net10.0-android`

**Symptom:** `publish-nuget.yml`'s completeness check reported *"no assembly for
net10.0-android — packed on the wrong host?"* for all three platforms, on a
macOS run, from a package that contained all three. The message points at the
host, so the natural next move is to go looking at runners and workloads. That
is the wrong tree.

**Why:** the csproj targets `net10.0-android`, but NuGet packs under the
**materialised** platform version — `lib/net10.0-android36.0/`, and likewise
`net10.0-ios18.0` and `net10.0-maccatalyst18.0`. A check matching the literal
path segment `/net10.0-android/` therefore never matches anything, whatever the
package contains.

It reported *android* missing too, which is the tell: android compiles on Linux
in the PR workflow on every change, so it was certainly present. Three
simultaneous failures including one that could not really be missing means the
matcher is wrong, not the package.

**Fix:** match the TFM with an optional trailing version, anchored at `lib/`:

```python
pattern = re.compile(rf'^lib/net10\.0-{tfm}[0-9.]*/.+\.dll$')
```

`[0-9.]*` is optional, so it holds whether or not the version is materialised,
and stays correct when an Android or iOS API level moves.

**The general shape, which is the reusable part:** when a check that has never
run reports something impossible, suspect the check. This one was written,
reviewed and shipped without ever executing — its first real run was the dry
run that found this.

**Verified** by running the old and new matchers over a realistic packed-name
list: the old one reproduces the exact three-error message against a good
package; the new one passes it, still fails a genuinely Linux-only pack on ios
and maccatalyst, and is not satisfied by a stray `.dll` outside `lib/`.

---

### A MAUI brush has no `Opacity`

**Symptom:** `XamlC error XC0009: No property, BindableProperty, or event found
for "Opacity"` on a `<SolidColorBrush … Opacity="0.1" />`. WPF and Figma both
have brush opacity, so it reads like a typo somewhere else.

**Why:** MAUI's `SolidColorBrush` has `Color` only. Transparency lives in the
colour's alpha.

**Fix:** derive the colour from the token in code and register it, then reference
it as `DynamicResource` (a `StaticResource` would be looked up before the code
runs):

```csharp
var inverse = (Color)Resources["SrColorTextInverse"];
Resources["GlassFill"] = new SolidColorBrush(inverse.WithAlpha(0.1f));
```

Never a literal `#1AFFFFFF`: `verify-xaml.mjs` rejects literal colours, and the
token is the point. See `products/wcp-mobile/prototype/App.xaml.cs`.

**Prevented by:** XamlC, at build. It is an error, not a silent fallback.

---

### Every prototype APK looked the same to BrowserStack

**Symptom:** a fix is built and uploaded, and App Live still shows the old app:
the same missing icons, the old footer.

**Why:** until build 31, every `wcp-prototype.apk` had the same file name, app
name, package and version code. App Live lists uploads by those, so a new upload
was indistinguishable from the first, and testing went on against an old build.

**Fix:** the workflow sets the version code to the run number and names the file
and artifact `wcp-prototype-build<n>`. Delete old uploads in App Live and pick the
one whose name matches the run. (A build label on screen was tried and taken out
at the design lead's request: the file name is enough.)

**Prevented by:** nothing mechanical; naming.

---

### Android draws a second line under every Entry

**Symptom:** the NHS number field shows its SR border and, inside it, a grey
underline (screenshot, 2026-11-09).

**Why:** Android's native `EditText` has an underline from its background tint.
MAUI's `Entry` keeps it, and no XAML style can reach it.

**Fix:** a handler mapping in `MauiProgram`, once for the whole app:

```csharp
#if ANDROID
EntryHandler.Mapper.AppendToMapping("SrNoUnderline", (h, _) =>
    h.PlatformView.BackgroundTintList =
        Android.Content.Res.ColorStateList.ValueOf(Android.Graphics.Color.Transparent));
#endif
```

Any product using `FieldBox` needs the same. A candidate for the library (a
`UseSingleRecord()` builder extension), not done yet.

**Prevented by:** nothing; it only shows on a device.

---

### `builder.Logging.AddDebug()` only compiles in Release

**Symptom:** a MAUI app builds in CI and fails the moment someone dispatches the
workflow with `configuration: Debug`: `CS1061: 'ILoggingBuilder' does not contain
a definition for 'AddDebug'`.

**Why:** `AddDebug` comes from the `Microsoft.Extensions.Logging.Debug` package,
which the stock MAUI template references and our projects do not. It sits inside
`#if DEBUG`, so a Release build never compiles the line.

**Fix:** removed from the testbed and not used in the prototype. If you want debug
logging, add the package reference as well.

**Prevented by:** nothing in CI, which builds Release. The compile check below
builds Debug and is what found it.

---

### MAUI can be compile-checked without the Android SDK

**Symptom:** a cloud session cannot build an APK: `dl.google.com` is blocked, so
there is no Android SDK (`XA5300`). Earlier sessions concluded MAUI could not be
compiled here at all, and shipped XAML checked only as text.

**Why:** only the Android *packaging* needs the SDK. The .NET 10 SDK installs from
Ubuntu's archive and the `maui-android` workload from nuget.org, and both are
allowed. MAUI also supports a plain `net10.0` target, which compiles every XAML
file through XamlC and all the C# with no platform at all.

**Fix:** in a scratch folder, two projects targeting plain `net10.0` with
`UseMaui` and `EnableDefaultItems=false`:

1. a library named `DHCW.SingleRecord.Maui` that links `packages/maui/nuget/*.xaml`
   and `*.xaml.cs` (so `assembly=DHCW.SingleRecord.Maui` in the app resolves);
2. a project that references it and links the app's `.xaml` and `.cs`, excluding
   `Platforms/`, with `MauiXamlInflator=XamlC`.

```bash
apt-get install -y dotnet-sdk-10.0
dotnet workload install maui-android
```

It catches what `verify-xaml.mjs` cannot: wrong property names, wrong types,
compiled-binding errors, C# errors. It found three faults in the WCP prototype
before CI ever ran. It does not check layout, platform code or the APK.

**Prevented by:** nothing mechanical yet; a recipe. CI still does the real build.

---

## React

### A snippet can use a prop the component does not have

**Symptom:** Copying a documented snippet produces a component that silently
ignores half of what you passed.

**Why:** Snippets were hand-written and drifted from the components. Four were
wrong at once: `Button` takes **`type`**, not `variant`; `SegmentedControl`
takes **`ariaLabel`**, not `label`; `Navigation` takes **`collapsed`** and
**`onCollapseToggle`**, not `state`/`onToggle`; and the Table page showed the
Blazor component name with a prop React has no equivalent of.

**Fix:** Check the component's own destructured props in
`packages/react/src/<component>/`.

**Prevented by:** the website build reads each component's destructured props
from source and fails if a snippet uses one that does not exist. It is
deliberately shallow — it cannot tell you a *value* is wrong, only that a prop
does not exist, which is the failure that actually happens.

---

### A blockquote nested in a list item kept its `>` on the way to Figma

**Symptom:** A Figma Guidelines panel read "The line to hold is: > Inset text is
part of the page." — with a literal angle bracket mid-sentence.

**Why:** `guidelines-to-figma.mjs` strips the blockquote marker in a branch
guarded by `line.startsWith('>')`. A blockquote *inside* a list item is
indented, so it never starts with `>`; it fell through to the
continuation-line branch, which appended it verbatim.

**Fix:** strip the marker in the continuation branch too.

**Prevented by:** `assertNoMarkdown()` now flags a surviving `> ` alongside
`**`, a backtick, `](` and a table pipe. The pattern is deliberately
space-angle-space, so guidance that mentions `<blockquote>` or any other HTML
tag is not a false positive. Verified by removing the fix and confirming the
script exits non-zero on the planted file, then restoring it.

---

### A code window documented a component library that does not exist

**Symptom:** The Blazor tab on every component page offered `<SrSelect>`,
`<SrRadio>`, `<SrHeading>` and twenty-three others. None of them ship. A .NET
engineer copying any of them gets a compile error naming a component nobody
has ever written. The React tab had a smaller version of the same problem:
`<Heading>`, `<Text>`, `<List>`, `<Divider>`, `<Label>`, `<Hint>`,
`<Fieldset>` and `<Table.Column>` are not exported from `@dhcw/sr-react`.

**Why:** Two different mistakes that look the same in a code panel.

The Blazor one was a wrong mental model written down 47 times. `@dhcw/sr-blazor`
is a **style layer**: it packs stylesheets, and a Blazor consumer writes markup
with the `sr-*` classes exactly as an HTML consumer does. `SrButton` exists in
`packages/blazor/src` but lives in the preview gallery, which is never packed —
so even it was not something to tell a reader to use. The package README said
all this correctly; the website had simply never been reconciled with it.

The React one is the type scale. Typography is a style, not a component, so
there is nothing to import: the class carries the size and the tag carries the
document structure. Inventing `<Heading size="l" as="h2">` put a component in
front of a rule that works better without one.

**Fix:** Both tabs now show what the package actually ships. Blazor snippets are
Razor markup with the design system classes and `@` bindings; typography
snippets are plain elements with `sr-type-*` classes.

**Prevented by:** `scripts/check-snippets.mjs`, wired into `build:site` and
`build:pages`. It reads the built pages back, and fails if a snippet or a
rendered preview uses an `sr-*` class that is not in the built stylesheet, a
React component that `@dhcw/sr-react` does not export, or an `Sr…` component
that `@dhcw/sr-blazor` does not pack. It reads the **built** CSS rather than
the sources on purpose: a class defined in a file nobody imports is still a
broken snippet. Comments are stripped before matching, so a snippet may warn
"there is no `<Heading>`" without failing itself.

**Also caught, on the first run:** `sr-radio--card-fill` on the Radios page.
The class ships as `sr-radio--card-filled`, so that snippet rendered an
unstyled radio and nothing said why.

---

### Spreading `...rest` is not optional

**Symptom:** A pre-filled date renders as an empty placeholder.

**Why:** `Input` type=calendar and type=time were the only variants that dropped
`...rest`, so `value` / `defaultValue` / `onChange` never reached the underlying
`DatePicker` or `TimeSelect`.

**Fix:** Every variant of a wrapper component forwards `...rest`. If one branch
does not, that branch is broken for every prop you did not explicitly name.

---

### A JSX prop holding an element hid every prop after it from the snippet gate

**Symptom:** The React snippet
`<NotificationBanner severity="error" icon={<Icon name="status/error-circle" />}>`
was reported as `NotificationBanner has no prop "name"`. `name` is a prop of the
nested `Icon`, not of the banner.

**Why:** `checkReactSnippet` found the end of the opening tag with
`code.indexOf('>', open.index)`. With a JSX element inside a prop expression,
the first `>` belongs to the **nested** element, so the attribute slice both
stopped early and swept in the nested element's attributes. Its own comment
claimed "children and nested JSX are ignored", which was true only for children.

The false positive was the visible half. The invisible half was worse: **every
attribute after the nested element was never scanned at all**, so a genuinely
wrong prop there passed silently.

**Fix:** Two changes in `packages/website/build.mjs`.

1. `openingTagEnd()` walks the tag tracking quote state and `{}` depth, and
   returns the first `>` at depth zero.
2. `blankBraceExpressions()` blanks the *contents* of every balanced `{…}`
   before the attribute regex runs, so `icon={…}` is still seen as a prop while
   what is inside it is not.

Finding the tag end is not sufficient on its own — a space-prefixed `name=`
inside the braces still matches the attribute pattern.

**Prevented by:** The gate itself, once corrected. Verified by planting
`bogusprop="x"` *after* the nested element and confirming a non-zero exit — the
position the old scan could never reach.

**Status:** Resolved. 2026-09-23.

### An undefined custom property drops the declaration, silently

**Symptom:** `.sr-notification-banner` shipped with
`padding: var(--spacing-3) var(--spacing-4)` and `gap: var(--spacing-3)`. The
banner rendered with **no padding and no gap**. Every check passed and the site
built clean.

**Why:** The spacing scale is `--space-N`. `--spacing-*` also exists, but it is
a different, sparser set — `--spacing-component-md`, `--spacing-form-field-gap`
— and `--spacing-3` is not in it. An undefined custom property makes the whole
declaration invalid at computed-value time: the browser drops it and reports
nothing.

None of the existing gates could see it:

| Gate | Why it missed |
|---|---|
| `check:ds` | Looks for literal values, and `var()` is not a literal |
| `check:type` | Typography declarations only |
| `check:contrast` | Resolves colours; these were spacing |
| `check:snippets` | Resolves CLASSES against the built CSS, not properties |

**Fix:** `scripts/check-css-vars.mjs` (`npm run check:css-vars`, wired into
`npm run check`). Every `var(--x)` in `packages/web/src/**/*.css` must resolve
to a property defined in the built token CSS or in the stylesheets themselves.
`var(--x, 8px)` passes — a fallback is a deliberate choice.

**Prevented by:** that check, verified by restoring the original
`var(--spacing-3) var(--spacing-4)` and confirming a non-zero exit naming both.

**The wider lesson:** a token *name* that is nearly right is worse than one that
is obviously wrong, because it reads correctly in review. Two scales whose names
differ by two letters — `--space-N` and `--spacing-component-N` — will keep
producing this until something mechanical checks it.

**Status:** Resolved. 2026-09-23.

### `text/inverse` on a saturated fill fails in dark mode

**Symptom:** the navigation count badge, the selected date-picker day, the
search submit button, the pressed segmented-control option, the selected select
option, the selected secondary tab and the dark-blue count tag all rendered
their text at **2.26:1** in dark mode. `check:contrast` passed.

**Why:** `text/inverse` is relative to the *mode*: white in light, `#212b32` in
dark. A saturated fill such as `interactive/primary` does not flip (`#0d62a3`
in dark), so near-black lands on mid-blue. The token for text on a saturated
fill is `text/on-fill`, which is white in both modes (6.38:1). The token
descriptions say so, and the Figma avatar made the same mistake (2.95:1,
2026-09-22).

`check:contrast` could not see it. It asserts **token pairs**, and the pair
`text/on-fill` on `interactive/primary` is fine. What was wrong was which token
the CSS picked.

**Fix:** all seven rules moved to `text/on-fill` (2026-09-25).

**Prevented by:** `scripts/check-on-fill.mjs` (`npm run check:on-fill`, wired
into `npm run check`). It fails any declaration block that paints a saturated
fill (`interactive/primary`, `interactive/destructive`, a status fill that is
not `-surface`) and sets `color: var(--sr-color-text-inverse)`. Verified by
planting `text/inverse` back into `badge.css` and confirming a non-zero exit.
It reads one block at a time, so a fill and a text colour set in *different*
rules for the same element will get past it.

**Status:** Resolved. 2026-09-25.

## Packaging and install

### `--tag next` does not spare a package's FIRST publish from becoming `latest`

**Symptom:** `0.2.1-rc.0` was published with `--tag next` specifically so that no
consumer could pick it up. The registry then showed:

```
sr-icons  {'next': '0.2.1-rc.0', 'latest': '0.2.1-rc.0'}
```

so a bare `npm install @dhcw/sr-icons` served a release candidate.

**Why:** a package must have a `latest` tag. On the first publish there is no
other version to point it at, so npm sets `latest` to whatever was just
published, whatever `--tag` says. On every subsequent publish `--tag next`
behaves as expected and leaves `latest` alone.

**What it does and does not affect:**

| | |
|---|---|
| Tarball URL consumers | unaffected — no npm range involved |
| `"^0.2.0"` in a `package.json` | unaffected — a caret range does not match a prerelease |
| A bare `npm install @dhcw/sr-tokens` | **serves the prerelease** |

**Fix:** publish a stable version, which moves `latest` to it. There is no way
to undo it in place — `latest` cannot be unset, and with a single published
version there is nowhere else to move it.

**Expect this again** for any *new* package added to the published set: the
first `@dhcw/sr-blazor` release candidate would do exactly the same.

**Reported by:** the `Warn if a prerelease became latest` step in
`release-packages.yml`, which reads the registry back after publishing and
prints a warning naming the affected packages. It cannot prevent it, and the
step says so — the point is that nobody has to notice by hand, which is how it
was found the first time.

---

### `repository.url` without a `git+` prefix is auto-corrected on every publish

**Symptom:** every `npm publish` prints

```
npm warn publish npm auto-corrected some errors in your package.json
npm warn publish "repository.url" was normalized to "git+https://…"
```

**Why:** npm expects a git URL for `repository.url` and normalises a bare
`https://…` form at publish time. The published metadata is correct — npm fixed
it — but the warning recurs on every release and invites the assumption that
something is wrong with the package.

**Fix:** write it as `git+https://…` in the manifest. `npm pkg fix` does it, or
edit the four manifests directly.

---

### You cannot `npm install` a single workspace out of a git repository

**Symptom:** A developer follows the documented install, `npm install` reports
success, and then `import { Button } from '@dhcw/sr-react'` throws
`ERR_MODULE_NOT_FOUND`. It reads as a broken npm or a proxy problem, and a lot
of time goes into the wrong place.

**Why:** This is a monorepo. The thing at the repository root is
`@dhcw/sr-design-system` — `private: true`, a `workspaces` array, no `main` and
no `exports`. npm has no mechanism for installing one workspace out of a git
repo, so both documented forms fetch the *root*:

```bash
# Installs one package: @dhcw/sr-design-system. sr-react is simply absent.
npm install github:DHCW-Digital-Health-and-Care-Wales/single-record-design-system#main
```

```json
// Installs the same root under an alias. The package it fetches is private
// with no entry point, so importing from it throws.
"@dhcw/sr-react": "github:DHCW-Digital-Health-and-Care-Wales/single-record-design-system#main"
```

Both were verified by running them: `added 1 package`, and
`node_modules/@dhcw/sr-react/package.json` reports
`name: @dhcw/sr-design-system, private: true, main: (none)`.

**Fix:** Until the packages are published, use the download route —
`single-record.css` plus `sprite.svg` — which is complete for anything that is
not consuming the React wrappers. Publishing is the real answer and is blocked
on the scope decision in DDR-020.

**Prevented by:** nothing yet. Worth a check that fails if the website
documents a `github:` install of this repo.

---

### React consumers were loading every component's CSS twice

**Symptom:** None visible — it renders correctly. The cost is bytes: a React
screen using seven components shipped **238KB** of CSS where 131KB would do.

**Why:** Every React component imports its own stylesheet
(`import '@dhcw/sr-web/src/button/button.css'`), which is the right design — an
app gets only the components it uses. But the documented consumer import was
`@dhcw/sr-web/dist/single-record.css`, which contains *all 21* component
stylesheets. So an app got all 21, plus a second copy of each one it actually
imported.

**Fix:** `@dhcw/sr-web/foundations` — font, tokens and typography utilities,
no components. Pair it with the React package and the app ships the foundations
plus only what it imports.

Plain HTML keeps `single-record.css`: with no bundler there is nothing to
assemble the per-component files, and the whole point of that file is that one
`<link>` works.

**Worth knowing either way:** 77KB of both files is the embedded Roboto. That is
the floor, and it is the reason the CSS works with no network access at all.

---

### An `exports` map is a closed list, and ours omitted the path everyone writes

**Symptom:** `import '@dhcw/sr-web/dist/single-record.css'` fails with
`ERR_PACKAGE_PATH_NOT_EXPORTED`, even though the file is right there in the
package and `files` includes `dist/`.

**Why:** Once `exports` exists, *only* the subpaths it lists are importable —
`files` and the real directory layout stop mattering. `@dhcw/sr-web` mapped
`"."` to the CSS but never mapped `./dist/*`, so the fully-qualified path that
every guide and every developer writes was not reachable.

**Fix:** `"./dist/*": "./dist/*"` in the exports map. The bare
`import '@dhcw/sr-web'` also works and is shorter, but people write the long
form and it should not punish them.

**Also worth knowing:** the same map had drifted from `src/` — `autocomplete`,
`radio`, `select` and `tags` had no entry, so `@dhcw/sr-react/select` failed
while `import { Select } from '@dhcw/sr-react'` worked. A missing subpath export
is invisible until someone uses that exact import.

**Prevented by:** nothing yet. A check comparing `exports` against `src/` would
catch the drift half of this.

---

## Content

### Example data drifted into every surface

**Symptom:** Clinicians spotted wrong demo content in design reviews. Example NHS numbers
(`000 111 2222`, `123 456 7890`) failed the check digit. A demo patient's age went stale. Several
patients shared one NHS number. Navigation and buttons used title case ("Get Started",
"Show Details").

**Why:** Example content was typed by hand in each place it appeared, with nothing to check it
against.

**Fix:** Take patients from `docs/content/demo-patients.md`. Follow the rules in
`docs/content/data-standards.md`.

**Prevented by:** `npm run check:demo-data` (the demo patients), and the content check in
`npm run build:site` (website and prototype source), which fails on any content error. Figma is
checked by the content-checker agent and cannot be gated.

### The content checker could not see a native prototype

**Symptom:** a MAUI prototype passes `check-content.mjs --prototype` with Figma's
"Get Started" and "Welcome Back" still in it.

**Why:** the checker read `products/*/prototype/src` for JSX only. A MAUI app has
no `src/` and its copy is in XAML attributes.

**Fix:** it now also reads every `.xaml` under `products/*/prototype/`: `Text` and
`Placeholder` attributes, with a `Button`'s text judged as a button and a `Label`
styled `Heading*` as a heading. Strings built in C# (the home screen's attention
rows) are still not read.

**Prevented by:** `check-content.mjs --prototype`, part of `build:site`. Verified
by planting "Get Started" in `CreatePinPage.xaml`: reported as an error.

---

## Web / CSS

### A tiny stroked `<circle>` renders as a hollow ring

**Symptom:** Icon dots redrawn as `<circle r="0.25">` (to get a 1.5px dot from a
1px stroke) looked solid at 24px but showed as rings at 48px and above in Chromium.

**Why:** When a circle's radius is less than half the stroke width, the stroke's
inner edge has a negative radius. Chromium draws the outer edge and leaves the
centre empty instead of filling it.

**Fix:** `fetch-icons.mjs` draws each dot as four short crossing strokes with round
caps, whose union is a solid 1.5px disc at every size. This uses geometry only, so
the same artwork works in the sprite, React, Figma and MAUI. In Figma, the dot vectors
on the nine dotted icons carry a 1.5 stroke instead.

**Prevented by:** nothing automatic. The shape is generated in one place,
`dot()` in `fetch-icons.mjs`. Render a dotted icon at 48px before changing it.

### A form control's rest border needs 3:1, and Border/Default does not reach it

**Symptom:** An unchecked checkbox or radio looks faint, especially on a laptop
screen in a bright ward. It reads as decoration rather than as something to
click.

**Why:** Both drew their rest border with `Border/Default` (Grey/200 `#D8DDE0`),
which is **1.37:1 on white**. WCAG 2.2 SC 1.4.11 Non-text Contrast requires
**3:1** for the visual boundary of a UI component, and an unchecked box is
exactly that — the border is the only thing telling you the control is there.
This is easy to get wrong because Border/Default is the right choice for a
*divider*, where nothing is being identified as interactive, and the two uses
look similar in a stylesheet.

**Fix:** Form control boundaries use `Border/Strong`. Dividers, card outlines
and table rules stay on `Border/Default` — they are not control boundaries and
1.4.11 does not apply to them.

> `Border/Strong` was Grey/600 (`#4C6272`, 6.37:1) when this was written. It was
> repointed to **Grey/500** (`#768692`, 3.75:1 on white, 3.44:1 on the page) on
> 2026-09-08, so a control outline reads as an affordance without shouting where
> several sit in a row. Still clears 3:1; the point of this entry is unchanged.

> **The Switch had the same bug and it took a year to notice.** Its track was
> `Border/Default`, so the white thumb was 1.37:1 against it and the track was
> 1.26:1 against the page — the thumb's POSITION is what conveys on/off, so
> that is the state indicator, invisible. Fixed 2026-09-09 by moving the track
> to `Border/Strong`. Two things fell out of it. Hover had to move, because it
> had been *set to* `Border/Strong` and became a no-op — it is now the label
> going `Interactive/Primary`, since previewing the checked colour (what
> Checkbox and Radio do) would make an OFF switch look ON. And the checked
> thumb had to stop using `Surface/Section Cards`, which flips dark in dark
> mode and gave 2.07:1 on the dark blue track; checked, the thumb sits on a
> filled surface, so it uses `Text/On Fill` — white in both modes. All four
> thumb/track pairs are now asserted.

**Watch the state that used to be the fix.** Both components had hover set to
`Border/Strong`. Once rest uses it, hover is a no-op — the same value applied
twice. Hover moved to `Interactive/Primary`, previewing the checked colour.
Any component that darkens on hover has this collision waiting for it.

**Prevented by:** `npm run check:contrast`
(`scripts/check-contrast.mjs`), which asserts the pairs the system commits to
and fails the build when one drops below its ratio. Verified by planting the
old Grey/200 value and confirming it was caught at 1.37:1.

---

### The focus ring was 2.95:1 against the 3:1 SC 1.4.11 wants — fixed, DDR-025

**Resolved 2026-09-02.** `Border/Focus` is now Cyan/800 `#0D8BAD`. The entry is
kept because the reasoning is the reusable part: the trap here is fixing a
contrast failure in one mode and creating one in the other.

**Symptom:** Nothing visible. This was found by computing it, not by looking.

**Why:** `Border/Focus` is Cyan/700 `#12A3C9` (DDR-006). Against a white card
it is **2.95:1**; against the page background (Blue/50 `#F4F5F8`) it is
**2.71:1**. SC 1.4.11 requires 3:1 for a focus indicator. The card case misses
by 0.05, the page case by more. It affects every focusable component, because
the ring is system-wide.

Worth separating from the other `#12A3C9` finding already on file: that one is
*white text on a cyan fill* at 2.95:1 in the MAUI app. This is *cyan on white*
— a different pair that happens to land on a near-identical number, and it had
not been computed before.

**Fix:** Applied — `Border/Focus` moved to Cyan/800 `#0D8BAD` (DDR-025).

**Check both modes before picking a stop.** The obvious move is to darken the
ring, and in light mode any of 800/850/900 works. Dark mode inverts the
problem: its surfaces are navy, so a darker ring gets *worse*, and Cyan/850 —
the intuitive choice, and the one first proposed here — fails dark mode at
2.95:1 on `navy.900`, mirroring exactly the light-mode failure it was meant to
fix. Only one stop clears 3:1 in both:

| Stop | Light: white / page | Dark: navy.900 / blue.900 | Verdict |
|---|---|---|---|
| Cyan/700 (current) | 2.95 / 2.71 | 4.86 / 4.46 | fails light |
| **Cyan/800 `#0D8BAD`** | **3.95 / 3.63** | **3.63 / 3.33** | **passes both** |
| Cyan/850 `#0C7B99` | 4.87 / 4.47 | 2.95 / 2.70 | fails dark |
| Cyan/900 `#0A6A84` | 6.16 / 5.65 | 2.29 / 2.10 | fails dark |

Cyan/800 is also the smallest visual change, being the nearest stop to the
current value.

**An exception was considered and rejected.** The warning-icon exception holds
because the warning colour is a fill that always sits beside a text label, so
nothing depends on the colour alone. A focus ring has no such backstop: it is
the only thing telling a keyboard user where they are.

**Two things had to change together, and one of them was not the token.**
Thirteen focus rings across eight components (`button`, `header`, `navigation`,
`breadcrumbs`, `segmented-control`, `table`, `tags`, `bottom-nav`) hardcoded
`var(--color-cyan-700)` — the raw primitive — instead of
`var(--sr-color-border-focus)`. Changing the token alone would have moved the
other rings and left those thirteen behind, giving the system two focus colours
at once. They were repointed first. **This is the shape to look for whenever a
semantic token changes: grep for the primitive as well as the semantic name.**

**Prevented by:** `npm run check:contrast` asserts the ring against page
background and section cards in **both modes**, so a future change that clears
one mode and breaks the other fails the build.

**Separately, and true of any stop:** in dark mode `surface.small-cards`
resolves to Cyan/850, so a cyan ring on a small card is 1.65:1 today and
cannot be fixed by moving the ring. That is the dark-mode surface assignment
flagged in the 2026-08-10 checkpoint, not a focus-ring problem.

**Tracked by:** `npm run check:contrast`, which reports it under OPEN FINDINGS
on every run without failing the build. It is pre-existing debt with a name on
it, not an exemption — the check is what stops it being forgotten again.

---

### The dark-mode primary button is near-black text on mid-blue — open

**Symptom:** In dark mode the primary button's label is barely legible, at
2.26:1. Nobody has reported it, because the website's dark-mode toggle is
currently off — but any product consuming `single-record-dark.css` has this
today.

**Why:** `button.css` sets `color: var(--sr-color-text-inverse)` on an
`--sr-color-interactive-primary` fill. That is right in light mode: white on
Blue/800, 8.04:1. In dark mode `text-inverse` is `#212b32`, near-black — and
that is not a bug in the token. Its own description says it means *"text on
light elements within a dark-mode interface"*, which is a sensible thing for a
token to mean. The mismatch is that **a primary button is not a light element
in either mode**, so it is reaching for the wrong token.

DDR-011 records the intent as white on Info-Blue/600 at 5.1:1. That is not what
renders.

**The general shape, which is the reusable part:** a token whose meaning is
*relative to the mode* ("inverse") cannot be used by a component whose surface
is *absolute* (always saturated). Anywhere a component fills with a brand colour
and labels it with `text-inverse`, check both modes.

**Fix:** Not applied. The fix is a token that means "text on a primary fill" and
holds white in both modes, which is a token-structure change and needs a DDR.
Found by extending the contrast gate to dark mode, not by looking.

**Tracked by:** `npm run check:contrast`, under OPEN FINDINGS.

---

### The Blazor CSS under `wwwroot/` was a hand-copied mirror — now generated

**Resolved 2026-09-03.** `packages/blazor/nuget/` is generated by
`build-nuget.mjs` from `packages/web/dist`, so there is nothing left to keep in
step by hand. The entry stays because the shape recurs.

**Symptom:** a token change landed everywhere except Blazor, which kept
rendering old values with nothing failing.

**Why:** `packages/blazor/wwwroot/css/` held copies of three files. The copy
commands were written down in the csproj — **as a comment**. Nothing ran them.
When the focus ring moved to Cyan/800 the mirror still carried Cyan/700, and its
`button.css` still referenced a primitive that had just been removed from source.

It was also shipping three stylesheets where a web consumer got twenty-one
components, which nobody had noticed because the package had never been
published.

**The two-stage lesson:** a check was added first
(`check-blazor-mirror.mjs`), and it worked — it caught the mirror going stale
twice within an hour. But a check on a manual step is a worse answer than
removing the manual step. The generator makes drift impossible rather than
detectable, so the check was retired with it. **Prefer a gate to a paragraph;
prefer generation to a gate.**

**Watch for the same shape elsewhere:** documentation that describes a manual
sync is a sync that will not happen. The tell is a comment containing shell
commands.

---

### `overflow-x: auto` does not stop a wide child scrolling the page

**Symptom:** A wide table scrolls inside its wrapper *and* drags the whole page
sideways.

**Why:** `overflow-x: auto` gives the element its own scroll container but does
not stop it contributing to an ancestor's scroll width.

**Fix:** Add `contain: paint`. Every consumer had been working around this by
nesting the table in a second scrolling ancestor.

---

### An SVG sprite `<symbol>` needs its presentation attributes

**Symptom:** Icons referenced through `<use href="sprite.svg#icon-x">` render
nothing at all.

**Why:** These icons are stroke-drawn outlines. A `<symbol>` carrying only a
`viewBox` inherits the SVG defaults — fill black, no stroke — so a stroke-only
shape has nothing to paint.

**Fix:** Put `fill`, `stroke`, `stroke-width`, `stroke-linecap` and
`stroke-linejoin` on the `<symbol>` itself.

**Verify like this:** copy `dist/` into an empty folder, write a plain HTML page
against it, and serve it **over HTTP** — a cross-file `<use>` is blocked on
`file://` and fails silently.

---

### Documentation CSS restyles the components it documents

**Symptom:** A component looks wrong on its own DS website page but right in the
prototype.

**Why:** `site.css` styles page copy with `.content h2`, `.content th`,
`.content p`. Those selectors also match component markup inside a showcase
preview, at higher specificity than the component's own class rules.

**Fix:** Any site rule reaching a bare element must exclude showcase
descendants: `:not(.showcase__preview *)`. That preview area is the component,
not page copy.

---

### A grid item defaults to `min-width: auto`

**Symptom:** A panel overflows its column at narrow widths despite a `1fr`
track.

**Fix:** `min-width: 0` on the item. Wide content otherwise pushes the track
past its share.

---

### The error status indicator turns pink in dark mode — wrong under a white glyph

**Symptom:** reuse `.sr-status-indicator--error` as a filled marker (a
stepper's error step) and, in dark mode, the white exclamation sits on a pale
pink disc at about 2.4:1.

**Why:** the indicator colours its disc with `status/error-on-page`, which is
Red/300 in dark mode (DDR-035). That is right for a small glyph on the page,
where the red itself is the mark. It is wrong once the disc becomes a *fill*
with a white glyph knocked out of it — the glyph is now the text, and the disc
its background.

**Fix:** where the indicator is a filled marker, hold the disc on
`status/error` (Red/700 in both modes). `progress-indicators.css` does this with
`.sr-stepper__marker .sr-status-indicator--error`.

**Prevented by:** `check:contrast` asserts `text/on-fill` on `status/error` in
both modes, so the token pair cannot regress. It cannot see which token a
given rule picks, so a new host that forgets the override will get past it —
the same limit `check:on-fill` has. Not mechanised further.

---

### The Patient Banner page broke the site's column alignment — removed 2026-09-30

**Symptom:** on Patterns › Patient Banner, the samples and the code panel ran
out to the left sidebar while the headings and prose kept their 40px gutter.
Every other page lines them up.

**Why:** the showcases there used an opt-in full-bleed modifier
(`.showcase--bleed`, negative margins of the page gutter), kept after the
site-wide fix because the banner's demographics grid needs about 464px to
hold two columns. Measured across viewports, the bleed did not guarantee that
either: at 1180px the grid was one column with or without it.

**Fix:** the modifier is gone. `showcase(…, { wide: true })` /
`.showcase--wide` keeps the showcase in the column and trims the preview's
inner padding from 32px to 16px, which keeps two columns from 1280px up — the
same result the bleed gave.

**Prevented by:** not mechanised. There is no longer a way to leave the column
short of writing a negative margin into `site.css`, and the comment there says
why not to.

---

## Build & CI

### A `::after` inside a flex container is a flex ITEM, not a layer behind it

**Symptom:** Tabs shipped with every tab roughly twice as wide as its own label
— 164px for text measuring 62px — and 52px tall against a specified 40px.
Nothing looked wrong on the component page, because every tab was inflated by
the same proportion. It only surfaced when the strip was changed from scrolling
to wrapping and four tabs claimed four rows.

**Why, part one — the width.** Selecting a tab switches the label to Medium,
which is ~3px wider than Regular, so the strip reflows. The fix attempted was a
hidden copy of the label at the selected weight:

```css
.sr-tabs__tab { display: inline-flex; gap: 8px; }
.sr-tabs__tab::after { content: attr(data-label); display: block; height: 0; }
```

`display: block` reads like "a block behind the content". It is not. In a flex
container every child box — pseudo-elements included — is blockified into a
flex ITEM, so the copy sat *beside* the label with the 8px gap between them.
Width became `label + gap + label + padding`.

**Why, part two — the height.** `padding: var(--space-4)` applies 16px to all
four sides, not the horizontal-only 16px the component specifies. A 20px line
box plus 32px is 52px. `min-height: 40px` was satisfied, so nothing complained.

**Fix:** `padding: 0 var(--space-4)`, and the reservation removed entirely. To
stack a hidden copy behind real text you need both in one grid cell, and a bare
text node cannot be placed in a grid — it needs its own wrapping element. Not
worth it for 3px; the better fix is in the design, keeping one weight.

**The trap that made it survive review.** The check applied was "does the strip
shift when you change tab?" It passed — but it would have passed with the tabs
at any uniform size, including a wrong one. **A check that a defect satisfies is
not a check.** The question had to be "is the tab the size the spec says",
against the number, not "does it look stable".

**Prevented by:** nothing yet, and it should be. This is a rendered-geometry
fact, so no CSS-source lint can see it — the same lesson as *"A gate that checks
the source and trusts the toolchain is not a gate"* below. The mechanised form
is a headless-browser check asserting the numbers the specs already state (tab
40px tall, tab width = label + 32, search field 40px, no tablist scrolling
horizontally) against the built site. That needs Playwright as a declared
devDependency, which is a DDR under CLAUDE.md — write the DDR and the check
together.

---

### The quota refilled with every retention number set correctly

**Symptom:** *"You have used 90% of the Actions storage included for the
Chuk-DCHW account"* — 0.45 GB of 0.5 GB — five months after the same quota was
filled once before and fixed.

**Why it was not the same bug.** The first time, a scheduled job re-uploaded the
site every 30 minutes at the 90-day default. That was fixed: the job is guarded,
and every scheduled run since shows `conclusion: skipped`, costing nothing. The
cron was not the cause the second time and stopping it would have saved nothing.

**What it actually was — sizes, not defaults:**

| Artifact | Size | Retention | Trigger |
|---|---|---|---|
| `sr-testbed-apk` | **27.4 MB** | 30 days | every PR touching `packages/maui/**` or `foundations/tokens/**` |
| `sr-site` | 3.25 MB | 7 days | every push and PR |

Roughly ten APKs inside their 30-day window is ~274 MB — over half the quota
from one artifact nobody had downloaded. Both numbers were *explicit and
deliberate*, so the existing check passed: it only asked whether
`retention-days` was set, not whether the answer was affordable.

**Fix:** the APK uploads only on `workflow_dispatch` now, at 3 days. PR runs
still build and verify it — the build, the pack and the `aapt2 badging` check
are the actual value; the upload only exists so a human can sideload it. The
site artifact is PR-only at 2 days, because a push to main is published to Pages
anyway and the artifact was a second copy of something already at a URL.

**Prevented by:** `check:workflows` now enforces a **14-day ceiling** as well as
requiring the field, with a `# quota-ok` escape that has to carry a reason.
Verified by planting `retention-days: 30`.

**Retention changes are not retroactive.** An artifact keeps the expiry it was
created with, so lowering the number stops the bleeding and frees nothing.
Existing artifacts have to be deleted:

```
gh api --paginate /repos/OWNER/REPO/actions/artifacts --jq '.artifacts[].id' \
  | xargs -I{} gh api -X DELETE /repos/OWNER/REPO/actions/artifacts/{}
```

**The general lesson:** a gate that checks a field is set is not the same as a
gate that checks the value is sane. "Is there a number here" passed for five
months while the numbers behind it consumed the quota.

---

### A line-anchored regex turns a lint rule into a formatting test

**Symptom:** `check:type` had a clean baseline of zero raw typography
declarations. Moving one existing declaration — `.sr-autocomplete__match
{ font-weight: 700; }` — out of `autocomplete.css` and onto its own line in a
new `search.css` made the check fail as a regression. Nothing had been added.

**Why:** the rule was `/^\s*(font-size|line-height|font-weight|letter-spacing)
\s*:\s*(var\(--font-|[0-9])/`. Anchored to `^`, it only sees a declaration
that starts a line. A rule written on one line — `.x { font-weight: 700; }` —
has the declaration in the middle, so it never matched. The check was therefore
half a type rule and half a formatting rule: the same CSS passed or failed
depending on where the author put a newline. Anyone who wanted to dodge it only
had to collapse the rule onto one line, and nobody would have had to know they
were dodging anything.

**Fix:** match at the start of a line *or* after `{` or `;`, which is where a
declaration can legally begin:

```js
const RAW = /(^|[{;])\s*(font-size|line-height|font-weight|letter-spacing)\s*:\s*(var\(--font-|[0-9])/;
```

Closing the hole revealed no hidden debt in this repo — the only match was the
one declaration that had prompted the look. That is luck, not vindication; the
rule had been unenforceable on single-line CSS for as long as it had existed.

**Prevented by:** `scripts/check-typography.mjs`, verified by planting
`.sr-planted { font-size: 15px; }` — exactly the shape that used to slip
through — and confirming the check fails on it before trusting the pass.

**The general lesson:** a regex-based gate on source text is only as good as
the formatting it assumes. Before trusting one, write the defect it targets in
the *other* legal formatting and check it still fails. Anchors (`^`, `$`) are
where this goes wrong most often.

---

### Two ways to misread a pipeline, in one 120-line script

The artifact purge failed twice, on consecutive runs, for two different reasons
in the same shell script. Both cost a run against a quota that was already full.

**First: SIGPIPE.** The listing line was `awk … doomed.tsv | head -40`. `head`
closes the pipe after 40 lines, `awk` takes SIGPIPE, `set -o pipefail` turns
that into 141 and `set -e` aborts — above the dry-run check and above the delete
loop, so the job died having deleted nothing. The dry run *looked* like it had
worked, because it printed everything it was going to print before dying at the
end of the same statement.

Whether it bites is a race against the 64KB pipe buffer, so it only appears once
the list is long. The fixture had four rows and passed; the real list had 661 and
failed every time. **Fix:** `awk 'NR<=40 {…}'` — let awk do its own limiting and
have no pipe at all.

**Second: reading a status line instead of an exit code.** The delete loop asked
`gh` for the HTTP status with `--include | head -1 | awk '{print $2}'`. For 24 of
661 the first line was not the final status: `gh` retries, and a retried request
prints more than one. Those 24 were reported as failures and the job exited 1 —
but the repository was empty afterwards, so every one of them had succeeded.

**Fix:** trust `gh`'s exit code, which is the outcome after its own retries. Read
the message only to *categorise* a failure, never to decide whether one happened.
A status line is a diagnostic, not a result.

**What made the second one avoidable and wasn't.** The first fix shipped without
anyone looking for the same mistake elsewhere in the same file — and the identical
`| head -1` sat eleven lines below it, in the commit that fixed the first one.
**A fix is not finished until the same mistake has been searched for everywhere
else in the file it was found in.**

**And a false theory is worth killing quickly.** The second failure looked exactly
like the first, so SIGPIPE was the obvious explanation. Tested against multi-line
headers: 0 misreads in 20 attempts. Not that. The cheap test stopped a plausible,
wrong fix from shipping.

**Prevented by:** nothing mechanical, and it is honest to say so — these are shell
pipeline semantics, not a rule a linter here would carry. What *did* find them
both is a habit worth the ten minutes: extract the script body, point it at a fake
`gh`, and run every path at the real data shape. That found the byte-accounting
error too, where a run that stopped early would have claimed it freed 2115 MB
after deleting six artifacts.

---

### A gate that checks the source and trusts the toolchain is not a gate

The single most expensive lesson here, learned twice in one session.

`verify-xaml.mjs` passed a `.csproj` it never opened, and the build failed on
it. Then the workflow uploaded an APK it never inspected, and BrowserStack
rejected it. Both times the checks were green and the artefact was broken.

**The rule:** check the thing you are shipping, in the form you are shipping it.
Source-level checks catch source-level mistakes only, and "the build succeeded"
is not evidence the output is usable. `aapt2 dump badging` on the actual APK
answers the question BrowserStack asks, of the file BrowserStack receives.

---

### A scheduled build on a fork fills the artifact storage quota

**Symptom:** Over a weekend, hourly mail: *"Deploy DS site (website + Storybook)
to GitHub Pages: Some jobs were not successful"* — on scheduled runs, attached to
no commit anyone made. Then GitHub: *"You have used 100% of the Actions storage
included for the account"* (0.5 GB). In the run logs the Storybook build is
clean and green; the failure is one line at the very end:

```
Failed to CreateArtifact: Artifact storage quota has been hit.
```

**Why:** `deploy-pages.yml` runs on a schedule as a safety net for the *org*
repo, because mirror-key pushes don't trigger workflows there (DDR-014). The
**deploy** job was guarded to the org repo; the **build** job was not. So the
source repo — where pushes already trigger the workflow directly — rebuilt the
whole site and uploaded a ~190-file artifact every 30 minutes, 48 times a day,
at `upload-artifact`'s default **90-day** retention. Nothing ever aged out.

Two things make this hard to see coming. Retention is invisible at the moment
you write the step and only bites months later. And the quota failure lands on
the *upload* step of a *scheduled* run, so the mail points at a job nobody
started, under a log that looks entirely successful.

**Fix:** Guard the job, not just the deploy step —

```yaml
if: >-
  github.event_name != 'schedule' ||
  github.repository == 'ORG/repo'
```

and set `retention-days` on every upload. Push and PR runs still build
everywhere, which was the point of running the build unguarded.

**Prevented by:** `npm run check:workflows` (`scripts/check-workflows.mjs`),
in `npm run check`. It fails any `actions/upload-artifact` step with no
`retention-days`. Setting it to `90` explicitly passes — the goal is that the
number is a decision, not a default nobody saw. The repo-guard half is not
mechanised: "which events should run on which repo" is intent, not a rule a
script can infer.

**Also worth knowing:** the check's own first run reported a false positive on
the one step written as `- name:` with `uses:` on the next line — it read the
step's indent off the `uses:` line and treated `with:` as the start of the next
step. Caught only because the defect was planted deliberately in *both* step
shapes. One shape passing is not the gate working.

---

### Adding a workspace without regenerating the lock file breaks every workflow

**Symptom:** Hourly mail, *"Deploy DS site (website + Storybook) to GitHub Pages:
Some jobs were not successful"* — the same subject line as the storage-quota
entry above, and a different cause. Every local check is green: `npm run check`,
`npm run build:site`, `npm run build:pages` all pass. The run log fails at the
very first step, before any build:

```
npm error `npm ci` can only install packages when your package.json and
npm error package-lock.json or npm-shrinkwrap.json are in sync.
npm error Missing: @dhcw/sr-blazor@0.2.1-rc.0 from lock file
```

**Why:** `packages/blazor` was added to the root `workspaces` array without
running `npm install` to regenerate `package-lock.json`. `npm ci` refuses to
install anything at all when the two disagree — it is not a warning and there is
no partial install — so *every* workflow that starts with `npm ci` fails at step
one. That is all of them: Pages, NuGet, releases.

Three things hide it:

1. **Local builds never notice.** `npm install` repairs the lock as a side
   effect of running, and every local build afterwards uses an already-linked
   `node_modules`. Only a clean `npm ci` compares the two files.
2. **The error names the package, not the omission.** "Missing @dhcw/sr-blazor
   from lock file" reads as a broken dependency, when the actual mistake is one
   line absent from an array in `package.json`.
3. **It arrives as the hourly schedule**, so the mail is attached to a
   scheduled run rather than to the commit that caused it, and it looks like
   infrastructure rather than a diff.

**Fix:** `npm install --package-lock-only` and commit the lock in the *same*
change that touches `workspaces` or bumps a workspace version.

**Prevented by:** `npm run check:versions` (`scripts/check-versions.mjs`), in
`npm run check`. It now compares the lock against the manifests offline, in
milliseconds, and fails on all four drift shapes: a workspace in `package.json`
but not the lock, a stale workspace left in the lock, a version bump that never
reached the lock, and an internal range that disagrees between the two. The
script already *told* you to run `npm install --package-lock-only`; it just
never checked that anyone did.

Verified by planting each of the four defects and confirming a failure, and by
confirming `npm ci --dry-run` calls the same state fatal.

---

### SVG arc flags may run into the next number, and a check can mis-read both sides

**Symptom:** After pinning Lucide, `verify-icons.mjs` reported four icons whose
emitted XAML geometry "differs" from the source — with diffs full of `NaN`:

```
SrIconLocationRoom: geometry differs
  source:  … NaN,NaN 10.268,3 7,3 arc:2,2,0,0,
  emitted: … NaN,NaN arc:10.268,3,NaN,7,NaN 2,
```

**Why:** In an elliptical arc, the large-arc and sweep flags are single digits,
and the SVG grammar lets them run straight into the following number with no
separator. Lucide now emits arcs that way:

```
a2 2 0 012.36-1.968     is   a 2 2 0 0 1 2.36 -1.968
a2 2 0 00-2 2           is   a 2 2 0 0 0 -2 2
```

Every other command takes plain numbers, so the obvious tokeniser — one regex
matching command letters or numbers — is correct everywhere except arcs, where
it reads `00` as a single token and shifts every remaining argument by one:

```
naive     : ["a","2","2","0","00","-2","2","v","16"]
arc-aware : ["a","2","2","0","0","0","-2","2","v","16"]
```

**The part worth remembering:** this did not fail loudly. `verify-icons.mjs`
parses the source geometry and the emitted geometry with *the same function*, so
when both sides mis-parsed a path identically they agreed and the check passed.
`action/eye` shipped like that. Ten icons in the set carry the concatenated
form. The mis-parse only surfaced once the two sides diverged, on four icons
where the opening-moveto rewrite happened to shift things differently.

> **A check that can be wrong on both sides at once is not a check.** It is the
> same lesson as "a gate that checks the source and trusts the toolchain",
> arrived at from the other direction: here the gate checked both artefacts, but
> through one shared flaw. When a comparison derives both sides through the same
> code, ask what a bug in that code would do — if the answer is "they still
> match", the comparison proves nothing.

This also reached the shipped artefact. `Icons.xaml` took `d` verbatim, so the
concatenated form was handed to XAML's own path parser, which reads those flags
as numbers too.

**Fix:** `packages/maui/svg-path.mjs` — one arc-aware tokeniser, used by both
the emitter and the verifier. Path data is normalised before emission so flags
are always separate tokens, which is unambiguous to any conformant parser. The
moveto rewriter, which carried its own copy of the number grammar and had the
same latent bug, now runs on normalised data and is one line.

**Prevented by:** `node verify-icons.mjs` in the MAUI build, which now compares
geometry parsed correctly — it went from 4 false mismatches to 146 icons
verified identical. Proven by tokenising a real 1.41.0 arc path both ways and
showing the naive tokeniser produce `"00"`.

---

### `npm publish --dry-run` does not tell you the version is already published

**Symptom:** the release workflow's pre-flight passes cleanly, then the real
publish fails:

```
403 Forbidden - You cannot publish over the previously published versions: 0.2.1-rc.0
```

**Why:** `npm publish --dry-run` validates the *tarball* — files, fields, size —
entirely locally. It never asks the registry what exists. So a re-publish looks
healthy right up to the moment it is refused.

Two things make this worse than a wasted run:

1. **npm never accepts that version again.** Unpublish is available for 72 hours,
   and even then the version number is burned. There is no "try again".
2. **There is no transaction across packages.** The release publishes four. The
   first can succeed and the second fail, leaving a half-release that can be
   neither completed nor undone.

The setup is easy to walk into: a release candidate is published, work continues
for a fortnight, and the version in `package.json` is still the one already on
the registry. Everything local passes — `check:versions` only checks the repo
against itself, and it is perfectly consistent at a version that happens to be
taken.

**Prevented by:** the pre-flight in `release-packages.yml` now asks the registry
directly (`npm view "@dhcw/sr-$p@$VERSION" version`) for every package before
publishing any, and fails with the bump procedure spelled out. Verified against
the live registry both ways: it reports 0.2.1-rc.0 as taken, and 0.3.0 as free.

**The rule:** a version is a claim about the registry, and only the registry can
confirm it. Local checks establish that the repository agrees with itself — a
different question, and not the one that stops a burned version.

---

### *Release packages* creates the tag, and NuGet still does not publish

**Symptom:** after *Release packages*, the `v<version>` tag and npm packages
exist, but no NuGet run happened, although `publish-nuget.yml` is set to run on
`push: tags: ['v*']`. Looking for a "Publish NuGet" action finds nothing.

**Why:** a tag created with the workflow's own `GITHUB_TOKEN` never triggers
another workflow (GitHub blocks it to prevent loops). And the workflow's name in
the Actions list is **Publish the .NET packages to GitHub Packages**, not
"Publish NuGet", which is what the handoff called it until 0.6.0.

**Fix:** run *Publish the .NET packages to GitHub Packages* by hand with the
same tag, after *Release packages*. The handoff's Releasing note says so.

**Prevented by:** nothing mechanical; the handoff note. Making it automatic would
need the release workflow to dispatch it, or a token that is not `GITHUB_TOKEN`.

---

### A release run can start on a mirror that has not received the version bump

**Symptom:** on 2026-09-30 *Release packages* was dispatched with tag `v0.4.0`
before the merge carrying the bump had reached the org mirror, so it started on
stale `main` with nothing to stop it.

**Why:** the mirror syncs `main` hourly, and the workflow read the version from
`package.json` without comparing it to the tag a person typed. `publish-nuget.yml`
already had that check; the npm workflow did not.

**Fix:** wait for the mirror, then run again.

**Prevented by:** the first step of `release-packages.yml`, *Check the tag matches
the package version*, fails before any build when the tag is not
`v<packages/tokens version>`. Verified both ways locally: `v0.4.0` passes on 0.4.0,
`v0.3.9` fails.

---

### Fixing a broken generator can overwrite good artwork with a bad entry

**Symptom:** `action/scan` — a framed barcode scanner, in use in Figma
prototypes — silently became a plain barcode with no frame. Nothing failed. The
only trace was one line among twelve in `git diff --stat`.

**Why:** the generator entry said `lucide: 'barcode'`, but the committed artwork
was `scan-barcode`. Those are different glyphs. The entry had been wrong for
months and it did not matter, because the generator could not run at all (see
the entry below). It was inert.

Repairing the generator made every entry live at once — including the wrong one.
A working icon was "corrected" to match a bug.

**This is the dangerous shape.** A tool that has been broken for a long time
accumulates unverified configuration behind it. Nobody checked those entries,
because nothing consumed them. Fixing the tool applies all of that at once, and
the damage looks like a routine regeneration diff.

An audit of all 106 entries against the artwork they claimed to produce found
**105 correct and one wrong.** So the fix was right, the entries were nearly all
right, and the one that was not would have quietly shipped a different icon to
every product and prototype consuming it.

**Fix:** correct the entry to `scan-barcode`; the regenerated SVG is
byte-identical to the original.

**Prevented by:** `node foundations/iconography/fetch-icons.mjs` now compares the
drawing instructions of each icon it is about to write against what is already
on disk, and **names every existing icon whose artwork would change** before
overwriting it. `--check` exits non-zero instead of writing, and runs as part of
`npm run check:icons`. Verified by replanting the exact defect
(`scan-barcode` → `barcode`) and confirming it is reported and fails.

New icons are listed separately, so a redraw of something in use never hides in
a batch of additions.

**Also worth knowing:** ten other icons genuinely changed artwork when Lucide was
pinned — `action/hold`, `comms/task`, `location/department`, `people/contact`,
four `schedule/*`, `status/success`. Those are upstream redraws of the *same*
glyph, not wrong entries, and were confirmed as such by matching each original
against every glyph in the pinned package. The check reports both kinds
identically and on purpose: only a person can tell "Lucide tidied the tick" from
"this is now a different icon".

---

### A generator in the wrong module system fails silently into hand-editing

**Symptom:** Four icons — `action/send`, `action/star`, `action/bookmark`,
`file/pin` — existed in `foundations/iconography/svg/` with no entry in the
generator that is supposed to produce every icon. Nothing reported it. The
catalogue said "119 aliases"; there were 123 SVGs.

**Why:** `fetch-icons.js` was CommonJS (`require`) in a repo whose root is
`"type": "module"` (DDR-007). Every invocation died with:

```
ReferenceError: require is not defined in ES module scope
```

So the generator had been unrunnable for months. Faced with a tool that will not
start, the reasonable thing to do is add the four SVGs by hand — which is what
happened, and it works, right up until someone runs the generator successfully
and wonders why four icons vanish from the diff.

Two things make this shape hard to spot. The failure is at *startup*, so it
never produced a partial or wrong output that would look suspicious — it just
never ran, and the committed output stayed plausible. And the workaround leaves
no trace: a hand-written SVG is indistinguishable from a generated one.

**Related:** the same generator fetched Lucide's `main` branch, so the icon set
was whatever `main` held on the day it ran. `main` has since moved ahead of the
published release — `trash-2`, `history` and `circle-help` all 404 there while
all three are in 1.41.0 — so a name check against `main` reports *working* icons
as missing. It now reads from `lucide-static`, pinned exactly and carried in the
lock file. Between the last `main` fetch and the pin, twelve glyphs had changed,
one materially: Lucide redrew `barcode` from a framed scanner to plain bars, so
`action/scan` no longer reads as "scan".

**Fix:** rename to `.mjs` and convert to ESM; pin the Lucide source.

**Prevented by:** `npm run check:icons` (`scripts/check-icons.mjs`), in
`npm run check`. It fails when an SVG on disk has no generator entry, and when a
generator entry has no SVG — so neither hand-adding an icon nor forgetting to
regenerate can pass. `npm run sync:icons --check` does the same for the
catalogue tables, which are now generated rather than typed.

**Also worth knowing:** `@dhcw/sr-icons` was not in `build:web`, `build:site` or
`build:pages` — its `build/icons.js` was committed and consumed by the web build
without ever being regenerated. So the first full site build after this change
still served the *old* 123 icons and looked convincing. It is now in all three
chains. A generated artefact that nothing regenerates is a stale artefact
waiting to happen; see the entry below.

---

### Generated files must be regenerated in CI, not trusted

`Colors.xaml` and `Icons.xaml` are committed so consumers can take them straight
from GitHub. That means a stale commit is possible.

**Prevented by:** the MAUI workflow regenerates both and fails if `git diff`
shows a change — a committed file that disagrees with its generator is a
defect, not a convenience.

---

### A line-anchored regex parser drops multi-line elements

**Symptom:** Two tokens (`ElevationRaised`, `ElevationOverlay`) were absent from
`Colors.xaml` with no error. 208 resources emitted where 210 were expected.

**Why:** They are emitted as multi-line self-closing `<Shadow … />` elements,
and the parser matched only single-line patterns anchored with `^`/`$`.

**Fix:** Parse blocks, not lines. And **count**: the mismatch was invisible
until the emitted key count was compared against the source.

---

### Concatenating SVG subpaths needs absolute movetos

**Symptom:** An icon built from several `<path>` elements renders as a scribble.

**Why:** Each `<path>` starts its own coordinate context at the origin, so a
leading relative `m` means the same as `M`. Once they become subpaths of one
geometry that stops holding — a relative moveto is measured from the previous
subpath's end point. 30 of the 120 icons open with a relative moveto.

**The trap inside the trap:** upper-casing the `m` is *not* the fix. In
`m12 5 7 7-7 7` the trailing pairs are implicit **relative** linetos inherited
from the lowercase moveto; an absolute `M` makes them absolute too and draws a
different shape. Rewrite the moveto absolute and re-attach the remainder under
an explicit relative `l`.

**Prevented by:** `packages/maui/verify-icons.mjs` walks the source form and the
emitted form and compares the absolute points each visits.

---

### Strip inline markdown only once a wrapped line is whole

**Symptom:** `scripts/guidelines-to-figma.mjs` turns a `guidelines.md` into the
sections of a Figma Guidelines panel, stripping `**bold**`, backticks and links
on the way. One bullet arrived in Figma still carrying its asterisks:
`The Figma set should be normalised to 20px`, with a `**` at each end. Every
other bullet in the same file was clean.

**Why:** the source bullet wraps across two physical lines, and the emphasis
opens on the first and closes on the second:

```
- Figma draws Card Radio's ring at 16px … matching Simple and Checkbox. **The Figma
  set should be normalised to 20px** — the deviation is recorded in `radio.css`.
```

The parser stripped each physical line as it read it, then joined the
continuation on. At strip time neither half contained a matching pair, so
`/\*\*([^*]+)\*\*/` matched nothing and both markers survived the join. The
same applies to a backtick span or a `[link](…)` broken over a line end.

**Fix:** keep the raw text while accumulating, join the continuation lines, and
run the inline-strip once per finished line — in the script, `pushLine()` stores
`{ prefix, raw }` and the strip happens in a single pass at the end.

**Prevented by:** `assertNoMarkdown()` in the same script. It scans every
emitted line for `**`, a backtick, `](` or a table pipe and exits non-zero
naming the section and the line, so the generator refuses to hand markdown
syntax to `use_figma` at all. Verified by planting an unmatched `**` and an
unmatched backtick — both caught, both named correctly; the real seven files
pass. Note that re-planting the *original* defect no longer fails the check:
the parser now joins wrapped lines before stripping, so it strips correctly.
That is the fix working, not the gate — the gate needs markdown the parser
genuinely cannot resolve.

---

### `guidelines-to-figma.mjs --figma-script` emitted a script that could not parse

**Symptom:** the generated `use_figma` script contained
`s.lines.join('` followed by a line break and `')`. Figma rejects it with
"Invalid or unexpected token", so no panel is built.

**Why:** the script is a template literal inside the generator. An escape
written in it is resolved by the *generator*, not by the script it prints, so
`'\n'` became a real newline inside a single-quoted string. It needs `'\\n'`.
Nothing ran the output, so every `--figma-script` panel since the flag was
added would have failed the same way.

**Fix:** `'\\n'` in the template (2026-09-30).

**Prevented by:** the generator compiles its own output as an async function
body — how `use_figma` runs it — and exits non-zero if it does not parse.
Verified by planting the single backslash back and confirming exit 1.

---

### Pages deploy fails now and then: "No artifacts named github-pages"

**Symptom:** an intermittent failure email, *Run failed: Deploy DS site (website
+ Storybook) to GitHub Pages - main*, often from a scheduled run. The build and
`upload-pages-artifact` steps are green; `deploy-pages` then logs
`Found 0 artifact(s)` and `No artifacts named "github-pages" were found for this
workflow run`. Re-running the job passes.

**Why:** GitHub's artifact API is eventually consistent. The upload has
finished, but the lookup straight after it sometimes does not see it yet. It is
not our build, and not the storage quota (that fails at the upload, with
`Artifact storage quota has been hit`). The hourly schedule on the org repo
turns a rare blip into a regular email.

**Fix (2026-11-26):** `deploy-pages.yml` runs `deploy-pages` with
`continue-on-error`, waits 60 seconds and tries once more only if the first
attempt failed. If the retry fails too, the job still goes red, so a real outage
is not hidden. The Pages URL is taken from whichever attempt succeeded.

**Not mechanised:** the failure cannot be planted; it depends on GitHub's API
timing. If it still fails after the retry, check githubstatus.com, then re-run.

---

### The npm token expires every 90 days

**Symptom:** *Release packages* with `publish_npm` ticked fails at the npm
publish step with a 401 or 403, or stops at **Pre-flight the npm publish** with
"NPM_TOKEN is not set on this repository". Nothing reaches npm; NuGet is
unaffected.

**Why:** the workflow publishes with the `NPM_TOKEN` secret on the **DHCW org
repo** (it only runs there). That secret is an npm **granular access token**,
and npm caps tokens that can publish at **90 days**. Current token added
**7 Dec 2026**, so it expires around **7 Mar 2027**.

**Fix:** make a new token and replace the secret. Never paste a token into a
chat, a file or a commit.

1. **npmjs.com**, signed in as an account that can publish `@dhcw`: avatar →
   **Access Tokens** → **Generate New Token** → **Granular Access Token**.

   | Field | Set to |
   |---|---|
   | Token name | e.g. `SR design system – GitHub release` |
   | Bypass two-factor authentication | **Ticked** — the release runs unattended and cannot enter a code |
   | Expiration | 90 days, the longest npm allows |
   | Allowed IP ranges | Empty — GitHub's runners have no fixed addresses |
   | Packages and scopes | **Read and write**, on the `@dhcw` scope (or `sr-tokens`, `sr-icons`, `sr-web`, `sr-react`) |
   | Organizations | No access |

   Copy the token straight away; npm shows it once.
2. **GitHub**: `DHCW-Digital-Health-and-Care-Wales/single-record-design-system`
   (not a personal fork) → **Settings → Secrets and variables → Actions** →
   **Repository secrets** → `NPM_TOKEN` → **Update** → paste → **Update secret**.
   If it is not listed there, it is under **Organization secrets** and needs an
   org admin. No **Settings** tab means you are not an admin on the repo.
3. **Delete the expired token** on npm, and **set a reminder** a week before the
   new expiry. Update the date in this entry.

There is no dry run: the next release with `publish_npm` uses the new token, and
the pre-flight step stops before publishing if the secret is empty.

**Longer term:** npm *trusted publishing* lets GitHub Actions publish with no
stored token, so nothing expires. The workflow already has `id-token: write`
for provenance. It needs each package configured on npmjs.com and a DDR first.

**Not mechanised:** npm does not expose a token's expiry to the workflow, so the
reminder is the only warning.

---

## Testing & verification

### Prove a check fails before trusting that it passes

Every gate in this repo was verified by planting the defect it targets:

| Check | Planted defect | Result |
|---|---|---|
| `verify-icons.mjs` | the naive `m` → `M` fix | 40 icons reported, with wrong coordinates |
| `verify-xaml.mjs` | typo'd resource key, typo'd StyleClass, unclosed tag, literal colour | all four, correct line numbers |
| `verify-xaml.mjs` comments | the exact `--` that broke CI | caught at the right line |
| MAUI literal-colour check | a planted `#FF0000` | **initially passed** — the first version only matched named colour attributes, not `Value="…"` |
| `guidelines-to-figma.mjs` `assertNoMarkdown()` | the original wrapped-emphasis bullet | **passed, correctly** — the parser fix resolves it, so it is no longer a defect. Re-planted as an *unmatched* `**` and an unmatched backtick: both caught, section and line named |

That last row is the argument for the practice. A check nobody has seen fail is
a check nobody knows works — and the row above it is the other half of the
lesson: planting a defect the code now handles proves the fix, not the gate.
