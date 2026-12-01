/**
 * DHCW Single Record Design System: website build.
 *
 * A real implementation of the design system: every page consumes the BUILT
 * token artifact (packages/tokens/build) and the actual reference component CSS
 * (packages/web/src). No colour/size/space is ever hardcoded. Zero runtime deps.
 *
 * Chrome follows the approved Figma page template:
 *   Masthead  utility row (Report an issue, Cymraeg) + main row (logo, nav, search)
 *   Layout    per-section sidebar + content column
 *
 * The published site is documentation plus copyable code. It carries no trace of
 * how the system is built or governed: no decision-record references, no source
 * file paths, no internal standards documents.
 */
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, relative, sep } from 'node:path';
import { posix as posixPath } from 'node:path';
import { iconMarkup, iconNames } from '../icons/build/icons.js';
import { logoFullSrc } from '../web/src/assets/logo.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');
const TOKENS = resolve(ROOT, 'packages', 'tokens', 'build');
const DIST = resolve(__dirname, 'dist');

// Every showcase preview, in build order. addPage() claims the ones rendered
// since the previous page, so each page knows its own live examples. The AI
// guide (buildAiGuide) uses them as the reference markup for each component.
const SHOWCASE_LOG = [];

// Where the site is published. Used for absolute links in files people take away
// (the AI guide), where a relative link would point nowhere.
const SITE_BASE = 'https://dhcw-digital-health-and-care-wales.github.io/single-record-design-system/';

// ── Intake URLs ───────────────────────────────────────────────────────────────
// One Microsoft Form, two conditional paths: its first question sends the person
// down "report an issue" or "request a component or change". Both links below
// therefore point at the same URL — the form does the routing, so a person who
// picks the wrong entry point is not sent back to start again.
// Question set and intro copy: docs/feedback-form.md.
const FEEDBACK_FORM_URL = 'https://forms.cloud.microsoft/e/ZzpYn3F8Y8';
const REPORT_ISSUE_URL = FEEDBACK_FORM_URL;
const CONTRIBUTION_URL = FEEDBACK_FORM_URL;

// A placeholder that ships is a dead link on every page of the site, and the
// build is the only thing that sees every page. Cheaper than remembering.
for (const [name, url] of Object.entries({ FEEDBACK_FORM_URL, REPORT_ISSUE_URL, CONTRIBUTION_URL })) {
  if (/REPLACE|example\.com|TODO/i.test(url) || !/^https?:\/\//.test(url)) {
    throw new Error(`${name} is not a real URL yet: ${url}`);
  }
}
const STORYBOOK_URL = 'storybook/index.html'; // reachable, not in the primary nav

// ── Prototypes ────────────────────────────────────────────────────────────────
// Prototypes are embedded live via Sandpack (DDR-019), not StackBlitz: Sandpack
// takes files directly rather than cloning a GitHub repo, so the embed has no
// dependency on repo visibility at all. The files it runs are assembled below
// from this repo's REAL source at every site build — never hand-copied — so
// there is no vendored code to drift out of sync.
const REACT_SRC = resolve(ROOT, 'packages', 'react', 'src');
const WEB_SRC = resolve(ROOT, 'packages', 'web', 'src');

// The release the install instructions point at. Read from the package that
// is actually published, so the tag on this page cannot drift from the tarballs
// the release workflow produces.
const RELEASE_VERSION = JSON.parse(
  readFileSync(resolve(ROOT, 'packages', 'web', 'package.json'), 'utf8')
).version;
const RELEASE_TAG = `v${RELEASE_VERSION}`;
const RELEASE_BASE =
  `https://github.com/DHCW-Digital-Health-and-Care-Wales/single-record-design-system/releases/download/${RELEASE_TAG}`;

// A prerelease publishes under the `next` dist-tag, so the install line on this
// page has to carry it or a reader copies a command that resolves to something
// else. Derived from the version rather than typed, for the same reason the
// version itself is: the release workflow derives its dist-tag the same way.
const IS_PRERELEASE = RELEASE_VERSION.includes('-');
const NPM_TAG = IS_PRERELEASE ? '@next' : '';
const NPM_PKGS = ['tokens', 'icons', 'web', 'react'].map((n) => `@dhcw/sr-${n}${NPM_TAG}`);
const NPM_INSTALL = `npm install ${NPM_PKGS.join(' ')}`;
const RELEASE_DEPENDENCIES = `<div class="codepanel"><pre><code>"dependencies": {
${['tokens', 'icons', 'web', 'react']
  .map((n) => `  ${(JSON.stringify('@dhcw/sr-' + n) + ':').padEnd(19)} "${RELEASE_BASE}/dhcw-sr-${n}-${RELEASE_VERSION}.tgz"`)
  .join(',\n')}
}</code></pre></div>`;

const ICONS_PKG = resolve(ROOT, 'packages', 'icons');

// packages/react's own package.json "exports" map is the existing source of
// truth for componentName → file path (the package.json "exports" map predates
// several components — Tag, Select, Autocomplete — and is missing entries, so
// it isn't reliable here).
/* Counted from the source, not typed in, so the "get the files" page cannot
   claim a component count the bundle does not have. */
const WEB_COMPONENT_COUNT = readdirSync(WEB_SRC, { withFileTypes: true })
  .filter((d) => d.isDirectory() && existsSync(resolve(WEB_SRC, d.name, `${d.name}.css`))).length;

const REACT_INDEX_SRC = readFileSync(resolve(REACT_SRC, 'index.js'), 'utf8');
const REACT_FILE_BY_NAME = {};
for (const m of REACT_INDEX_SRC.matchAll(/export\s*\{\s*default as (\w+)\s*\}\s*from\s*['"](\.\/[\w./-]+\.jsx)['"]/g)) {
  const [, name, relPath] = m;
  REACT_FILE_BY_NAME[name] = resolve(REACT_SRC, relPath.replace(/^\.\//, ''));
}

/**
 * Walk the real dependency graph starting from a set of top-level component
 * names, following relative `.jsx` imports and inlining every `@dhcw/sr-web`
 * CSS import and the `@dhcw/sr-icons` runtime it needs. Returns a flat map of
 * Sandpack file path → contents, plus the top-level component names actually
 * reachable (for the generated barrel).
 */
function assembleDesignSystemFiles(componentNames) {
  const files = {};
  const seenReact = new Set();
  const queue = [...componentNames];
  let needsIcons = false;

  while (queue.length) {
    const name = queue.pop();
    if (seenReact.has(name)) continue;
    seenReact.add(name);
    const abs = REACT_FILE_BY_NAME[name];
    if (!abs) throw new Error(`Prototype embed: no @dhcw/sr-react export found for "${name}"`);
    let src = readFileSync(abs, 'utf8');

    // @dhcw/sr-web/src/{x}/{y}.css  ->  ../web/{y}.css   (flattened, one dir up)
    src = src.replace(/@dhcw\/sr-web\/src\/[\w-]+\/([\w.-]+\.css)/g, (_, css) => {
      files[`web/${css}`] = readFileSync(findWebCss(css), 'utf8');
      return `../web/${css}`;
    });

    // @dhcw/sr-icons runtime (markup lookup + its own CSS)
    if (/@dhcw\/sr-icons/.test(src)) {
      needsIcons = true;
      src = src
        .replace(/@dhcw\/sr-icons\/src\/icon\.css/g, '../icons/icon.css')
        .replace(/@dhcw\/sr-icons\/build\/icons\.js/g, '../icons/icons.js');
    }

    // Sibling react component imports, e.g. '../icon/Icon.jsx', './checkbox/Checkbox.jsx'
    src = src.replace(/from\s+['"](\.\.?\/[\w./-]+\.jsx)['"]/g, (whole, relImport) => {
      const importedAbs = resolve(dirname(abs), relImport);
      const importedName = importedAbs.split('/').pop().replace(/\.jsx$/, '');
      queue.push(importedName);
      return `from './${importedName}.jsx'`;
    });

    files[`react/${name}.jsx`] = src;
  }

  if (needsIcons) {
    files['icons/icon.css'] = readFileSync(resolve(ICONS_PKG, 'src', 'icon.css'), 'utf8');
    files['icons/icons.js'] = readFileSync(resolve(ICONS_PKG, 'build', 'icons.js'), 'utf8');
  }

  // Roboto, embedded as a data URI. The sandbox cannot resolve a relative font
  // URL and CSP blocks a remote one, so the face has to travel in the bundle —
  // otherwise the embed silently falls back and stops being a faithful preview.
  files['tokens/fonts.css'] = readFileSync(resolve(TOKENS, 'css', 'fonts.css'), 'utf8');
  files['tokens/tokens.css'] = readFileSync(resolve(TOKENS, 'css', 'tokens.css'), 'utf8');
  files['tokens/typography.css'] = readFileSync(resolve(TOKENS, 'css', 'typography.css'), 'utf8');

  // Generated barrel: only the components this prototype actually imports —
  // never the full library — so the sandbox stays proportional to what's used.
  files['react/index.js'] = componentNames
    .map((n) => `export { default as ${n} } from './${n}.jsx';`)
    .join('\n') + '\n';

  return files;
}

function findWebCss(filename) {
  // web CSS lives at packages/web/src/{component}/{component}.css — search
  // rather than guess the folder name, since it doesn't always match the file
  // stem exactly (e.g. checkbox.css also used by table.css's own import).
  const stem = filename.replace(/\.css$/, '');
  const candidate = resolve(WEB_SRC, stem, filename);
  try { readFileSync(candidate); return candidate; } catch { /* fall through */ }
  // Fallback: linear search (cheap — this runs a handful of times per build).
  for (const dir of readdirSync(WEB_SRC)) {
    const p = resolve(WEB_SRC, dir, filename);
    try { readFileSync(p); return p; } catch { /* keep looking */ }
  }
  throw new Error(`Prototype embed: could not locate web CSS file "${filename}"`);
}

/**
 * Full Sandpack `files` object for one prototype: its own App/data/styles,
 * the real design-system source it depends on (via assembleDesignSystemFiles),
 * and a generated mount file. Everything is read from source at build time —
 * nothing here is a hand-maintained copy.
 */
function buildSandpackFiles(p) {
  const dsFiles = assembleDesignSystemFiles(p.components);

  // Walk the entry file's own local imports — siblings (e.g. App.jsx importing
  // './Dashboard.jsx') and subdirectories (e.g. './shared/RowActions.jsx') —
  // so a prototype can be split across more than one folder, same
  // "read from real source, don't hand-copy" principle as
  // assembleDesignSystemFiles, just scoped to the prototype's own tree.
  // `name` is always a posix path relative to entryDir, no extension (e.g.
  // 'App', 'shared/RowActions'), so it doubles as both the queue de-dupe key
  // and the flattened Sandpack file path — directory structure is preserved,
  // not flattened to one level, so relative specifiers never need rewriting
  // beyond the .jsx -> .js extension swap.
  const files = {};
  const seenLocal = new Set();
  const queue = [p.entryFile.replace(/\.jsx$/, '')];
  // Every design-system component the prototype actually imports, collected
  // as we walk. Checked against the generated barrel below.
  const usedComponents = new Set();
  while (queue.length) {
    const name = queue.pop();
    if (seenLocal.has(name)) continue;
    seenLocal.add(name);
    let src = readFileSync(resolve(p.entryDir, `${name}.jsx`), 'utf8');
    const curDir = posixPath.dirname(name); // '.' at the top, 'shared' one level in
    const depth = curDir === '.' ? 0 : curDir.split('/').length;
    const dsPrefix = '../'.repeat(depth) || './';
    src = src.replace(
      /import\s*\{([^}]*)\}\s*from\s*['"]@dhcw\/sr-react['"]/g,
      (whole, named) => {
        named
          .split(',')
          .map((s) => s.trim().split(/\s+as\s+/)[0].trim())
          .filter(Boolean)
          .forEach((n) => usedComponents.add(n));
        return `import {${named}} from '${dsPrefix}design-system/react/index.js'`;
      }
    );
    src = src.replace(/from\s+['"](\.\.?\/[\w./-]+)\.jsx['"]/g, (whole, relImport) => {
      const resolved = posixPath.normalize(posixPath.join(curDir, relImport));
      queue.push(resolved);
      return `from '${relImport}.js'`;
    });
    files[`/${name}.js`] = src;
  }

  // The component list on each PROTOTYPES entry is hand-maintained, so it
  // drifts the moment a prototype starts using a component nobody added to
  // it. The embed then builds cleanly and fails at runtime in the browser,
  // on the published site, with an undefined component — which is how a
  // missing Footer shipped. Fail the build here instead.
  const missing = [...usedComponents].filter((n) => !dsFiles[`react/${n}.jsx`]);
  if (missing.length > 0) {
    throw new Error(
      `Prototype "${p.slug}" imports ${missing.join(', ')} from @dhcw/sr-react, but `
      + `${missing.length === 1 ? 'it is' : 'they are'} not in its \`components\` list in `
      + `PROTOTYPES. Add ${missing.length === 1 ? 'it' : 'them'} so the embed ships the source.`
    );
  }

  files['/data.js'] = readFileSync(resolve(p.entryDir, 'data.js'), 'utf8');
  files['/styles.css'] = readFileSync(resolve(p.entryDir, 'app.css'), 'utf8');
  files['/index.js'] = `import React from 'react';
import { createRoot } from 'react-dom/client';
import './design-system/tokens/fonts.css';
import './design-system/tokens/tokens.css';
import './design-system/tokens/typography.css';
import './styles.css';
import App from './App.js';

createRoot(document.getElementById('root')).render(<App />);
`;
  for (const [key, contents] of Object.entries(dsFiles)) {
    files[`/design-system/${key}`] = contents;
  }
  return files;
}

const PROTOTYPES = [
  {
    slug: 'case-note-tracking',
    title: 'Case Note Tracking',
    // One sentence: what the product is, not what has been built of it. The
    // build state is the Status line beneath it, and the detail of which
    // screens exist belongs in the handoff, not on a card.
    summary: 'The Welsh Patient Administration System module that tracks the storage, request and '
      + 'transfer of patient case notes across NHS Wales health boards.',
    status: 'In progress',
    entryDir: resolve(ROOT, 'products', 'case-note-tracking', 'prototype', 'src'),
    entryFile: 'App.jsx',
    components: ['Navigation', 'Header', 'Footer', 'PatientBanner', 'Autocomplete', 'Table', 'Modal', 'Button', 'Select', 'Input', 'Checkbox', 'SegmentedControl', 'RadioGroup', 'Radio', 'Tag', 'Icon'],
    startScript: 'dev:prototype',
  },
];

// ─── Markdown → HTML (subset used by our guideline docs) ──────────────────────
function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function inline(s) {
  let out = esc(s);
  out = out.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, h) => `<a href="${h}">${t}</a>`);
  out = out.replace(/\*\*([^*]+)\*\*/g, (_, b) => `<strong>${b}</strong>`);
  // Emphasis. Must run after bold so `**x**` is already consumed. Without it the
  // asterisks printed literally on the page — "To *submit* a choice".
  out = out.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, (_, pre, e) => `${pre}<em>${e}</em>`);
  return out;
}
function renderMarkdown(md) {
  const lines = md.replace(/\r/g, '').split('\n');
  const html = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i++; continue; }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { html.push(`<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^---+\s*$/.test(line)) { html.push('<hr>'); i++; continue; }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) { buf.push(lines[i].replace(/^>\s?/, '')); i++; }
      html.push(`<blockquote>${renderMarkdown(buf.join('\n'))}</blockquote>`);
      continue;
    }
    if (/^\|/.test(line) && i + 1 < lines.length && /^\|[\s:|-]+\|?\s*$/.test(lines[i + 1])) {
      const parseRow = (r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = parseRow(lines[i]); i += 2;
      const body = [];
      while (i < lines.length && /^\|/.test(lines[i])) { body.push(parseRow(lines[i])); i++; }
      const thead = `<thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead>`;
      const tbody = `<tbody>${body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody>`;
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }
    if (/^\s*([-•])\s+/.test(line)) {
      const items = [];
      while (i < lines.length) {
        if (/^\s*([-•])\s+/.test(lines[i])) { items.push(lines[i].replace(/^\s*([-•])\s+/, '')); i++; continue; }
        if (items.length && /^\s+\S/.test(lines[i]) && !/^\s*[-•]\s/.test(lines[i])) { items[items.length - 1] += ' ' + lines[i].trim(); i++; continue; }
        break;
      }
      html.push(`<ul>${items.map((it) => `<li>${inline(it)}</li>`).join('')}</ul>`);
      continue;
    }
    const buf = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>\s?|\||\s*[-•]\s|---+\s*$)/.test(lines[i])) { buf.push(lines[i]); i++; }
    html.push(`<p>${inline(buf.join(' '))}</p>`);
  }
  return html.join('\n');
}

/**
 * Drop a guidelines document's leading `# Title`.
 *
 * Every guidelines.md opens with the component's name. On a page that already
 * carries that name as its own h1 — which is now every component and pattern
 * page — rendering it again puts two h1s on the document and repeats the title
 * halfway down. The rest of the document's headings start at h2, so they nest
 * correctly under the page title once this one is removed.
 */
function stripLeadingH1(md) {
  return md.replace(/^\s*#\s+.*(\r?\n)+/, '');
}

/**
 * publicise(md)
 *
 * Guideline documents are written for the team and cite decision records, source
 * files and internal standards. None of that belongs on the published site, so it
 * is stripped here rather than duplicating every document in two versions.
 */
function publicise(md) {
  const out = [];
  const lines = md.replace(/\r/g, '').split('\n');
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    // Drop the document metadata table (Type / Status / Reference / Figma / Last updated).
    if (/^\|\s*\|\s*\|\s*$/.test(line)) {
      while (i < lines.length && /^\|/.test(lines[i])) i++;
      continue;
    }
    // Drop any table row that only exists to point at internal sources.
    if (/^\|\s*\*\*(Reference|Figma|Related standards|Status|Type|Last updated)\*\*/.test(line)) { i++; continue; }
    out.push(line);
    i++;
  }

  let text = out.join('\n');

  // Nothing below may consume a newline: removals use [ \t]* so neighbouring list
  // items and paragraphs never get merged together.

  // 0. Unwrap links to internal source files first, so later rules see plain text.
  text = text.replace(/\[([^\]]+)\]\([^)]*\.(?:md|json)(?:#[^)]*)?\)/g, '$1');

  // 1. List items that are nothing but a pointer, i.e. the reference is the item's
  //    subject. An item with real content that merely ends in a pointer is kept;
  //    rule 2 trims the pointer sentence off it.
  text = text.replace(/^[ \t]*[-•][ \t]*\[?DDR-\d+[^\n]*\n?/gm, '');
  text = text.replace(/^[ \t]*[-•][ \t]*`?[\w/.-]*\.(?:md|json)`?[^\n]*\n?/gm, '');

  // 2. Whole sentences that exist only to cite a decision record or a source file.
  text = text.replace(/[ \t]*\bSee\b[^.\n]*(?:DDR-\d+|\.(?:md|json))[^.\n]*\.?/gi, '');
  text = text.replace(/^[ \t]*Full [^\n]*\.(?:md|json)[^\n]*\n?/gm, '');

  // 3. Remaining citations, keeping the prose they sit inside.
  text = text.replace(/[ \t]*\((?:see[ \t]+)?DDR-\d+[^)]*\)/gi, '');
  text = text.replace(/[ \t]*\(UI Standards #\d+\)/g, '');
  text = text.replace(/[ \t]*\bDDR-\d+[ \t]*/g, ' ');
  text = text.replace(/[ \t]*\bUI Standards #\d+[ \t]*/g, ' ');
  // A page-anchor citation like "p.63" or "(p.63, p.71)" contains a period that is not
  // a sentence end, so a lone period followed by a digit must not stop this match.
  text = text.replace(/[ \t]*·?[ \t]*DHCW UI Standards(?:[^.\n]|\.(?=\d))*/g, '');

  // 4. Leftover inline file references.
  //
  // Not every `*.json` is an internal reference. A reader's OWN files are
  // legitimate things for a public page to name, and an install guide cannot
  // avoid saying `package.json` — stripping it turns "pinned in your
  // `package.json`, deliberately" into "pinned in your, deliberately".
  const READER_FILES = new Set([
    'package.json', 'package-lock.json', 'tsconfig.json', 'appsettings.json',
  ]);
  text = text.replace(/[ \t]*`([^`\n]*\.(?:md|json))`/g, (match, ref) =>
    READER_FILES.has(ref.split('/').pop()) ? match : '');

  // 5. Em dashes are not used anywhere on this site.
  text = text.replace(/[ \t]*—[ \t]*/g, ', ');

  // 6. Tidy the punctuation left behind by the removals.
  text = text.replace(/\(\s*\)/g, '');
  // A whole sentence stripped down to nothing leaves an orphan line with just its
  // trailing punctuation (e.g. a lone "." paragraph); drop those lines entirely.
  text = text.replace(/^[ \t]*[.,;:][ \t]*$/gm, '');
  text = text.replace(/[ \t]+([.,;:])/g, '$1');
  text = text.replace(/,[ \t]*,/g, ',');
  text = text.replace(/([.,;:])[ \t]*\1/g, '$1');
  text = text.replace(/\bthe[ \t]+(?=[.,])/g, '');
  text = text.replace(/[ \t]{2,}/g, ' ');
  text = text.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n');

  // Sections whose only content was internal references are now empty headings. Drop them,
  // along with any trailing rule that used to separate them.
  const kept = [];
  const src = text.split('\n');
  for (let j = 0; j < src.length; j++) {
    const h = src[j].match(/^(#{1,6})\s/);
    if (h) {
      let k = j + 1;
      while (k < src.length && (!src[k].trim() || /^---+\s*$/.test(src[k]))) k++;
      // Nothing under it at all, or the next thing is a heading at the same or
      // higher level. A heading followed by a *deeper* one still has content —
      // it is a parent section, and dropping it silently removed "Type: Switch"
      // and "Type: Segmented control" from the Toggles page.
      const next = k < src.length ? src[k].match(/^(#{1,6})\s/) : null;
      if (k >= src.length || (next && next[1].length <= h[1].length)) continue;
    }
    kept.push(src[j]);
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').replace(/(?:\n---+\s*)+$/, '\n');
}

// ─── token data (from the build artifact) ─────────────────────────────────────
const flat = JSON.parse(readFileSync(resolve(TOKENS, 'json', 'tokens-flat.json'), 'utf8'));
const colourEntries = Object.entries(flat).filter(([k, v]) => typeof v === 'string' && /^#/.test(v));
const toPx = (v) => {
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  if (s.endsWith('rem')) return Math.round(parseFloat(s) * 16);
  if (s.endsWith('px')) return parseFloat(s);
  const n = parseFloat(s); return Number.isFinite(n) ? (n <= 8 ? Math.round(n * 16) : n) : null;
};
const spaceEntries = Object.entries(flat)
  .filter(([k]) => /^space-\d+$/.test(k))
  .map(([k, v]) => [k, toPx(v)])
  .filter(([, px]) => px != null)
  .sort((a, b) => a[1] - b[1]);
const radiusEntries = Object.entries(flat).filter(([k]) => /^radius-\d+$/.test(k)).map(([k, v]) => [k, toPx(v)]);

// Elevation specimens, rendered from the built tokens so the page cannot drift
// from what products actually consume.
const elevationEntries = Object.entries(flat)
  .filter(([k]) => /^elevation-/.test(k))
  .map(([k, v]) => [k.replace(/^elevation-/, ''), v]);
const ELEVATION_USE = {
  raised: 'Cards and panels. Use only where a border alone will not separate a surface from its background.',
  overlay: 'Anything that floats above the page: modals, drawers, dropdown menus, tooltips.',
};
const elevationSamples = elevationEntries.map(([name, value]) => `
  <figure class="elevation">
    <div class="elevation__chip" style="box-shadow: var(--elevation-${name})"></div>
    <figcaption>
      <code>--elevation-${name}</code>
      <span class="elevation__value">${value}</span>
      <span class="elevation__use">${ELEVATION_USE[name] || ''}</span>
    </figcaption>
  </figure>`).join('');

function swatchGrid(filterFn) {
  return `<div class="swatches">${colourEntries.filter(([k]) => filterFn(k)).map(([k, v]) =>
    `<figure class="swatch"><div class="swatch__chip" style="background: var(--${k}, ${v})"></div>
     <figcaption><code>--${k}</code><span class="hex">${v}</span></figcaption></figure>`).join('')}</div>`;
}
const typeSamples = ['heading-xl', 'heading-l', 'heading-m', 'heading-s', 'heading-xs', 'body-m', 'body-s', 'label', 'caption']
  .map((t) => `<div class="type-row"><span class="type-row__meta"><code>.sr-type-${t}</code></span>
    <span class="sr-type-${t}">The patient record is clear and legible</span></div>`).join('');
const spacingScale = spaceEntries.map(([k, px]) =>
  `<div class="space-row"><span class="space-row__meta"><code>--${k}</code> · ${px}px</span>
   <span class="space-bar" style="width: var(--${k}, ${px}px)"></span></div>`).join('');
const radiusSamples = radiusEntries.map(([k, px]) =>
  `<figure class="radius"><div class="radius__box" style="border-radius: var(--${k}, ${px}px)"></div>
   <figcaption><code>--${k}</code><span class="hex">${px}px</span></figcaption></figure>`).join('');

// ─── Navigation model ─────────────────────────────────────────────────────────
/**
 * Component stylesheets the site loads so previews render as the real component.
 *
 * ONE list, used for both the <link> tags in the shells and the copy step at the
 * bottom. These used to be three hand-maintained lists that had to agree; they
 * drifted, and the Input page shipped with every preview unstyled because
 * input.css was in none of them. Adding a component here is now the only step.
 */
const SITE_COMPONENT_CSS = [
  'button', 'table', 'patient-banner', 'header', 'footer', 'bottom-nav',
  'breadcrumbs', 'switch', 'segmented-control', 'navigation', 'input',
  'tags', 'checkbox', 'radio', 'select', 'tabs', 'search', 'stat-card', 'link',
  'inset-text', 'avatar', 'badge', 'notification-banner', 'error-summary',
  'status-indicator', 'progress-indicators', 'modal',
];
const COMPONENT_CSS_LINKS = (prefix) =>
  SITE_COMPONENT_CSS.map((c) => `<link rel="stylesheet" href="${prefix}assets/${c}.css">`).join('\n');

const SECTIONS = [
  {
    id: 'get-started', label: 'Get started', href: 'index.html',
    side: [
      { href: 'index.html', label: 'SR Design System' },
      { href: 'how-to-use.html', label: 'How to use' },
      { href: 'get-the-files.html', label: 'Get the files' },
      { href: 'get-the-files-html.html', label: 'HTML, Razor or ASP.NET', sub: true },
      { href: 'get-the-files-react.html', label: 'React', sub: true },
      { href: 'get-the-files-blazor.html', label: 'Blazor', sub: true },
      { href: 'get-the-files-maui.html', label: '.NET MAUI', sub: true },
      { href: 'get-the-files-dotnet-access.html', label: '.NET feed access', sub: true },
      { href: 'figma.html', label: 'Using Figma' },
      { href: 'storybook.html', label: 'Using Storybook' },
      { href: 'changelog.html', label: "What's new" },
      { href: 'working-with-ai.html', label: 'Working with AI' },
    ],
  },
  {
    id: 'styles', label: 'Styles', href: 'styles/typography.html',
    side: [
      { href: 'styles/typography.html', label: 'Typography' },
      { href: 'styles/colour.html', label: 'Colour' },
      { href: 'styles/spacing.html', label: 'Spacing and elevation' },
      { href: 'styles/icons.html', label: 'Icons' },
      { href: 'styles/grids.html', label: 'Grids' },
      { href: 'styles/token-translator.html', label: 'Token translator' },
    ],
  },
  {
    // Alphabetical. With six entries and more coming, "the order they were
    // built in" stops being findable; the section link opens the first one.
    id: 'components', label: 'Components', href: 'components/breadcrumbs.html',
    side: [
      { href: 'components/avatar.html', label: 'Avatar' },
      { href: 'components/badge.html', label: 'Badge' },
      { href: 'components/breadcrumbs.html', label: 'Breadcrumbs' },
      { href: 'components/button.html', label: 'Buttons' },
      { href: 'components/checkbox.html', label: 'Checkbox' },
      { href: 'components/error-summary.html', label: 'Error summary' },
      { href: 'components/footer.html', label: 'Footer' },
      { href: 'components/header.html', label: 'Header' },
      { href: 'components/input.html', label: 'Input' },
      { href: 'components/inset-text.html', label: 'Inset text' },
      { href: 'components/link.html', label: 'Link' },
      { href: 'components/navigation.html', label: 'Navigation' },
      { href: 'components/notification-banner.html', label: 'Notification banner' },
      { href: 'components/progress-indicators.html', label: 'Progress indicators' },
      { href: 'components/radio.html', label: 'Radio' },
      { href: 'components/search.html', label: 'Search' },
      { href: 'components/select.html', label: 'Select' },
      { href: 'components/stat-card.html', label: 'Stat card' },
      { href: 'components/tabs.html', label: 'Tabs' },
      { href: 'components/table.html', label: 'Tables' },
      { href: 'components/tags.html', label: 'Tags' },
      { href: 'components/toggles.html', label: 'Toggles' },
    ],
  },
  {
    // Patterns behaves like Components: the nav entry opens the first pattern
    // directly. No overview page — with one pattern it was a card pointing at
    // the only sibling in the sidebar.
    id: 'patterns', label: 'Patterns', href: 'patterns/patient-banner.html',
    side: [
      { href: 'patterns/dialogs.html', label: 'Dialogs' },
      { href: 'patterns/patient-banner.html', label: 'Patient banner' },
      { href: 'patterns/patient-search.html', label: 'Patient search' },
    ],
  },
  {
    id: 'prototypes', label: 'Prototypes', href: 'prototypes.html',
    side: [
      { href: 'prototypes.html', label: 'Overview' },
      ...PROTOTYPES.map((p) => ({ href: `prototypes/${p.slug}.html`, label: p.title })),
    ],
  },
  { id: 'contributions', label: 'Contributions', href: 'contributions.html' },
];

const ICON_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a15 15 0 0 1 0 18a15 15 0 0 1 0-18"/></svg>';
const ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>';

function shell({ title, prefix, sectionId, activeHref, body, extraHead = '', extraScript = '' }) {
  const section = SECTIONS.find((s) => s.id === sectionId);
  const topnav = SECTIONS.map((s) =>
    `<a href="${prefix + s.href}"${s.id === sectionId ? ' aria-current="page"' : ''}>${s.label}</a>`).join('');
  const sidebar = section && section.side
    ? `<nav class="sidebar" aria-label="${section.label}">
        <div class="sidebar__inner">
          <p class="sidebar__title">${section.label}</p>
          ${section.side.map((n) =>
            `<a href="${prefix + n.href}"${n.sub ? ' class="sidebar__sub"' : ''}${n.href === activeHref ? ' aria-current="page"' : ''}>${n.label}</a>`).join('')}
        </div>
       </nav>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Single Record Design System</title>
<link rel="stylesheet" href="${prefix}assets/fonts.css">
<link rel="stylesheet" href="${prefix}assets/tokens.css">
<link rel="stylesheet" href="${prefix}assets/typography.css">
${COMPONENT_CSS_LINKS(prefix)}
<link rel="stylesheet" href="${prefix}assets/icon.css">
<link rel="stylesheet" href="${prefix}assets/site.css">
${extraHead}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="masthead">
  <div class="masthead__row masthead__utility">
    <a href="${prefix}changelog.html">What's new</a>
    <a href="${REPORT_ISSUE_URL}" target="_blank" rel="noopener">Report an issue</a>
    <button id="lang" class="lang-toggle" type="button" aria-pressed="false" data-en="Cymraeg" data-cy="English">${ICON_GLOBE}<span>Cymraeg</span></button>
  </div>
  <div class="masthead__row masthead__main">
    <a class="masthead__brand" href="${prefix}index.html">
      <img src="${prefix}assets/dhcw-logo-white.png" alt="GIG Cymru NHS Wales, Digital Health and Care Wales" width="155" height="48">
    </a>
    <nav class="primary-nav" aria-label="Primary">${topnav}</nav>
    <div class="search">
      <label class="sr-only" for="site-search">Search the design system</label>
      <div class="search__field">
        <span class="search__icon">${ICON_SEARCH}</span>
        <input id="site-search" class="search__input" type="search" autocomplete="off"
               role="combobox" aria-expanded="false" aria-controls="search-results" aria-autocomplete="list"
               placeholder="Type here to begin search">
      </div>
      <div id="search-results" class="search__panel" role="listbox" aria-label="Search results" hidden></div>
    </div>
  </div>
</header>
<div class="layout${sidebar ? '' : ' layout--nosidebar'}">
  ${sidebar}
  <main id="main" class="content">
${body}
  </main>
</div>
<footer class="site-footer">
  <p>DHCW Single Record Design System. Rendered from the built design tokens and reference components.
     <a href="${REPORT_ISSUE_URL}" target="_blank" rel="noopener">Report an issue</a>.</p>
</footer>
<script>window.__PREFIX__=${JSON.stringify(prefix)};</script>
<script src="${prefix}assets/search-index.js"></script>
<script src="${prefix}assets/site.js"></script>
${extraScript}
</body>
</html>`;
}

/**
 * Minimal page shell with no masthead, primary nav, sidebar or footer — just
 * the token/component CSS and the body. Used for prototype embeds: the point
 * of their own bar (back-link, title, Preview/Code toggle) is to BE the only
 * navigation chrome, filling the browser viewport the way the real product
 * eventually will, not to sit inside another layer of site navigation.
 */
function bareShell({ title, prefix, body, extraHead = '', extraScript = '' }) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Single Record Design System</title>
<link rel="stylesheet" href="${prefix}assets/fonts.css">
<link rel="stylesheet" href="${prefix}assets/tokens.css">
<link rel="stylesheet" href="${prefix}assets/typography.css">
${COMPONENT_CSS_LINKS(prefix)}
<link rel="stylesheet" href="${prefix}assets/icon.css">
<link rel="stylesheet" href="${prefix}assets/site.css">
${extraHead}
</head>
<body class="bare">
${body}
<script>window.__PREFIX__=${JSON.stringify(prefix)};</script>
${extraScript}
</body>
</html>`;
}

// ─── shared building blocks ───────────────────────────────────────────────────
// Framework tabs: one order and one treatment on every page.
const FRAMEWORKS = ['HTML', 'React', 'Blazor', 'MAUI'];

/** JSON for embedding inside a <script> block: `<` is escaped so a snippet
 *  containing `</script>` can never terminate the tag early. */
const jsonForScript = (v) => JSON.stringify(v).replace(/</g, '\\u003c');

/**
 * Build-time check: every React snippet on this site must use props the React
 * component actually has.
 *
 * These snippets are written by hand next to the preview, and a component's
 * props move. The Button page said `<Button variant="primary">` while the
 * component's prop is `type` — copying that snippet gave you a button that
 * silently ignored the variant. A doc snippet that does not work is worse than
 * no snippet, because the reader has no reason to doubt it.
 *
 * The check is deliberately shallow: it reads the destructured parameter names
 * out of the component's own source and compares them with the attribute names
 * in the snippet. It cannot tell you a value is wrong, only that a prop does
 * not exist. That is the failure that actually happens.
 */
const REACT_PROPS_CACHE = {};
function reactPropsOf(name) {
  if (name in REACT_PROPS_CACHE) return REACT_PROPS_CACHE[name];
  const file = REACT_FILE_BY_NAME[name];
  if (!file || !existsSync(file)) return (REACT_PROPS_CACHE[name] = null);
  const src = readFileSync(file, 'utf8');
  const sig = new RegExp(`function\\s+${name}\\s*\\(`).exec(src);
  if (!sig) return (REACT_PROPS_CACHE[name] = null);
  // Walk from the first "{" after the signature to its matching "}".
  const open = src.indexOf('{', sig.index + sig[0].length);
  if (open === -1) return (REACT_PROPS_CACHE[name] = null);
  let depth = 0, end = -1;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') { depth--; if (depth === 0) { end = i; break; } }
  }
  if (end === -1) return (REACT_PROPS_CACHE[name] = null);
  const block = src.slice(open + 1, end);
  // Top-level keys only: skip anything nested inside a default value.
  const props = new Set();
  let d = 0, token = '';
  for (const ch of block) {
    if ('{[('.includes(ch)) d++;
    else if ('}])'.includes(ch)) d--;
    if (d === 0) {
      if (ch === ',' || ch === '=' || ch === '\n') {
        const t = token.trim();
        if (/^\w+$/.test(t)) props.add(t);
        if (ch !== '=') token = '';
        else token = '';
        continue;
      }
      token += ch;
    }
  }
  const t = token.trim();
  if (/^\w+$/.test(t)) props.add(t);
  return (REACT_PROPS_CACHE[name] = props);
}

/**
 * The MAUI counterpart of the React prop check below.
 *
 * A MAUI snippet is XAML, and the thing that silently rots in XAML is a
 * `{StaticResource ...}` naming a key that no longer exists — it throws at page
 * parse time in the consuming app, long after anyone copied it from here. So
 * every resource a MAUI snippet references must resolve against what
 * @dhcw/sr-maui actually ships (DDR-021).
 *
 * Deliberately shallow, same as the React check: it cannot tell you a value is
 * wrong, only that a name does not exist. That is the failure that happens.
 */
const MAUI_RESOURCES = (() => {
  const known = new Set();
  // Icons.xaml is part of the contract too — it was added after this check was
  // written, so every SrIcon… reference read as a missing resource until it was
  // listed here.
  for (const f of ['Colors.xaml', 'Styles.xaml', 'Icons.xaml']) {
    const p = resolve(ROOT, 'packages', 'maui', f);
    if (!existsSync(p)) return null; // package not built yet — skip rather than fail
    for (const m of readFileSync(p, 'utf8').matchAll(/x:Key="([^"]+)"/g)) known.add(m[1]);
  }
  return known;
})();

function checkMauiSnippet(panelId, code) {
  if (!MAUI_RESOURCES) return;
  const seen = new Set();
  for (const m of code.matchAll(/\{StaticResource\s+([^}]+?)\s*\}/g)) {
    const name = m[1].trim();
    if (seen.has(name) || MAUI_RESOURCES.has(name)) continue;
    seen.add(name);
    snippetProblems.push(
      `${panelId}: {StaticResource ${name}} — no such resource in @dhcw/sr-maui. `
      + `Add the token or style, or fix the snippet.`
    );
  }
  // A StaticResource icon string on Path.Data is silently not drawn; the
  // snippet must use {sr:Icon …} (packages/maui/IconExtension.cs).
  for (const m of code.matchAll(/\bData="\{StaticResource\s+(SrIcon\w+)\s*\}"/g)) {
    snippetProblems.push(`${panelId}: Data="{StaticResource ${m[1]}}" draws nothing in MAUI — use {sr:Icon ${m[1].replace(/^SrIcon/, '')}}.`);
  }
  for (const m of code.matchAll(/\{\w+:Icon\s+(\w+)\s*\}/g)) {
    const key = m[1].startsWith('SrIcon') ? m[1] : `SrIcon${m[1]}`;
    if (!MAUI_RESOURCES.has(key)) snippetProblems.push(`${panelId}: {sr:Icon ${m[1]}} — no such icon in @dhcw/sr-maui.`);
  }
  // Same rule the MAUI package enforces on itself: no literal colours.
  for (const m of code.matchAll(/(?:Value|Color|BackgroundColor|TextColor|Stroke|Fill|BorderColor)\s*=\s*"(#[0-9A-Fa-f]{3,8}|Red|Blue|Green|Maroon|Black|White|Gray|Grey)"/g)) {
    snippetProblems.push(`${panelId}: literal colour "${m[1]}" in a MAUI snippet — use a token.`);
  }
}

const snippetProblems = [];
/** Replace the inside of each balanced `{…}` with spaces, keeping length. */
function blankBraceExpressions(tag) {
  const out = tag.split('');
  let depth = 0;
  let quote = null;
  for (let i = 0; i < out.length; i += 1) {
    const ch = out[i];
    if (quote) {
      if (ch === quote) quote = null;
      else if (depth > 0) out[i] = ' ';
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') {
      if (depth > 0) out[i] = ' ';
      else quote = ch;
      continue;
    }
    if (ch === '{') { depth += 1; continue; }
    if (ch === '}') { depth -= 1; continue; }
    if (depth > 0) out[i] = ' ';
  }
  return out.join('');
}

function openingTagEnd(code, from) {
  let depth = 0;
  let quote = null;
  for (let i = from; i < code.length; i += 1) {
    const ch = code[i];
    if (quote) {
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { quote = ch; continue; }
    if (ch === '{') { depth += 1; continue; }
    if (ch === '}') { depth -= 1; continue; }
    if (ch === '>' && depth === 0) return i;
  }
  return code.length;
}
function checkReactSnippet(panelId, code) {
  const open = /^\s*<([A-Z]\w*)([\s>])/.exec(code.replace(/^(\s*\/\/[^\n]*\n)+/, ''));
  if (!open) return;
  const name = open[1];
  const known = reactPropsOf(name);
  if (!known) return; // not one of ours, or an unparseable signature
  // Attributes on the opening tag only, so children and nested JSX are ignored.
  //
  // `indexOf('>')` is not enough: a prop can hold a JSX element, and
  // `icon={<Icon name="…" />}` puts a `>` and a foreign `name=` INSIDE the
  // opening tag. That made the scan stop early and report the nested element's
  // props as the outer component's. Walk the tag instead, tracking quotes and
  // brace depth, and stop at the first `>` that is genuinely at depth zero.
  const tagEnd = openingTagEnd(code, open.index);
  // Blank the CONTENTS of every `{…}` expression before scanning attribute
  // names. Finding the right tag end is only half of it: `icon={<Icon
  // name="…" />}` still leaves a space-prefixed `name=` inside the slice, and
  // the attribute regex cannot tell that from a real prop.
  const attrs = blankBraceExpressions(code.slice(open.index, tagEnd));
  for (const m of attrs.matchAll(/(?:^|\s)([a-z]\w*)\s*(?:=|\s*\/?>|$)/g)) {
    const prop = m[1];
    if (!known.has(prop) && !prop.startsWith('aria') && !prop.startsWith('data')) {
      snippetProblems.push(`${panelId}: <${name} ${prop}=…> — ${name} has no prop "${prop}". `
        + `It takes: ${[...known].sort().join(', ')}`);
    }
  }
}

/**
 * Icon for a navigation card. Decorative: the card's own heading and paragraph
 * carry the meaning, so it is hidden from assistive technology rather than
 * given a name that would be read out twice.
 *
 * Icons come from the real set (`foundations/iconography/svg/`), so a name that
 * does not exist fails the build rather than rendering an empty box.
 */
function cardIcon(name) {
  if (!iconNames.includes(name)) {
    throw new Error(`cardIcon("${name}") — no such icon. See foundations/iconography/svg/.`);
  }
  return `<span class="card__icon sr-icon sr-icon--md" aria-hidden="true">${iconMarkup(name)}</span>`;
}

/** Dark code panel with framework tabs and a copy button. */
function codePanel(id, snippets) {
  if (snippets.React) checkReactSnippet(id, snippets.React);
  if (snippets.MAUI) checkMauiSnippet(id, snippets.MAUI);
  const tabs = FRAMEWORKS.map((f, idx) =>
    `<button class="codepanel__tab${idx === 0 ? ' is-active' : ''}" type="button" role="tab"
       aria-selected="${idx === 0}" data-fw="${f}" data-target="${id}">${f}</button>`).join('');
  return `<div class="codepanel" data-panel="${id}">
  <div class="codepanel__bar">
    <div class="codepanel__tabs" role="tablist" aria-label="Framework">${tabs}</div>
    <button class="codepanel__copy" type="button" data-copy="${id}">Copy code</button>
  </div>
  <pre><code id="${id}-code">${esc(snippets.HTML)}</code></pre>
</div>
<script>window.__snips=window.__snips||{};window.__snips[${jsonForScript(id)}]=${jsonForScript(snippets)};</script>`;
}

/**
 * White preview area with the dark code panel attached beneath it.
 *
 * Always aligned with the content column, like every other block on the page.
 * Pass `{ wide: true }` for a component that needs every pixel of the column —
 * it trims the preview's inner padding; it never leaves the column. See
 * `.showcase--wide` in site.css.
 */
function showcase(previewHtml, id, snippets, { wide = false } = {}) {
  SHOWCASE_LOG.push(previewHtml);
  return `<section class="showcase${wide ? ' showcase--wide' : ''}">
  <div class="showcase__preview">${previewHtml}</div>
  ${codePanel(id, snippets)}
</section>`;
}

// Accessibility table: locked column structure, SR-specific content per row.
function accessibilityTable(rows) {
  const head = `<thead><tr><th>Requirement</th><th>WCAG SC</th><th>How Single Record meets it</th><th>Test method</th></tr></thead>`;
  const body = rows.map((r) =>
    `<tr><td>${inline(r.req)}</td><td>${inline(r.sc)}</td><td>${inline(r.how)}</td><td>${inline(r.test)}</td></tr>`).join('');
  // "Accessibility requirements", not "Accessibility": every guidelines.md
  // already carries a prose "## Accessibility" section, and two identical h2s
  // on one page is just confusing. This is the testable requirements matrix.
  return `<h2>Accessibility requirements</h2><div class="table-wrap"><table class="a11y-table">${head}<tbody>${body}</tbody></table></div>`;
}

// ─── Components: Header and Footer ───────────────────────────────────────────
const HDR_ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.34-4.34"/></svg>';
const HDR_ICON_GLOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15 15 0 0 1 0 20a15 15 0 0 1 0-20"/></svg>';
const HDR_ICON_BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>';
const HDR_ICON_MENU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
// Text lockup, not the real NHS/GIG asset (trademarked raster) — same
// placeholder approach as the Case Note Tracking prototype's BRAND_LOCKUP.
const HDR_LOGO = `<span style="font: var(--sr-type-heading-xs-font); letter-spacing: var(--sr-type-heading-xs-letter-spacing); color: var(--sr-color-interactive-primary);">Single Record</span>`;

function headerBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'header', 'guidelines.md'), 'utf8')));
  const desktop1 = `<header class="sr-header">
  <div class="sr-header__utility">
    <a class="sr-header__utility-link" href="#">Report an issue</a>
    <a class="sr-header__utility-link" href="#"><span class="sr-header__utility-icon sr-icon sr-icon--xs">${HDR_ICON_GLOBE}</span><span>Cymraeg</span></a>
  </div>
  <div class="sr-header__main">
    <span class="sr-header__logo">${HDR_LOGO}</span>
    <div class="sr-header__search">
      <span class="sr-header__search-icon sr-icon sr-icon--sm">${HDR_ICON_SEARCH}</span>
      <input class="sr-header__search-input" type="search" placeholder="Type here to begin search">
    </div>
    <div class="sr-header__actions">
      <button type="button" class="sr-header__notification" aria-label="Notifications"><span class="sr-icon sr-icon--md">${HDR_ICON_BELL}</span></button>
      <div class="sr-header__avatar"><span class="sr-header__avatar-initials">AB</span><span class="sr-header__avatar-status"></span></div>
    </div>
  </div>
</header>`;
  const bar = `<header class="sr-header sr-header--bar">
  <div class="sr-header__main">
    <div class="sr-header__search">
      <span class="sr-header__search-icon sr-icon sr-icon--sm">${HDR_ICON_SEARCH}</span>
      <input class="sr-header__search-input" type="search" placeholder="Type here to begin search">
    </div>
    <div class="sr-header__cluster">
      <button type="button" class="sr-header__lang"><span class="sr-icon sr-icon--xs">${HDR_ICON_GLOBE}</span><span>Cymraeg</span></button>
      <button type="button" class="sr-header__notification" aria-label="Notifications"><span class="sr-icon sr-icon--md">${HDR_ICON_BELL}</span></button>
      <div class="sr-header__avatar"><span class="sr-header__avatar-initials">AB</span><span class="sr-header__avatar-status"></span></div>
    </div>
  </div>
</header>`;
  const mobile = `<header class="sr-header sr-header--mobile sr-header--centered">
  <div class="sr-header__main">
    <button type="button" class="sr-header__menu" aria-label="Open menu"><span class="sr-icon sr-icon--md">${HDR_ICON_MENU}</span></button>
    <span class="sr-header__logo">${HDR_LOGO}</span>
    <div class="sr-header__actions">
      <button type="button" class="sr-header__notification" aria-label="Notifications"><span class="sr-icon sr-icon--md">${HDR_ICON_BELL}</span></button>
      <div class="sr-header__avatar"><span class="sr-header__avatar-initials">AB</span><span class="sr-header__avatar-status"></span></div>
    </div>
  </div>
</header>`;
  const desktop1Snippets = {
    HTML: '<header class="sr-header">\n  <div class="sr-header__utility">…</div>\n  <div class="sr-header__main">\n    <span class="sr-header__logo">…</span>\n    <div class="sr-header__search">…</div>\n    <div class="sr-header__actions">…</div>\n  </div>\n</header>',
    React: '// The lockup is a brand asset, not a component: import the published\n// data URI and pass it as a node.\nimport { logoFullSrc } from \'@dhcw/sr-web/src/assets/logo.js\';\n\n<Header\n  variant="desktop"   // "desktop" | "desktop-2" | "mobile"\n  logo={<img src={logoFullSrc} alt="GIG Cymru NHS Wales" />}\n  initials="AB"\n  onSearch={handleSearch}\n  onReportIssue={openIssueForm}\n  onLanguageToggle={toggleWelsh}\n/>',
    Blazor: '@* @dhcw/sr-blazor ships stylesheets, not components — write the markup\n   and bind your own handlers. *@\n<header class="sr-header">\n  <div class="sr-header__utility">…</div>\n  <div class="sr-header__main">\n    <span class="sr-header__logo"><img src="@LogoSrc" alt="GIG Cymru NHS Wales" /></span>\n    <div class="sr-header__search">…</div>\n    <div class="sr-header__actions">…</div>\n  </div>\n</header>',
    MAUI: '<!-- Desktop 1 pairs with a browser-width layout MAUI does not have —\n     MAUI is mobile only (phone, tablet); see foundations/grid-and-layout.md.\n     Use the mobile type below for the MAUI header instead. -->',
  };
  const barSnippets = {
    HTML: '<header class="sr-header sr-header--bar">\n  <div class="sr-header__main">\n    <div class="sr-header__search">…</div>\n    <div class="sr-header__cluster">…</div>\n  </div>\n</header>',
    React: '<Header\n  variant="desktop-2"   // "desktop" | "desktop-2" | "mobile"\n  initials="AB"\n  org="Cardiff and Vale UHB"\n  onSearch={handleSearch}\n  onLanguageToggle={toggleWelsh}\n/>',
    Blazor: '@* Stylesheet only — no SrHeader component ships. *@\n<header class="sr-header sr-header--bar">\n  <div class="sr-header__main">\n    <div class="sr-header__search">…</div>\n    <div class="sr-header__cluster">…</div>\n  </div>\n</header>',
    MAUI: '<!-- Desktop 2 pairs with the sidebar Navigation, a browser-width pattern —\n     MAUI is mobile only (phone, tablet); see foundations/grid-and-layout.md.\n     Use the mobile type below for the MAUI header instead. -->',
  };
  const mobileSnippets = {
    HTML: '<header class="sr-header sr-header--mobile sr-header--centered">\n  <div class="sr-header__main">\n    <button class="sr-header__menu">…</button>\n    <span class="sr-header__logo">…</span>\n    <div class="sr-header__actions">…</div>\n  </div>\n</header>',
    React: '// The symbol mark, for the compact bar.\nimport { logoSymbolSrc } from \'@dhcw/sr-web/src/assets/logo.js\';\n\n<Header\n  variant="mobile"\n  showMenu\n  logo={<img src={logoSymbolSrc} alt="GIG Cymru NHS Wales" />}\n  initials="AB"\n  onMenuClick={openDrawer}\n/>',
    Blazor: '@* Stylesheet only — no SrHeader component ships. *@\n<header class="sr-header sr-header--mobile sr-header--centered">\n  <div class="sr-header__main">\n    <button type="button" class="sr-header__menu" aria-label="Open menu" @onclick="OpenDrawer">…</button>\n    <span class="sr-header__logo">…</span>\n    <div class="sr-header__actions">…</div>\n  </div>\n</header>',
    MAUI: `<Grid BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceSectionCards}, Dark={StaticResource SrColorSurfaceSectionCardsDark}}"
      ColumnDefinitions="Auto,*,Auto" Padding="16,12" MinimumHeightRequest="64">

    <Path Data="{sr:Icon NavMenu}"
          Aspect="Uniform" HeightRequest="24" WidthRequest="24"
          StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
          Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
          SemanticProperties.Description="Menu" />

    <Label Grid.Column="1" Text="Single Record" StyleClass="HeadingXs"
           HorizontalOptions="Center" VerticalOptions="Center" />

    <Path Grid.Column="2" Data="{sr:Icon NavSearch}"
          Aspect="Uniform" HeightRequest="24" WidthRequest="24"
          StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
          Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
          SemanticProperties.Description="Search" />
</Grid>`,
  };
  // Each variant is introduced before it is shown — heading, then what it is
  // and when to reach for it, then the example. The previous order (example
  // first, explanation after) left the reader looking at three near-identical
  // bars with no way to tell which one they were being shown.
  return `
<p class="breadcrumbs">Components</p>
<h1>Header</h1>
<p class="lede">The top bar of every product: identity, search, language and the user's own
controls. Three variants — two desktop, one mobile — and a product uses exactly one of them.</p>

<h2>Type: Desktop 1</h2>
<p class="muted">The full bar — utility strip ("Report an issue", Cymraeg), logo, search,
notification and avatar. The default variant, for products with no sidebar of their own. Code
value <code>desktop</code>.</p>
${showcase(desktop1, 'header-desktop', desktop1Snippets)}

<h2>Type: Desktop 2</h2>
<p class="muted">A single 80px bar, which pairs with the sidebar Navigation. It carries no logo,
because the sidebar does — and it is 64px so its bottom rule continues the sidebar's. Code value
<code>desktop-2</code>.</p>
${showcase(bar, 'header', barSnippets)}

<h2>Type: Mobile</h2>
<p class="muted">A compact 56px bar: hamburger, logo, and a reduced action cluster. No utility strip
and no search field; <code>showMenu</code> centres the logo between the hamburger and the actions,
matching Mobile 1. This is the only variant MAUI renders — MAUI is mobile only (phone, tablet), so
Desktop 1 and Desktop 2 have no MAUI equivalent (see foundations/grid-and-layout.md). Code value
<code>mobile</code>.</p>
${showcase(mobile, 'header-mobile', mobileSnippets)}
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'One header landmark per page', sc: '1.3.1', how: 'Renders a real <header> element; products must not nest a second.', test: 'Landmark review' },
    { req: 'Icon-only controls are named', sc: '4.1.2', how: 'Notification and avatar controls carry an accessible name describing the action, not the glyph.', test: 'Screen reader announce' },
    { req: 'Search field has a label', sc: '3.3.2', how: 'A real label, visually hidden via hideLabel where the design shows none — a placeholder is not an accessible name and disappears on typing.', test: 'Screen reader, type into field' },
    { req: 'Language toggle survives narrow viewports', sc: '1.4.10', how: 'Below 768px the word is dropped but the globe icon remains, so the control stays recognisable rather than becoming an empty button.', test: 'Resize to 390px' },
    { req: 'Focus visible', sc: '2.4.7', how: 'SR cyan ring on every control, offset from the bar edge so it is not clipped.', test: 'Keyboard tab' },
  ])}`;
}

function footerBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'footer', 'guidelines.md'), 'utf8')));
  const demo = `<footer class="sr-footer">
  <span class="sr-footer__version">v 0.1.0.1112</span>
  <div class="sr-footer__actions">
    <button type="button" class="sr-button sr-button--secondary sr-button--small">Save changes</button>
    <button type="button" class="sr-button sr-button--primary sr-button--small">Mark as complete</button>
  </div>
</footer>`;
  const snippets = {
    HTML: '<footer class="sr-footer">\n  <span class="sr-footer__version">v 0.1.0.1112</span>\n  <div class="sr-footer__actions">…</div>\n</footer>',
    React: '<Footer\n  version="v 0.1.0.1112"\n  onSave={handleSave}\n  onComplete={handleComplete}\n/>',
    Blazor: '@* Stylesheet only — no SrFooter component ships. *@\n<footer class="sr-footer">\n  <span class="sr-footer__version">v 0.1.0.1112</span>\n  <div class="sr-footer__actions">\n    <button type="button" class="sr-button sr-button--secondary" @onclick="Save">Save</button>\n    <button type="button" class="sr-button sr-button--primary" @onclick="Complete">Complete</button>\n  </div>\n</footer>',
    // This is the Desktop type (Figma 3015:24776) only — Footer's Mobile type
    // (665:16526) isn't a scaled-down version of this bar, see the note below.
    // A version-and-actions strip is a browser-width pattern MAUI has no
    // equivalent surface for.
    MAUI: '<!-- Desktop Footer has no MAUI equivalent — MAUI is mobile only\n     (phone, tablet); see foundations/grid-and-layout.md. Its persistent\n     bottom bar is the BottomNav component, not this Footer. -->',
  };
  // Footer's Mobile type (Figma 665:16526, on the same Footer page as the
  // desktop bar). Shown at 390px because that is the width it is designed for
  // — stretched to the full content column it reads as a desktop toolbar.
  const navItems = [
    { icon: 'nav/home', label: 'Home', current: true },
    { icon: 'schedule/appointment', label: 'Diary' },
    { icon: 'people/patient', label: 'Patients' },
    { icon: 'comms/message', label: 'Messages' },
    { icon: 'nav/more-horizontal', label: 'More' },
  ];
  const bottomNav = `<nav class="sr-bottom-nav" aria-label="Primary" style="max-width:390px;margin:0 auto">
${navItems.map((n) => `  <a class="sr-bottom-nav__item" href="#"${n.current ? ' aria-current="page"' : ''}>
    <span class="sr-bottom-nav__icon">${iconMarkup(n.icon)}</span>
    <span class="sr-bottom-nav__label">${n.label}</span>
  </a>`).join('\n')}
</nav>`;
  const bottomNavSnippets = {
    HTML: '<nav class="sr-bottom-nav" aria-label="Primary">\n  <a class="sr-bottom-nav__item" href="/home" aria-current="page">\n    <span class="sr-bottom-nav__icon">…</span>\n    <span class="sr-bottom-nav__label">Home</span>\n  </a>\n  …\n</nav>',
    React: '<BottomNav\n  items={[\n    { icon: "nav/home", label: "Home", href: "/home" },\n    { icon: "schedule/appointment", label: "Diary", href: "/diary" },\n    …\n  ]}\n  current="Home"\n/>',
    Blazor: '@* Stylesheet only — no SrBottomNav component ships. *@\n<nav class="sr-bottom-nav" aria-label="Primary">\n  @foreach (var item in NavItems)\n  {\n    <a class="sr-bottom-nav__item" href="@item.Href"\n       aria-current="@(item.Label == Current ? "page" : null)">\n      <span class="sr-bottom-nav__icon">…</span>\n      <span class="sr-bottom-nav__label">@item.Label</span>\n    </a>\n  }\n</nav>',
    MAUI: `<!-- Icon above label, centred. The current destination takes
     Interactive/Primary; the rest take Text/Secondary. -->
<Grid ColumnDefinitions="*,*,*,*,*"
      BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceSectionCards}, Dark={StaticResource SrColorSurfaceSectionCardsDark}}">

    <VerticalStackLayout Grid.Column="0" Padding="4,8" Spacing="4" MinimumHeightRequest="60">
        <Path Data="{sr:Icon NavHome}"
              Aspect="Uniform" HeightRequest="24" WidthRequest="24" HorizontalOptions="Center"
              StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
              Stroke="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}" />
        <Label Text="Home" StyleClass="Caption" HorizontalTextAlignment="Center"
               TextColor="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}" />
    </VerticalStackLayout>

    <!-- Diary, Patients, Messages and More follow the same shape with
         Text/Secondary. MinimumHeightRequest, never HeightRequest: the bar
         grows at 200% font scale rather than cropping its labels. -->
</Grid>`,
  };
  return `
<p class="breadcrumbs">Components</p>
<h1>Footer</h1>
<p class="lede">The pinned bottom bar. It carries the build version on every screen, and the
screen's committing action where there is one.</p>

<h2>Type: Desktop</h2>
<p class="muted">Version left, actions right. Exactly one primary action — the one that commits.</p>
${showcase(demo, 'footer', snippets)}

<h2>Type: Mobile</h2>
<p class="muted">The mobile type in the same Figma frame (<code>665:16526</code>) is not a scaled-down
version of the desktop bar: it is the persistent bottom tab bar. It is shown here because that is
where the design file puts it — Footer is the surface, and a product picks the type that suits its
platform — but it is implemented as its own component, <code>BottomNav</code>, because it behaves as
primary navigation rather than a page-level action bar. Take the labels from the product's own top
five destinations; five is the maximum that stays legible at 390px.</p>
${showcase(bottomNav, 'footer-mobile', bottomNavSnippets)}
<div class="callout"><p><strong>A screen has one or the other, never both.</strong> Desktop carries
the committing action; mobile carries navigation, and its committing action belongs in the screen
itself.</p></div>
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'One footer landmark per page', sc: '1.3.1', how: 'Renders a real <footer> element.', test: 'Landmark review' },
    { req: 'Version is selectable text', sc: '1.3.1', how: 'Plain text, not an image or pseudo-element, so staff can copy it into a fault report.', test: 'Select and copy' },
    { req: 'Action order matches visual order', sc: '2.4.3', how: 'DOM order is the visual order, so keyboard order is not surprising.', test: 'Keyboard tab' },
    { req: 'Single primary action', sc: '3.2.4', how: 'One primary button identifies the committing action; siblings are secondary.', test: 'Visual review' },
    { req: 'Focus visible', sc: '2.4.7', how: 'SR cyan ring.', test: 'Keyboard tab' },
  ])}`;
}

// ─── Styles: Grids ────────────────────────────────────────────────────────────
/**
 * Synced from Figma "SR Grid & Layout System" (289:301). The breakpoint values
 * are read from the built tokens rather than retyped, so the page cannot drift
 * from --breakpoint-*; columns/gutter/margin come from the Figma table and are
 * mirrored in foundations/grid-and-layout.md.
 */
const GRID_ROWS = [
  { name: 'Mobile',  range: '0 – 767px',      cols: 4,  gutter: '16px', margin: '16px', token: '--breakpoint-mobile-max',  platform: 'MAUI mobile · web mobile' },
  { name: 'Tablet',  range: '768 – 1023px',   cols: 8,  gutter: '24px', margin: '32px', token: '--breakpoint-tablet-min',  platform: 'MAUI tablet · web tablet' },
  { name: 'Desktop', range: '1024 – 1279px',  cols: 12, gutter: '24px', margin: '40px', token: '--breakpoint-desktop-min', platform: 'Blazor web' },
  { name: 'Large',   range: '1280 – 1439px',  cols: 12, gutter: '24px', margin: '64px', token: '--breakpoint-large-min',   platform: 'Blazor web (standard)' },
  { name: 'XLarge',  range: '1440px +',       cols: 12, gutter: '32px', margin: '80px', token: '--breakpoint-xlarge-min',  platform: 'Blazor web (wide)' },
];

const EPR_ROWS = [
  ['Full width (no sidebar)', '1440px', '—', '1440px', '12', '32px', '80px'],
  ['EPR with sidebar', '1440px', '248px', '1192px', '12', '24px', '32px'],
  ['EPR with sidebar', '1280px', '248px', '1032px', '12', '20px', '24px'],
];

const SPACING_ROWS = [
  ['Mobile — gutter & margin', '16px', 'Space/4', 'Spacing/Layout/XS'],
  ['Tablet — gutter', '24px', 'Space/6', 'Spacing/Layout/SM'],
  ['Tablet — margin', '32px', 'Space/8', 'Spacing/Layout/MD'],
  ['Desktop — gutter', '24px', 'Space/6', 'Spacing/Layout/SM'],
  ['Desktop — margin (1024px)', '40px', 'Space/10', '—'],
  ['Desktop — margin (1280px)', '64px', 'Space/16', 'Spacing/Layout/Page'],
  ['Desktop — margin (1440px)', '80px', 'Space/20', '—'],
];

function gridsBody(breakpointValues) {
  const demo = (cols) =>
    `<div class="grid-demo" style="--cols:${cols}">${
      Array.from({ length: cols }, () => '<span></span>').join('')}</div>`;

  const cards = [
    { name: 'Mobile', title: '4-Column Fluid', cols: 4, gutter: '16px', margin: '16px', range: '0 – 767px' },
    { name: 'Tablet', title: '8-Column Fluid', cols: 8, gutter: '24px', margin: '32px', range: '768 – 1023px' },
    { name: 'Desktop', title: '12-Column Fixed', cols: 12, gutter: '24–32px', margin: '40–80px', range: '1024px +' },
  ].map((c) => `
<div class="grid-card">
  ${demo(c.cols)}
  <h3>${c.name}</h3>
  <p class="muted">${c.title}</p>
  <dl class="grid-card__meta">
    <div><dt>Columns</dt><dd>${c.cols}</dd></div>
    <div><dt>Gutter</dt><dd>${c.gutter}</dd></div>
    <div><dt>Margin</dt><dd>${c.margin}</dd></div>
  </dl>
  <p class="grid-card__range">${c.range}</p>
</div>`).join('');

  const bpRows = GRID_ROWS.map((r) => {
    const live = breakpointValues[r.token.replace(/^--/, '')];
    return `<tr><td><strong>${r.name}</strong></td><td>${r.range}</td><td>${r.cols}</td><td>${r.gutter}</td><td>${r.margin}</td><td><code>${r.token}</code>${live ? ` = ${live}` : ''}</td><td>${r.platform}</td></tr>`;
  }).join('');

  const eprRows = EPR_ROWS.map((r) =>
    `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');

  const spacingRows = SPACING_ROWS.map((r) =>
    `<tr><td>${r[0]}</td><td>${r[1]}</td><td><code>${r[2]}</code></td><td>${r[3] === '—' ? '—' : `<code>${r[3]}</code>`}</td></tr>`).join('');

  return `
<p class="breadcrumbs">Styles</p>
<h1>Grid and layout</h1>
<p class="lede">Column grids, breakpoints, gutter and margin tokens for Blazor web, .NET MAUI
and EPR application layouts.</p>

<h2>Breakpoint system</h2>
<p>Five breakpoints define how layouts adapt. All five exist as tokens — the value shown beside
each token name is read from the built tokens at build time, so this table cannot drift from
what ships.</p>
<div class="table-wrap"><table>
<thead><tr><th>Breakpoint</th><th>Width range</th><th>Columns</th><th>Gutter</th><th>Margin</th><th>Token</th><th>Platform</th></tr></thead>
<tbody>${bpRows}</tbody></table></div>
<p class="muted"><code>--breakpoint-desktop-min</code> also switches the typography scale from the
mobile to the desktop values. Changing it moves both.</p>

<h2>Grid types</h2>
<p>Mobile and tablet grids are fluid — columns scale to fill. Desktop is 12-column with fixed
margins.</p>
<div class="grid-cards">${cards}</div>

<h2>EPR application grid</h2>
<p>When the EPR navigation sidebar is visible the content zone is reduced. <strong>Design against
the content zone, not the full frame width.</strong></p>
<div class="table-wrap"><table>
<thead><tr><th>Context</th><th>Frame</th><th>Sidebar</th><th>Content zone</th><th>Columns</th><th>Gutter</th><th>Margin</th></tr></thead>
<tbody>${eprRows}</tbody></table></div>
<p class="muted">Sidebar is 248px, matching the <code>Navigation</code> component and the Figma
grid frame. The component had shipped at 220px, leaving these content zones 28px out against it;
both were reconciled to 248px together in 2026-08.</p>

<h2>Spacing token reference</h2>
<p>Gutter and margin values map directly to the Space scale in Primitives.</p>
<div class="table-wrap"><table>
<thead><tr><th>Usage</th><th>Value</th><th>Primitive</th><th>Semantic</th></tr></thead>
<tbody>${spacingRows}</tbody></table></div>
<p class="muted">The 40px and 80px desktop margins have no semantic layout token. Use the
primitive until one exists.</p>

<h2>Platform guidance</h2>
<div class="grid-cards grid-cards--two">
  <div class="grid-card">
    <h3>Web — Blazor</h3>
    <p class="muted">Targets Desktop and Tablet. The sidebar reduces content width — design in the content zone.</p>
    <ul>
      <li>Desktop XLarge (1440px) — 12 col, 32px gutter, 80px margin</li>
      <li>Desktop Large (1280px) — 12 col, 24px gutter, 64px margin</li>
      <li>Desktop (1024px) — 12 col, 24px gutter, 40px margin</li>
      <li>Tablet (768px) — 8 col, 24px gutter, 32px margin</li>
    </ul>
  </div>
  <div class="grid-card">
    <h3>.NET MAUI</h3>
    <p class="muted">Mobile only — phone and tablet. MAUI has no desktop target in this system; Blazor web covers Desktop/Large/XLarge. Drive layout switches with breakpoint token values, not hardcoded numbers.</p>
    <ul>
      <li>Phone (&lt; 768px) — 4 col, 16px gutter, 16px margin</li>
      <li>Tablet (768–1023px) — 8 col, 24px gutter, 32px margin</li>
      <li>Use <code>OnIdiom</code> / <code>AdaptiveTrigger</code> with <code>Breakpoint/*</code> tokens</li>
    </ul>
  </div>
</div>`;
}

// ─── Patterns: Patient Banner ─────────────────────────────────────────────────
/**
 * Demo markup mirrors the class contract in
 * packages/web/src/patient-banner/patient-banner.css, which is the same
 * contract @dhcw/sr-react's <PatientBanner> renders. The four previews are the
 * four Figma variants (1711:15585): Fill/Border x Expanded/Collapsed.
 */
const PB_ICON_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
const PB_ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
const PB_ICON_UP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>';
const PB_ICON_DOWN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

function pbAlerts() {
  return `<div class="sr-patient-banner__alerts">
  <div class="sr-patient-banner__alert sr-patient-banner__alert--reactions">
    <div class="sr-patient-banner__alert-head"><span id="pb-r">Adverse Reactions</span>
      <button type="button" class="sr-patient-banner__alert-edit" aria-label="Edit adverse reactions">${PB_ICON_EDIT}</button></div>
    <ul class="sr-patient-banner__alert-list" aria-labelledby="pb-r">
      <li>Peanut: <span class="sr-patient-banner__alert-value">Anaphylaxis</span></li>
      <li>Benzylpenicilloyl polylysine: <span class="sr-patient-banner__alert-value">Anaphylaxis</span></li>
    </ul>
  </div>
  <div class="sr-patient-banner__alert sr-patient-banner__alert--warnings">
    <div class="sr-patient-banner__alert-head"><span>Warnings</span>
      <button type="button" class="sr-patient-banner__alert-edit" aria-label="Edit warnings">${PB_ICON_EDIT}</button></div>
    <p class="sr-patient-banner__alert-text">3 warnings recorded</p>
  </div>
</div>`;
}

function pbExpanded(type) {
  const mod = type === 'border' ? ' sr-patient-banner--border' : '';
  return `<section class="sr-patient-banner${mod}" aria-label="Patient: JOHN, Elvet George (Mr)">
${pbAlerts()}
  <div class="sr-patient-banner__identity">
    <div class="sr-patient-banner__name-row">
      <h2 class="sr-patient-banner__name">JOHN, Elvet George (Mr)</h2>
      <span class="sr-patient-banner__flag">Deceased</span>
      <button type="button" class="sr-patient-banner__toggle" aria-expanded="true"><span>Hide details</span>${PB_ICON_UP}</button>
    </div>
    <dl class="sr-patient-banner__details">
      <div class="sr-patient-banner__col">
        <div class="sr-patient-banner__field"><dt>NHS:</dt><dd>999 000 0204<button type="button" class="sr-patient-banner__copy" aria-label="Copy NHS number">${PB_ICON_COPY}</button></dd></div>
        <div class="sr-patient-banner__field"><dt>Address:</dt><dd>Penrhiw, Gwynfe Llangadog, Dyfed, SA19 9PU</dd></div>
        <div class="sr-patient-banner__field"><dt>Postcode:</dt><dd>SA19 9PU</dd></div>
      </div>
      <div class="sr-patient-banner__col">
        <div class="sr-patient-banner__field"><dt>CRN:</dt><dd>M8046459<button type="button" class="sr-patient-banner__copy" aria-label="Copy CRN">${PB_ICON_COPY}</button></dd></div>
        <div class="sr-patient-banner__field"><dt>DOB:</dt><dd>15 Dec 1992 (33 years)</dd></div>
        <div class="sr-patient-banner__field sr-patient-banner__field--deceased"><dt>DOD:</dt><dd>23 Jun 2025</dd></div>
        <div class="sr-patient-banner__field"><dt>Sex:</dt><dd>Male</dd></div>
      </div>
    </dl>
  </div>
  <div class="sr-patient-banner__actions">
    <button type="button" class="sr-button sr-button--primary sr-button--small">Change patient</button>
    <button type="button" class="sr-button sr-button--secondary sr-button--small">View patient record</button>
    <button type="button" class="sr-button sr-button--secondary sr-button--small">Print patient label</button>
  </div>
</section>`;
}

function pbCollapsed(type) {
  const mod = type === 'border' ? ' sr-patient-banner--border' : '';
  return `<section class="sr-patient-banner sr-patient-banner--collapsed${mod}" aria-label="Patient: JOHN, Elvet George (Mr)">
  <div class="sr-patient-banner__summary">
    <span class="sr-patient-banner__pill sr-patient-banner__pill--reactions">2 reactions</span>
    <span class="sr-patient-banner__pill sr-patient-banner__pill--warnings">3 warnings</span>
  </div>
  <div class="sr-patient-banner__identity">
    <div class="sr-patient-banner__name-row"><h2 class="sr-patient-banner__name">JOHN, Elvet George (Mr)</h2></div>
    <dl class="sr-patient-banner__details">
      <div class="sr-patient-banner__field"><dt>NHS:</dt><dd>999 000 0204<button type="button" class="sr-patient-banner__copy" aria-label="Copy NHS number">${PB_ICON_COPY}</button></dd></div>
      <div class="sr-patient-banner__field"><dt>DOB:</dt><dd>15 Dec 1992 (33 years)</dd></div>
    </dl>
    <button type="button" class="sr-patient-banner__toggle" aria-expanded="false"><span>Show details</span>${PB_ICON_DOWN}</button>
  </div>
</section>`;
}

function patientBannerBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'patient-banner', 'guidelines.md'), 'utf8')));
  const snippets = {
    HTML: '<section class="sr-patient-banner" aria-label="Patient: JOHN, Elvet George (Mr)">\n  <div class="sr-patient-banner__alerts">…</div>\n  <div class="sr-patient-banner__identity">…</div>\n  <div class="sr-patient-banner__actions">…</div>\n</section>\n\n<!-- Border type -->\n<section class="sr-patient-banner sr-patient-banner--border">…</section>\n<!-- Collapsed state -->\n<section class="sr-patient-banner sr-patient-banner--collapsed">…</section>',
    React: '<PatientBanner\n  patient={patient}\n  reactions={reactions}\n  warnings={3}\n  type="fill"          // "fill" | "border"\n  expanded={expanded}  // false renders the collapsed row\n  onToggle={() => setExpanded((v) => !v)}\n  onCopy={(v) => navigator.clipboard?.writeText(v)}\n  actions={<>…</>}\n/>',
    Blazor: '@* Stylesheet only — no SrPatientBanner component ships. The banner is a\n   composition, so the markup is what you assemble in your own component. *@\n<section class="sr-patient-banner @(Expanded ? "" : "sr-patient-banner--collapsed")"\n         aria-label="Patient: @Patient.DisplayName">\n  <div class="sr-patient-banner__alerts">…</div>\n  <div class="sr-patient-banner__identity">…</div>\n  <div class="sr-patient-banner__actions">…</div>\n</section>',
    MAUI: `<!-- A native composite, not a stock control. Surfaces, rules and status
     colours all come from the token layer. -->
<Border BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceSectionCards}, Dark={StaticResource SrColorSurfaceSectionCardsDark}}">
    <Grid RowDefinitions="Auto,Auto" RowSpacing="8">

        <!-- Fill type tints the alert cards. For the Border type, drop the
             background and keep the 2px coloured Stroke. -->
        <HorizontalStackLayout Grid.Row="0" Spacing="8">
            <Border Style="{StaticResource CardCritical}">
                <Label Text="Adverse reactions" StyleClass="Caption" />
            </Border>
            <Border Style="{StaticResource CardWarning}">
                <Label Text="3 warnings" StyleClass="Caption" />
            </Border>
        </HorizontalStackLayout>

        <Label Grid.Row="1" Text="JOHN, Elvet George (Mr)" StyleClass="HeadingM" />
    </Grid>
</Border>`,
  };
  return `
<p class="breadcrumbs">Patterns</p>
<h1>Patient banner</h1>
<p class="lede">The persistent identity strip at the top of every patient-context screen: alerts
first, then who the patient is, then the actions that can be taken on them. Two types, each with an
expanded and a collapsed state.</p>
<h2>Type: Fill</h2>
<p class="muted">The alert cards are tinted. This is the default — the tint carries further in
peripheral vision on a busy screen.</p>
${showcase(pbExpanded('fill'), 'pb-fill', snippets, { wide: true })}
<div class="showcase showcase--wide"><div class="showcase__preview">${pbCollapsed('fill')}</div></div>
<h2>Type: Border</h2>
<p class="muted">The alert cards stay white with a coloured rule. Use where the screen is already
colour-heavy, or where the view is likely to be printed.</p>
<div class="showcase showcase--wide"><div class="showcase__preview">${pbExpanded('border')}</div></div>
<div class="showcase showcase--wide"><div class="showcase__preview">${pbCollapsed('border')}</div></div>
<p class="muted"><strong>Both types are live.</strong> Neither has been retired, and this page will say
so plainly if one ever is. Pick one per product and stay with it — switching between screens makes
the alert cards look like they mean different things.</p>
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Patient identity always available', sc: '3.2.3', how: 'Name, NHS number and DOB survive collapse; the banner is persistent and cannot be dismissed.', test: 'Collapse and re-read' },
    { req: 'Alerts precede demographics in reading order', sc: '1.3.2', how: 'The alerts block is first in the DOM, so it is reached before the identity block regardless of visual layout.', test: 'Screen reader, tab order' },
    { req: 'Alerts are not live regions', sc: '4.1.3', how: 'Alerts are present on load rather than announced changes; marking them live would interrupt every screen entry.', test: 'Screen reader announce' },
    { req: 'Collapse control names its action', sc: '4.1.2', how: 'A real button with aria-expanded, labelled "Hide details" / "Show details" rather than "toggle".', test: 'Screen reader, keyboard' },
    { req: 'Icon-only actions name their subject', sc: '4.1.2', how: 'Collapsed actions read "Print label for JOHN, Elvet George", not "Print".', test: 'Screen reader announce' },
    { req: 'Deceased status not colour alone', sc: '1.4.1', how: 'A Deceased flag beside the name and a date-of-death field, two independent signals.', test: 'Greyscale review' },
    { req: 'Reaction severity not colour alone', sc: '1.4.1', how: 'Severity is stated in the text; the critical colour reinforces but never carries it.', test: 'Greyscale review' },
  ])}`;
}

// ─── page registry (drives both the output files and the search index) ────────
const pages = [];
function addPage({ file, url, title, section, sectionId, activeHref, prefix, body, extraScript = '', bare = false }) {
  pages.push({ file, url, title, section, sectionId, activeHref, prefix, body, extraScript, bare,
    examples: SHOWCASE_LOG.splice(0) });
}

// ─── Styles: Typography ───────────────────────────────────────────────────────
function typographyBody() {
  const headingSpecimen = `
<div class="sr-type-heading-xl">Heading XL, 36px</div>
<div class="sr-type-heading-l">Heading L, 28px</div>
<div class="sr-type-heading-m">Heading M, 24px</div>
<div class="sr-type-heading-s">Heading S, 20px</div>
<div class="sr-type-heading-xs">Heading XS, 16px</div>`;
  const headingSnippets = {
    HTML: `<h1 class="sr-type-heading-xl">Patient summary</h1>
<h2 class="sr-type-heading-l">Current medication</h2>
<h3 class="sr-type-heading-m">Repeat prescriptions</h3>
<h4 class="sr-type-heading-s">Issued in the last 6 months</h4>
<h5 class="sr-type-heading-xs">Dosage changes</h5>`,
    React: `{/* Type is a style layer, not a component. There is no <Heading>: the
    class carries the size and the tag carries the document structure, so
    the two can differ without either lying. */}
<h1 className="sr-type-heading-xl">Patient summary</h1>
<h2 className="sr-type-heading-l">Current medication</h2>
<h3 className="sr-type-heading-m">Repeat prescriptions</h3>
<h4 className="sr-type-heading-s">Issued in the last 6 months</h4>
<h5 className="sr-type-heading-xs">Dosage changes</h5>`,
    Blazor: `@* Same classes. @dhcw/sr-blazor ships the stylesheet, not components. *@
<h1 class="sr-type-heading-xl">Patient summary</h1>
<h2 class="sr-type-heading-l">Current medication</h2>
<h3 class="sr-type-heading-m">Repeat prescriptions</h3>
<h4 class="sr-type-heading-s">Issued in the last 6 months</h4>
<h5 class="sr-type-heading-xs">Dosage changes</h5>`,
    MAUI: `<!-- The type scale is StyleClass, so a Label carries its role, not its size. -->
<Label StyleClass="HeadingXl" Text="Patient summary" />
<Label StyleClass="HeadingL"  Text="Current medication" />
<Label StyleClass="HeadingM"  Text="Repeat prescriptions" />
<Label StyleClass="HeadingS"  Text="Issued in the last 6 months" />
<Label StyleClass="HeadingXs" Text="Dosage changes" />`,
  };

  const labelSpecimen = `
<div class="sr-type-label" style="margin:0 0 4px">NHS number</div>
<div class="sr-type-body-m" style="margin:0 0 16px">999 000 0212</div>
<div class="sr-type-label" style="margin:0 0 4px">Date of birth</div>
<div class="sr-type-caption" style="margin:0">Use the format 6 Dec 1974</div>`;
  const labelSnippets = {
    HTML: `<label class="sr-type-label" for="nhs-number">NHS number</label>
<span class="sr-type-caption" id="nhs-number-hint">10 digits, spaced in groups of 3, 3 and 4</span>
<input class="sr-input" id="nhs-number" aria-describedby="nhs-number-hint">

<fieldset>
  <legend class="sr-type-heading-s">Contact preferences</legend>
</fieldset>`,
    React: `{/* Label and hint are type classes on the real elements. Input is a
    component — it already renders its own label and hint, so reach for
    these classes only outside a form field. */}
<label className="sr-type-label" htmlFor="nhs-number">NHS number</label>
<span className="sr-type-caption" id="nhs-number-hint">
  10 digits, spaced in groups of 3, 3 and 4
</span>
<Input id="nhs-number" aria-describedby="nhs-number-hint" />

<fieldset>
  <legend className="sr-type-heading-s">Contact preferences</legend>
</fieldset>`,
    Blazor: `@* Same classes on the native elements. *@
<label class="sr-type-label" for="nhs-number">NHS number</label>
<span class="sr-type-caption" id="nhs-number-hint">10 digits, spaced in groups of 3, 3 and 4</span>
<input class="sr-input" id="nhs-number" aria-describedby="nhs-number-hint" />

<fieldset>
  <legend class="sr-type-heading-s">Contact preferences</legend>
</fieldset>`,
    MAUI: `<Label StyleClass="FieldLabel" Text="NHS number" />
<Label Text="999 000 0212" />
<Label StyleClass="Caption" Text="Use the format 6 Dec 1974" />`,
  };

  const bodySpecimen = `
<div class="sr-type-body-m">Body M, 16px. Use for long-form reading and clinical notes, where the
text is meant to be read in full rather than scanned.</div>
<div class="sr-type-body-s">Body S, 14px. The primary content size in tables and other data-dense
views, and for supporting text and form values.</div>
<div class="sr-type-caption">Caption, 12px. Hints, timestamps and metadata only.</div>`;
  const bodySnippets = {
    HTML: `<p class="sr-type-body-m">Long-form reading and clinical notes.</p>
<p class="sr-type-body-s">Primary content in tables and data-dense views.</p>
<p class="sr-type-caption">Last updated 06 Dec 2024 at 14:22</p>`,
    React: `<p className="sr-type-body-m">Long-form reading and clinical notes.</p>
<p className="sr-type-body-s">Primary content in tables and data-dense views.</p>
<p className="sr-type-caption">Last updated 06 Dec 2024 at 14:22</p>`,
    Blazor: `<p class="sr-type-body-m">Long-form reading and clinical notes.</p>
<p class="sr-type-body-s">Primary content in tables and data-dense views.</p>
<p class="sr-type-caption">Last updated 06 Dec 2024 at 14:22</p>`,
    MAUI: `<Label Text="Long-form reading and clinical notes." StyleClass="BodyM" />
<Label Text="Primary content in tables and data-dense views." StyleClass="BodyS" />
<Label Text="Last updated 06 Dec 2024 at 14:22" StyleClass="Caption" />`,
  };

  const overrideSnippets = {
    HTML: `<!-- Correct: a heading that needs to look smaller takes a smaller style,
     and the heading level still reflects the document structure. -->
<h2 class="sr-type-heading-s">Allergies and adverse reactions</h2>

<!-- Wrong: never hardcode type values on a component. -->
<h2 style="font-size: 21px; font-weight: 600">Allergies and adverse reactions</h2>`,
    React: `{/* The heading level is the tag; the visual size is the class. Keeping
    them separate is the whole point — never drop to h3 to look smaller. */}
<h2 className="sr-type-heading-s">Allergies and adverse reactions</h2>

{/* Wrong: never hardcode type values on a component. */}
<h2 style={{ fontSize: 21, fontWeight: 600 }}>Allergies and adverse reactions</h2>`,
    Blazor: `@* The heading level is the tag; the visual size is the class. *@
<h2 class="sr-type-heading-s">Allergies and adverse reactions</h2>`,
    MAUI: `<!-- Correct: a heading that needs to look smaller takes a smaller class. -->
<Label Text="Allergies and adverse reactions" StyleClass="HeadingS" />

<!-- Wrong: never set the type values on the control itself. -->
<Label Text="Allergies and adverse reactions" FontSize="18" FontAttributes="Bold" />`,
  };

  const linkSnippets = {
    HTML: `<p class="sr-type-body-m">
  Review the <a href="/medication">current medication list</a> before prescribing.
</p>

<!-- Opening a new tab must be announced in the link text. -->
<a href="https://www.nhs.uk/" target="_blank" rel="noopener">
  NHS.UK guidance (opens in a new tab)
</a>`,
    React: `<p className="sr-type-body-m">
  Review the <Link href="/medication">current medication list</Link> before prescribing.
</p>`,
    Blazor: `@* Link is a class too — no SrLink component ships. *@
<p class="sr-type-body-m">
  Review the <a class="sr-link" href="/medication">current medication list</a> before prescribing.
</p>`,
    MAUI: `<!-- MAUI has no link control. A Label with the link colour, an underline and
     a tap gesture is the equivalent. Keep the underline: colour alone is not a
     reliable signal (WCAG 1.4.1). -->
<Label Text="Current medication list" StyleClass="BodyM"
       TextDecorations="Underline"
       TextColor="{AppThemeBinding Light={StaticResource SrColorInteractiveLink}, Dark={StaticResource SrColorInteractiveLinkDark}}">
    <Label.GestureRecognizers>
        <TapGestureRecognizer Command="{Binding OpenMedicationListCommand}" />
    </Label.GestureRecognizers>
</Label>`,
  };

  // Specimens render exactly what the HTML tab prints, so the preview is the
  // snippet rather than an illustration of it.
  const linkSpecimen = `<p class="sr-type-body-m">
  Review the <a href="#">current medication list</a> before prescribing.
</p>
<p class="sr-type-body-m" style="margin-bottom:0">
  <a href="https://www.nhs.uk/" target="_blank" rel="noopener">NHS.UK guidance (opens in a new tab)</a>
</p>`;

  const listSpecimen = `<ul class="sr-type-body-m">
  <li>Aspirin 75mg, once daily</li>
  <li>Atorvastatin 20mg, once daily at night</li>
</ul>
<ol class="sr-type-body-m" style="margin-bottom:0">
  <li>Confirm the patient identity</li>
  <li>Check for recorded allergies</li>
</ol>`;

  const breakSpecimen = `<p class="sr-type-body-m">Patient banner sits above the rule.</p>
<hr>
<p class="sr-type-body-m" style="margin-bottom:0">The record begins below it.</p>`;

  const alignSpecimen = `<table class="sr-table" style="width:100%">
  <thead><tr>
    <th scope="col" class="sr-table__cell">Medication</th>
    <th scope="col" class="sr-table__cell sr-table__cell--numeric">Dose (mg)</th>
  </tr></thead>
  <tbody>
    <tr><td class="sr-table__cell">Atorvastatin</td><td class="sr-table__cell sr-table__cell--numeric">20</td></tr>
    <tr><td class="sr-table__cell">Aspirin</td><td class="sr-table__cell sr-table__cell--numeric">75</td></tr>
    <tr><td class="sr-table__cell">Levothyroxine</td><td class="sr-table__cell sr-table__cell--numeric">125</td></tr>
  </tbody>
</table>`;

  const listSnippets = {
    HTML: `<ul class="sr-type-body-m">
  <li>Aspirin 75mg, once daily</li>
  <li>Atorvastatin 20mg, once daily at night</li>
</ul>

<ol class="sr-type-body-m">
  <li>Confirm the patient identity</li>
  <li>Check for recorded allergies</li>
</ol>`,
    React: `<ul className="sr-type-body-m">
  {medications.map((m) => <li key={m.id}>{m.label}</li>)}
</ul>

<ol className="sr-type-body-m">
  {steps.map((s) => <li key={s.id}>{s.label}</li>)}
</ol>`,
    Blazor: `<ul class="sr-type-body-m">
  @foreach (var m in Medications) { <li>@m.Label</li> }
</ul>

<ol class="sr-type-body-m">
  @foreach (var s in Steps) { <li>@s.Label</li> }
</ol>`,
    MAUI: `<!-- A list is layout in MAUI, not a text style. Bind the collection and let
     the item template carry the body class. -->
<VerticalStackLayout Spacing="8" BindableLayout.ItemsSource="{Binding Medications}">
    <BindableLayout.ItemTemplate>
        <DataTemplate>
            <Grid ColumnDefinitions="Auto,*" ColumnSpacing="8">
                <Label Grid.Column="0" Text="&#8226;" StyleClass="BodyM" />
                <Label Grid.Column="1" Text="{Binding .}" StyleClass="BodyM" />
            </Grid>
        </DataTemplate>
    </BindableLayout.ItemTemplate>
</VerticalStackLayout>`,
  };

  return `
<p class="breadcrumbs">Styles</p>
<h1>Typography</h1>
<p class="lede">Our fonts and typographic styles, and how to apply them.</p>

<h2>Font</h2>

<h3>Roboto</h3>
<p>Roboto is the primary typeface across every Single Record product. It is an open-source
typeface, freely available from Google Fonts, and it is supported on web, Blazor, React and
.NET MAUI. Using one typeface everywhere keeps clinical and administrative screens consistent
for staff who move between products during a shift.</p>
<p>Roboto is set at four weights: Regular 400 for body text, Medium 500 for labels and smaller
headings, Bold 700 for headings, and Light 300 where a large heading needs to feel less dense.</p>

<h3>Fallback font</h3>
<p>Default to Arial when Roboto is not available. Arial is present on every managed NHS Wales
device, has closely matching metrics, and so avoids a visible layout shift while Roboto loads.
Set the stack once, at the root, and let every component inherit it.</p>
${codePanel('type-font', {
    HTML: `:root {\n  font-family: Roboto, Arial, sans-serif;\n}`,
    React: `// Set once in the app shell, not per component.\n<div style={{ fontFamily: 'Roboto, Arial, sans-serif' }}>{children}</div>`,
    Blazor: `/* wwwroot/css/app.css */\n:root {\n  font-family: Roboto, Arial, sans-serif;\n}`,
    MAUI: `<!-- Resources/Styles/Styles.xaml -->\n<Setter Property="FontFamily" Value="Roboto" />\n<!-- Arial is the platform fallback when Roboto is unavailable. -->`,
  })}

<h2>Headings</h2>
<p>Use heading tags such as <code>&lt;h1&gt;</code> and <code>&lt;h2&gt;</code> to mark up the
headings on a page, then apply a heading class such as <code>sr-type-heading-l</code> to style
them. Applying headings consistently gives every screen a clear content structure that both
sighted users and screen reader users can navigate.</p>
<p>Use one <code>&lt;h1&gt;</code> per page and do not skip levels to reach a size you like.
The heading level describes the structure of the page; the class controls how it looks. When a
heading needs to be visually smaller, change the class, not the level.</p>
${showcase(headingSpecimen, 'type-headings', headingSnippets)}

<h3>Headings on record and dashboard screens</h3>
<p>Single Record screens are denser than a public-facing service, so the top of the scale is
used sparingly. Heading XL is reserved for the page title. Within a patient record, Heading M
and Heading S carry most of the section structure, which keeps a long record scannable without
the headings crowding out the content.</p>

<h2>Labels and legends as headings</h2>
<p>On a form where a single question fills the page, the label or legend is the page heading.
Wrap it in the heading tag and apply the heading class to the label or legend itself, so the
question is announced once rather than twice.</p>
<p>On the multi-question forms that are more common in Single Record, keep labels as labels.
Use <code>sr-type-label</code> at 14px Medium, which pairs with the 14px data values used
across tables and record views.</p>
${showcase(labelSpecimen, 'type-labels', labelSnippets)}

<h2>Paragraphs</h2>
<p>Body text has two sizes and the choice between them is about content type, not about fitting
more on screen.</p>
<ul>
  <li><strong>Body M, 16px</strong> for long-form reading: clinical notes, guidance, letters and
  anything the user reads start to finish.</li>
  <li><strong>Body S, 14px</strong> for data-dense content: table cells, record fields, supporting
  text and form values.</li>
  <li><strong>Caption, 12px</strong> for hints, timestamps and metadata. Never use Caption for
  primary content.</li>
</ul>
<p>Body S at 14px is a deliberate divergence from the 16px default that public-facing NHS and
GOV.UK guidance uses. Single Record is a clinical, table-heavy system where a clinician needs to
compare many values at once, and 14px keeps a usable number of rows in view. This still meets
WCAG 2.2 AA: there is no minimum font size criterion, and resize to 200%, reflow and contrast
are all met at this size.</p>
${showcase(bodySpecimen, 'type-body', bodySnippets)}

<h2>Font size and weight overrides</h2>
<p>There are no override utilities in this system, and that is deliberate. If a size or weight
you need is not in the scale, that is a decision about the scale, not something to patch in a
single component.</p>
<p>Two rules cover almost every case:</p>
<ul>
  <li>Pick the style by role: heading, body, label or caption. Do not pick it by the size you
  want the text to be.</li>
  <li>Never set <code>font-size</code>, <code>font-weight</code> or <code>line-height</code>
  directly on a component. Change the class instead.</li>
</ul>
<p>If you find yourself needing a value the scale does not have, request the change so it can be
assessed once and applied everywhere.</p>
${codePanel('type-overrides', overrideSnippets)}

<h2>Links</h2>
<p>Links are underlined and use the link colour token, which meets AA contrast against every
surface in the system. Keep the underline. In a dense clinical interface, colour alone is not a
reliable signal, and removing the underline fails WCAG 1.4.1.</p>
<p>Write link text that makes sense on its own, because screen reader users often navigate by
pulling up a list of links. Use "current medication list" rather than "click here". Where a link
opens in a new tab, say so in the link text.</p>
${showcase(linkSpecimen, 'type-links', linkSnippets)}

<h2>Lists</h2>
<p>Lists inherit the body styles, so pick the body size that matches the surrounding content and
apply it to the list. Use an unordered list where the order does not matter, such as a list of
current medications, and an ordered list for steps that must happen in sequence.</p>
<p>Keep list items short. If an item runs past two lines, it is usually a paragraph or a
sub-heading with content under it, not a list item.</p>
${showcase(listSpecimen, 'type-lists', listSnippets)}

<h2>Section break</h2>
<p>Use a horizontal rule to separate distinct groups of content, for example between a patient
banner and the record beneath it. The rule uses the default border token so it stays quiet
against the page.</p>
<p>Use section breaks sparingly. In a record view, whitespace and headings usually do the job
better, and too many rules make a screen look busier than it is.</p>
${showcase(breakSpecimen, 'type-section-break', {
    HTML: `<hr>\n\n<!-- Where the break is structural but should not be seen,\n     use spacing instead of a visible rule. -->\n<div style="margin-block: var(--space-6)"></div>`,
    React: `{/* A rule is an <hr>. There is no Divider component, and there does not\n    need to be — the stylesheet already styles the element. */}\n<hr />\n\n{/* Structural break that should not be seen: spacing, not a rule. */}\n<div style={{ marginBlock: 'var(--space-6)' }} />`,
    Blazor: `<hr />\n\n@* Structural break that should not be seen: spacing, not a rule. *@\n<div style="margin-block: var(--space-6)"></div>`,
    MAUI: `<!-- The same Divider class every separator in the system uses. -->
<BoxView StyleClass="Divider" />

<!-- Structural break that should not be seen: use spacing, not an
     invisible rule. -->
<ContentView HeightRequest="24" />`,
  })}

<h2>Text alignment</h2>
<p>Align text left. Left-aligned text gives every line the same starting point, which is what
makes a column of text or a table of values quick to scan, and it is easier to read for users
with dyslexia. Do not justify text: justification creates uneven word spacing and rivers of
white space that make reading harder.</p>
<p>The one exception is numeric table columns, where right-aligning the values lets users
compare magnitudes down the column. Right-align the column heading to match the values beneath
it. Never centre body text or table content.</p>
${showcase(alignSpecimen, 'type-alignment', {
    HTML: `<!-- Text columns: left aligned, which is the default. -->\n<td class="sr-table__cell">Atorvastatin 20mg</td>\n\n<!-- Numeric columns: right aligned, heading matches the values. -->\n<th scope="col" class="sr-table__cell--numeric">Dose (mg)</th>\n<td class="sr-table__cell sr-table__cell--numeric">20</td>`,
    React: `{/* Alignment is a property of the column, not a separate element:\n    \`numeric\` right-aligns the values and the heading together. */}\n<Table\n  columns={[\n    { key: 'medication', header: 'Medication' },\n    { key: 'dose', header: 'Dose (mg)', numeric: true },\n  ]}\n  rows={rows}\n/>`,
    Blazor: `@* Stylesheet only — the modifier is what right-aligns the column. *@\n<th scope="col" class="sr-table__cell sr-table__cell--numeric">Dose (mg)</th>\n<td class="sr-table__cell sr-table__cell--numeric">@row.Dose</td>`,
    MAUI: `<!-- Text columns are left aligned, which is the default. -->
<Label Text="Atorvastatin 20mg" StyleClass="BodyS" />

<!-- Numeric columns are right aligned, and the heading matches the values. -->
<Label Text="Dose (mg)" StyleClass="FieldLabel" HorizontalTextAlignment="End" />
<Label Text="20" StyleClass="BodyS" HorizontalTextAlignment="End" />`,
  })}

<hr>
<h2>The type scale</h2>
<p>Every style below is rendered live from the built tokens, so what you see is what ships.</p>
<div class="table-wrap"><table>
<thead><tr><th>Class</th><th>Desktop</th><th>Mobile</th><th>Weight</th><th>Use when</th></tr></thead>
<tbody>
<tr><td><code>sr-type-heading-xl</code></td><td>36/44</td><td>28/36</td><td>Bold</td><td>Page title, one per page</td></tr>
<tr><td><code>sr-type-heading-l</code></td><td>28/36</td><td>24/32</td><td>Bold</td><td>Major section</td></tr>
<tr><td><code>sr-type-heading-m</code></td><td>24/32</td><td>20/28</td><td>Bold</td><td>Sub-section</td></tr>
<tr><td><code>sr-type-heading-s</code></td><td>20/28</td><td>18/24</td><td>Bold</td><td>Card or group heading</td></tr>
<tr><td><code>sr-type-heading-xs</code></td><td>16/24</td><td>16/24</td><td>Medium</td><td>Smallest heading</td></tr>
<tr><td><code>sr-type-body-m</code></td><td>16/24</td><td>16/24</td><td>Regular</td><td>Long-form reading, clinical notes</td></tr>
<tr><td><code>sr-type-body-s</code></td><td>14/20</td><td>14/20</td><td>Regular</td><td>Primary content in tables and data-dense views</td></tr>
<tr><td><code>sr-type-label</code></td><td>14/20</td><td>14/20</td><td>Medium</td><td>Form labels, column headers</td></tr>
<tr><td><code>sr-type-caption</code></td><td>12/16</td><td>12/16</td><td>Regular</td><td>Hints, timestamps, metadata</td></tr>
</tbody></table></div>
<div>${typeSamples}</div>

${accessibilityTable([
    { req: 'Text resizes to 200% without loss of content', sc: '1.4.4', how: 'All sizes are set in relative units, so the whole scale grows with the browser text size.', test: 'Browser zoom to 200%' },
    { req: 'Content reflows to a single column', sc: '1.4.10', how: 'Line lengths are capped and layouts reflow at 320px with no horizontal scrolling.', test: 'Resize to 320px' },
    { req: 'Body text meets contrast', sc: '1.4.3', how: 'Text colours are checked against every surface token they can sit on before release.', test: 'Automated contrast' },
    { req: 'Headings describe the structure', sc: '1.3.1 / 2.4.6', how: 'Heading level follows the document outline; the class only controls the visual size.', test: 'Heading map, screen reader' },
    { req: 'Links identifiable without colour', sc: '1.4.1', how: 'Links keep their underline in body content rather than relying on colour alone.', test: 'Greyscale review' },
    { req: 'Text spacing can be overridden', sc: '1.4.12', how: 'Line heights sit on the 4px grid and are set in relative units, so user stylesheets apply cleanly.', test: 'Text spacing bookmarklet' },
  ])}`;
}

// ─── Styles: Colour ───────────────────────────────────────────────────────────
/** WCAG relative luminance and contrast, computed at build time so every ratio
 *  shown on the page is derived from the token that ships, not typed by hand. */
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
const hexOf = (name) => flat[name] || null;

function ramp(family) {
  const steps = Object.entries(flat)
    .filter(([k, v]) => new RegExp(`^color-${family}-(\\d+|default)$`).test(k) && /^#/.test(v))
    .sort((a, b) => (Number(b[0].split('-').pop()) || 0) - (Number(a[0].split('-').pop()) || 0));
  return `<div class="ramp">${steps.map(([k, v]) => {
    const step = k.split('-').pop();
    const onWhite = contrast(v, '#ffffff');
    return `<figure class="ramp__step">
      <div class="ramp__chip" style="background: var(--${k}, ${v}); color: ${onWhite >= 4.5 ? '#fff' : '#212b32'}">${step}</div>
      <figcaption><code>--${k}</code><span class="hex">${v}</span></figcaption>
    </figure>`;
  }).join('')}</div>`;
}

function semanticTable(prefix, rows) {
  const body = rows.map(([token, use]) => {
    const v = hexOf(token);
    return `<tr>
      <td><span class="dot" style="background: var(--${token}, ${v})"></span><code>--${token}</code></td>
      <td><span class="hex">${v || 'n/a'}</span></td>
      <td>${use}</td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table><thead><tr><th>Token</th><th>Value</th><th>Use for</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function colourBody() {
  const statusRows = [
    ['sr-color-status-error', 'sr-color-status-error-surface', 'Critical'],
    ['sr-color-status-success', 'sr-color-status-success-surface', 'Success'],
    ['sr-color-status-warning', 'sr-color-status-warning-surface', 'Warning'],
    ['sr-color-status-info', 'sr-color-status-info-surface', 'Information'],
  ].map(([fg, bg, label]) => {
    const f = hexOf(fg), b = hexOf(bg);
    const onWhite = contrast(f, '#ffffff').toFixed(2);
    const onSurface = contrast(f, b).toFixed(2);
    return `<tr>
      <td><strong>${label}</strong></td>
      <td><span class="dot" style="background:${f}"></span><code>--${fg}</code></td>
      <td>${onWhite}:1</td>
      <td><span class="dot" style="background:${b}"></span><code>--${bg}</code></td>
      <td>${onSurface}:1</td>
    </tr>`;
  }).join('');

  const focusHex = hexOf('sr-color-border-focus');
  const focusOnPrimary = contrast(focusHex, hexOf('sr-color-interactive-primary')).toFixed(2);
  const focusOnBg = contrast(focusHex, hexOf('sr-color-surface-background')).toFixed(2);

  return `
<p class="breadcrumbs">Styles</p>
<h1>Colour</h1>
<p class="lede">How we use colour so it carries meaning consistently, meets accessibility, and works
in light and dark across every Single Record product.</p>

<h2>How colour is organised</h2>
<p>Colour is held in three tiers, and which tier you are allowed to touch depends on what you are
doing.</p>
<ul>
  <li><strong>Primitives</strong> are the raw palette, for example <code>--color-blue-800</code>.
  They carry no meaning. Never reference a primitive from a component.</li>
  <li><strong>Semantic tokens</strong> carry the meaning, for example
  <code>--sr-color-interactive-primary</code>. This is the tier you build with.</li>
  <li><strong>Component tokens</strong> exist only where one part of a component needs a value that
  cannot be expressed semantically.</li>
</ul>
<p>Picking by role rather than by hue is what makes dark mode and future palette changes possible.
A component that asks for "the primary interactive colour" keeps working when that colour changes.
A component that asks for "Blue 800" does not.</p>
${codePanel('colour-usage', {
    HTML: `/* Correct: ask for the role. */\n.sr-panel {\n  background: var(--sr-color-surface-section-cards);\n  border: 1px solid var(--sr-color-border-default);\n  color: var(--sr-color-text-primary);\n}\n\n/* Wrong: a primitive, and a raw hex. */\n.sr-panel {\n  background: var(--color-blue-50);\n  border: 1px solid #d8dde0;\n}`,
    React: `/* Panel.module.css — a token is a CSS custom property in React too.\n   Colour never travels as a prop; the stylesheet resolves the role. */\n.panel {\n  background: var(--sr-color-surface-section-cards);\n  border: 1px solid var(--sr-color-border-default);\n  color: var(--sr-color-text-primary);\n}\n\n// Panel.jsx\nimport styles from './Panel.module.css';\n\nexport function Panel({ children }) {\n  return <div className={styles.panel}>{children}</div>;\n}`,
    Blazor: `@* Panel.razor.css — isolated CSS over the same custom properties. The\n   published token stylesheet is referenced once in the host page:\n   _content/DHCW.SingleRecord.Blazor/css/single-record.css *@\n.panel {\n  background: var(--sr-color-surface-section-cards);\n  border: 1px solid var(--sr-color-border-default);\n  color: var(--sr-color-text-primary);\n}`,
    MAUI: `<!-- Native MAUI XAML. The same semantic names, as XAML resources -->\n<!-- from Tokens.xaml. Never a literal colour, and never a primitive. -->\n<Setter Property="BackgroundColor" Value="{StaticResource SrColorSurfaceSectionCards}" />\n<Setter Property="Stroke" Value="{StaticResource SrColorBorderDefault}" />\n<Setter Property="TextColor" Value="{StaticResource SrColorTextPrimary}" />`,
  })}

<h2>Semantic tokens</h2>
<p>These are the tokens to build with. Every value below is read from the published token artifact,
so this table cannot drift from what ships.</p>

<h3>Interactive</h3>
${semanticTable('interactive', [
    ['sr-color-interactive-primary', 'Primary actions and the main brand fill'],
    ['sr-color-interactive-primary-hover', 'Hover step for the primary fill'],
    ['sr-color-interactive-secondary', 'Secondary emphasis and dark chrome such as the masthead'],
    ['sr-color-interactive-link', 'Text links in body content'],
    ['sr-color-interactive-destructive', 'Irreversible actions, paired with a confirmation step'],
    ['sr-color-interactive-disabled', 'Disabled control fills'],
  ])}

<h3>Surface</h3>
${semanticTable('surface', [
    ['sr-color-surface-background', 'The page itself'],
    ['sr-color-surface-section-cards', 'Large panels and page sections'],
    ['sr-color-surface-small-cards', 'Cards, menus and popovers'],
    ['sr-color-surface-accent', 'Selected rows and highlighted regions'],
    ['sr-color-surface-subtle', 'Hover surfaces and quiet fills'],
  ])}

<h3>Text</h3>
${semanticTable('text', [
    ['sr-color-text-primary', 'Body copy, headings and data values'],
    ['sr-color-text-secondary', 'Supporting text, hints and metadata'],
    ['sr-color-text-inverse', 'Text on a saturated or dark fill'],
    ['sr-color-text-disabled', 'Text in a disabled control'],
  ])}

<h3>Border</h3>
${semanticTable('border', [
    ['sr-color-border-subtle', 'Row dividers and quiet separators'],
    ['sr-color-border-default', 'Standard component and panel borders'],
    ['sr-color-border-strong', 'Emphasis borders and table header rules'],
    ['sr-color-border-focus', 'The focus ring, in both light and dark mode'],
    ['sr-color-border-disabled', 'Borders on disabled controls'],
  ])}

<h2>Contrast</h2>
<p>Body text and essential UI must meet WCAG 2.2 AA: 4.5:1 for text, and 3:1 for large text, icons
and borders. We target AAA where the pairing allows it. Validate a token against the surface it will
actually sit on, not against white by default.</p>
<div class="table-wrap"><table>
<thead><tr><th>Role</th><th>Foreground</th><th>On white</th><th>Paired surface</th><th>On that surface</th></tr></thead>
<tbody>${statusRows}</tbody>
</table></div>
<p class="muted">Ratios are computed at build time from the published token values.</p>

<h3>Accents are not text colours</h3>
<p>The brand accent <code>--sr-color-brand-accent</code> is an accent only. It does not carry white
text at body size, so never use it to fill a button or any surface that needs white text on it. Use
<code>--sr-color-interactive-primary</code> for that.</p>

<h2>Never colour alone</h2>
<p>Colour is never the only signal. This is a hard requirement, not a preference: it is WCAG 1.4.1,
and in a clinical context a status that only reads as "red" is a patient-safety problem.</p>
<ul>
  <li>Pair a status colour with text, and usually an icon as well.</li>
  <li>A selected table row carries a non-colour signal too, such as a selection control or a left
  accent border.</li>
  <li>Form validation states pair the colour with an error message tied to the field.</li>
  <li>Review screens in greyscale. If you cannot tell the states apart, it fails.</li>
</ul>

<h2>Focus</h2>
<p>The focus ring is <code>--sr-color-border-focus</code> at ${focusHex}, and it is the same colour
in light and dark mode so that focus behaves predictably wherever a control appears. It scores
${focusOnBg}:1 against the page background and ${focusOnPrimary}:1 against the primary fill, so it
stays visible on both.</p>
<p>There is no separate focus primitive. An earlier yellow focus colour was replaced by this one and
has been removed from the palette, so if you find a yellow focus ring anywhere it is stale code.</p>
${codePanel('colour-focus', {
    HTML: `.sr-button:focus-visible {\n  outline: 3px solid var(--sr-color-border-focus);\n  outline-offset: 2px;\n}`,
    React: `// Focus styling comes from the component stylesheet.\n// Do not re-implement it per component.`,
    Blazor: `/* Provided by the shared component stylesheet. */\n.sr-button:focus-visible {\n  outline: 3px solid var(--sr-color-border-focus);\n  outline-offset: 2px;\n}`,
    MAUI: `<!-- Native MAUI XAML: focus is a visual state, not a CSS pseudo-class, -->\n<!-- but it reads the same focus token. -->\n<VisualState x:Name="Focused">\n  <VisualState.Setters>\n    <Setter Property="Stroke" Value="{StaticResource SrColorBorderFocus}" />\n    <Setter Property="StrokeThickness" Value="3" />\n  </VisualState.Setters>\n</VisualState>`,
  })}

<h2>Dark mode</h2>
<p>Dark mode is a second set of values behind the same semantic names. A component written against
semantic tokens needs no dark-mode code of its own. Because the names do not change, the rule stays
the same: never reach past the semantic layer to a primitive, or the component will not follow the
theme.</p>
<div class="callout"><p>The dark theme is built and published, but the theme switch on this site is
turned off while the colour work is being finalised.</p></div>

<hr>
<h2>The palette</h2>
<p>The raw primitives, rendered live from the published tokens. Reference these from semantic tokens
only, never from a component. The number on each swatch is its step.</p>

<h3>Blue, NHS Wales blue and the primary brand</h3>
${ramp('blue')}
<h3>Cyan, DHCW blue, used for the accent and the focus ring</h3>
${ramp('cyan')}
<h3>Navy</h3>
<p>Navy is deliberately a short ramp. It is a narrow utility family used for dark surfaces, disabled
borders and disabled text, and steps are added only when a semantic token needs one.</p>
${ramp('navy')}
<h3>Grey, the neutral UI ramp</h3>
${ramp('grey')}
<h3>Red, critical and destructive</h3>
${ramp('red')}
<h3>Green, success</h3>
${ramp('green')}
<h3>Yellow, warning</h3>
${ramp('yellow')}
<h3>Info blue</h3>
${ramp('info-blue')}

${accessibilityTable([
    { req: 'Text meets contrast against its surface', sc: '1.4.3', how: 'Every text and surface pairing is checked before a token ships; the ratios are published on this page.', test: 'Automated contrast' },
    { req: 'Non-text UI meets contrast', sc: '1.4.11', how: 'Borders, icons and control boundaries are checked at 3:1 against adjacent colours.', test: 'Automated contrast' },
    { req: 'Colour is not the only signal', sc: '1.4.1', how: 'Status colours pair with text and an icon; selected rows carry a non-colour indicator.', test: 'Greyscale review' },
    { req: 'Focus is visible on every surface', sc: '2.4.7 / 1.4.11', how: 'One focus colour in both modes, checked against page, card and saturated fills.', test: 'Keyboard tab, contrast check' },
    { req: 'Meaning survives a theme change', sc: '1.4.1', how: 'Light and dark are two value sets behind one set of semantic names, so meaning is carried by the name.', test: 'Theme switch review' },
    { req: 'Users can override colours', sc: '1.4.12 / 1.4.8', how: 'Colours are CSS custom properties, so forced-colours and user stylesheets apply cleanly.', test: 'Forced colours mode' },
  ])}`;
}

// ─── Component: Button (playground: variant, size and framework) ──────────────
function buttonBody() {
  const variants = [
    { id: 'primary', label: 'Primary', cls: 'sr-button--primary' },
    { id: 'secondary', label: 'Secondary', cls: 'sr-button--secondary' },
    { id: 'ghost', label: 'Ghost', cls: 'sr-button--ghost' },
    { id: 'destructive', label: 'Destructive', cls: 'sr-button--destructive' },
  ];
  const sizes = [
    { id: 'small', label: 'Small', cls: 'sr-button--small' },
    { id: 'default', label: 'Default', cls: 'sr-button--default' },
    { id: 'large', label: 'Large', cls: 'sr-button--large' },
  ];
  return `
<p class="breadcrumbs">Components</p>
<h1>Buttons</h1>
<p class="lede">Buttons let users take an action, such as submitting a form or confirming a
patient. Pick the variant, size and framework; the preview and the code update together.</p>

<section class="showcase">
  <div class="showcase__toolbar">
    <div class="switch" role="group" aria-label="Variant">
      ${variants.map((v, idx) => `<button class="switch__btn${idx === 0 ? ' is-active' : ''}" type="button" data-variant="${v.id}" data-cls="${v.cls}">${v.label}</button>`).join('')}
    </div>
    <div class="switch" role="group" aria-label="Size">
      ${sizes.map((s) => `<button class="switch__btn${s.id === 'default' ? ' is-active' : ''}" type="button" data-size="${s.id}" data-cls="${s.cls}">${s.label}</button>`).join('')}
    </div>
  </div>
  <div class="showcase__preview" style="text-align:center">
    <button id="preview-btn" class="sr-button sr-button--primary sr-button--default">Confirm patient</button>
  </div>
  <div id="btn-fw"></div>
</section>

${renderMarkdown(stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'button', 'guidelines.md'), 'utf8'))))}

<p>For general button guidance such as grouping and ordering, follow
<a href="https://design-system.service.gov.uk/components/button/" target="_blank" rel="noopener">GDS</a> and
<a href="https://service-manual.nhs.uk/design-system/components/buttons" target="_blank" rel="noopener">NHS England</a>.</p>

${accessibilityTable([
    { req: 'Every button has a visible, descriptive label', sc: '2.4.6 / 4.1.2', how: 'Labels name the action and its subject, for example "Confirm patient" rather than "OK".', test: 'Manual review, screen reader' },
    { req: 'Focus is clearly visible', sc: '2.4.7', how: 'A focus ring sits outside the element, paired with a 2px border so it reads on every surface.', test: 'Keyboard tab, contrast check' },
    { req: 'Target size adequate', sc: '2.5.8', how: 'Default height is 40px; Small stays at or above 24×24px with spacing. Touch controls use 44px.', test: 'Measure, touch device' },
    { req: 'Not colour alone', sc: '1.4.1', how: 'Destructive pairs red with an explicit label and a confirmation step.', test: 'Greyscale review' },
    { req: 'Contrast', sc: '1.4.3', how: 'White on the primary interactive colour is 7.1:1, which passes AAA. Validated per variant.', test: 'Automated contrast' },
  ])}`;
}

// The Button page builds its snippet in the browser from the variant/size
// switches, so it never passes through codePanel() and the check above cannot
// see it. Assert the shape it generates here instead — this is the only
// snippet on the site that is assembled client-side.
checkReactSnippet('btn (generated in BUTTON_SCRIPT)', '<Button type="primary" size="small">Confirm patient</Button>');
// Assert the generated MAUI XAML too: the switcher builds it in the browser, so
// it never reaches codePanel()'s check. Every keyed style it can emit is listed.
checkMauiSnippet('btn (generated in BUTTON_SCRIPT)',
  '<Button Style="{StaticResource ButtonSecondary}" /><Button Style="{StaticResource ButtonGhost}" />'
  + '<Button Style="{StaticResource ButtonDestructive}" />');

const BUTTON_SCRIPT = `<script>
(function(){
  var preview=document.getElementById('preview-btn');
  if(!preview) return;
  var container=document.getElementById('btn-fw');
  var state={variant:'primary',variantCls:'sr-button--primary',size:'default',sizeCls:'sr-button--default'};
  function snippets(){
    var v=state.variant, size=state.size;
    var cls='sr-button sr-button--'+v+(state.sizeCls?' '+state.sizeCls:'');
    var T=v.charAt(0).toUpperCase()+v.slice(1);
    var S=size!=='default'?size.charAt(0).toUpperCase()+size.slice(1):'';
    return {
      HTML:'<button class="'+cls+'">Confirm patient</button>',
      React:'<Button type="'+v+'"'+(size!=='default'?' size="'+size+'"':'')+'>Confirm patient</Button>',
      Blazor:'<SrButton Type="ButtonType.'+T+'"'+(S?' Size="ButtonSize.'+S+'"':'')+'>Confirm patient</SrButton>',
      MAUI:(function(){
        var style={primary:'',secondary:'ButtonSecondary',ghost:'ButtonGhost',destructive:'ButtonDestructive'}[v];
        var note=v==='primary'
          ? '<!-- Primary is the implicit Button style: no Style attribute needed. -->'
          : (v==='destructive'
             ? '<!-- Destructive is permanent deletion, and always behind a confirmation. -->'
             : '<!-- Intent is a keyed style; size comes from the type scale and padding. -->');
        return note+'\\n<Button Text="Confirm patient"'+(style?' Style="{StaticResource '+style+'}"':'')+' />';
      })()
    };
  }
  var FW=['HTML','React','Blazor','MAUI'];
  function renderFw(){
    var snips=snippets();
    window.__snips=window.__snips||{}; window.__snips['btn']=snips;
    var activeTab=container.querySelector('.codepanel__tab.is-active');
    var fw=(activeTab&&activeTab.dataset.fw)||'HTML';
    container.innerHTML='<div class="codepanel" data-panel="btn"><div class="codepanel__bar">'+
      '<div class="codepanel__tabs" role="tablist" aria-label="Framework">'+
      FW.map(function(f){return '<button class="codepanel__tab'+(f===fw?' is-active':'')+'" type="button" role="tab" aria-selected="'+(f===fw)+'" data-fw="'+f+'" data-target="btn">'+f+'</button>';}).join('')+
      '</div><button class="codepanel__copy" type="button" data-copy="btn">Copy code</button></div>'+
      '<pre><code id="btn-code"></code></pre></div>';
    document.getElementById('btn-code').textContent=snips[fw];
    if(window.__wireCode) window.__wireCode(container);
  }
  function apply(){ preview.className='sr-button '+state.variantCls+(state.sizeCls?' '+state.sizeCls:''); renderFw(); }
  document.querySelectorAll('[data-variant]').forEach(function(b){b.addEventListener('click',function(){
    b.parentNode.querySelectorAll('.switch__btn').forEach(function(x){x.classList.remove('is-active');});
    b.classList.add('is-active'); state.variant=b.dataset.variant; state.variantCls=b.dataset.cls; apply();});});
  document.querySelectorAll('[data-size]').forEach(function(b){b.addEventListener('click',function(){
    b.parentNode.querySelectorAll('.switch__btn').forEach(function(x){x.classList.remove('is-active');});
    b.classList.add('is-active'); state.size=b.dataset.size; state.sizeCls=b.dataset.cls; apply();});});
  apply();
})();
</script>`;

// ─── Component: Table ─────────────────────────────────────────────────────────
function tableBody() {
  const tableMd = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'table', 'guidelines.md'), 'utf8')));
  const demo = `
<div class="sr-table-wrap">
  <table class="sr-table">
    <thead class="sr-table__head"><tr>
      <th scope="col">No.</th><th scope="col">Patient</th><th scope="col">NHS number</th><th scope="col">DoB</th><th scope="col">Status</th>
    </tr></thead>
    <tbody>
      <tr class="sr-table__row"><td class="sr-table__cell">1</td><td class="sr-table__cell">JONES, Alis</td><td class="sr-table__cell">999 000 0220</td><td class="sr-table__cell">6 Dec 1974</td><td class="sr-table__cell">Confirmed</td></tr>
      <tr class="sr-table__row sr-table__row--selected"><td class="sr-table__cell">2</td><td class="sr-table__cell">OWEN, Rhys</td><td class="sr-table__cell">999 000 0239</td><td class="sr-table__cell">14 Mar 1988</td><td class="sr-table__cell">In review</td></tr>
      <tr class="sr-table__row"><td class="sr-table__cell">3</td><td class="sr-table__cell">PATEL, Nia</td><td class="sr-table__cell">999 000 0247</td><td class="sr-table__cell">2 Jul 1991</td><td class="sr-table__cell">Draft</td></tr>
    </tbody>
  </table>
</div>`;
  const snippets = {
    HTML: '<div class="sr-table-wrap">\n  <table class="sr-table">\n    <thead class="sr-table__head">…</thead>\n    <tbody>\n      <tr class="sr-table__row sr-table__row--selected">…</tr>\n    </tbody>\n  </table>\n</div>',
    React: '<Table\n  columns={columns}\n  rows={rows}\n  selectable\n  selectedIds={selectedIds}\n  onSelectionChange={setSelectedIds}\n/>',
    Blazor: '@* Stylesheet only — no SrTable component ships. *@\n<div class="sr-table-wrap">\n  <table class="sr-table">\n    <thead class="sr-table__head">…</thead>\n    <tbody>\n      @foreach (var p in Patients)\n      {\n        <tr class="sr-table__row @(p.Id == ActivePatientId ? "sr-table__row--selected" : "")">…</tr>\n      }\n    </tbody>\n  </table>\n</div>',
    MAUI: `<!-- CollectionView, not a table control. The header is a Grid above it using
     the same column definitions, so the columns line up. -->
<Grid RowDefinitions="Auto,*">

    <Grid Grid.Row="0" ColumnDefinitions="2*,*,*" Padding="12,8"
          BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceSubtle}, Dark={StaticResource SrColorSurfaceSubtleDark}}">
        <Label Grid.Column="0" Text="Patient" StyleClass="FieldLabel" />
        <Label Grid.Column="1" Text="NHS number" StyleClass="FieldLabel" />
        <Label Grid.Column="2" Text="Dose (mg)" StyleClass="FieldLabel"
               HorizontalTextAlignment="End" />
    </Grid>

    <CollectionView Grid.Row="1" ItemsSource="{Binding Patients}"
                    SelectionMode="Single" SelectedItem="{Binding ActivePatient}">
        <CollectionView.ItemTemplate>
            <DataTemplate>
                <Grid ColumnDefinitions="2*,*,*" Padding="12,8">
                    <Label Grid.Column="0" Text="{Binding Name}" StyleClass="BodyS" />
                    <Label Grid.Column="1" Text="{Binding NhsNumber}" StyleClass="BodyS" />
                    <Label Grid.Column="2" Text="{Binding Dose}" StyleClass="BodyS"
                           HorizontalTextAlignment="End" />
                </Grid>
            </DataTemplate>
        </CollectionView.ItemTemplate>
    </CollectionView>
</Grid>`,
  };
  return `
<p class="breadcrumbs">Components</p>
<h1>Tables</h1>
<p class="lede">Tabular clinical and administrative data. A tinted header row, a subtle divider
between rows, and no rule under the header — the tint is what separates it.</p>
${showcase(demo, 'table', snippets)}
<p class="muted">Row 2 shows the selected state; hover any row to see the hover surface. Dates use
the <code>d Mmm yyyy</code> format, and the header uses the <code>No.</code> abbreviation exception.</p>
<hr>
${renderMarkdown(tableMd)}
${accessibilityTable([
    { req: 'Semantic table structure', sc: '1.3.1', how: 'Real table, thead and th elements with a scope; a row-header layout adds a row-scoped header cell.', test: 'Markup review, screen reader' },
    { req: 'Icon-only row actions are named', sc: '4.1.2', how: 'Each action names the action and its subject, for example "Edit Jones, Alis". Icons are hidden from assistive technology.', test: 'Screen reader announce' },
    { req: 'Selected row not colour alone', sc: '1.4.1', how: 'Selected rows carry a non-colour signal such as a selection control or a left accent.', test: 'Greyscale review' },
    { req: 'Target size for dense actions', sc: '2.5.8', how: '32×32px is a documented dense-desktop exception, promoted to full size on touch and mobile.', test: 'Measure, touch device' },
    { req: 'Focus visible', sc: '2.4.7', how: 'A focus ring sits outside the action buttons so it is never clipped by the row.', test: 'Keyboard tab' },
  ])}`;
}

// ─── Components: Breadcrumbs and Toggle switch ───────────────────────────────
// The published icon, not a hand-drawn chevron — same source as the React
// component's <Icon name="nav/chevron-left">.
const BC_CHEVRON = iconMarkup('nav/chevron-left');

function breadcrumbsBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'breadcrumbs', 'guidelines.md'), 'utf8')));
  const trail = [
    { label: 'Home', href: '#' },
    { label: 'Patient search', href: '#' },
    { label: 'JOHN, Elvet George', href: '#' },
    { label: 'Case note volume 3' },
  ];
  const multilevel = `<nav aria-label="Breadcrumb">
  <ol class="sr-breadcrumbs">
${trail.map((c, i) => (i === trail.length - 1
    ? `    <li class="sr-breadcrumbs__item"><span class="sr-breadcrumbs__current" aria-current="page">${c.label}</span></li>`
    : `    <li class="sr-breadcrumbs__item"><a class="sr-breadcrumbs__link" href="${c.href}">${c.label}</a><span class="sr-breadcrumbs__separator" aria-hidden="true">/</span></li>`)).join('\n')}
  </ol>
</nav>`;
  const back = `<nav aria-label="Breadcrumb">
  <ol class="sr-breadcrumbs sr-breadcrumbs--back">
    <li class="sr-breadcrumbs__item">
      <span class="sr-icon sr-icon--sm sr-breadcrumbs__back-icon">${BC_CHEVRON}</span>
      <a class="sr-breadcrumbs__link" href="#">Back to JOHN, Elvet George</a>
    </li>
  </ol>
</nav>`;
  const multiSnippets = {
    HTML: '<nav aria-label="Breadcrumb">\n  <ol class="sr-breadcrumbs">\n    <li class="sr-breadcrumbs__item">\n      <a class="sr-breadcrumbs__link" href="/">Home</a>\n      <span class="sr-breadcrumbs__separator" aria-hidden="true">/</span>\n    </li>\n    …\n    <li class="sr-breadcrumbs__item">\n      <span class="sr-breadcrumbs__current" aria-current="page">Case note volume 3</span>\n    </li>\n  </ol>\n</nav>',
    React: '<Breadcrumbs\n  items={[\n    { label: "Home", href: "/" },\n    { label: "Patient search", href: "/search" },\n    { label: "JOHN, Elvet George", href: "/patients/1" },\n    { label: "Case note volume 3" },\n  ]}\n/>',
    Blazor: '@* Stylesheet only — no SrBreadcrumbs component ships. *@\n<nav aria-label="Breadcrumb">\n  <ol class="sr-breadcrumbs">\n    @foreach (var crumb in Trail.SkipLast(1))\n    {\n      <li class="sr-breadcrumbs__item">\n        <a class="sr-breadcrumbs__link" href="@crumb.Href">@crumb.Label</a>\n        <span class="sr-breadcrumbs__separator" aria-hidden="true">/</span>\n      </li>\n    }\n    <li class="sr-breadcrumbs__item">\n      <span class="sr-breadcrumbs__current" aria-current="page">@Trail.Last().Label</span>\n    </li>\n  </ol>\n</nav>',
    MAUI: `<!-- FlexLayout so a long trail wraps rather than truncating. -->
<FlexLayout Wrap="Wrap" AlignItems="Center">
    <Label Text="Home" StyleClass="Caption" TextDecorations="Underline" TextColor="{AppThemeBinding Light={StaticResource SrColorInteractiveLink}, Dark={StaticResource SrColorInteractiveLinkDark}}" />
    <Label Text="/" StyleClass="Caption" Margin="8,0" />
    <Label Text="Case notes" StyleClass="Caption" TextDecorations="Underline" TextColor="{AppThemeBinding Light={StaticResource SrColorInteractiveLink}, Dark={StaticResource SrColorInteractiveLinkDark}}" />
    <Label Text="/" StyleClass="Caption" Margin="8,0" />

    <!-- The current page is not a link, and names itself for screen readers. -->
    <Label Text="Case note volume 3" StyleClass="Caption"
           TextColor="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
           SemanticProperties.Description="Case note volume 3, current page" />
</FlexLayout>`,
  };
  const backSnippets = {
    HTML: '<nav aria-label="Breadcrumb">\n  <ol class="sr-breadcrumbs sr-breadcrumbs--back">\n    <li class="sr-breadcrumbs__item">\n      <span class="sr-breadcrumbs__back-icon">…</span>\n      <a class="sr-breadcrumbs__link" href="/patients/1">Back to JOHN, Elvet George</a>\n    </li>\n  </ol>\n</nav>',
    React: '<Breadcrumbs type="back" items={trail} />\n\n// Same items array as the multilevel type — the component takes\n// the item before the current page and names it.',
    Blazor: '@* Stylesheet only — no SrBreadcrumbs component ships. *@\n<nav aria-label="Breadcrumb">\n  <ol class="sr-breadcrumbs sr-breadcrumbs--back">\n    <li class="sr-breadcrumbs__item">\n      <span class="sr-breadcrumbs__back-icon">…</span>\n      <a class="sr-breadcrumbs__link" href="@Parent.Href">Back to @Parent.Label</a>\n    </li>\n  </ol>\n</nav>',
    MAUI: `<!-- The Back type is one destination, not a trail. 44px minimum target. -->
<HorizontalStackLayout Spacing="8" MinimumHeightRequest="44">
    <Path Data="{sr:Icon NavBack}"
          Aspect="Uniform" HeightRequest="16" WidthRequest="16" VerticalOptions="Center"
          StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
          Stroke="{AppThemeBinding Light={StaticResource SrColorInteractiveLink}, Dark={StaticResource SrColorInteractiveLinkDark}}" />
    <Label Text="Back to case notes" StyleClass="FieldLabel" VerticalOptions="Center"
           TextDecorations="Underline" TextColor="{AppThemeBinding Light={StaticResource SrColorInteractiveLink}, Dark={StaticResource SrColorInteractiveLinkDark}}" />
    <HorizontalStackLayout.GestureRecognizers>
        <TapGestureRecognizer Command="{Binding BackCommand}" />
    </HorizontalStackLayout.GestureRecognizers>
</HorizontalStackLayout>`,
  };
  return `
<p class="breadcrumbs">Components</p>
<h1>Breadcrumbs</h1>
<p class="lede">Where the current screen sits in the product's hierarchy, and the way back up it.
Two types from one set of items — the full trail, or a single step back.</p>

<h2>Type: Multilevel</h2>
<p class="muted">The full trail, separated by <code>/</code>. The current page is the last item and
is never a link. Four levels is the practical maximum.</p>
${showcase(multilevel, 'breadcrumbs', multiSnippets)}

<h2>Type: Back</h2>
<p class="muted">One chevron-left link to the level immediately above. For narrow screens and deep
hierarchies, where the full trail would wrap onto a second line. It names its destination rather
than saying "Back", because the component does not control browser history and cannot promise
where "back" goes.</p>
${showcase(back, 'breadcrumbs-back', backSnippets)}
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Trail is a navigation landmark', sc: '1.3.1', how: 'A nav element labelled "Breadcrumb" wrapping an ordered list, so position and order are both conveyed.', test: 'Landmark review, screen reader' },
    { req: 'Current page is identified', sc: '4.1.2', how: 'The last item carries aria-current="page" and is plain text, not a link to the page already open.', test: 'Screen reader announce' },
    { req: 'Separators are not announced', sc: '1.3.1', how: 'The "/" and the back chevron are aria-hidden — visual punctuation only.', test: 'Screen reader read-through' },
    { req: 'Link purpose is clear from the text', sc: '2.4.4', how: 'Each crumb uses its destination’s own page heading; the back link names the destination rather than saying "Back".', test: 'Links-list review' },
    { req: 'Focus visible', sc: '2.4.7', how: 'SR cyan ring on every link.', test: 'Keyboard tab' },
  ])}`;
}

function togglesBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'toggles', 'guidelines.md'), 'utf8')));
  const sw = (label, on, disabled) =>
    `<button type="button" role="switch" aria-checked="${on}" class="sr-switch"${disabled ? ' disabled' : ''}>
  <span class="sr-switch__track"><span class="sr-switch__thumb"></span></span>
  <span class="sr-switch__label">${label}</span>
</button>`;
  const demo = `<div style="display:flex;flex-direction:column;gap:16px;align-items:flex-start">
${sw('Show archived requests', true, false)}
${sw('Include discharged patients', false, false)}
</div>`;
  const states = `<div style="display:flex;flex-direction:column;gap:16px;align-items:flex-start">
${sw('On', true, false)}
${sw('Off', false, false)}
${sw('On, unavailable', true, true)}
${sw('Off, unavailable', false, true)}
</div>`;
  const snippets = {
    HTML: '<button type="button" role="switch" aria-checked="true" class="sr-switch">\n  <span class="sr-switch__track"><span class="sr-switch__thumb"></span></span>\n  <span class="sr-switch__label">Show archived requests</span>\n</button>',
    React: '<Switch\n  label="Show archived requests"\n  checked={showArchived}\n  onChange={setShowArchived}\n/>',
    Blazor: '@* Stylesheet only — no SrSwitch component ships. role="switch" and\n   aria-checked are what make it a switch to assistive technology. *@\n<button type="button" role="switch" aria-checked="@ShowArchived"\n        class="sr-switch" @onclick="() => ShowArchived = !ShowArchived">\n  <span class="sr-switch__track"><span class="sr-switch__thumb"></span></span>\n  <span class="sr-switch__label">Show archived requests</span>\n</button>',
    MAUI: '<!-- The thumb position carries the state as well as the colour, so it\n     survives greyscale and low-vision viewing. -->\n<HorizontalStackLayout Spacing="8">\n  <Switch IsToggled="{Binding ShowArchived}" />\n  <Label Text="Show archived requests" VerticalOptions="Center" />\n</HorizontalStackLayout>',
  };
  // Type: Segmented control (Figma 2752:40 segment block, 2770:55996 two-option
  // example). Grouped with the switch because the Figma "Toggles" page
  // (1414:16858) groups them: both change state immediately, and the choice
  // between them is the first decision a designer makes.
  const seg = (options, selectedIdx, disabled) =>
    `<div class="sr-segmented" role="group" aria-label="Search mode">
${options.map((o, i) => `  <button type="button" class="sr-segmented__option" aria-pressed="${i === selectedIdx}"${disabled ? ' disabled' : ''}>${o}</button>`).join('\n')}
</div>`;
  const segDemo = seg(['Quick search', 'Advanced'], 0, false);
  const segStates = `<div style="display:flex;flex-direction:column;gap:16px;align-items:flex-start">
${seg(['Quick search', 'Advanced'], 0, false)}
${seg(['All', 'Sent', 'Received'], 1, false)}
${seg(['Quick search', 'Advanced'], 0, true)}
</div>`;
  const segSnippets = {
    HTML: '<div class="sr-segmented" role="group" aria-label="Search mode">\n  <button type="button" class="sr-segmented__option" aria-pressed="true">Quick search</button>\n  <button type="button" class="sr-segmented__option" aria-pressed="false">Advanced</button>\n</div>',
    React: '<SegmentedControl\n  ariaLabel="Search mode"\n  options={["Quick search", "Advanced"]}\n  value={mode}\n  onChange={setMode}\n/>',
    Blazor: '@* Stylesheet only — no SrSegmentedControl component ships. *@\n<div class="sr-segmented" role="group" aria-label="Search mode">\n  @foreach (var option in Modes)\n  {\n    <button type="button" class="sr-segmented__option"\n            aria-pressed="@(option == Mode)" @onclick="() => Mode = option">@option</button>\n  }\n</div>',
    MAUI: `<!-- No stock segmented control. Two buttons in a bordered row: the selected
     one takes the accent surface, and both hold a 44px target. -->
<Border Padding="2" StrokeThickness="1" Stroke="{AppThemeBinding Light={StaticResource SrColorBorderDefault}, Dark={StaticResource SrColorBorderDefaultDark}}">
    <Grid ColumnDefinitions="*,*" ColumnSpacing="2">
        <Button Grid.Column="0" Text="Quick search" MinimumHeightRequest="44"
                BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceAccent}, Dark={StaticResource SrColorSurfaceAccentDark}}"
                TextColor="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
                SemanticProperties.Description="Quick search, selected" />
        <Button Grid.Column="1" Text="Advanced" Style="{StaticResource ButtonGhost}"
                MinimumHeightRequest="44" />
    </Grid>
</Border>`,
  };
  return `
<p class="breadcrumbs">Components</p>
<h1>Toggles</h1>
<p class="lede">Two controls, one decision between them. A <strong>switch</strong> answers "is this
on?"; a <strong>segmented control</strong> answers "which of these?". Both take effect immediately,
so neither belongs in a form with a Save button.</p>

<h2>Type: Switch</h2>
<p class="muted">One setting, on or off. The off state has no label of its own — if you need to name
it, you need the segmented control below.</p>
${showcase(demo, 'switch', snippets)}
<p class="muted">The thumb's position, not only the track colour, carries the state — so it survives
greyscale and low-vision viewing.</p>
<p class="muted"><strong>States.</strong> Default, and disabled in both positions. A disabled switch
still announces whether it is on: "off and unavailable" is different information from "off".</p>
<div class="showcase"><div class="showcase__preview">${states}</div></div>

<h2>Type: Segmented control</h2>
<p class="muted">Two to four mutually exclusive views of the same screen, all labelled and all
visible at once. Exactly one is selected at all times — there is no empty state.</p>
${showcase(segDemo, 'segmented', segSnippets)}
<p class="muted"><strong>States.</strong> Two options, three options, and the disabled control.
Disabled-and-selected is a muted outline rather than a faded blue fill, because a greyed blue still
reads as "on and available".</p>
<div class="showcase"><div class="showcase__preview">${segStates}</div></div>
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Role and state are exposed', sc: '4.1.2', how: 'Switch is a real button with role="switch" and aria-checked; each segment is a button with aria-pressed inside a role="group". Both update in place so a change is re-announced.', test: 'Screen reader announce, toggle' },
    { req: 'Exactly one segment is selected', sc: '4.1.2', how: 'The segmented control has no empty state; one option always carries aria-pressed="true", so the group never announces as "none selected".', test: 'Screen reader, cycle options' },
    { req: 'Accessible name', sc: '2.4.6', how: 'The visible label names the setting; where no label is shown, aria-label is required.', test: 'Screen reader announce' },
    { req: 'Operable from the keyboard', sc: '2.1.1', how: 'Tab to reach, Space or Enter to toggle — the native button behaviour, not re-implemented.', test: 'Keyboard only' },
    { req: 'State not signalled by colour alone', sc: '1.4.1', how: 'Thumb position differs between on and off, and the label states what "on" means.', test: 'Greyscale review' },
    { req: 'Target size', sc: '2.5.8', how: 'The 24px track is below the touch minimum on its own; touch layouts give the label-and-track control a 44px row.', test: 'Measure, touch device' },
    { req: 'Focus visible', sc: '2.4.7', how: 'SR cyan ring around the track and around each segment, outside them so it is not clipped.', test: 'Keyboard tab' },
  ])}`;
}

// ─── Components: Checkbox, Radio, Select ─────────────────────────────────────
/**
 * The three choice controls. Each page is sectioned the same way — the control,
 * then the group it lives in, then its states — because the decision a reader
 * arrives with is "which of these three", and parallel pages make that
 * comparable. The "which one" table at the top of each page is the answer.
 *
 * Static previews rather than a switcher: unlike Input and Buttons, where type
 * x state x options runs past sixty permutations, these have few enough
 * variants to show outright, and seeing them side by side is the point.
 */
const CHOICE_ERROR_ICON = iconMarkup('status/error-circle');

function choiceWhichOne(current) {
  const rows = [
    ['Checkbox', 'Any number, including none', 'On Save', 'components/checkbox.html'],
    ['Radio', 'Exactly one, all options visible', 'On Save', 'components/radio.html'],
    ['Select', 'Exactly one, from a longer list', 'On Save', 'components/select.html'],
    ['Switch', 'On or off', 'Immediately', 'components/toggles.html'],
  ];
  return `<h2>Which one</h2>
<div class="table-wrap"><table>
<thead><tr><th>Control</th><th>Answers</th><th>Takes effect</th></tr></thead>
<tbody>${rows.map(([name, answers, when, href]) =>
    `<tr><td>${name === current ? `<strong>${name}</strong>` : `<a href="../${href}">${name}</a>`}</td>`
    + `<td>${answers}</td><td>${when}</td></tr>`).join('')}</tbody>
</table></div>`;
}

/** One fieldset, matching the markup CheckboxGroup / RadioGroup emit. */
function choiceGroup({ kind, legend, hint, error, required, horizontal, options }) {
  const g = `sr-${kind}-group`;
  return `<fieldset class="${g}${error ? ` ${g}--error` : ''}">
  <legend class="${g}__legend">${legend}${required ? `<span class="${g}__required" aria-hidden="true">*</span>` : ''}</legend>
  ${hint ? `<p class="${g}__hint">${hint}</p>` : ''}
  ${error ? `<p class="${g}__error"><span class="${g}__error-icon">${CHOICE_ERROR_ICON}</span>${error}</p>` : ''}
  <div class="${g}__options${horizontal ? ` ${g}__options--horizontal` : ''}">
${options}
  </div>
</fieldset>`;
}

let choiceUid = 0;
function cbOption({ label, checked, indeterminate, disabled, error, name = 'cb' }) {
  const id = `cbx-${++choiceUid}`;
  return `    <div class="sr-checkbox${error ? ' sr-checkbox--error' : ''}">
      <input class="sr-checkbox__input" type="checkbox" id="${id}" name="${name}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}${indeterminate ? ' data-indeterminate="true"' : ''}>
      <label class="sr-checkbox__label" for="${id}">${label}</label>
    </div>`;
}

function radioOption({ label, description, icon, type = 'simple', checked, disabled, error, name = 'r' }) {
  const id = `rad-${++choiceUid}`;
  const CARD = {
    simple: '',
    'card-radio': ' sr-radio--card sr-radio--card-outline',
    card: ' sr-radio--card sr-radio--card-filled',
    'card-icon': ' sr-radio--card sr-radio--card-filled sr-radio--card-icon',
  }[type];
  const inner = type === 'simple' ? label
    : `<span class="sr-radio__title">${label}</span>`
      + (description ? `<span class="sr-radio__description">${description}</span>` : '');
  return `    <div class="sr-radio${CARD}${error ? ' sr-radio--error' : ''}">
      <input class="sr-radio__input" type="radio" id="${id}" name="${name}"${checked ? ' checked' : ''}${disabled ? ' disabled' : ''}>
      <label class="sr-radio__label" for="${id}">${inner}</label>
${icon ? `      <span class="sr-radio__icon" aria-hidden="true">${iconMarkup(icon)}</span>\n` : ''}    </div>`;
}

const CHOICE_STACK = (html) => `<div style="display:flex;flex-direction:column;gap:24px;align-items:flex-start">${html}</div>`;
const CHOICE_ROW = (html) => `<div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">${html}</div>`;

// The indeterminate state is a DOM property, not an attribute, so the markup
// above can only mark it — this applies it once the page has parsed. Same
// reason CheckboxGroup uses a ref in React.
const CHOICE_SCRIPT = `<script>
document.querySelectorAll('input[data-indeterminate="true"]').forEach(function (el) {
  el.indeterminate = true;
});
</script>`;

function checkboxBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'checkbox', 'guidelines.md'), 'utf8')));

  const demo = choiceGroup({
    kind: 'checkbox', legend: 'Case note types', hint: 'Select all that apply.',
    options: [
      cbOption({ label: 'General notes', checked: true, name: 'notes' }),
      cbOption({ label: 'Nursing notes', name: 'notes' }),
      cbOption({ label: 'Correspondence', name: 'notes' }),
    ].join('\n'),
  });

  const states = CHOICE_ROW(CHOICE_STACK([
    cbOption({ label: 'Unchecked' }),
    cbOption({ label: 'Checked', checked: true }),
    cbOption({ label: 'Indeterminate', indeterminate: true }),
  ].join('\n')) + CHOICE_STACK([
    cbOption({ label: 'Error', error: true }),
    cbOption({ label: 'Disabled', disabled: true }),
    cbOption({ label: 'Disabled, checked', checked: true, disabled: true }),
  ].join('\n')));

  const errorGroup = choiceGroup({
    kind: 'checkbox', legend: 'Case note types', required: true,
    error: 'Select at least one note type',
    options: [
      cbOption({ label: 'General notes', name: 'err' }),
      cbOption({ label: 'Nursing notes', name: 'err' }),
    ].join('\n'),
  });

  const wrapDemo = `<div style="max-width:280px">${choiceGroup({
    kind: 'checkbox', legend: 'Consent',
    options: [cbOption({ label: 'I confirm the patient has consented to their record being shared with the receiving team', name: 'consent' })].join('\n'),
  })}</div>`;

  // One panel for the whole state set rather than a switcher: the states are
  // shown side by side so they can be compared, and the code should answer
  // "how do I write the one I am looking at" without hiding the other five.
  const stateSnippets = {
    HTML: '<!-- Rest, hover and focus come from the stylesheet. Only these four\n     need markup. Indeterminate is the exception: it is a DOM property,\n     not an attribute, so it cannot be set in HTML alone. -->\n<div class="sr-checkbox">\n  <input class="sr-checkbox__input" type="checkbox" id="c1" checked>\n  <label class="sr-checkbox__label" for="c1">Checked</label>\n</div>\n\n<div class="sr-checkbox sr-checkbox--error">\n  <input class="sr-checkbox__input" type="checkbox" id="c2">\n  <label class="sr-checkbox__label" for="c2">Error</label>\n</div>\n\n<div class="sr-checkbox">\n  <input class="sr-checkbox__input" type="checkbox" id="c3" disabled>\n  <label class="sr-checkbox__label" for="c3">Disabled</label>\n</div>\n\n<script>\n  // Indeterminate, set the only way it can be set.\n  document.getElementById(\'c4\').indeterminate = true;\n<\/script>',
    React: '<Checkbox label="Unchecked" />\n<Checkbox label="Checked" defaultChecked />\n<Checkbox label="Indeterminate" indeterminate />\n<Checkbox label="Error" error />\n<Checkbox label="Disabled" disabled />\n<Checkbox label="Disabled, checked" defaultChecked disabled />',
    Blazor: '@* Stylesheet only — no SrCheckbox component ships. Indeterminate is a DOM\n   property, so it still needs a JS interop call after render. *@\n<div class="sr-checkbox">\n  <input class="sr-checkbox__input" type="checkbox" id="c1" @bind="Checked" />\n  <label class="sr-checkbox__label" for="c1">Checked</label>\n</div>\n\n<div class="sr-checkbox sr-checkbox--error">\n  <input class="sr-checkbox__input" type="checkbox" id="c2" />\n  <label class="sr-checkbox__label" for="c2">Error</label>\n</div>\n\n<div class="sr-checkbox">\n  <input class="sr-checkbox__input" type="checkbox" id="c3" disabled />\n  <label class="sr-checkbox__label" for="c3">Disabled</label>\n</div>',
    MAUI: `<!-- MAUI's CheckBox has no indeterminate state and no error state of its
     own: a group-level error message carries the error, and a tri-state
     parent needs a custom control. Colour is the token, not a literal. -->
<VerticalStackLayout Spacing="12">
    <HorizontalStackLayout Spacing="8" MinimumHeightRequest="44">
        <CheckBox IsChecked="False"
                  Color="{AppThemeBinding Light={StaticResource SrColorBorderStrong}, Dark={StaticResource SrColorBorderStrongDark}}" />
        <Label Text="Unchecked" VerticalOptions="Center" />
    </HorizontalStackLayout>
    <HorizontalStackLayout Spacing="8" MinimumHeightRequest="44">
        <CheckBox IsChecked="True"
                  Color="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}" />
        <Label Text="Checked" VerticalOptions="Center" />
    </HorizontalStackLayout>
    <HorizontalStackLayout Spacing="8" MinimumHeightRequest="44" IsEnabled="False">
        <CheckBox IsChecked="False" />
        <Label Text="Disabled" VerticalOptions="Center" />
    </HorizontalStackLayout>
</VerticalStackLayout>`,
  };

  const snippets = {
    HTML: '<fieldset class="sr-checkbox-group">\n  <legend class="sr-checkbox-group__legend">Case note types</legend>\n  <p class="sr-checkbox-group__hint">Select all that apply.</p>\n  <div class="sr-checkbox-group__options">\n    <div class="sr-checkbox">\n      <input class="sr-checkbox__input" type="checkbox" id="n1" name="notes" checked>\n      <label class="sr-checkbox__label" for="n1">General notes</label>\n    </div>\n  </div>\n</fieldset>',
    React: '<CheckboxGroup legend="Case note types" hint="Select all that apply.">\n  <Checkbox label="General notes" name="notes" defaultChecked />\n  <Checkbox label="Nursing notes" name="notes" />\n</CheckboxGroup>',
    Blazor: '@* Stylesheet only — no SrCheckboxGroup component ships. fieldset/legend is\n   what groups the options for a screen reader; keep it. *@\n<fieldset class="sr-checkbox-group">\n  <legend class="sr-checkbox-group__legend">Case note types</legend>\n  <p class="sr-checkbox-group__hint">Select all that apply.</p>\n  <div class="sr-checkbox-group__options">\n    <div class="sr-checkbox">\n      <input class="sr-checkbox__input" type="checkbox" id="n1" name="notes" @bind="General" />\n      <label class="sr-checkbox__label" for="n1">General notes</label>\n    </div>\n  </div>\n</fieldset>',
    MAUI: `<!-- The tick is not the only cue: the box fills too. -->
<VerticalStackLayout Spacing="12">
    <Label Text="Case note types" StyleClass="FieldLabel" />
    <Label Text="Select all that apply." StyleClass="Caption" />
    <HorizontalStackLayout Spacing="8" MinimumHeightRequest="44">
        <CheckBox IsChecked="{Binding GeneralNotes}"
                  Color="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}" />
        <Label Text="General notes" VerticalOptions="Center" />
    </HorizontalStackLayout>
</VerticalStackLayout>`,
  };

  return `
<p class="breadcrumbs">Components</p>
<h1>Checkbox</h1>
<p class="lede">A box you tick. Each option is independent — any number of them, including
none.</p>
${choiceWhichOne('Checkbox')}

<h2>The group</h2>
<p class="muted">A checkbox almost never appears alone. The fieldset carries the question; each
label carries one answer.</p>
${showcase(demo, 'checkbox', snippets)}

<h2>States</h2>
<p class="muted">Indeterminate is a parent state — the "Select all" box when only some children
are ticked. It is never something a user can choose directly.</p>
${showcase(states, 'checkbox-states', stateSnippets)}

<h2>Error</h2>
<p class="muted">One message for the whole group, above the options, with a red rule down the
left. Never a message per option.</p>
<div class="showcase"><div class="showcase__preview">${errorGroup}</div></div>

<h2>Long labels</h2>
<p class="muted">A label that runs past the line wraps under <em>itself</em>, not under the box.
The label is an inline-block with left padding rather than a flex sibling, which is what keeps the
second line aligned with the first. Do not switch it to flex to "fix" the indent.</p>
<div class="showcase"><div class="showcase__preview">${wrapDemo}</div></div>

<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Group name is announced with each option', sc: '1.3.1, 4.1.2', how: 'A real fieldset and legend, so "Case note types, General notes, checkbox" is announced rather than a bare label. hideLegend hides it visually only.', test: 'Screen reader announce' },
    { req: 'Each option has a programmatic label', sc: '1.3.1', how: 'A real label element bound to the input, so clicking the text toggles the box and the name reaches assistive technology.', test: 'Screen reader, click the label' },
    { req: 'Mixed state is exposed', sc: '4.1.2', how: 'indeterminate is set as a DOM property, which the browser exposes as aria-checked="mixed".', test: 'Screen reader, partial select-all' },
    { req: 'State is not colour alone', sc: '1.4.1', how: 'The box fills and gains a tick; the border darkens. All three change together, so the state survives greyscale.', test: 'Greyscale review' },
    { req: 'Error is exposed and actionable', sc: '3.3.1, 3.3.3', how: 'The message is referenced from the group and says what to do ("Select at least one note type"), not what went wrong.', test: 'Screen reader, submit empty' },
    { req: 'Required state is more than an asterisk', sc: '3.3.2', how: 'The asterisk is decorative; the group carries aria-required.', test: 'Screen reader announce' },
    { req: 'Target size', sc: '2.5.8', how: 'The 20px box relies on the spacing exception: 12px between options puts centres 32px apart. The clickable label extends the target further. Tightening the gap breaks this.', test: 'Measure spacing' },
    { req: 'Keyboard operable', sc: '2.1.1', how: 'Native input: Tab between options, Space to toggle. No custom key handling.', test: 'Keyboard only' },
    { req: 'Focus visible', sc: '2.4.7', how: 'A 3px Cyan/700 ring on the box alone, so it is not stretched around a long label.', test: 'Keyboard tab' },
  ])}`;
}

function radioBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'radio', 'guidelines.md'), 'utf8')));

  const demo = choiceGroup({
    kind: 'radio', legend: 'Priority', hint: 'How soon the patient should be seen.',
    options: [
      radioOption({ label: 'Routine', checked: true, name: 'pri' }),
      radioOption({ label: 'Urgent', name: 'pri' }),
      radioOption({ label: 'Two-week wait', name: 'pri' }),
    ].join('\n'),
  });

  const states = CHOICE_ROW(CHOICE_STACK([
    radioOption({ label: 'Unselected', name: 's1' }),
    radioOption({ label: 'Selected', checked: true, name: 's2' }),
  ].join('\n')) + CHOICE_STACK([
    radioOption({ label: 'Error', error: true, name: 's3' }),
    radioOption({ label: 'Disabled', disabled: true, name: 's4' }),
    radioOption({ label: 'Disabled, selected', checked: true, disabled: true, name: 's5' }),
  ].join('\n')));

  const cardBox = (html) =>
    `<div style="display:flex;flex-direction:column;gap:8px;width:280px">${html}</div>`;
  const cardRadio = cardBox([
    radioOption({ type: 'card-radio', label: 'Two-week wait', description: 'Seen within 14 days of referral', checked: true, name: 'cr' }),
    radioOption({ type: 'card-radio', label: 'Routine', description: 'Seen within 18 weeks', name: 'cr' }),
  ].join('\n'));
  const cardFilled = cardBox([
    radioOption({ type: 'card', label: 'Two-week wait', description: 'Seen within 14 days of referral', checked: true, name: 'cf' }),
    radioOption({ type: 'card', label: 'Routine', description: 'Seen within 18 weeks', name: 'cf' }),
  ].join('\n'));
  const cardIcon = cardBox([
    radioOption({ type: 'card-icon', icon: 'clinical/result', label: 'Diagnosis', description: 'Coded condition on the problem list', checked: true, name: 'ci' }),
    radioOption({ type: 'card-icon', icon: 'clinical/medication', label: 'Medication', description: 'Current and past prescriptions', name: 'ci' }),
  ].join('\n'));

  const horizontal = choiceGroup({
    kind: 'radio', legend: 'Sex', horizontal: true,
    options: [
      radioOption({ label: 'Female', name: 'sex' }),
      radioOption({ label: 'Male', name: 'sex' }),
      radioOption({ label: 'Not known', name: 'sex' }),
    ].join('\n'),
  });

  const errorGroup = choiceGroup({
    kind: 'radio', legend: 'Priority', required: true, error: 'Select a priority',
    options: [
      radioOption({ label: 'Routine', name: 'perr' }),
      radioOption({ label: 'Urgent', name: 'perr' }),
    ].join('\n'),
  });

  const snippets = {
    HTML: '<fieldset class="sr-radio-group">\n  <legend class="sr-radio-group__legend">Priority</legend>\n  <div class="sr-radio-group__options">\n    <div class="sr-radio">\n      <input class="sr-radio__input" type="radio" id="p1" name="pri" checked>\n      <label class="sr-radio__label" for="p1">Routine</label>\n    </div>\n  </div>\n</fieldset>',
    React: '<RadioGroup legend="Priority" hint="How soon the patient should be seen.">\n  <Radio label="Routine" name="pri" defaultChecked />\n  <Radio label="Urgent" name="pri" />\n</RadioGroup>',
    Blazor: '@* Stylesheet only — no SrRadioGroup component ships. In Blazor use\n   InputRadioGroup for the binding and keep these classes on the markup. *@\n<fieldset class="sr-radio-group">\n  <legend class="sr-radio-group__legend">Priority</legend>\n  <div class="sr-radio-group__options">\n    <div class="sr-radio">\n      <input class="sr-radio__input" type="radio" id="p1" name="pri" value="routine" />\n      <label class="sr-radio__label" for="p1">Routine</label>\n    </div>\n  </div>\n</fieldset>',
    MAUI: `<!-- RadioButton's GroupName is what makes the
     options one choice, exactly as \`name\` does on the web. -->
<VerticalStackLayout Spacing="8">
    <Label Text="Priority" StyleClass="FieldLabel" />
    <RadioButton Content="Routine" GroupName="Priority" IsChecked="True" MinimumHeightRequest="44" />
    <RadioButton Content="Urgent" GroupName="Priority" MinimumHeightRequest="44" />
</VerticalStackLayout>`,
  };

  const stateSnippets = {
    HTML: '<!-- Rest, hover and focus come from the stylesheet. `name` is what binds\n     the options into one choice, so it is present in every state. -->\n<div class="sr-radio">\n  <input class="sr-radio__input" type="radio" id="r1" name="s">\n  <label class="sr-radio__label" for="r1">Unselected</label>\n</div>\n\n<div class="sr-radio">\n  <input class="sr-radio__input" type="radio" id="r2" name="s" checked>\n  <label class="sr-radio__label" for="r2">Selected</label>\n</div>\n\n<div class="sr-radio sr-radio--error">\n  <input class="sr-radio__input" type="radio" id="r3" name="s">\n  <label class="sr-radio__label" for="r3">Error</label>\n</div>\n\n<div class="sr-radio">\n  <input class="sr-radio__input" type="radio" id="r4" name="s" disabled>\n  <label class="sr-radio__label" for="r4">Disabled</label>\n</div>',
    React: '<Radio label="Unselected" name="s" />\n<Radio label="Selected" name="s" defaultChecked />\n<Radio label="Error" name="s" error />\n<Radio label="Disabled" name="s" disabled />\n<Radio label="Disabled, selected" name="s" defaultChecked disabled />',
    Blazor: '@* Stylesheet only — no SrRadio component ships. *@\n<div class="sr-radio">\n  <input class="sr-radio__input" type="radio" id="s1" name="s" value="a" />\n  <label class="sr-radio__label" for="s1">Unselected</label>\n</div>\n\n<div class="sr-radio sr-radio--error">\n  <input class="sr-radio__input" type="radio" id="s3" name="s" value="c" />\n  <label class="sr-radio__label" for="s3">Error</label>\n</div>\n\n<div class="sr-radio">\n  <input class="sr-radio__input" type="radio" id="s4" name="s" value="d" disabled />\n  <label class="sr-radio__label" for="s4">Disabled</label>\n</div>',
    MAUI: `<!-- GroupName does the work \`name\` does on the web. There is no error
     state on RadioButton itself; the group's message carries it. -->
<VerticalStackLayout Spacing="8">
    <RadioButton Content="Unselected" GroupName="State" MinimumHeightRequest="44" />
    <RadioButton Content="Selected" GroupName="State" IsChecked="True" MinimumHeightRequest="44" />
    <RadioButton Content="Disabled" GroupName="State" IsEnabled="False" MinimumHeightRequest="44" />
</VerticalStackLayout>`,
  };

  const cardFilledSnippets = {
    HTML: '<div class="sr-radio sr-radio--card sr-radio--card-filled">\n  <input class="sr-radio__input" type="radio" id="cf1" name="pathway" checked>\n  <label class="sr-radio__label" for="cf1">\n    <span class="sr-radio__title">Two-week wait</span>\n    <span class="sr-radio__description">Seen within 14 days of referral</span>\n  </label>\n</div>',
    React: '<Radio\n  type="card"\n  label="Two-week wait"\n  description="Seen within 14 days of referral"\n  name="pathway"\n  defaultChecked\n/>',
    Blazor: '@* Stylesheet only — no SrRadio component ships. *@\n<div class="sr-radio sr-radio--card sr-radio--card-filled">\n  <input class="sr-radio__input" type="radio" id="cf1" name="pathway" checked />\n  <label class="sr-radio__label" for="cf1">\n    <span class="sr-radio__title">Two-week wait</span>\n    <span class="sr-radio__description">Seen within 14 days of referral</span>\n  </label>\n</div>',
    MAUI: `<!-- Selection fills the card, so the label and description invert with it.
     Bind the Border fill and the text colour together or the text is lost. -->
<Border Padding="12,8" StrokeThickness="1"
        Background="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}"
        Stroke="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}">
    <RadioButton GroupName="Pathway" IsChecked="True" MinimumHeightRequest="44">
        <RadioButton.Content>
            <VerticalStackLayout Spacing="4">
                <Label Text="Two-week wait" StyleClass="Inverse" />
                <Label Text="Seen within 14 days of referral" StyleClass="Caption,Inverse" />
            </VerticalStackLayout>
        </RadioButton.Content>
    </RadioButton>
</Border>`,
  };

  const cardIconSnippets = {
    HTML: '<!-- The icon renders AFTER the label in the DOM. An element between the\n     input and the label breaks the `:checked +` adjacency the styling needs. -->\n<div class="sr-radio sr-radio--card sr-radio--card-icon">\n  <input class="sr-radio__input" type="radio" id="ci1" name="kind" checked>\n  <label class="sr-radio__label" for="ci1">\n    <span class="sr-radio__title">Diagnosis</span>\n    <span class="sr-radio__description">Coded condition on the problem list</span>\n  </label>\n  <span class="sr-radio__icon" aria-hidden="true"><!-- Icon: clinical/result --></span>\n</div>',
    React: '<Radio\n  type="card-icon"\n  icon="clinical/result"\n  label="Diagnosis"\n  description="Coded condition on the problem list"\n  name="kind"\n  defaultChecked\n/>',
    Blazor: '@* Stylesheet only — no SrRadio component ships. The icon must follow the\n   label in the DOM: an element between input and label breaks the\n   `:checked +` adjacency the styling relies on. *@\n<div class="sr-radio sr-radio--card sr-radio--card-filled sr-radio--card-icon">\n  <input class="sr-radio__input" type="radio" id="ci1" name="kind" checked />\n  <label class="sr-radio__label" for="ci1">\n    <span class="sr-radio__title">Diagnosis</span>\n    <span class="sr-radio__description">Coded condition on the problem list</span>\n  </label>\n  <span class="sr-radio__icon" aria-hidden="true">@* Icon: clinical/result *@</span>\n</div>',
    MAUI: `<!-- The icon is decorative: the label still carries the name, so the
     option is identifiable to someone who has not seen the mark before. -->
<Border Padding="12,8" StrokeThickness="1"
        Stroke="{AppThemeBinding Light={StaticResource SrColorBorderStrong}, Dark={StaticResource SrColorBorderStrongDark}}">
    <RadioButton GroupName="Kind" IsChecked="True" MinimumHeightRequest="44">
        <RadioButton.Content>
            <HorizontalStackLayout Spacing="12">
                <Path Data="{sr:Icon ClinicalResult}"
                      Stroke="{AppThemeBinding Light={StaticResource SrColorInteractivePrimary}, Dark={StaticResource SrColorInteractivePrimaryDark}}"
                      StrokeThickness="1" HeightRequest="24" WidthRequest="24" />
                <VerticalStackLayout Spacing="4">
                    <Label Text="Diagnosis" />
                    <Label Text="Coded condition on the problem list" StyleClass="Caption" />
                </VerticalStackLayout>
            </HorizontalStackLayout>
        </RadioButton.Content>
    </RadioButton>
</Border>`,
  };

  const cardSnippets = {
    HTML: '<div class="sr-radio sr-radio--card sr-radio--card-outline">\n  <input class="sr-radio__input" type="radio" id="pw1" name="pathway">\n  <label class="sr-radio__label" for="pw1">\n    <span class="sr-radio__title">Two-week wait</span>\n    <span class="sr-radio__description">Seen within 14 days of referral</span>\n  </label>\n</div>',
    React: '<Radio\n  type="card-radio"\n  label="Two-week wait"\n  description="Seen within 14 days of referral"\n  name="pathway"\n/>',
    Blazor: '@* Stylesheet only — no SrRadio component ships. *@\n<div class="sr-radio sr-radio--card sr-radio--card-outline">\n  <input class="sr-radio__input" type="radio" id="pw1" name="pathway" />\n  <label class="sr-radio__label" for="pw1">\n    <span class="sr-radio__title">Two-week wait</span>\n    <span class="sr-radio__description">Seen within 14 days of referral</span>\n  </label>\n</div>',
    MAUI: `<!-- A card is a Border wrapping the RadioButton's content; the border
     colour carries selection, so it is not colour alone once the dot is there. -->
<Border Padding="12,8" StrokeThickness="1"
        Stroke="{AppThemeBinding Light={StaticResource SrColorBorderDefault}, Dark={StaticResource SrColorBorderDefaultDark}}">
    <RadioButton GroupName="Pathway" MinimumHeightRequest="44">
        <RadioButton.Content>
            <VerticalStackLayout Spacing="4">
                <Label Text="Two-week wait" />
                <Label Text="Seen within 14 days of referral" StyleClass="Caption" />
            </VerticalStackLayout>
        </RadioButton.Content>
    </RadioButton>
</Border>`,
  };

  return `
<p class="breadcrumbs">Components</p>
<h1>Radio</h1>
<p class="lede">One choice from a short list, with every option visible at once. Past about seven
options, use a <a href="../components/select.html">Select</a> instead.</p>
${choiceWhichOne('Radio')}

<h2>The group</h2>
<p class="muted">Options sharing a <code>name</code> are what make one choice. That shared name is
also why a radio group takes a single Tab stop, with the arrow keys moving between options.</p>
${showcase(demo, 'radio', snippets)}

<h2>States</h2>
<p class="muted">The ring is round and the checkbox is square. That shape difference is the only
cue telling a reader one is single-select — so it is never restyled.</p>
${showcase(states, 'radio-states', stateSnippets)}

<h2>Type: <code>Card Radio</code></h2>
<p class="muted">A bordered box so each option can carry a description. Selection is the border
turning navy, and the ring keeps its dot — so selection is never the border colour alone.</p>
${showcase(cardRadio, 'radio-card', cardSnippets)}

<h2>Type: Card</h2>
<p class="muted">The same box, with selection filling the whole card. Label, description and dot
all invert together, so the card reads as one selected object rather than a box with a
highlight.</p>
${showcase(cardFilled, 'radio-card-fill', cardFilledSnippets)}

<h2>Type: <code>Card Icon</code></h2>
<p class="muted">A 24px icon replaces the ring where the option has a recognisable mark. The icon
is decorative — the label still carries the name, because an icon on its own does not identify a
record type to someone who has not seen it before.</p>
${showcase(cardIcon, 'radio-card-icon', cardIconSnippets)}
<p class="muted">Do not mix types within one group. A group of cards beside a group of simple
radios is fine; a group that is half each is not.</p>

<h2>Horizontal</h2>
<p class="muted">Only for two or three short options. It wraps rather than overflows, and below
480px it should be vertical.</p>
<div class="showcase"><div class="showcase__preview">${horizontal}</div></div>

<h2>Error</h2>
<p class="muted">One message for the whole group. Note there is no way back to "nothing selected"
once an option is chosen — where "no answer" is meaningful, give it an option of its own.</p>
<div class="showcase"><div class="showcase__preview">${errorGroup}</div></div>

<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Group name is announced with each option', sc: '1.3.1, 4.1.2', how: 'A real fieldset and legend. hideLegend hides it visually only, so the name still reaches assistive technology.', test: 'Screen reader announce' },
    { req: 'The group is one Tab stop', sc: '2.1.1', how: 'Native radio grouping by shared name: Tab enters the group, arrow keys move within it. No custom key handling, so this is exactly browser behaviour.', test: 'Keyboard only' },
    { req: 'Selection is not colour alone', sc: '1.4.1', how: 'The ring fills and gains a white dot; a selected card inverts its whole surface as well as its border.', test: 'Greyscale review' },
    { req: 'The card icon is not the label', sc: '1.1.1', how: 'The icon is aria-hidden and the visible label carries the name, so the option is identifiable without recognising the mark.', test: 'Screen reader announce' },
    { req: 'Focus matches the target', sc: '2.4.7', how: 'A 3px Cyan/700 ring on the control for simple radios, and around the whole card for card types — because on a card the card is what is clicked.', test: 'Keyboard tab' },
    { req: 'Error is exposed and actionable', sc: '3.3.1, 3.3.3', how: 'One message on the group, referenced from it, saying what to do ("Select a priority").', test: 'Screen reader, submit empty' },
    { req: 'Required state is more than an asterisk', sc: '3.3.2', how: 'The asterisk is decorative; the group carries aria-required.', test: 'Screen reader announce' },
    { req: 'Target size', sc: '2.5.8', how: 'The 20px ring relies on the spacing exception: 8px between options puts centres 28px apart. Card types are 56px tall and pass outright.', test: 'Measure spacing' },
    { req: 'Text resizes to 200%', sc: '1.4.4', how: 'Labels wrap under themselves rather than under the ring, and cards size from their content.', test: 'Browser zoom to 200%' },
  ])}`;
}

const TABS_SCRIPT = `<script>
// Reference keyboard behaviour for the tabs on this page: roving tabindex,
// arrow keys with wrap, Home/End, and disabled tabs stepped over. This is the
// half of the tabs pattern that is easiest to leave out.
document.querySelectorAll('[role="tablist"]').forEach(function (list) {
  var tabs = Array.prototype.slice.call(list.querySelectorAll('[role="tab"]'));
  var vertical = list.getAttribute('aria-orientation') === 'vertical';
  function panelFor(t) { return document.getElementById(t.getAttribute('aria-controls')); }
  function select(i) {
    tabs.forEach(function (t, j) {
      var on = i === j;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      var p = panelFor(t); if (p) p.hidden = !on;
    });
    tabs[i].focus();
  }
  function step(from, dir) {
    var n = tabs.length, i = from;
    for (var k = 0; k < n; k++) {
      i = (i + dir + n) % n;
      if (!tabs[i].disabled) return i;
    }
    return from;
  }
  list.addEventListener('click', function (e) {
    var t = e.target.closest('[role="tab"]');
    var i = tabs.indexOf(t);
    if (i >= 0 && !t.disabled) select(i);
  });
  list.addEventListener('keydown', function (e) {
    var cur = tabs.indexOf(document.activeElement);
    if (cur < 0) return;
    var next = vertical ? 'ArrowDown' : 'ArrowRight';
    var prev = vertical ? 'ArrowUp' : 'ArrowLeft';
    var target = null;
    if (e.key === next) target = step(cur, 1);
    else if (e.key === prev) target = step(cur, -1);
    else if (e.key === 'Home') target = tabs.findIndex(function (t) { return !t.disabled; });
    else if (e.key === 'End') target = tabs.map(function (t) { return !t.disabled; }).lastIndexOf(true);
    if (target === null || target < 0) return;
    e.preventDefault();
    select(target);
  });
});
</script>`;

function statCardBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'stat-card', 'guidelines.md'), 'utf8')));

  const card = ({ label, value, icon, support, delta, tone, layout = 'stacked', accent = 'none' }) => {
    const cls = [
      'sr-stat-card',
      layout === 'value-first' && 'sr-stat-card--value-first',
      layout === 'inline' && 'sr-stat-card--inline',
      accent !== 'none' && `sr-stat-card--accent-${accent}`,
    ].filter(Boolean).join(' ');
    const dir = tone || (typeof delta === 'string' && delta.startsWith('-') ? 'down' : 'up');
    const sup = (delta || support)
      ? `\n  <p class="sr-stat-card__support">${delta ? `<span class="sr-stat-card__delta sr-stat-card__delta--${dir}">${delta}</span> ` : ''}${support || ''}</p>`
      : '';
    const ic = (icon && layout !== 'inline')
      ? `\n  <span class="sr-stat-card__icon" aria-hidden="true">${iconMarkup(icon)}</span>`
      : '';
    return `<div class="${cls}">
  <p class="sr-stat-card__label">${label}</p>
  <p class="sr-stat-card__value">${value}</p>${sup}${ic}
</div>`;
  };
  const row = (cards, { inline = false } = {}) =>
    `<div class="sr-stat-cards${inline ? ' sr-stat-cards--inline' : ''}">\n${cards.map(card).join('\n')}\n</div>`;

  const plain = row([
    { label: 'Referrals', value: '240', icon: 'clinical/vitals', support: 'This month' },
    { label: 'Total casenotes', value: '8', icon: 'nav/sort', support: 'In all sites' },
    { label: 'Discharges', value: '112', icon: 'action/send', delta: '+10%', support: 'on last month' },
  ]);

  const accented = row([
    { label: 'Awaiting validation', value: '18', icon: 'schedule/waiting-list', accent: 'primary', support: 'Your queue' },
    { label: 'Total casenotes', value: '8', icon: 'nav/sort', support: 'In all sites' },
    { label: 'Discharges', value: '112', icon: 'action/send', support: 'This month' },
  ]);

  // Side by side, because the point of the pair is that the icon does not move.
  // A single card on its own would stretch the full width of the grid and show
  // nothing the row above has not already shown.
  const bothStacks = `<div class="sr-stat-cards" style="grid-template-columns:repeat(2,minmax(180px,240px))">
${card({ label: 'Referrals', value: '240', icon: 'clinical/vitals', support: 'This month' })}
${card({ label: 'Referrals', value: '240', icon: 'clinical/vitals', layout: 'value-first' })}
</div>`;
  const inline = row([
    { label: 'All', value: '502', layout: 'inline' },
    { label: 'Sent', value: '318', layout: 'inline' },
    { label: 'Received', value: '184', layout: 'inline' },
  ], { inline: true });

  const statuses = row([
    { label: 'In transit', value: '42', icon: 'action/send', accent: 'warning', support: 'Pending receipt' },
    { label: 'Missing or escalated', value: '24', icon: 'status/warning', accent: 'critical', support: 'Requires attention' },
  ]);
  const greyscale = `<div style="filter:grayscale(1)">${statuses}</div>`;

  const snippets = {
    HTML: '<div class="sr-stat-cards">\n  <div class="sr-stat-card">\n    <p class="sr-stat-card__label">Referrals</p>\n    <p class="sr-stat-card__value">240</p>\n    <p class="sr-stat-card__support">\n      <span class="sr-stat-card__delta sr-stat-card__delta--down">-5%</span> on last month\n    </p>\n    <span class="sr-stat-card__icon" aria-hidden="true"><!-- icon --></span>\n  </div>\n</div>\n\n<!-- Add sr-stat-card--accent-primary for the left bar.\n     Add sr-stat-card--value-first or sr-stat-card--inline to change the layout. -->',
    React: '<StatCards>\n  <StatCard label="Referrals" value={240} icon="clinical/vitals"\n            delta="-5%" support="on last month" />\n  <StatCard label="Awaiting validation" value={18} accent="primary"\n            support="Your queue" />\n</StatCards>\n\n{/* layout="value-first" | "inline" */}\n{/* accent defaults to "none"; "primary" | "warning" | "critical" opt in */}\n<StatCards inline>\n  <StatCard layout="inline" label="All" value={502} />\n</StatCards>',
    Blazor: '<div class="sr-stat-cards">\n  @foreach (var s in Stats)\n  {\n    <div class="sr-stat-card">\n      <p class="sr-stat-card__label">@s.Label</p>\n      <p class="sr-stat-card__value">@s.Value</p>\n      <p class="sr-stat-card__support">@s.Support</p>\n    </div>\n  }\n</div>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Stat card</p>
<h1>Stat card</h1>
<p class="lede">One number with its name on it, so staff can see the size of something before opening
it.</p>

<h2>The default card</h2>
<p>A label, a number, and at most one supporting line. No accent bar: the bar is emphasis, and a row
where every card is emphasised has emphasised nothing. This is the card most screens want.</p>
<p>The grid is <code>.sr-stat-cards</code>, shipped with the component so it is written once rather
than per screen.</p>
${showcase(plain, 'stat-card-default', snippets)}

<h2>The accent bar, when one card leads</h2>
<p>Add the bar to the card the screen is about — the queue the user is here to clear, the figure the
meeting is called over. One per row. Beside it, plain cards read as context rather than as
competition.</p>
${showcase(accented, 'stat-card-accent', snippets)}

<h2>Three layouts</h2>
<p><strong>Stacked</strong> is the default: the label names the number before you read it.
<strong>Value first</strong> leads with the number, for a row scanned rather than read. Below, the
same card in each. The icon holds its position: it belongs to the card, not to whichever line
happens to come first, so a row mixing the two still has its icons on one line.</p>
${showcase(bothStacks, 'stat-card-stacked-order', snippets)}

<p><strong>Inline</strong> is the short one, around 40px against the stacked card's hundred. For a
strip above a table, a toolbar, or a phone screen where a full card takes the room the content
needs. The number leads, there is no icon, and the cards size to their content and wrap.</p>
${showcase(inline, 'stat-card-inline', snippets)}

<p>The Figma set enumerates five types; three of them are the same layout with nothing, with a
supporting line, and with a supporting line carrying a change. Whether there is a third line is a
content decision, not a type of card, so pass the text or leave it out.</p>

<h2>The accent bar is not a status</h2>
<p>A 4px bar that turns amber, with nothing else changing, is meaning carried in colour alone —
which <a href="https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html">WCAG 2.2 SC 1.4.1</a>
rules out. Use warning and critical only where the supporting line already names the problem in
words. Here is the same row in greyscale: it still reads.</p>
${showcase(greyscale, 'stat-card-greyscale', snippets)}

<h2>It is not a button</h2>
<p>The card has no role, no handler, no hover and no focus ring, and it is not going to get them. If
tapping the number should open the list behind it, put a Link under the card or build the whole tile
as a Button — then it is a button, with a button's focus ring and a button's accessible name. A
<code>div</code> with a click handler is neither.</p>

${renderMarkdown(md)}
`;
}

function tabsBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'tabs', 'guidelines.md'), 'utf8')));

  const strip = ({ id, items, vertical = false, selected = 0, level = 'primary', label }) => {
    const cls = `sr-tabs${vertical ? ' sr-tabs--vertical' : ''}${level === 'secondary' ? ' sr-tabs--secondary' : ''}`;
    const list = `<div class="${cls}" role="tablist" aria-label="${label || (vertical ? 'Record sections' : 'Patient record')}"${vertical ? ' aria-orientation="vertical"' : ''}>
${items.map((it, i) => {
  const on = i === selected;
  const isNew = it.countType === 'new';
  // The badge caps at 99+; the accessible name keeps the real number.
  const shown = it.count > 99 ? '99+' : it.count;
  const name = it.count !== undefined ? ` aria-label="${it.label}, ${it.count} ${isNew ? 'new' : 'items'}"` : '';
  return `  <button type="button" class="sr-tabs__tab" role="tab" id="${id}-tab-${i}" aria-selected="${on}" aria-controls="${id}-panel-${i}" tabindex="${on ? 0 : -1}"${it.disabled ? ' disabled aria-disabled="true"' : ''}${name}>${it.label}${it.count !== undefined ? `<span class="sr-badge" aria-hidden="true">${shown}${isNew ? ' new' : ''}</span>` : ''}</button>`;
}).join('\n')}
</div>`;
    const panels = items.map((it, i) => `<div class="sr-tabs__panel" role="tabpanel" id="${id}-panel-${i}" aria-labelledby="${id}-tab-${i}" tabindex="0"${i === selected ? '' : ' hidden'}>${it.panel || (it.label + ' content.')}</div>`).join('\n');
    return vertical
      ? `<div style="display:flex;gap:24px">${list}<div style="flex:1">${panels}</div></div>`
      : `${list}\n${panels}`;
  };

  const basic = strip({ id: 'demo-h', items: [
    { label: 'Summary', panel: 'Patient summary content.' },
    { label: 'Results', panel: 'Results content.' },
    { label: 'Medication', panel: 'Medication content.' },
    { label: 'Documents', panel: 'Documents content.' },
  ] });

  const counted = strip({ id: 'demo-c', items: [
    { label: 'Summary', panel: 'Patient summary content.' },
    { label: 'Results', count: 20, panel: 'Twenty results.' },
    { label: 'Tasks', count: 3, panel: 'Three tasks.' },
    { label: 'Imaging', disabled: true, panel: 'No imaging on file.' },
  ] });

  const counts = [
    ['Total', 'The default. The badge counts everything in the tab. Named "Results, 20 items".',
      strip({ id: 'demo-ct', selected: 1, items: [
        { label: 'Summary' }, { label: 'Results', count: 20, panel: 'All 20 results.' }, { label: 'Documents', count: 12 }] })],
    ['New items', 'The word "new" sits in the badge, so it cannot be read as a total. Named "Tests, 3 new". Mark the new rows in the list too.',
      strip({ id: 'demo-cn', selected: 1, items: [
        { label: 'Summary' }, { label: 'Tests', count: 3, countType: 'new', panel: 'The 3 new tests are marked at the top of the list.' }, { label: 'Documents' }] })],
    ['Capped at 99+', 'Over 99 the badge shows "99+" and stops growing. The name still gives the real number: "Tests, 120 new".',
      strip({ id: 'demo-cc', selected: 1, items: [
        { label: 'Summary' }, { label: 'Tests', count: 120, countType: 'new', panel: '120 new tests, marked in the list.' }, { label: 'Documents', count: 340 }] })],
  ].map(([h, p, demo]) => `<h3>${h}</h3>\n<p>${p}</p>\n${demo}`).join('\n');

  const vertical = strip({ id: 'demo-v', vertical: true, items: [
    { label: 'Summary', panel: 'Patient summary content.' },
    { label: 'Results', panel: 'Results content.' },
    { label: 'Medication', panel: 'Medication content.' },
    { label: 'Documents', panel: 'Documents content.' },
  ] });

  const sub = strip({ id: 'demo-s', level: 'secondary', label: 'Results type', items: [
    { label: 'Bloods', panel: 'Blood results.' },
    { label: 'Imaging', panel: 'Imaging results.' },
    { label: 'Microbiology', panel: 'Microbiology results.' },
    { label: 'Histopathology', panel: 'Histopathology results.' },
  ] });

  // The parent's Results panel holds the whole secondary tablist — that nesting
  // is the composition DDR-030 describes, not a separate component.
  const twoLevel = strip({ id: 'demo-2', selected: 1, items: [
    { label: 'Summary', panel: 'Patient summary content.' },
    { label: 'Results', panel: sub },
    { label: 'Medication', panel: 'Medication content.' },
    { label: 'Documents', panel: 'Documents content.' },
  ] });

  const snippets = {
    HTML: '<div class="sr-tabs" role="tablist" aria-label="Patient record">\n  <button type="button" class="sr-tabs__tab" role="tab" id="t-0"\n          aria-selected="true" aria-controls="p-0" tabindex="0">Summary</button>\n  <button type="button" class="sr-tabs__tab" role="tab" id="t-1"\n          aria-selected="false" aria-controls="p-1" tabindex="-1">Results</button>\n</div>\n<div class="sr-tabs__panel" role="tabpanel" id="p-0" aria-labelledby="t-0" tabindex="0">…</div>\n<div class="sr-tabs__panel" role="tabpanel" id="p-1" aria-labelledby="t-1" tabindex="0" hidden>…</div>\n\n<!-- Arrow keys, Home/End and the roving tabindex are yours to wire up. -->',
    React: '// Summary and Results are your own panel components — Tabs renders\n// whatever node you hand it. Pass level="secondary" for sub-tabs, inside\n// a parent tab\'s panel.\n<Tabs\n  ariaLabel="Patient record"\n  tabs={[\n    { id: \'summary\', label: \'Summary\', panel: <Summary /> },\n    { id: \'results\', label: \'Results\', count: 20, panel: <Results /> },\n    { id: \'imaging\', label: \'Imaging\', disabled: true, panel: null },\n  ]}\n  onChange={(id) => track(id)}\n/>',
    Blazor: '<div class="sr-tabs" role="tablist" aria-label="Patient record">\n  @foreach (var (t, i) in Tabs.Select((t, i) => (t, i)))\n  {\n    <button type="button" class="sr-tabs__tab" role="tab"\n            aria-selected="@(i == Selected)" tabindex="@(i == Selected ? 0 : -1)"\n            @onclick="() => Select(i)">@t.Label</button>\n  }\n</div>',
    MAUI: '<!-- The design system layer ships no tab strip for MAUI. Use the platform\n     tabbed shell and take the SR tokens: SrIconSizeMd, SrColorInteractivePrimary,\n     and the 3px selected indicator. -->',
  };

  return `
<p class="breadcrumbs">Components — Tabs</p>
<h1>Tabs</h1>
<p class="lede">Switch between views of the same record, without leaving the page.</p>

<h2>Horizontal</h2>
<p>The default. The selected tab is marked three ways — colour, weight and a 3px indicator — so
selection never rests on colour alone. Click a tab, then use the arrow keys: the whole strip is one
tab stop.</p>
${showcase(basic, 'tabs-basic', snippets)}

<h2>Counts, and a disabled tab</h2>
<p>A count badge shows a quantity. It is hidden from assistive technology and the number is folded
into the tab's name instead, so a screen reader announces "Results, 20 items" rather than just
"Results". Arrow past the disabled tab — it is stepped over, never focused.</p>
${showcase(counted, 'tabs-counts', snippets)}

<h2>Showing counts: usage</h2>
<p>A badge is a quantity. These are the three ways a tab shows one. Pick by what the number means,
not by how much room there is.</p>
<div class="usage-samples">
${counts}
</div>
<p><strong>A dot is not a count.</strong> Use one only where there is no number to give, such as
"changed since you last looked", and give it a name ("Tests, new results"). A dot on its own relies on
shape and colour, and drops the number clinicians act on. It is drawn in Figma as a sample; there is no
coded dot yet.</p>

<h2>Vertical</h2>
<p>For a side rail against a long record, and for labels too long to sit comfortably in a row. The
indicator moves to the leading edge and the arrow keys become Up and Down.</p>
${showcase(vertical, 'tabs-vertical', snippets)}

<h2>Two levels</h2>
<p>When a tab has sub-views, the second level is a <strong>separate, complete tablist inside the
first tab's panel</strong> — not a tab with a chevron. A <code>role="tab"</code> controls exactly one
panel and cannot have children, so a tab that opened a menu would announce itself as a tab and then
do something else.</p>
<p>The second level is a pill so the two rows cannot be confused, and it is 32px against the
parent's 40px — a child that outweighs its parent inverts the hierarchy. Arrow keys work within each
level independently.</p>
${showcase(twoLevel, 'tabs-two-level', snippets)}

<h2>Sub-tabs and the segmented control</h2>
<p>Both are single-select and both fill the chosen option in brand blue. One line separates them:</p>
<p><strong>Track = filter. No track = navigate.</strong></p>
<p>The Segmented control sits in a grey track and sets an option <em>within</em> the view you are
already looking at — it is a group of buttons with <code>aria-pressed</code>. A sub-tab pill has no
track and changes <em>which</em> view you see — it is a <code>role="tab"</code> bound to a panel.
The unselected pill carries a 1px <code>Border/Strong</code> outline, which is what tells you it is
an option at all, so it clears the 3:1 that WCAG 2.2 SC 1.4.11 wants for a control boundary.</p>

${renderMarkdown(md)}
`;
}

const SEARCH_SCRIPT = `<script>
// Reference combobox behaviour for the Typeahead demo on this page: the arrow
// keys, Home/End, Enter and Esc, plus aria-activedescendant. A suggestions list
// you can only reach with a mouse is not a combobox, and that is the half most
// implementations leave out.
document.querySelectorAll('[data-sr-typeahead]').forEach(function (root) {
  var input = root.querySelector('[role="combobox"]');
  var menu = root.querySelector('[role="listbox"]');
  if (!input || !menu) return;
  var rows = Array.prototype.slice.call(menu.querySelectorAll('[role="option"]'));
  var active = -1;

  function setOpen(on) {
    menu.hidden = !on;
    input.setAttribute('aria-expanded', String(on));
    if (!on) { active = -1; paint(); }
  }
  function paint() {
    rows.forEach(function (r, i) {
      r.classList.toggle('is-active', i === active);
      r.setAttribute('aria-selected', String(i === active));
    });
    if (active >= 0) {
      input.setAttribute('aria-activedescendant', rows[active].id);
      rows[active].scrollIntoView({ block: 'nearest' });
    } else {
      input.removeAttribute('aria-activedescendant');
    }
  }
  function choose(i) {
    if (!rows[i]) return;
    input.value = rows[i].getAttribute('data-label');
    setOpen(false);
    input.focus();
  }

  rows.forEach(function (r, i) {
    // mousedown would blur the input and close the list before the click
    // landed, so the row would look unclickable.
    r.addEventListener('mousedown', function (e) { e.preventDefault(); });
    r.addEventListener('click', function () { choose(i); });
  });

  input.addEventListener('focus', function () { setOpen(true); });
  input.addEventListener('blur', function () { setOpen(false); });
  input.addEventListener('keydown', function (e) {
    var open = !menu.hidden;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      active = Math.min(active + 1, rows.length - 1); paint();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      active = Math.max(active - 1, 0); paint();
    } else if (e.key === 'Home' && open) {
      e.preventDefault(); active = 0; paint();
    } else if (e.key === 'End' && open) {
      e.preventDefault(); active = rows.length - 1; paint();
    } else if (e.key === 'Enter' && open && active >= 0) {
      e.preventDefault(); choose(active);
    } else if (e.key === 'Escape' && open) {
      // Closes the list; does not clear the query. Losing a long query to a
      // stray Esc is worse than the list staying open.
      e.preventDefault(); setOpen(false);
    }
  });
});

// Clear button: empties the field and puts focus back in it, because clearing
// is a step in searching, not the end of it.
document.querySelectorAll('.sr-search__clear').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var field = btn.closest('.sr-search__field');
    var input = field && field.querySelector('.sr-search__control-input');
    if (!input) return;
    input.value = '';
    input.focus();
    var submit = btn.closest('.sr-search__row');
    submit = submit && submit.querySelector('.sr-search__submit');
    if (submit) submit.disabled = true;
  });
});

// The submit button stays disabled until there is something to send.
document.querySelectorAll('.sr-search__row').forEach(function (row) {
  var input = row.querySelector('.sr-search__control-input');
  var submit = row.querySelector('.sr-search__submit');
  if (!input || !submit) return;
  input.addEventListener('input', function () { submit.disabled = !input.value; });
});
</script>`;

const SEARCH_ICON = iconMarkup('nav/search');
const SEARCH_CLEAR = iconMarkup('nav/clear');
const SEARCH_SCAN = iconMarkup('action/scan');
const SEARCH_SPINNER = iconMarkup('status/loading');
const SEARCH_ERROR_ICON = iconMarkup('status/error-circle');

function linkBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'link', 'guidelines.md'), 'utf8')));

  const a = ({ label, size = 'inherit', type = 'default', icon = '', newTab = false, disabled = false }) => {
    const cls = [
      'sr-link',
      size !== 'inherit' && `sr-link--${size}`,
      type === 'destructive' && 'sr-link--destructive',
      icon && 'sr-link--icon',
    ].filter(Boolean).join(' ');
    const attrs = disabled
      ? ' aria-disabled="true" role="link"'
      : ` href="#"${newTab ? ' target="_blank" rel="noopener noreferrer"' : ''}`;
    const ic = icon ? `<span class="sr-link__icon" aria-hidden="true">${iconMarkup(icon)}</span>` : '';
    const text = newTab ? `${label} (opens in a new tab)` : label;
    return `<a class="${cls}"${attrs}>${ic}<span>${text}</span></a>`;
  };

  const inProse = `<p style="max-width:52ch; font:var(--sr-type-body-m-font); margin:0">The record was last
updated by another care team. Open the ${a({ label: 'full audit history' })} to see who changed what, and
when.</p>`;

  const sizes = `<div style="display:flex; flex-direction:column; gap:12px; align-items:flex-start">
${a({ label: 'Patient summary', size: 'lg' })}
${a({ label: 'Patient summary', size: 'md' })}
${a({ label: 'Patient summary', size: 'sm' })}
</div>`;

  const withIcon = `<div style="display:flex; flex-direction:column; gap:12px; align-items:flex-start">
${a({ label: 'Download the discharge summary', size: 'lg', icon: 'action/download' })}
${a({ label: 'Open in Welsh Clinical Portal', size: 'lg', icon: 'action/send', newTab: true })}
</div>`;

  const states = `<div style="display:flex; flex-direction:column; gap:12px; align-items:flex-start">
${a({ label: 'Remove this patient from the list', size: 'lg', type: 'destructive' })}
${a({ label: 'Patient summary', size: 'lg', disabled: true })}
</div>`;

  const snippets = {
    HTML: '<!-- Inline in a sentence: no size class, so it matches the paragraph. -->\n<p>Open the <a class="sr-link" href="/audit">full audit history</a> to see who changed what.</p>\n\n<!-- Standalone, with a decorative leading icon. -->\n<a class="sr-link sr-link--lg sr-link--icon" href="/summary.pdf">\n  <span class="sr-link__icon" aria-hidden="true"><!-- icon --></span>\n  <span>Download the discharge summary</span>\n</a>\n\n<!-- New tab: say so in the text, not with the icon. -->\n<a class="sr-link" href="https://wcp" target="_blank" rel="noopener noreferrer">\n  Open in Welsh Clinical Portal (opens in a new tab)\n</a>',
    React: '<p>Open the <Link href="/audit">full audit history</Link> to see who changed what.</p>\n\n<Link href="/summary.pdf" size="lg" icon="action/download">\n  Download the discharge summary\n</Link>\n\n{/* newTab adds target, rel and the visible "(opens in a new tab)" */}\n<Link href="https://wcp" newTab>Open in Welsh Clinical Portal</Link>\n\n{/* size: "inherit" | "lg" | "md" | "sm"; type: "default" | "destructive" */}',
    Blazor: '<p>Open the <a class="sr-link" href="@AuditUrl">full audit history</a>.</p>\n\n<a class="sr-link sr-link--lg" href="@Url">@Label</a>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Link</p>
<h1>Link</h1>
<p class="lede">Text that takes someone somewhere else. A link goes somewhere; a button does
something.</p>

<h2>In a sentence</h2>
<p>The common case, and the one to reach for. An inline link carries no size of its own, so it is the
size of the sentence around it and wraps with it.</p>
${showcase(inProse, 'link-prose', snippets)}

<h2>Standalone, at three sizes</h2>
<p>For a link that is the whole line: a card footer, a table cell, a footnote. Large is body copy,
Default suits dense areas, Small is for metadata.</p>
${showcase(sizes, 'link-sizes', snippets)}

<h2>A leading icon, and new tabs</h2>
<p>The icon is decorative and hidden from assistive technology, so it can never be the only thing
saying what happens. That is why "opens in a new tab" is written out rather than drawn — someone who
cannot see the tab bar change has been given no warning otherwise.</p>
${showcase(withIcon, 'link-icon', snippets)}

<h2>Hover thickens the underline</h2>
<p>Hover over any link above. The underline goes from 1px to 3px and the colour does not move.</p>
<p>The Figma set changes hue on hover instead. That colour is a dark navy, which reads at
<strong>1.47:1</strong> on the dark page — invisible. No token in the system darkens in light mode
and lightens in dark, so hover cannot be a colour change until one exists. Thickening the underline
is the GDS treatment and works in both modes today.</p>

<h2>Destructive, and disabled</h2>
<p>A destructive link opens a flow that removes something. It never performs the act itself — pair
it with a confirmation step.</p>
<p><strong>It is light-mode only for now.</strong> The destructive red is a fill colour, the sort
white text sits on, and as text on the dark page it reads at 2.84:1 against the 4.5:1 it needs. The
contrast check records it as an open finding with the two ways out.</p>
<p>A disabled link is usually the wrong pattern. It carries no <code>href</code>, so the browser
leaves it out of the tab order. Prefer removing the link and leaving plain text.</p>
${showcase(states, 'link-states', snippets)}

<h2>It is not a button</h2>
<p>If it changes state rather than location — saving, deleting, opening a dialog — it is a
<a href="button.html">Button</a>. A screen reader announces "link" and promises navigation. A user
told they are about to navigate, who instead deletes a record, was misled by the markup rather than
by the label.</p>

${renderMarkdown(md)}
`;
}

// ─── Components: Inset text ───────────────────────────────────────────────────
/**
 * Error summary. The page has to do two things the markdown cannot: show the
 * summary next to the inline message it must match word for word, and make the
 * boundary against Notification banner explicit. Both are the confusions that
 * made this pattern worth building.
 */
function errorSummaryBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'error-summary', 'guidelines.md'), 'utf8')));

  const summary = `<div class="sr-error-summary" role="alert" tabindex="-1">
  <div class="sr-error-summary__header">
    <span class="sr-error-summary__icon" aria-hidden="true"><svg style="width:100%;height:100%"><use href="../assets/sprite.svg#icon-status-error-circle"></use></svg></span>
    <h2 class="sr-error-summary__title">There is a problem</h2>
  </div>
  <ul class="sr-error-summary__body">
    <li class="sr-error-summary__item">
      <a class="sr-error-summary__link" href="#demo-nhs">Enter the patient's NHS number</a>
    </li>
    <li class="sr-error-summary__item">
      <a class="sr-error-summary__link" href="#demo-dob">Date of birth must be a real date</a>
    </li>
  </ul>
</div>`;

  const withForm = `<div style="max-width:52ch">
  ${summary}
  <div class="sr-input sr-input--error" style="margin-bottom:24px">
    <label class="sr-input__label" for="demo-nhs">NHS number</label>
    <div class="sr-input__field"><input class="sr-input__control" id="demo-nhs" aria-invalid="true" aria-describedby="demo-nhs-error"></div>
    <span class="sr-input__error" id="demo-nhs-error">Enter the patient's NHS number</span>
  </div>
  <div class="sr-input sr-input--error">
    <label class="sr-input__label" for="demo-dob">Date of birth</label>
    <div class="sr-input__field"><input class="sr-input__control" id="demo-dob" aria-invalid="true" aria-describedby="demo-dob-error"></div>
    <span class="sr-input__error" id="demo-dob-error">Date of birth must be a real date</span>
  </div>
</div>`;

  const snippets = {
    HTML: '<div class="sr-error-summary" role="alert" tabindex="-1">\n  <div class="sr-error-summary__header">\n    <span class="sr-error-summary__icon" aria-hidden="true"><!-- status/error-circle --></span>\n    <h2 class="sr-error-summary__title">There is a problem</h2>\n  </div>\n  <ul class="sr-error-summary__body">\n    <li class="sr-error-summary__item">\n      <!-- href is the FIELD id, not the error text id -->\n      <a class="sr-error-summary__link" href="#nhs-number">Enter the patient\'s NHS number</a>\n    </li>\n  </ul>\n</div>\n\n<!-- Focus it programmatically when it appears; the box alone does nothing. -->',
    React: '{/* Renders nothing when errors is empty, so mount it unconditionally\n    and let it appear on a failed submit. */}\n<ErrorSummary\n  errors={[\n    { id: \'nhs-number\', message: "Enter the patient\'s NHS number" },\n    { id: \'dob\', message: \'Date of birth must be a real date\' },\n  ]}\n/>\n\n{/* errors must be in FIELD order, and each id is the FIELD\'s id.\n    The component focuses itself, and re-focuses whenever the set of\n    errors changes — a second failed submit is a new problem. */}',
    Blazor: '@* Stylesheet only — no component to install. The focus behaviour is\n   yours to wire up: focus the container when it renders. *@\n<div class="sr-error-summary" role="alert" tabindex="-1" @ref="summaryRef">\n  ...\n</div>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Error summary</p>
<h1>Error summary</h1>
<p class="lede">The box at the top of a form listing every error, each one a link that moves focus
into the field it names.</p>

<div class="callout"><p><strong>The behaviour is the pattern.</strong> A hand-rolled version always
renders the right box and then misses one of four things: taking focus when it appears, linking to
the field rather than scrolling to it, matching the inline wording exactly, or listing the errors in
field order. Each omission is the difference between a form someone can recover from and one they
cannot.</p></div>

<h2>With the form it describes</h2>
<p>The summary and the inline messages are two layers of the same thing and always appear together.
Read the wording across them: <strong>the same problem is worded identically in both places</strong>.
Two wordings for one problem is two problems, and the person reading is mid-task.</p>
${showcase(withForm, 'error-summary-with-form', snippets)}

<h2>It is not a notification banner</h2>
<p>Both are a box with a status colour near the top of the page, which is why they get confused.</p>
<p><strong>A banner reports an event</strong> — a save failed, a record is locked.
<strong>The summary reports the state of the form in front of you</strong>, and unlike a banner it is
<em>interactive</em>: every item is a link, and it takes focus when it appears.</p>

<h2>Why it is not tinted</h2>
<p>Every banner severity is a status tint, so an untinted box is the quickest way to tell the two
apart. But the better reason is technical.</p>
<p>Status surfaces stay light in dark mode — that is what keeps a banner legible against a bright
status colour — which is why banner text has to take the severity colour rather than the ordinary
text colour. <strong>The summary sits on the page's own surface, which flips with the mode</strong>,
so its heading and links use ordinary text and link colours and are correct in both. Tinting it
would import the banner's problem for nothing.</p>
<p>The links are <code>interactive/link</code>, not the error red, for the same reason:
<code>status/error</code> is 2.14:1 on the dark page. The error-ness is carried by the heading, the
icon and the border — never by the link colour alone.</p>

<h2>Each item is the fix, not the fault</h2>
<p>"Enter the patient's NHS number", not "NHS number is required" and never "Invalid input". And say
<em>which</em> field, because the item is read out of context — "Date of birth must be a real date"
beats "Must be a real date".</p>
<p>The heading names the situation rather than counting: <strong>"There is a problem"</strong>. A
count is wrong the moment one error is fixed.</p>

<h2>Focus is the part that matters</h2>
<p>The summary is focused programmatically when it appears, so a screen-reader user hears the problem
instead of being left at the submit button they just pressed — and again on every later failed submit
where the errors have changed, because that is a new problem to announce.</p>
<p>Each link moves focus <em>into</em> the field, not merely to it. Where a field cannot take focus
itself — a fieldset of radios, a date input of three boxes — focus goes to its first focusable
control.</p>
<p>A programmatic focus needs a visible ring. Moving a sighted keyboard user somewhere with no
indicator has lost them, not helped them.</p>

${renderMarkdown(md)}
`;
}

/**
 * Avatar. The page carries one rule harder than the rest: an avatar identifies
 * a COLLEAGUE, never a patient. Everything else here is sizing and fallbacks;
 * that one is a patient-safety boundary.
 *
 * It also documents the contrast correction, because the Figma component
 * shipped at 2.95:1 for months and the page is where that stops being folklore.
 */
function avatarBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'avatar', 'guidelines.md'), 'utf8')));

  const av = (cls, inner, label) =>
    `<span class="sr-avatar${cls}" role="img" aria-label="${label}">${inner}</span>`;
  const initials = (t) => `<span class="sr-avatar__initials">${t}</span>`;
  const dot = '<span class="sr-avatar__status"></span>';

  const row = (inner) =>
    `<div style="display:flex; align-items:center; gap:24px">${inner}</div>`;

  const sizes = row(
    av('', initials('AB'), 'Anwen Bowen') +
    av(' sr-avatar--md', initials('AB'), 'Anwen Bowen') +
    av(' sr-avatar--lg', initials('AB'), 'Anwen Bowen'));

  const withStatus = row(
    av('', initials('AB') + dot, 'Anwen Bowen, active') +
    av(' sr-avatar--md', initials('CD') + dot, 'Carys Davies, active') +
    av(' sr-avatar--lg', initials('EF') + dot, 'Elin Foulkes, active'));

  const besideName = `<div style="display:flex; align-items:center; gap:8px; font:var(--sr-type-body-m-font)">
  <span class="sr-avatar" aria-hidden="true">${initials('AB')}</span>
  <span>Dr Anwen Bowen</span>
</div>`;

  const group = `<span class="sr-avatar-group">
  <span class="sr-avatar" aria-hidden="true">${initials('AB')}</span>
  <span class="sr-avatar" aria-hidden="true">${initials('CD')}</span>
  <span class="sr-avatar" aria-hidden="true">${initials('EF')}</span>
  <span class="sr-avatar-group__overflow">+4</span>
</span>`;

  const snippets = {
    HTML: '<!-- Beside a visible name the avatar repeats it, so hide it. -->\n<span class="sr-avatar" aria-hidden="true">\n  <span class="sr-avatar__initials">AB</span>\n</span>\n<span>Dr Anwen Bowen</span>\n\n<!-- Standing alone it must name the person itself. -->\n<span class="sr-avatar sr-avatar--md" role="img"\n      aria-label="Dr Anwen Bowen, active">\n  <span class="sr-avatar__initials">AB</span>\n  <span class="sr-avatar__status"></span>\n</span>',
    React: '<Avatar name="Dr Anwen Bowen" decorative />\n\n<Avatar name="Dr Anwen Bowen" size="md" status="active" />\n\n{/* A photo falls back to initials if it fails to load. */}\n<Avatar name="Dr Anwen Bowen" src={photoUrl} size="lg" />\n\n<AvatarGroup max={3}>\n  {team.map((p) => <Avatar key={p.id} name={p.name} decorative />)}\n</AvatarGroup>',
    Blazor: '@* Stylesheet only — no component to install. *@\n<span class="sr-avatar" aria-hidden="true">\n  <span class="sr-avatar__initials">AB</span>\n</span>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Avatar</p>
<h1>Avatar</h1>
<p class="lede">A person, as a circle — their initials, their photo, or a generic mark when
neither is available.</p>

<div class="callout"><p><strong>An avatar identifies a colleague. It never identifies a
patient.</strong> A patient is identified by the
<a href="../components/patient-banner.html">patient banner</a>, which carries the NHS number, date
of birth and the details that make identification safe. A face in a circle is not safe
identification, and initials collide constantly — two A. Bowens on one ward is an ordinary
Tuesday.</p></div>

<h2>Three sizes</h2>
<p>SM 32 for rows and dense lists, MD 40 for headers and cards, LG 48 for a profile. Below 32px a
photo is unrecognisable, which is why initials carry more meaning at small sizes than a face
does.</p>
${showcase(sizes, 'avatar-sizes', snippets)}

<h2>Presence, and only presence</h2>
<p>The dot means signed in and available now. It is never a clinical or workflow state — those are
a <a href="../components/tags.html">tag</a> or a status indicator. And because colour alone fails
SC 1.4.1, the dot's meaning belongs in the accessible name, not just in the green.</p>
${showcase(withStatus, 'avatar-status', snippets)}

<h2>Beside a name, it is decorative</h2>
<p>This is the part that is most often got wrong. When the person's name is already on screen, an
avatar that announces itself makes a screen reader read the name twice — once as the image label,
once as the text. Hide it.</p>
<p>Standing alone — the account control in the header, say — it is the only thing naming the
person, and it needs a real accessible name.</p>
${showcase(besideName, 'avatar-beside-name', snippets)}

<h2>Groups</h2>
<p>Overlapping avatars for "these people" — a care team on a ward view. The overflow count is real
information: "+4" means four more people, so it is text, not a decorative badge.</p>
${showcase(group, 'avatar-group', snippets)}

<h2>The contrast correction</h2>
<p>The Figma component drew the initials avatar with a <code>Cyan/700</code> fill and
<code>Text/Inverse</code> text. White on Cyan/700 is <strong>2.95:1</strong>, against the 4.5:1 that
SC 1.4.3 requires for 14px text — it had been failing for months.</p>
<p><code>Text/Inverse</code> was the wrong token as well. It is relative to the <em>mode</em> and
flips to near-black in dark, while an avatar fill stays saturated in both; its own token description
says not to use it on a saturated fill. The avatar now uses
<code>interactive/primary</code> with <code>text/on-fill</code>, which is
<strong>8.04:1</strong> and stable across modes.</p>
<p>The header had always done it this way, so this was Figma drifting from code rather than the
reverse. <code>check:contrast</code> now asserts the pair, and the check was verified by planting
the original colour back and confirming it fails.</p>

<h2>The generic mark is grey, not brand navy</h2>
<p>A generic person mark on the brand fill reads as a real person who happens to have no photo.
Grey says the system does not know who this is, which is the truth.</p>

${renderMarkdown(md)}
`;
}

/**
 * Badge. One count pill, shared by navigation and tabs since 2026-09-25. The
 * page holds two rules: a badge is a quantity, never a status; and the count
 * lives in the host's accessible name, because the badge is aria-hidden.
 */
function badgeBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'badge', 'guidelines.md'), 'utf8')));

  const inTabs = `<div class="sr-tabs" role="tablist" aria-label="Patient record">
  <button type="button" class="sr-tabs__tab" role="tab" aria-selected="true" tabindex="0" aria-label="Results, 3 items">Results<span class="sr-badge" aria-hidden="true">3</span></button>
  <button type="button" class="sr-tabs__tab" role="tab" aria-selected="false" tabindex="-1" aria-label="Referrals, 20 items">Referrals<span class="sr-badge" aria-hidden="true">20</span></button>
  <button type="button" class="sr-tabs__tab" role="tab" aria-selected="false" tabindex="-1" disabled aria-disabled="true" aria-label="Letters, 4 items">Letters<span class="sr-badge" aria-hidden="true">4</span></button>
</div>`;

  const snippets = {
    HTML: '<!-- The badge is hidden; the count goes in the host\'s name. -->\n<button type="button" class="sr-tabs__tab" role="tab"\n        aria-label="Referrals, 20 items">\n  Referrals<span class="sr-badge" aria-hidden="true">20</span>\n</button>',
    React: '{/* Navigation and Tabs render the badge and name the count for you. */}\n<Tabs tabs={[{ id: \'referrals\', label: \'Referrals\', count: 20 }]} />\n\n{/* Anywhere else: */}\n<Badge>20</Badge>',
    Blazor: '@* Stylesheet only — no component to install. *@\n<button type="button" class="sr-tabs__tab" role="tab"\n        aria-label="Referrals, @Count items">\n  Referrals<span class="sr-badge" aria-hidden="true">@Count</span>\n</button>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Badge</p>
<h1>Badge</h1>
<p class="lede">A count, as a small pill beside a label — how many referrals, how many results.</p>

<div class="callout"><p><strong>A badge is a number, never a status.</strong> "Urgent" or
"Overdue" is a <a href="../components/tags.html">tag</a>. Something that needs attention now is a
<a href="../components/notification-banner.html">notification banner</a>.</p></div>

<h2>In tabs and navigation</h2>
<p>The same badge in both. A disabled tab greys it; the collapsed navigation hides it.</p>
${showcase(inTabs, 'badge-tabs', snippets)}

<h2>The count is in the name</h2>
<p>The badge is hidden from screen readers, so the tab or menu item has to say the number itself:
"Referrals, 20 items". Until 25 Sep 2026 the navigation item's <code>aria-label</code> replaced its
content, so its count was never announced at all.</p>

<h2>The contrast correction</h2>
<p>The navigation badge used <code>text/inverse</code>, which turns near-black in dark mode while
the blue fill does not change: <strong>2.26:1</strong>, against the 4.5:1 SC 1.4.3 requires. Six
other controls had the same mistake. All now use <code>text/on-fill</code> (6.38:1 in dark), and
<code>check:on-fill</code> fails the build if it comes back.</p>

${renderMarkdown(md)}
`;
}

/**
 * Progress indicators. Three components on one Figma page: the bar (one task),
 * the stepper (a fixed sequence — horizontal, vertical, and the compact strip
 * that sits under a tab bar) and the timeline (what has happened).
 *
 * The Done and Error markers are the shared Status indicator. Its two glyphs
 * are inlined here because the site is static HTML; the source of truth is
 * packages/react/src/status-indicator/StatusIndicator.jsx.
 */
const SI_SUCCESS = '<svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M8 12.5l2.6 2.6 5.4-6" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SI_ERROR = '<svg viewBox="0 0 24 24" width="100%" height="100%" focusable="false"><circle cx="12" cy="12" r="10" fill="currentColor"/><line x1="12" y1="7" x2="12" y2="13" stroke="#fff" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="16.5" r="1.15" fill="#fff"/></svg>';

function progressIndicatorsBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'progress-indicators', 'guidelines.md'), 'utf8')));

  const SPOKEN = { done: 'completed', error: 'has errors', upcoming: 'not started' };
  const marker = (state, n, size) => {
    if (state === 'done') return `<span class="sr-stepper__marker" aria-hidden="true"><span class="sr-status-indicator sr-status-indicator--success sr-status-indicator--${size}">${SI_SUCCESS}</span></span>`;
    if (state === 'error') return `<span class="sr-stepper__marker" aria-hidden="true"><span class="sr-status-indicator sr-status-indicator--error sr-status-indicator--${size}">${SI_ERROR}</span></span>`;
    return `<span class="sr-stepper__marker" aria-hidden="true">${size === 'sm' ? '' : n}</span>`;
  };
  const label = (s) => `${s.href ? `<a class="sr-stepper__link" href="${s.href}">` : ''}${s.label}${SPOKEN[s.state] ? `<span class="sr-visually-hidden">, ${SPOKEN[s.state]}</span>` : ''}${s.href ? '</a>' : ''}`;
  const hint = (s) => (s.state === 'error' && s.hint ? `<span class="sr-stepper__hint">${s.hint}</span>` : '');
  const stepper = (steps, layout, name) => `<ol class="sr-stepper${layout === 'horizontal' ? '' : ` sr-stepper--${layout}`}" aria-label="${name}">
${steps.map((s, i) => {
    const cur = s.state === 'current' ? ' aria-current="step"' : '';
    const m = marker(s.state, i + 1, layout === 'compact' ? 'sm' : 'lg');
    const inner = layout === 'vertical'
      ? `<span class="sr-stepper__marker-column">${m}</span><span class="sr-stepper__body"><span class="sr-stepper__label">${label(s)}</span>${s.description ? `<span class="sr-stepper__description">${s.description}</span>` : ''}${hint(s)}</span>`
      : `${m}<span class="sr-stepper__label">${label(s)}${hint(s)}</span>`;
    return `  <li class="sr-stepper__step sr-stepper__step--${s.state}"${cur}>${inner}</li>`;
  }).join('\n')}
</ol>`;

  const bars = `<div style="display:grid; gap: var(--space-6); max-width: 540px;">
<div class="sr-progress" style="--sr-progress-value: 65%;">
  <span class="sr-progress__caption" id="pi-form">Form completion</span>
  <div class="sr-progress__track" role="progressbar" aria-labelledby="pi-form" aria-valuemin="0" aria-valuemax="100" aria-valuenow="65"><span class="sr-progress__fill"></span></div>
  <span class="sr-progress__value" aria-hidden="true">65%</span>
</div>
<div class="sr-progress">
  <div class="sr-progress__segments" role="progressbar" aria-label="Referral form" aria-valuemin="0" aria-valuemax="5" aria-valuenow="3" aria-valuetext="3 of 5 sections complete">
    <span class="sr-progress__segment sr-progress__segment--done"></span><span class="sr-progress__segment sr-progress__segment--done"></span><span class="sr-progress__segment sr-progress__segment--done"></span><span class="sr-progress__segment sr-progress__segment--current"></span><span class="sr-progress__segment"></span>
  </div>
  <span class="sr-progress__value" aria-hidden="true">3/5</span>
</div>
<div class="sr-progress sr-progress--indeterminate" aria-busy="true">
  <span class="sr-progress__caption" id="pi-save">Saving record</span>
  <div class="sr-progress__track" role="progressbar" aria-labelledby="pi-save"><span class="sr-progress__fill"></span></div>
</div>
</div>`;

  const flow = [
    { label: 'Patient', state: 'done', href: '#' },
    { label: 'Triage', state: 'current' },
    { label: 'Clinical assessment', state: 'upcoming' },
    { label: 'Review and submit', state: 'upcoming' },
  ];
  const flowError = [
    { label: 'Patient', state: 'done', href: '#' },
    { label: 'Attendance', state: 'error', hint: '2 fields missing' },
    { label: 'Triage', state: 'current' },
    { label: 'Review and submit', state: 'upcoming' },
  ];
  const vertical = [
    { label: 'Patient identified', state: 'done', description: 'Record matched and confirmed' },
    { label: 'Attendance recorded', state: 'done', description: 'Arrival and reason captured' },
    { label: 'Triage in progress', state: 'current', description: 'Initial assessment being recorded' },
    { label: 'Clinical assessment', state: 'upcoming', description: 'Not started' },
    { label: 'Review and submission', state: 'upcoming', description: 'Not started' },
  ];
  const compact = [
    { label: 'Patient', state: 'done' },
    { label: 'Triage', state: 'current' },
    { label: 'Clinical assessment', state: 'upcoming' },
  ];

  const tlItem = (it) => `  <li class="sr-timeline__item sr-timeline__item--${it.state}">
    <time class="sr-timeline__time" datetime="${it.datetime}">${it.time}</time>
    <span class="sr-timeline__dot" aria-hidden="true"></span>
    <div class="sr-timeline__body">
      <p class="sr-timeline__title">${it.state === 'alert' ? '<span class="sr-visually-hidden">Alert: </span>' : ''}${it.title}</p>
      <p class="sr-timeline__description">${it.description}</p>${it.tag ? `
      <span class="sr-tag sr-tag--status sr-tag--${it.tagType} sr-tag--small"><span>${it.tag}</span></span>` : ''}
    </div>
  </li>`;
  const timeline = `<ol class="sr-timeline" aria-label="Referral history" style="max-width: 480px;">
${[
    { state: 'complete', datetime: '2024-04-08T15:30', time: '8 Apr 2024\n15:30', title: 'Referral sent', description: 'Sent to cardiology, Cardiff and Vale UHB', tag: 'Complete', tagType: 'green' },
    { state: 'alert', datetime: '2024-04-08T16:05', time: '8 Apr 2024\n16:05', title: 'Referral returned', description: 'NHS number did not match the record', tag: 'Action needed', tagType: 'red' },
    { state: 'current', datetime: '2024-04-09T09:10', time: 'Now', title: 'Clinical assessment in progress', description: 'Under review by attending clinician', tag: 'In progress', tagType: 'blue' },
    { state: 'pending', datetime: '2024-04-09', time: '—', title: 'Discharge', description: 'Pending clinical outcome' },
  ].map(tlItem).join('\n')}
</ol>`;

  const barSnippets = {
    HTML: '<div class="sr-progress" style="--sr-progress-value: 65%;">\n  <span class="sr-progress__caption" id="form-progress">Form completion</span>\n  <div class="sr-progress__track" role="progressbar" aria-labelledby="form-progress"\n       aria-valuemin="0" aria-valuemax="100" aria-valuenow="65">\n    <span class="sr-progress__fill"></span>\n  </div>\n  <span class="sr-progress__value" aria-hidden="true">65%</span>\n</div>',
    React: '<ProgressBar caption="Form completion" value={65} />\n<ProgressBar variant="segmented" label="Referral form" completed={3} total={5} />\n<ProgressBar variant="indeterminate" caption="Saving record" />',
    Blazor: '@* Stylesheet only — no component to install. *@\n<div class="sr-progress" style="--sr-progress-value: @(Percent)%;">\n  <span class="sr-progress__caption" id="form-progress">Form completion</span>\n  <div class="sr-progress__track" role="progressbar" aria-labelledby="form-progress"\n       aria-valuemin="0" aria-valuemax="100" aria-valuenow="@Percent">\n    <span class="sr-progress__fill"></span>\n  </div>\n  <span class="sr-progress__value" aria-hidden="true">@(Percent)%</span>\n</div>',
  };
  const stepperSnippets = {
    HTML: '<ol class="sr-stepper" aria-label="Referral progress">\n  <li class="sr-stepper__step sr-stepper__step--done">\n    <span class="sr-stepper__marker" aria-hidden="true"><!-- success status indicator --></span>\n    <span class="sr-stepper__label"><a class="sr-stepper__link" href="/patient">Patient<span class="sr-visually-hidden">, completed</span></a></span>\n  </li>\n  <li class="sr-stepper__step sr-stepper__step--current" aria-current="step">\n    <span class="sr-stepper__marker" aria-hidden="true">2</span>\n    <span class="sr-stepper__label">Triage</span>\n  </li>\n  <li class="sr-stepper__step sr-stepper__step--upcoming">\n    <span class="sr-stepper__marker" aria-hidden="true">3</span>\n    <span class="sr-stepper__label">Clinical assessment<span class="sr-visually-hidden">, not started</span></span>\n  </li>\n</ol>',
    React: '<Stepper\n  ariaLabel="Referral progress"\n  steps={[\n    { label: \'Patient\', state: \'done\', href: \'/patient\' },\n    { label: \'Triage\', state: \'current\' },\n    { label: \'Clinical assessment\', state: \'upcoming\' },\n  ]}\n/>',
    Blazor: '@* Stylesheet only — write the list and set the state class per step. *@\n<ol class="sr-stepper" aria-label="Referral progress">\n  @foreach (var (step, i) in Steps.Select((s, i) => (s, i)))\n  {\n    @* StateClass returns sr-stepper__step--done | --current | --error | --upcoming *@\n    <li class="sr-stepper__step @StateClass(step)"\n        aria-current="@(step.State == "current" ? "step" : null)">\n      <span class="sr-stepper__marker" aria-hidden="true">@(i + 1)</span>\n      <span class="sr-stepper__label">@step.Label</span>\n    </li>\n  }\n</ol>',
  };
  const errorSnippets = {
    HTML: '<li class="sr-stepper__step sr-stepper__step--error">\n  <span class="sr-stepper__marker" aria-hidden="true"><!-- error status indicator --></span>\n  <span class="sr-stepper__label">Attendance<span class="sr-visually-hidden">, has errors</span>\n    <span class="sr-stepper__hint">2 fields missing</span>\n  </span>\n</li>',
    React: '<Stepper\n  steps={[\n    { label: \'Patient\', state: \'done\' },\n    { label: \'Attendance\', state: \'error\', hint: \'2 fields missing\' },\n    { label: \'Triage\', state: \'current\' },\n  ]}\n/>',
    Blazor: '<li class="sr-stepper__step sr-stepper__step--error">\n  <span class="sr-stepper__marker" aria-hidden="true">…</span>\n  <span class="sr-stepper__label">Attendance<span class="sr-visually-hidden">, has errors</span>\n    <span class="sr-stepper__hint">@MissingCount fields missing</span>\n  </span>\n</li>',
  };
  const verticalSnippets = {
    HTML: '<ol class="sr-stepper sr-stepper--vertical" aria-label="Attendance progress">\n  <li class="sr-stepper__step sr-stepper__step--current" aria-current="step">\n    <span class="sr-stepper__marker-column"><span class="sr-stepper__marker" aria-hidden="true">3</span></span>\n    <span class="sr-stepper__body">\n      <span class="sr-stepper__label">Triage in progress</span>\n      <span class="sr-stepper__description">Initial assessment being recorded</span>\n    </span>\n  </li>\n</ol>',
    React: '<Stepper\n  layout="vertical"\n  ariaLabel="Attendance progress"\n  steps={[\n    { label: \'Patient identified\', state: \'done\', description: \'Record matched and confirmed\' },\n    { label: \'Triage in progress\', state: \'current\', description: \'Initial assessment being recorded\' },\n  ]}\n/>',
    Blazor: '<ol class="sr-stepper sr-stepper--vertical" aria-label="Attendance progress">\n  <li class="sr-stepper__step sr-stepper__step--current" aria-current="step">\n    <span class="sr-stepper__marker-column"><span class="sr-stepper__marker" aria-hidden="true">3</span></span>\n    <span class="sr-stepper__body">\n      <span class="sr-stepper__label">@Step.Title</span>\n      <span class="sr-stepper__description">@Step.Description</span>\n    </span>\n  </li>\n</ol>',
  };
  const compactSnippets = {
    HTML: '<!-- A list of steps, not a tablist. -->\n<ol class="sr-stepper sr-stepper--compact" aria-label="Referral progress">\n  <li class="sr-stepper__step sr-stepper__step--current" aria-current="step">\n    <span class="sr-stepper__marker" aria-hidden="true"></span>\n    <span class="sr-stepper__label">Triage</span>\n  </li>\n</ol>',
    React: '<Stepper layout="compact" ariaLabel="Referral progress" steps={steps} />',
    Blazor: '<ol class="sr-stepper sr-stepper--compact" aria-label="Referral progress">\n  <li class="sr-stepper__step sr-stepper__step--current" aria-current="step">\n    <span class="sr-stepper__marker" aria-hidden="true"></span>\n    <span class="sr-stepper__label">Triage</span>\n  </li>\n</ol>',
  };
  const timelineSnippets = {
    HTML: '<ol class="sr-timeline" aria-label="Referral history">\n  <li class="sr-timeline__item sr-timeline__item--complete">\n    <time class="sr-timeline__time" datetime="2024-04-08T15:30">8 Apr 2024\n15:30</time>\n    <span class="sr-timeline__dot" aria-hidden="true"></span>\n    <div class="sr-timeline__body">\n      <p class="sr-timeline__title">Referral sent</p>\n      <p class="sr-timeline__description">Sent to cardiology</p>\n      <span class="sr-tag sr-tag--status sr-tag--green sr-tag--small"><span>Complete</span></span>\n    </div>\n  </li>\n</ol>',
    React: '<Timeline\n  ariaLabel="Referral history"\n  items={[\n    { state: \'complete\', time: \'8 Apr 2024\\n15:30\', datetime: \'2024-04-08T15:30\',\n      title: \'Referral sent\', description: \'Sent to cardiology\', tag: \'Complete\' },\n    { state: \'current\', time: \'Now\', datetime: \'2024-04-09T09:10\',\n      title: \'Clinical assessment in progress\', tag: \'In progress\' },\n  ]}\n/>',
    Blazor: '<ol class="sr-timeline" aria-label="Referral history">\n  @foreach (var e in Events)\n  {\n    @* StateClass returns sr-timeline__item--complete | --current | --alert | --pending *@\n    <li class="sr-timeline__item @StateClass(e)">\n      <time class="sr-timeline__time" datetime="@e.At.ToString("s")">@e.At.ToString("dd-MMM-yyyy\'\\n\'HH:mm")</time>\n      <span class="sr-timeline__dot" aria-hidden="true"></span>\n      <div class="sr-timeline__body">\n        <p class="sr-timeline__title">@e.Title</p>\n        <p class="sr-timeline__description">@e.Description</p>\n      </div>\n    </li>\n  }\n</ol>',
  };

  const card = (inner) => `<div style="background: var(--sr-color-surface-section-cards); padding: var(--space-6);">${inner}</div>`;

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Progress indicators</p>
<h1>Progress indicators</h1>
<p class="lede">Show how far through something the user is: one task finishing, a set of stages,
or what has already happened to a record.</p>

<div class="callout"><p><strong>Pick by what you are showing.</strong> One task finishing is a
progress bar. Stages worked through in order are a stepper. Events that have already happened are
a timeline. None of them switches views — that is <a href="../components/tabs.html">tabs</a>.</p></div>

<h2>Progress bar</h2>
<p>Determinate when you know the percentage, segmented when the task is a number of sections, and
indeterminate when you cannot say how long it will take. Every determinate and segmented bar shows
its number: done and current segments differ by colour alone.</p>
${showcase(card(bars), 'progress-bar', barSnippets)}

<h2>Stepper</h2>
<p>An ordered list of stages with exactly one current. A done stage may link back so the user can
change an answer. The tick and the numbers are hidden from screen readers; each stage's state is read
after its label instead.</p>
${showcase(card(stepper(flow, 'horizontal', 'Referral progress')), 'progress-stepper', stepperSnippets)}

<h3>A stage with errors</h3>
<p>The marker turns red and the stage says why, in a few words, under its label. The words are
required — a red marker alone is colour carrying meaning.</p>
${showcase(card(stepper(flowError, 'horizontal', 'Attendance progress')), 'progress-stepper-error', errorSnippets)}

<h3>Vertical</h3>
<p>For a narrow side panel, or when each stage needs a line of description.</p>
${showcase(card(stepper(vertical, 'vertical', 'Attendance progress')), 'progress-stepper-vertical', verticalSnippets)}

<h3>Compact, under a tab bar</h3>
<p>The same stepper at the weight of a tab strip. It looks like tabs and is not tabs: it is a list of
stages, not a set of views, so it is not built as a tablist and a real tab never gains a tick.</p>
${showcase(card(stepper(compact, 'compact', 'Referral progress')), 'progress-stepper-compact', compactSnippets)}

<h2>Timeline</h2>
<p>What has happened, oldest first, each with its time. It is read-only. Use "Now" for the item in
progress and "—" for one that has not happened yet.</p>
${showcase(card(timeline), 'progress-timeline', timelineSnippets)}

${renderMarkdown(md)}
`;
}

/**
 * Notification banner. The page exists to hold two boundaries: against inset
 * text (which is the page, not an event) and against the error summary (which
 * is interactive and moves focus). Both were confused in the Figma file.
 */
function notificationBannerBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'notification-banner', 'guidelines.md'), 'utf8')));

  // Every banner carries its severity icon: with the wording, it is what keeps
  // severity from being colour alone. Until 2026-09-30 these previews had none.
  const SEVERITY_ICON = { information: 'status/info', success: 'status/success', warning: 'status/warning', error: 'status/error-circle' };
  const banner = (sev, body, { title = null, global = false } = {}) => `
<div class="sr-notification-banner sr-notification-banner--${sev}${global ? ' sr-notification-banner--global' : ''}"
     role="${sev === 'error' || sev === 'warning' ? 'alert' : 'status'}">
  <span class="sr-notification-banner__icon" aria-hidden="true">${iconMarkup(SEVERITY_ICON[sev])}</span>
  <div class="sr-notification-banner__content">
    ${title ? `<p class="sr-notification-banner__title">${title}</p>` : ''}
    <p class="sr-notification-banner__body">${body}</p>
  </div>
</div>`;

  const stack = (inner) =>
    `<div style="display:flex; flex-direction:column; gap:16px; width:100%">${inner}</div>`;

  const severities = stack(
    banner('information', 'This record was last updated by another user 4 minutes ago. Refresh to see the latest changes.') +
    banner('success', 'Attendance record saved successfully.') +
    banner('warning', 'You have unsaved changes on this form. Save before leaving or your changes will be lost.') +
    banner('error', 'The record could not be saved due to a connection problem. Your changes are preserved — try again.'));

  const placement = stack(
    banner('information', 'Inline — in the content column, with a radius, about one thing on the page.') +
    banner('information', 'Global — full width under the header, square corners, about the whole page or system.', { global: true }));

  const snippets = {
    HTML: '<!-- Icon per severity: status/info, status/success, status/warning,\n     status/error-circle. Required: it keeps severity from being colour alone. -->\n<div class="sr-notification-banner sr-notification-banner--error" role="alert">\n  <span class="sr-notification-banner__icon" aria-hidden="true"><!-- status/error-circle --></span>\n  <div class="sr-notification-banner__content">\n    <p class="sr-notification-banner__body">\n      The record could not be saved due to a connection problem.\n      Your changes are preserved — try again.\n    </p>\n  </div>\n</div>\n\n<!-- Global: full width under the header, square corners. -->\n<div class="sr-notification-banner sr-notification-banner--information\n            sr-notification-banner--global" role="status">\n  <span class="sr-notification-banner__icon" aria-hidden="true"><!-- status/info --></span>\n  <div class="sr-notification-banner__content">\n    <p class="sr-notification-banner__body">This is a read-only view.</p>\n  </div>\n</div>',
    React: '{/* The severity icon is drawn for you. */}\n<NotificationBanner severity="error">\n  The record could not be saved due to a connection problem.\n</NotificationBanner>\n\n{/* placement="global" for a page- or system-wide message. */}\n<NotificationBanner severity="information" placement="global" onDismiss={close}>\n  This is a read-only view.\n</NotificationBanner>\n\n{/* severity picks the role: error/warning => alert,\n    information/success => status. Override with role if you must. */}',
    Blazor: '@* Stylesheet only — no component to install. *@\n<div class="sr-notification-banner sr-notification-banner--success" role="status">\n  <span class="sr-notification-banner__icon" aria-hidden="true"><!-- status/success --></span>\n  <div class="sr-notification-banner__content">\n    <p class="sr-notification-banner__body">Attendance record saved successfully.</p>\n  </div>\n</div>',
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Notification banner</p>
<h1>Notification banner</h1>
<p class="lede">Tells the reader that something happened — a save succeeded, a record is locked, the
service goes down at 2am.</p>

<h2>Four severities</h2>
<p>Matching the four <code>status/*</code> token pairs. There is no fifth, and in particular there
is <strong>no severity above Error</strong>: a patient-safety alert that must outrank an error needs
more than a darker red — a different icon, a different weight, an interaction that cannot be
dismissed — and that is its own decision. A <code>Critical</code> severity that differed from Error
by one shade was merged into it, because a shade is not a safety mechanism.</p>
${showcase(severities, 'banner-severity', snippets)}

<h2>Inline and global</h2>
<p>The distinction is <strong>what the banner is about</strong>, not how it looks. Inline is about
one thing on the page — this form, this table, this record. Global is about the whole page or the
whole system.</p>
<p>The corners follow from that rather than being a separate choice. Inline sits <em>in</em> the
content column and takes the same radius as everything else there; Global spans the viewport edge to
edge, where a radius would leave four notches against the browser chrome.</p>
<p>The test when placing one: <em>could the reader act on this without leaving the page?</em> "You
have unsaved changes on this form" is Inline. "The record service is unavailable" is Global.</p>
${showcase(placement, 'banner-placement', snippets)}

<h2>It is an event. Inset text is the page.</h2>
<p>These two get confused constantly, because both are a box with a coloured edge.
<strong>A banner appears because something happened.</strong>
<strong><a href="../components/inset-text.html">Inset text</a> was typed by whoever wrote the
page</strong> and is there every time it loads.</p>
<p>It is also not an <em>error summary</em>. A summary reports the state of the form in front of
you, lists every error in field order, and each item is a real link that moves focus into the field
it names. A banner does none of that — it is not interactive in that way.</p>

<h2>Severity picks the announcement</h2>
<p>Error and Warning use <code>role="alert"</code> and interrupt. Information and Success use
<code>role="status"</code> and wait for a pause. An error that waits is an error the reader acts on
too late; a success that interrupts is rude.</p>
<div class="callout"><p><strong>A banner rendered on page load is not reliably announced.</strong> A
live region has to exist <em>before</em> its content arrives, so a message that matters on load
belongs in the page's heading structure or the error summary as well — not only in a banner.</p></div>

<h2>Title, dismiss and actions are all optional</h2>
<p>All three are off by default, and a banner with none of them — an icon and one line — is the
common case. Every live banner in the Figma file is title-less.</p>
<p><strong>Never make a banner dismissible when it is the only record of the problem.</strong> If
dismissing it loses the information, it is not dismissible. And actions belong in a banner only when
they resolve the event it reports — Retry, Refresh, Request access — never general navigation.</p>

<h2>Why the text is the severity colour</h2>
<p>It looks like a style choice and is not. The status <em>surfaces</em> stay light in dark mode, so
banners remain legible against the bright status colour — but <code>text/primary</code> flips to
white, which puts neutral body text at <strong>1.04–1.10:1</strong> on a status surface. No neutral
semantic token stays dark in both modes.</p>
<p>So the title and body take the severity's own colour and differ by weight, which is what
<a href="../components/tags.html">tags</a> already does. Warning is the exception within the
exception: <code>Status/Warning</code> is Yellow/500, a fill colour at 1.49:1 on its own surface
that must never carry text, so warning text uses <code>Yellow/700</code> — whose token description
reads "Warning banner/pill text colour". It exists for this.</p>

${renderMarkdown(md)}
`;
}

/**
 * Inset text. The page has one job beyond showing the component: making the
 * boundary against Notification banner impossible to miss, because that is the
 * confusion the Figma file had (DDR-032) and it will recur every time someone
 * reaches for "a box with a coloured edge".
 */
function insetTextBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'inset-text', 'guidelines.md'), 'utf8')));

  const prose = (inner) => `<div style="max-width:60ch; font:var(--sr-type-body-m-font)">${inner}</div>`;

  const inContext = prose(`
<p style="margin-top:0">Medication recorded during this admission is listed below, in the order it
was prescribed.</p>
<div class="sr-inset-text">
  <p>Medication stopped before admission is not shown here. Check the GP record for the
  full prescribing history.</p>
</div>
<p style="margin-bottom:0">Doses are as prescribed, not as administered.</p>`);

  const inheritsType = `<div style="display:flex; flex-direction:column; gap:24px">
  <div style="font:var(--sr-type-body-m-font)">
    <div class="sr-inset-text"><p>In a record view, at 16px body copy.</p></div>
  </div>
  <div style="font:var(--sr-type-body-s-font)">
    <div class="sr-inset-text"><p>In a dense table area, at 14px — the same component.</p></div>
  </div>
</div>`;

  const snippets = {
    HTML: '<!-- Type is inherited, so it reads at whatever size the surrounding\n     copy is set in. There is no size modifier and no severity. -->\n<div class="sr-inset-text">\n  <p>Medication stopped before admission is not shown here.</p>\n</div>\n\n<!-- Use aside only where the content is genuinely tangential: that is\n     what the role tells a screen reader. -->\n<aside class="sr-inset-text">\n  <p>Results from before 2019 are held in the legacy system.</p>\n</aside>',
    React: '<InsetText>\n  <p>Medication stopped before admission is not shown here.</p>\n</InsetText>\n\n{/* as: any element. Default "div". */}\n<InsetText as="aside">\n  <p>Results from before 2019 are held in the legacy system.</p>\n</InsetText>\n\n{/* There is no severity, icon, heading or actions prop. If you want one\n    of those, what you have is a notification banner. */}',
    Blazor: '@* Stylesheet only — no component to install. *@\n<div class="sr-inset-text">\n  <p>Medication stopped before admission is not shown here.</p>\n</div>',
    MAUI: `<!-- MAUI has no single-edge stroke, so the bar is a BoxView in a
     two-column Grid beside the text. Not yet in Styles.xaml. -->
<Grid ColumnDefinitions="4,*" ColumnSpacing="16"
      BackgroundColor="{AppThemeBinding Light={StaticResource SrColorSurfaceSubtle}, Dark={StaticResource SrColorSurfaceSubtleDark}}"
      Padding="0,12,16,12">
    <BoxView Grid.Column="0"
             Color="{AppThemeBinding Light={StaticResource SrColorBorderStrong}, Dark={StaticResource SrColorBorderStrongDark}}" />
    <Label Grid.Column="1" StyleClass="BodyM"
           Text="Medication stopped before admission is not shown here." />
</Grid>`,
  };

  return `
<p class="breadcrumbs"><a href="../components/breadcrumbs.html">Components</a> / Inset text</p>
<h1>Inset text</h1>
<p class="lede">A short block of text set apart from the text around it, so it is harder to skim
past.</p>

<h2>In a page</h2>
<p>Inset text only makes sense with prose on both sides of it — the indentation is the whole
signal, and there is nothing to indent from if it stands alone.</p>
${showcase(inContext, 'inset-text', snippets)}

<h2>It is part of the page. A banner is an event.</h2>
<p>That sentence is the entire boundary, and it is worth learning because these two get confused
constantly — both are a box with a coloured edge.</p>
<p><strong>Inset text was typed by whoever wrote the page.</strong> It is there every time the page
loads, it says something about the content around it, and nothing has happened.
<strong>A notification banner appears because something happened</strong> — a save succeeded, a
record is locked, the system goes down at 2am.</p>
<div class="callout"><p>Inset text has <strong>no icon, no heading, no buttons and no status
colour</strong>. Every one of those is missing on purpose. Add an icon and it reads as a status
change; add a heading and it becomes a section; add a button and it is a call to action, which is a
banner variant. If you find yourself wanting one, what you want is a notification banner.</p></div>
<p>The Figma component was drawn in informational blue with the info status colour on its bar, and
the frame beside it added a heading and two buttons — at which point it rendered the same thing as
the banner's call-to-action variant. Two components that draw the same thing get used
interchangeably and then drift apart. It has been narrowed to a neutral surface and a neutral bar.</p>

<h2>The bar is neutral, and that is the point</h2>
<p>A coloured bar reports that something has a status. Nothing has happened here, so there is
nothing to report — the block is <em>set apart</em>, not <em>flagged</em>. The bar is
<code>Border/Strong</code> at 3.44:1 on the page, which clears the 3:1 that WCAG 2.2 SC 1.4.11 wants
for a non-text boundary without shouting.</p>
<p>It also means the component survives greyscale: the indentation, the surface and the bar are
three independent signals, and none of them is carrying the meaning. The words are.</p>

<h2>The type is inherited</h2>
<p>There is no size modifier. Inset text sits inside body copy and has to read at whatever size that
copy is set in — 16px in a record view, 14px in a dense table area. Fixing a size here would render
a note inside a table at the wrong one.</p>
${showcase(inheritsType, 'inset-text-type', snippets)}

<h2>Keep it short</h2>
<p>Two or three sentences. Past a short paragraph the emphasis stops working, because a page where
several blocks are emphasised has emphasised nothing. If it needs a heading to be followed, it is
too long to be inset — make it a section.</p>
<p>Never put two inset blocks next to each other.</p>

${renderMarkdown(md)}
`;
}

function searchBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'search', 'guidelines.md'), 'utf8')));

  /** One Search field. `type` mirrors the Figma Type property. */
  const field = ({
    id, type = 'basic', label, hideLabel = true, hint, required, error,
    placeholder = 'Search patients', value = '', state = 'default', suggestions,
  }) => {
    const disabled = state === 'disabled';
    const loading = state === 'loading';
    const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
    const typeahead = type === 'typeahead';

    const trailing = loading
      ? `<span class="sr-search__spinner">${SEARCH_SPINNER}</span>`
      : (value
        ? `<button type="button" class="sr-search__clear" aria-label="Clear search">${SEARCH_CLEAR}</button>`
        : '') + (type === 'with-scan'
        ? `<button type="button" class="sr-search__scan" aria-label="Scan wristband"${disabled ? ' disabled' : ''}>${SEARCH_SCAN}</button>`
        : '');

    const menu = typeahead && suggestions
      ? `\n        <ul class="sr-search__suggestions" id="${id}-menu" role="listbox" aria-label="${label}" hidden>
${suggestions.length ? suggestions.map((s, i) => `          <li class="sr-search__suggestion" id="${id}-opt-${i}" role="option" aria-selected="false" data-label="${s.label}"><span class="sr-search__suggestion-label">${s.html || s.label}</span>${s.meta ? `<span class="sr-search__suggestion-meta">${s.meta}</span>` : ''}</li>`).join('\n')
          : `          <li class="sr-search__status-row" role="presentation">No matches for "${value}"</li>`}
        </ul>`
      : '';

    const button = type === 'with-button'
      ? `\n      <button type="submit" class="sr-search__submit"${value ? '' : ' disabled'}>Search</button>`
      : type === 'with-icon-button'
        ? `\n      <button type="submit" class="sr-search__submit sr-search__submit--icon" aria-label="Search"${value ? '' : ' disabled'}>${SEARCH_ICON}</button>`
        : '';

    return `<div class="sr-search${error ? ' sr-search--error' : ''}${disabled ? ' sr-search--disabled' : ''}"${typeahead ? ' data-sr-typeahead' : ''}>
  <label class="${hideLabel ? 'sr-visually-hidden' : 'sr-search__label'}" for="${id}-input">${label}${required && !hideLabel ? '<span class="sr-search__required" aria-hidden="true">*</span>' : ''}</label>
  ${hint ? `<div class="sr-search__hint" id="${id}-hint">${hint}</div>` : ''}
  <div class="sr-search__row">
    <div class="sr-search__control">
      <div class="sr-search__field">
        <span class="sr-search__icon">${SEARCH_ICON}</span>
        <input type="search" class="sr-search__control-input" id="${id}-input" autocomplete="off" placeholder="${placeholder}" value="${value}"${disabled ? ' disabled' : ''}${describedBy ? ` aria-describedby="${describedBy}"` : ''}${required ? ' aria-required="true"' : ''}${error ? ' aria-invalid="true"' : ''}${typeahead ? ` role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-menu"` : ''}>
        ${trailing}
      </div>${menu}
    </div>${button}
  </div>
  ${error ? `<div class="sr-search__error" id="${id}-error"><span class="sr-search__error-icon">${SEARCH_ERROR_ICON}</span>${error}</div>` : ''}
</div>`;
  };

  // `label` is the plain text that lands in the field when the row is chosen;
  // `html` is the same string with the matched run wrapped for bolding.
  const mark = (q, rest) => `<span class="sr-search__match">${q}</span>${rest}`;
  const CLINICIANS = [
    { label: 'Cardew, Dr A', html: mark('Card', 'ew, Dr A'), meta: 'Cardiology · Consultant' },
    { label: 'Cardiff-Jones, Dr J', html: mark('Card', 'iff-Jones, Dr J'), meta: 'Emergency Medicine · Registrar' },
    { label: 'Cardiology Department', html: mark('Card', 'iology Department'), meta: 'Service area' },
  ];

  const snippets = {
    HTML: '<div class="sr-search">\n  <label class="sr-visually-hidden" for="q">Search patients</label>\n  <div class="sr-search__row">\n    <div class="sr-search__control">\n      <div class="sr-search__field">\n        <span class="sr-search__icon"><!-- nav/search --></span>\n        <input type="search" class="sr-search__control-input" id="q"\n               placeholder="Search patients" autocomplete="off">\n        <button type="button" class="sr-search__clear" aria-label="Clear search">\n          <!-- nav/clear -->\n        </button>\n      </div>\n    </div>\n    <button type="submit" class="sr-search__submit" disabled>Search</button>\n  </div>\n</div>\n\n<!-- Typeahead adds role="combobox" + a role="listbox" popover. The arrow keys,\n     Home/End, Enter and Esc are yours to wire up. -->',
    React: "<Search\n  type=\"typeahead\"\n  label=\"Find a clinician\"\n  placeholder=\"Search clinicians\"\n  suggestions={results}\n  filter={false}            {/* the service already filtered */}\n  loading={isFetching}\n  onChange={(q) => debouncedLookup(q)}\n  onSelect={(opt) => open(opt.value)}\n/>",
    Blazor: '<div class="sr-search">\n  <label class="sr-visually-hidden" for="q">@Label</label>\n  <div class="sr-search__row">\n    <div class="sr-search__control">\n      <div class="sr-search__field">\n        <span class="sr-search__icon">…</span>\n        <input type="search" class="sr-search__control-input" id="q"\n               @bind="Query" @bind:event="oninput" placeholder="@Placeholder" />\n      </div>\n    </div>\n    <button type="submit" class="sr-search__submit" disabled="@(string.IsNullOrEmpty(Query))">Search</button>\n  </div>\n</div>',
    MAUI: '<!-- No native combobox on MAUI. Compose an Entry with a CollectionView and\n     wire the semantics by hand; take the SR tokens for the field:\n     SrColorSurfaceSectionCards, SrColorBorderDefault, SrRadiusSm,\n     SrColorBorderFocus for the focus ring. Not yet built - see the spec. -->',
  };

  return `
<p class="breadcrumbs">Components — Search</p>
<h1>Search</h1>
<p class="lede">Find content by typing. The only search field in the system.</p>

<h2>Basic</h2>
<p>A live inline filter: results update as the user types, with no submit step. Use it where the
results are cheap to recompute and visible without scrolling.</p>
${showcase(field({ id: 's-basic', label: 'Search patients' }), 'search-basic', snippets)}

<h2>With a button</h2>
<p>For a query that costs something — a backend call, a cross-organisation lookup. The button is
disabled until there is a query, so an empty search cannot be sent. Type into the field and watch it
enable.</p>
${showcase(field({ id: 's-btn', type: 'with-button', label: 'Search patients', placeholder: 'Enter NHS number or name…' }), 'search-button', snippets)}

<h2>With an icon button</h2>
<p>The same control where a text button will not fit — mobile, dense toolbars. The button is 40×40,
square to the field and comfortably over the 24×24 minimum in WCAG 2.2. Use it because space demands
it, not by preference: the word "Search" is easier to read at a glance than a glyph.</p>
${showcase(field({ id: 's-icon', type: 'with-icon-button', label: 'Search patients', value: 'Smith' }), 'search-icon-button', snippets)}

<h2>With scan</h2>
<p>Mobile patient search. The scan button sits inside the field and opens the camera to read a
wristband barcode; a typed NHS or case number is sent with Enter. The button is always there, because
scanning replaces typing rather than following it. It is named "Scan wristband" for screen readers,
and is 40×40.</p>
${showcase(field({ id: 's-scan', type: 'with-scan', label: 'Search patients', placeholder: 'NHS or case number' }), 'search-scan', snippets)}

<h2>Typeahead</h2>
<p>Type to look something up, then pick a result. Focus the field below and use <kbd>↓</kbd>
<kbd>↑</kbd> <kbd>Home</kbd> <kbd>End</kbd> <kbd>Enter</kbd> <kbd>Esc</kbd> — the whole model works
without the mouse. The matched run is bold, and the second line disambiguates results that would
otherwise read alike.</p>
${showcase(field({ id: 's-ta', type: 'typeahead', label: 'Find a clinician', hideLabel: false, placeholder: 'Search clinicians', value: 'Card', suggestions: CLINICIANS }), 'search-typeahead', snippets)}

<h2>No results</h2>
<p>The failed query is quoted back, so the user can see what was actually tried. It is usually a typo
they spot instantly.</p>
${showcase(field({ id: 's-none', type: 'typeahead', label: 'Find a clinician', hideLabel: false, value: 'xyzzy', suggestions: [] }), 'search-no-results', snippets)}

<h2>States</h2>
<p>Filled shows the clear affordance; loading replaces it with a spinner and announces
"Searching…" to assistive technology; error carries an icon and a message, never the red border
alone.</p>
<div class="showcase"><div class="showcase__preview" style="display:grid;gap:24px;max-width:420px">
${field({ id: 's-filled', label: 'Search patients', value: 'Smith' })}
${field({ id: 's-loading', label: 'Search patients', value: 'Smith', state: 'loading' })}
${field({ id: 's-err', label: 'Search patients', value: 'S', error: 'Enter at least 2 characters' })}
${field({ id: 's-dis', label: 'Search patients', value: 'Smith', state: 'disabled' })}
</div></div>

<h2>As a labelled form field</h2>
<p>Search carries its own <code>Label</code>, <code>Hint</code> and <code>Required</code> properties.
Do not wrap an Input around it — the Input set's <code>Type=Search</code> variants were removed on
4 June 2026, and Search is now the only search field in the system.</p>
<div class="showcase"><div class="showcase__preview" style="max-width:420px">
${field({ id: 's-form', label: 'Search patients', hideLabel: false, required: true, hint: 'Search by NHS number, name or date of birth' })}
</div></div>

<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'The field has a name', sc: '1.3.1, 4.1.2', how: 'Every field has a real label. A standalone search bar hides it with .sr-visually-hidden, which removes the visual footprint and nothing else.', test: 'Screen reader announce' },
    { req: 'Suggestions follow the combobox pattern', sc: '4.1.2', how: 'role="combobox" with aria-expanded, aria-controls and aria-activedescendant; the popover is role="listbox" with role="option" rows.', test: 'Screen reader, arrow through the list' },
    { req: 'The whole list is reachable by keyboard', sc: '2.1.1', how: '↓ ↑ move the active row, Home/End jump to the ends, Enter selects, Esc closes. Esc does not clear the query.', test: 'Keyboard only' },
    { req: 'Focus is visible and does not move the layout', sc: '1.4.11, 2.4.7', how: 'A 3px Border/Focus ring outside the 1px border, so nothing in the row shifts when focus lands.', test: 'Keyboard tab' },
    { req: 'The matched run is not colour alone', sc: '1.4.1', how: 'The match is bolded, and the row carries aria-selected and aria-activedescendant regardless of how it looks.', test: 'Greyscale review' },
    { req: 'Loading is announced', sc: '4.1.3', how: 'A role="status" live region says "Searching…" alongside the spinner, so the wait is not visual only.', test: 'Screen reader, slow network' },
    { req: 'Errors are exposed and actionable', sc: '3.3.1, 3.3.3', how: 'aria-invalid on the input, the message linked by aria-describedby, and an icon beside it so the error is not the border colour.', test: 'Screen reader, submit short query' },
    { req: 'Controls meet the target size', sc: '2.5.8', how: 'The icon button is 40×40 and the field is 40px tall. The clear button is 24×24, the minimum, and sits inside a 40px row.', test: 'Measure' },
    { req: 'Clear does not strand focus', sc: '2.4.3', how: 'Clearing empties the field and returns focus to it, rather than leaving focus on a button that has just disappeared.', test: 'Keyboard only' },
    { req: 'Text resizes to 200%', sc: '1.4.4', how: 'The field and popover size from their content; suggestion rows wrap onto two lines rather than truncating.', test: 'Browser zoom to 200%' },
  ])}`;
}

function selectBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'select', 'guidelines.md'), 'utf8')));

  const trigger = ({ id, label, hint, value, placeholder = 'Select a ward', error, disabled, required, open }) => {
    const opts = ['Aneurin ward', 'Tawe ward', 'Cynon ward'];
    return `<div class="sr-select${error ? ' sr-select--error' : ''}${disabled ? ' sr-select--disabled' : ''}">
  <label class="sr-select__label" for="${id}">${label}${required ? '<span class="sr-select__required" aria-hidden="true">*</span>' : ''}</label>
  ${hint ? `<p class="sr-select__hint">${hint}</p>` : ''}
  <div class="sr-select__control">
    <button type="button" class="sr-select__trigger" id="${id}" aria-haspopup="listbox" aria-expanded="${open ? 'true' : 'false'}"${value ? '' : ' data-placeholder="true"'}${disabled ? ' disabled' : ''}>
      <span class="sr-select__value">${value || placeholder}</span>
      <span class="sr-select__chevron">${iconMarkup('nav/chevron-down')}</span>
    </button>
    <div class="sr-select__menu" role="listbox"${open ? '' : ' hidden'}>
${opts.map((o, i) => `      <div class="sr-select__option${i === 1 ? ' is-active' : ''}" role="option" aria-selected="${i === 1}">${o}</div>`).join('\n')}
    </div>
  </div>
  ${error ? `<p class="sr-select__error"><span class="sr-select__error-icon">${CHOICE_ERROR_ICON}</span>${error}</p>` : ''}
</div>`;
  };

  const demo = `<div style="max-width:320px;padding-bottom:140px">${trigger({ id: 'sel-demo', label: 'Ward', hint: 'The ward the patient is being admitted to.', open: true })}</div>`;

  const states = `<div style="display:flex;flex-direction:column;gap:24px;max-width:320px">
${trigger({ id: 'sel-a', label: 'Placeholder' })}
${trigger({ id: 'sel-b', label: 'With a value', value: 'Tawe ward' })}
${trigger({ id: 'sel-c', label: 'Error', required: true, error: 'Select a ward to continue' })}
${trigger({ id: 'sel-d', label: 'Disabled', value: 'Aneurin ward', disabled: true })}
</div>`;

  const stateSnippets = {
    HTML: '<!-- data-placeholder="true" is what keeps "Select a ward" in secondary\n     text. Remove it when a real value is set, or the value renders as\n     though it were still a placeholder. -->\n<div class="sr-select">\n  <label class="sr-select__label" for="s1">Placeholder</label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="s1" aria-haspopup="listbox" aria-expanded="false" data-placeholder="true">\n      <span class="sr-select__value">Select a ward</span>\n    </button>\n  </div>\n</div>\n\n<div class="sr-select sr-select--error">\n  <label class="sr-select__label" for="s2">Error <span class="sr-select__required">*</span></label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="s2" aria-haspopup="listbox" aria-expanded="false" aria-describedby="s2-err" data-placeholder="true">\n      <span class="sr-select__value">Select a ward</span>\n    </button>\n  </div>\n  <p class="sr-select__error" id="s2-err">Select a ward to continue</p>\n</div>\n\n<div class="sr-select">\n  <label class="sr-select__label" for="s3">Disabled</label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="s3" disabled>\n      <span class="sr-select__value">Aneurin ward</span>\n    </button>\n  </div>\n</div>',
    React: '<Select label="Placeholder" placeholder="Select a ward" options={wards} />\n<Select label="With a value" options={wards} defaultValue="tawe" />\n<Select\n  label="Error"\n  options={wards}\n  required\n  error="Select a ward to continue"\n/>\n<Select label="Disabled" options={wards} defaultValue="aneurin" disabled />',
    Blazor: '@* Stylesheet only — no SrSelect component ships. Select is a custom\n   listbox, so the open/close and keyboard behaviour is yours to write. *@\n<div class="sr-select sr-select--error">\n  <label class="sr-select__label" for="s2">Error <span class="sr-select__required">*</span></label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="s2"\n            aria-haspopup="listbox" aria-expanded="@IsOpen"\n            aria-describedby="s2-err" data-placeholder="@(Ward is null)"\n            @onclick="Toggle">\n      <span class="sr-select__value">@(Ward?.Name ?? "Select a ward")</span>\n    </button>\n  </div>\n  <p class="sr-select__error" id="s2-err">Select a ward to continue</p>\n</div>',
    MAUI: `<!-- Picker has no error state of its own: the message is a sibling Label,
     and the field Border takes the critical stroke. Title is never the label.
     The status colours carry no AppThemeBinding because they hold the same
     value in both modes, so there is no SrColorStatusErrorDark to bind. -->
<VerticalStackLayout Spacing="4">
    <Label Text="Ward" StyleClass="FieldLabel" />
    <Border Style="{StaticResource FieldBox}"
            Stroke="{StaticResource SrColorStatusError}">
        <Picker ItemsSource="{Binding Wards}" SelectedItem="{Binding Ward}"
                SemanticProperties.Description="Ward" />
    </Border>
    <Label Text="Select a ward to continue" StyleClass="Caption,Critical" />
</VerticalStackLayout>`,
  };

  const snippets = {
    HTML: '<div class="sr-select">\n  <label class="sr-select__label" for="ward">Ward</label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="ward" aria-haspopup="listbox" aria-expanded="false" data-placeholder="true">\n      <span class="sr-select__value">Select a ward</span>\n    </button>\n    <div class="sr-select__menu" role="listbox" hidden>\n      <div class="sr-select__option" role="option" aria-selected="false">Aneurin ward</div>\n    </div>\n  </div>\n</div>',
    React: '<Select\n  label="Ward"\n  hint="The ward the patient is being admitted to."\n  placeholder="Select a ward"\n  options={wards}\n  value={ward}\n  onChange={setWard}\n/>',
    Blazor: '@* Stylesheet only — no SrSelect component ships. *@\n<div class="sr-select">\n  <label class="sr-select__label" for="ward">Ward</label>\n  <div class="sr-select__control">\n    <button type="button" class="sr-select__trigger" id="ward"\n            aria-haspopup="listbox" aria-expanded="@IsOpen"\n            data-placeholder="@(Ward is null)" @onclick="Toggle">\n      <span class="sr-select__value">@(Ward?.Name ?? "Select a ward")</span>\n    </button>\n    <div class="sr-select__menu" role="listbox" hidden="@(!IsOpen)">\n      @foreach (var w in Wards)\n      {\n        <div class="sr-select__option" role="option"\n             aria-selected="@(w == Ward)" @onclick="() => Choose(w)">@w.Name</div>\n      }\n    </div>\n  </div>\n</div>',
    MAUI: `<!-- Picker is the native equivalent; the label stays a separate Label so
     the field stack matches Input, and Title is never the label. -->
<VerticalStackLayout Spacing="4">
    <Label Text="Ward" StyleClass="FieldLabel" />
    <Border Style="{StaticResource FieldBox}">
        <Picker ItemsSource="{Binding Wards}" SelectedItem="{Binding Ward}"
                SemanticProperties.Description="Ward" />
    </Border>
</VerticalStackLayout>`,
  };

  return `
<p class="breadcrumbs">Components</p>
<h1>Select</h1>
<p class="lede">One value from a list too long to show all at once — roughly seven to fifty
options. Below seven, use a <a href="../components/radio.html">Radio group</a>; above fifty, the
user is searching, not choosing.</p>
${choiceWhichOne('Select')}

<h2>The field</h2>
<p class="muted">This is a button and a listbox, not a native <code>&lt;select&gt;</code>. That is
what makes the menu stylable and consistent across browsers — and it is why every keyboard
behaviour is ours rather than the platform's. Shown open.</p>
${showcase(demo, 'select', snippets)}

<h2>States</h2>
<p class="muted">The placeholder is not a value. "Select a ward" must never be submittable, and it
stays in secondary text until a real choice is made.</p>
${showcase(states, 'select-states', stateSnippets)}

<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'The trigger exposes its role and state', sc: '4.1.2', how: 'A real button with aria-haspopup and aria-expanded; the menu is role="listbox" with role="option" children carrying aria-selected.', test: 'Screen reader announce, open and close' },
    { req: 'Label is programmatically associated', sc: '1.3.1', how: 'A real label bound to the trigger, so the field announces as "Ward, collapsed" rather than as a bare button.', test: 'Screen reader announce' },
    { req: 'Fully keyboard operable', sc: '2.1.1', how: 'Enter, Space or Down to open; Up/Down to move; Home/End to jump; typeahead to skip; Enter to choose; Escape to close and return focus to the trigger.', test: 'Keyboard only' },
    { req: 'Focus does not escape an open menu', sc: '2.4.3', how: 'Focus stays within the listbox while open and returns to the trigger on close, so the tab order never lands behind the menu.', test: 'Keyboard tab with menu open' },
    { req: 'Open state is not colour alone', sc: '1.4.1', how: 'The chevron rotates 180°, in addition to the focus ring and the menu appearing.', test: 'Greyscale review' },
    { req: 'Error is exposed and actionable', sc: '3.3.1, 3.3.3', how: 'The field is marked invalid, the message is referenced from it, and it says what to do.', test: 'Screen reader, submit empty' },
    { req: 'Focus visible and not clipped', sc: '2.4.7', how: 'A 3px Cyan/700 outer stroke drawn outside the field box, so the field border never crops it.', test: 'Keyboard tab' },
    { req: 'Target size', sc: '2.5.8', how: '40px trigger and 40px options clear the 24px minimum outright; mobile layouts take the full 44px.', test: 'Measure, touch device' },
    { req: 'Menu length stays reachable', sc: '2.4.3', how: 'The menu caps at 280px and scrolls; past that the list is grouped rather than made taller.', test: 'Keyboard, long list' },
  ])}`;
}

// ─── Components: Input ────────────────────────────────────────────────────────
/**
 * Input. One anatomy — label, hint, field, error — across six types, driven by
 * a switcher rather than a page of near-identical static examples, matching the
 * Buttons page. That is the convention for any component whose variants
 * multiply: type x state x options is 60+ permutations, and printing them all
 * documents nothing.
 *
 * The preview renders the same markup Input.jsx produces, so what a reader
 * copies is what the component emits. States are real: focus is browser focus,
 * disabled is the native attribute, invalid is aria-invalid.
 */
const INPUT_TYPES = [
  { id: 'text',     label: 'Text',       field: 'Full name',        ph: 'Enter value',        hint: 'As it appears on the referral letter', err: 'Enter a full name',        html: 'text' },
  { id: 'password', label: 'Password',   field: 'Password',         ph: '',                   hint: 'Must be 8 or more characters',         err: 'Enter 8 or more characters', html: 'password' },
  { id: 'phone',    label: 'Phone',      field: 'Phone number',     ph: 'e.g. 07700 900000',  hint: 'Include the area code',                err: 'Enter a valid phone number', html: 'tel' },
  { id: 'calendar', label: 'Date',       field: 'Date of birth',    ph: 'Add date',           hint: 'For example, 6 Dec 1974',             err: 'Enter a valid date',       html: 'text' },
  { id: 'time',     label: 'Time',       field: 'Appointment time', ph: 'Add time',           hint: 'Clinic hours are 08:00 to 18:00',      err: 'Enter a valid time',       html: 'text' },
  { id: 'textarea', label: 'Multi-line', field: 'Notes',            ph: 'Enter value',        hint: 'Keep this brief',                      err: 'Enter some detail',        html: 'text' },
];

// Icons come from the generated set, never hand-drawn inline (CLAUDE.md).
const INPUT_ICONS = {
  eye: iconMarkup('action/eye'),
  calendar: iconMarkup('schedule/appointment'),
};

// The switcher builds its React snippet in the browser, so it never passes
// through codePanel()'s prop check. Assert the shape here instead — same guard
// the Buttons page uses.
checkMauiSnippet('input (generated in INPUT_SCRIPT)',
  '<Label StyleClass="FieldLabel" /><Label StyleClass="Caption" /><Label StyleClass="Error" />'
  + '<Border Style="{StaticResource FieldBox}" /><Border Style="{StaticResource FieldBoxError}" />');
checkReactSnippet('input (generated in INPUT_SCRIPT)',
  '<Input type="password" label="Password" hint="Must be 8 or more characters" required disabled hideLabel placeholder="Enter value" error="Enter a valid value" />');

function inputBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'input', 'guidelines.md'), 'utf8')));
  const states = [
    { id: 'default',  label: 'Default' },
    { id: 'error',    label: 'Error' },
    { id: 'disabled', label: 'Disabled' },
  ];
  return `
<p class="breadcrumbs">Components</p>
<h1>Input</h1>
<p class="lede">A field for typing a single value. Pick the type, the state and the options;
the preview and the code update together.</p>

<section class="showcase">
  <div class="showcase__toolbar">
    <div class="switch" role="group" aria-label="Type">
      ${INPUT_TYPES.map((t, i) => `<button class="switch__btn${i === 0 ? ' is-active' : ''}" type="button" data-itype="${t.id}">${t.label}</button>`).join('')}
    </div>
    <div class="switch" role="group" aria-label="State">
      ${states.map((s, i) => `<button class="switch__btn${i === 0 ? ' is-active' : ''}" type="button" data-istate="${s.id}">${s.label}</button>`).join('')}
    </div>
    <div class="switch switch--toggles" role="group" aria-label="Options">
      <button class="switch__btn" type="button" aria-pressed="false" data-iopt="hint">Hint</button>
      <button class="switch__btn" type="button" aria-pressed="false" data-iopt="required">Required</button>
      <button class="switch__btn" type="button" aria-pressed="false" data-iopt="hideLabel">Hidden label</button>
    </div>
  </div>
  <div class="showcase__preview">
    <div id="input-preview" style="max-width:320px;margin:0 auto"></div>
  </div>
  <div id="inp-fw"></div>
</section>
<p class="muted">Tab into the field to see the focus state: it is the browser's own focus, not a
class, so it behaves the same in your application as it does here.</p>

<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Label is programmatically associated', sc: '1.3.1, 4.1.2', how: 'A real label element bound to the control, present even when visually hidden. A placeholder never stands in for it.', test: 'Screen reader announce' },
    { req: 'Hint and error are announced with the field', sc: '1.3.1', how: 'Both are referenced from the control, so they are read as part of it rather than as loose text nearby.', test: 'Screen reader announce' },
    { req: 'Invalid state is exposed programmatically', sc: '3.3.1, 4.1.2', how: 'The field is marked invalid and the message names what to do, so the error reaches someone who cannot see the red border.', test: 'Screen reader, greyscale review' },
    { req: 'Required state is conveyed in more than a symbol', sc: '3.3.2', how: 'The asterisk is decorative; the field also announces that it is required.', test: 'Screen reader announce' },
    { req: 'Disabled fields leave the tab order', sc: '2.1.1', how: 'The native disabled attribute, so the field is skipped and omitted from submission rather than only greyed.', test: 'Keyboard tab, submit' },
    { req: 'Password reveal names its action', sc: '4.1.2', how: 'The control is labelled "Show password" or "Hide password", not by its icon.', test: 'Screen reader announce' },
    { req: 'Focus is visible and does not move the layout', sc: '2.4.7, 1.4.11', how: 'An inset focus ring on the field border, drawn inside the existing box so nothing shifts.', test: 'Keyboard tab' },
    { req: 'Text resizes to 200%', sc: '1.4.4', how: 'The field sizes from its content and has no fixed height, so it grows with the text.', test: 'Browser zoom to 200%' },
  ])}`;
}

const INPUT_SCRIPT = `<script>
(function(){
  var host=document.getElementById('input-preview');
  if(!host) return;
  var container=document.getElementById('inp-fw');
  var TYPES=${jsonForScript(INPUT_TYPES)};
  var ICONS=${jsonForScript(INPUT_ICONS)};
  var state={type:'text',state:'default',hint:false,required:false,hideLabel:false};

  function cfg(){ for(var i=0;i<TYPES.length;i++){ if(TYPES[i].id===state.type) return TYPES[i]; } return TYPES[0]; }

  function markup(){
    var c=cfg(), id='demo-'+c.id;
    var err=state.state==='error', dis=state.state==='disabled';
    var isArea=c.id==='textarea', isPw=c.id==='password';
    var cls='sr-input'+(err?' sr-input--error':'')+(dis?' sr-input--disabled':'');
    var describedBy=[]; if(state.hint) describedBy.push(id+'-hint'); if(err) describedBy.push(id+'-error');
    var db=describedBy.length?' aria-describedby="'+describedBy.join(' ')+'"':'';
    var val=isPw?'••••••••':'';
    var ctrl=isArea
      ? '<textarea id="'+id+'" class="sr-input__control" placeholder="'+c.ph+'"'+(dis?' disabled':'')+(err?' aria-invalid="true"':'')+db+' rows="3"></textarea>'
      : '<input id="'+id+'" type="'+(isPw?'password':c.html)+'" class="sr-input__control"'+(val?' value="'+val+'"':'')+' placeholder="'+c.ph+'"'+(dis?' disabled':'')+(err?' aria-invalid="true"':'')+db+'>';
    var trailing='';
    if(isPw) trailing='<button type="button" class="sr-input__toggle" aria-label="Show password"'+(dis?' disabled':'')+'><span class="sr-icon sr-icon--sm sr-icon--inherit">'+ICONS.eye+'</span></button>';
    else if(c.id==='calendar') trailing='<span class="sr-input__icon">'+ICONS.calendar+'</span>';
    else if(c.id==='time') trailing='<span class="sr-input__trailing"><button type="button" class="link-action"'+(dis?' disabled':'')+'>Set now</button></span>';
    return '<div class="'+cls+'">'
      +'<label class="sr-input__label'+(state.hideLabel?' sr-visually-hidden':'')+'" for="'+id+'">'+c.field
        +(state.required?'<span class="sr-input__required" aria-hidden="true">*</span><span class="sr-visually-hidden"> required</span>':'')+'</label>'
      +(state.hint?'<span class="sr-input__hint" id="'+id+'-hint">'+c.hint+'</span>':'')
      +'<div class="sr-input__field'+(isArea?' sr-input__field--textarea':'')+'">'+ctrl+trailing+'</div>'
      +(err?'<span class="sr-input__error" id="'+id+'-error">'+c.err+'</span>':'')
      +'</div>';
  }

  function attr(n,v){ return v?' '+n+'="'+v+'"':''; }
  function snippets(){
    var c=cfg(), err=state.state==='error', dis=state.state==='disabled';
    var reactType=c.id==='text'?'':' type="'+c.id+'"';
    var react='<Input'+reactType+' label="'+c.field+'"'
      +(c.ph?' placeholder="'+c.ph+'"':'')
      +(state.hint?' hint="'+c.hint+'"':'')
      +(state.required?' required':'')
      +(state.hideLabel?' hideLabel':'')
      +(err?' error="'+c.err+'"':'')
      +(dis?' disabled':'')+' />';
    var T=c.id.charAt(0).toUpperCase()+c.id.slice(1);
    var blazor='<SrInput Type="InputType.'+T+'" Label="'+c.field+'"'
      +(c.ph?' Placeholder="'+c.ph+'"':'')
      +(state.hint?' Hint="'+c.hint+'"':'')
      +(state.required?' Required="true"':'')
      +(state.hideLabel?' HideLabel="true"':'')
      +(err?' Error="'+c.err+'"':'')
      +(dis?' Disabled="true"':'')+' @bind-Value="value" />';
    // Hand-shaped rather than a dump of the live preview markup: the real thing
    // inlines a full SVG for the password and date icons, which buries the six
    // lines a reader actually needs under forty lines of path data.
    var id=c.id, isArea=c.id==='textarea', isPw=c.id==='password';
    var db=[]; if(state.hint) db.push(id+'-hint'); if(err) db.push(id+'-error');
    var h=[];
    h.push('<div class="sr-input'+(err?' sr-input--error':'')+(dis?' sr-input--disabled':'')+'">');
    h.push('  <label class="sr-input__label'+(state.hideLabel?' sr-visually-hidden':'')+'" for="'+id+'">'+c.field
      +(state.required?'<span class="sr-input__required" aria-hidden="true">*</span><span class="sr-visually-hidden"> required</span>':'')+'</label>');
    if(state.hint) h.push('  <span class="sr-input__hint" id="'+id+'-hint">'+c.hint+'</span>');
    h.push('  <div class="sr-input__field'+(isArea?' sr-input__field--textarea':'')+'">');
    var a=(c.ph?' placeholder="'+c.ph+'"':'')+(dis?' disabled':'')+(err?' aria-invalid="true"':'')
      +(db.length?' aria-describedby="'+db.join(' ')+'"':'');
    h.push(isArea
      ? '    <textarea id="'+id+'" class="sr-input__control"'+a+'></textarea>'
      : '    <input id="'+id+'" type="'+(isPw?'password':c.html)+'" class="sr-input__control"'+a+'>');
    if(isPw) h.push('    <button type="button" class="sr-input__toggle" aria-label="Show password">…</button>');
    else if(c.id==='calendar') h.push('    <span class="sr-input__icon">…</span>');
    else if(c.id==='time') h.push('    <span class="sr-input__trailing"><button type="button">Set now</button></span>');
    h.push('  </div>');
    if(err) h.push('  <span class="sr-input__error" id="'+id+'-error">'+c.err+'</span>');
    h.push('</div>');
    return {
      HTML: h.join('\\n'),
      React: react,
      Blazor: blazor,
      MAUI:(function(){
        var box=err?'FieldBoxError':'FieldBox';
        var L=[];
        L.push('<!-- A field is a composition: label, optional hint, the bordered box,');
        L.push('     and an error message. Styles.xaml ships the pieces. -->');
        L.push('<VerticalStackLayout Spacing="4">');
        L.push('  <Label StyleClass="FieldLabel" Text="'+c.field+(state.required?' *':'')+'" />');
        if(state.hint) L.push('  <Label StyleClass="Caption" Text="'+c.hint+'" />');
        L.push('  <Border Style="{StaticResource '+box+'}">');
        L.push(isArea
          ? '    <Editor Placeholder="'+c.ph+'"'+(dis?' IsEnabled="False"':'')+' />'
          : '    <Entry Placeholder="'+c.ph+'"'+(isPw?' IsPassword="True"':'')+(dis?' IsEnabled="False"':'')+' />');
        L.push('  </Border>');
        if(err) L.push('  <Label StyleClass="Error" Text="'+c.err+'" />');
        L.push('</VerticalStackLayout>');
        return L.join('\\n');
      })()
    };
  }

  var FW=['HTML','React','Blazor','MAUI'];
  function renderFw(){
    var snips=snippets();
    window.__snips=window.__snips||{}; window.__snips['inp']=snips;
    var activeTab=container.querySelector('.codepanel__tab.is-active');
    var fw=(activeTab&&activeTab.dataset.fw)||'HTML';
    container.innerHTML='<div class="codepanel" data-panel="inp"><div class="codepanel__bar">'+
      '<div class="codepanel__tabs" role="tablist" aria-label="Framework">'+
      FW.map(function(f){return '<button class="codepanel__tab'+(f===fw?' is-active':'')+'" type="button" role="tab" aria-selected="'+(f===fw)+'" data-fw="'+f+'" data-target="inp">'+f+'</button>';}).join('')+
      '</div><button class="codepanel__copy" type="button" data-copy="inp">Copy code</button></div>'+
      '<pre><code id="inp-code"></code></pre></div>';
    document.getElementById('inp-code').textContent=snips[fw];
    if(window.__wireCode) window.__wireCode(container);
  }
  function apply(){ host.innerHTML=markup(); renderFw(); }

  document.querySelectorAll('[data-itype]').forEach(function(b){b.addEventListener('click',function(){
    b.parentNode.querySelectorAll('.switch__btn').forEach(function(x){x.classList.remove('is-active');});
    b.classList.add('is-active'); state.type=b.dataset.itype; apply();});});
  document.querySelectorAll('[data-istate]').forEach(function(b){b.addEventListener('click',function(){
    b.parentNode.querySelectorAll('.switch__btn').forEach(function(x){x.classList.remove('is-active');});
    b.classList.add('is-active'); state.state=b.dataset.istate; apply();});});
  document.querySelectorAll('[data-iopt]').forEach(function(b){b.addEventListener('click',function(){
    var k=b.dataset.iopt; state[k]=!state[k]; b.setAttribute('aria-pressed',String(state[k])); apply();});});
  apply();
})();
</script>`;


// ─── Components: Tags ────────────────────────────────────────────────────────
const TAG_CLOSE = iconMarkup('nav/close');

/** One tag. Count tags take a number rather than a word. */
function tag(variant, type, size, label) {
  const cls = ['sr-tag', `sr-tag--${variant}`, `sr-tag--${type}`];
  if (variant !== 'count') cls.push(`sr-tag--${size}`);
  if (variant === 'count' && String(label).length > 2) cls.push('sr-tag--wide');
  const close = variant === 'filter'
    ? `<button type="button" class="sr-tag__close" aria-label="Remove ${label}">`
      + `<span class="sr-icon sr-icon--xs sr-icon--inherit">${TAG_CLOSE}</span></button>`
    : '';
  return `<span class="${cls.join(' ')}"><span>${label}</span>${close}</span>`;
}

function tagsBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'tags', 'guidelines.md'), 'utf8')));

  const statusTypes = ['blue', 'green', 'yellow', 'red', 'grey', 'outline'];
  const filterTypes = ['blue', 'green', 'yellow', 'red', 'black'];
  const countTypes = ['dark-blue', 'blue', 'green', 'yellow', 'red', 'grey', 'outline'];
  const row = (html) => `<div class="tag-row">${html}</div>`;

  const statusDemo =
    row(statusTypes.map((t) => tag('status', t, 'default', 'Status')).join('')) +
    row(statusTypes.map((t) => tag('status', t, 'small', 'Status')).join(''));

  const filterDemo =
    row(filterTypes.map((t) => tag('filter', t, 'default', 'Status')).join('')) +
    row(filterTypes.map((t) => tag('filter', t, 'small', 'Status')).join(''));

  const countDemo =
    row(countTypes.map((t) => tag('count', t, 'default', '0')).join('')) +
    row(['8', '42', '128'].map((n) => tag('count', 'blue', 'default', n)).join(''));

  const inUse = `<div class="tag-inuse">
  <p class="sr-type-body-s">Awaiting validation ${tag('status', 'yellow', 'default', 'Pending')}</p>
  <p class="sr-type-body-s">Ward: Aneurin Bevan ${tag('filter', 'blue', 'default', 'Ward')}</p>
  <p class="sr-type-body-s">Unread results ${tag('count', 'red', 'default', '3')}</p>
</div>`;

  const statusSnips = {
    HTML: '<span class="sr-tag sr-tag--status sr-tag--blue sr-tag--default">\n  <span>Pending</span>\n</span>',
    React: '<Tag variant="status" type="blue" size="default">Pending</Tag>',
    Blazor: '<!-- Not yet built for Blazor. Use the sr-tag markup with single-record.css. -->',
    MAUI: '<Border Style="{StaticResource TagInfo}">\n    <Label Text="Pending" StyleClass="TagTextInfo" />\n</Border>',
  };

  const filterSnips = {
    HTML: '<span class="sr-tag sr-tag--filter sr-tag--blue sr-tag--default">\n  <span>Ward</span>\n  <button type="button" class="sr-tag__close" aria-label="Remove Ward: Aneurin Bevan">\n    <span class="sr-icon sr-icon--xs sr-icon--inherit">…</span>\n  </button>\n</span>',
    React: '<Tag\n  variant="filter"\n  type="blue"\n  closeLabel="Remove Ward: Aneurin Bevan"\n  onClose={() => clearFilter("ward")}\n>\n  Ward\n</Tag>',
    Blazor: '<!-- Not yet built for Blazor. -->',
    MAUI: '<!-- No filter tag in the MAUI layer yet. A tag Border plus a tapped\n     close Path is the shape to build. -->\n<Border Style="{StaticResource TagInfo}">\n    <HorizontalStackLayout Spacing="8">\n        <Label Text="Ward" StyleClass="TagTextInfo" />\n        <Path Data="{sr:Icon NavClose}"\n              Aspect="Uniform" HeightRequest="12" WidthRequest="12"\n              StrokeThickness="2" Stroke="{StaticResource SrColorStatusInfo}"\n              SemanticProperties.Description="Remove Ward" />\n    </HorizontalStackLayout>\n</Border>',
  };

  const countSnips = {
    HTML: '<!-- A circle up to two digits; add sr-tag--wide past that. -->\n<span class="sr-tag sr-tag--count sr-tag--red">\n  <span>3</span>\n</span>',
    React: '// The wide class is applied for you once the number passes two digits.\n<Tag variant="count" type="red">3</Tag>',
    Blazor: '<!-- Not yet built for Blazor. -->',
    MAUI: '<!-- No count tag in the MAUI layer yet. Equal Width/HeightRequest with a\n     full corner radius is the shape. -->\n<Border Style="{StaticResource TagCritical}"\n        WidthRequest="24" HeightRequest="24" Padding="0">\n    <Label Text="3" StyleClass="TagTextCritical"\n           HorizontalOptions="Center" VerticalOptions="Center" />\n</Border>',
  };

  return `
<p class="breadcrumbs">Components</p>
<h1>Tags</h1>
<p class="lede">A small pill that labels something &mdash; its status, its category, or how many of
it there are.</p>

<h2>Type: Status</h2>
<p class="muted">A filled pill, and the one to reach for. Default 24px on the top row, Small 16px
below.</p>
${showcase(statusDemo, 'tag-status', statusSnips)}

<h2>Type: Filter</h2>
<p class="muted">An outlined pill with a close button, for a filter the user can remove. The close
button is the only interactive part, and its accessible name says what it removes.</p>
${showcase(filterDemo, 'tag-filter', filterSnips)}

<h2>Type: Count</h2>
<p class="muted">A 24px disc holding a number. Dark blue is count-only and is for the single primary
total on a screen. The second row shows one, two and three digits &mdash; past two the circle
becomes a pill rather than clipping the number.</p>
${showcase(countDemo, 'tag-count', countSnips)}

<h2>In context</h2>
<p class="muted">A tag sits inline with the text it annotates, at the size of the body around it.</p>
<div class="showcase"><div class="showcase__preview">${inUse}</div></div>

${renderMarkdown(md)}
${accessibilityTable([
  { req: 'The filter close button is named for what it removes',
    sc: '4.1.2 Name, Role, Value (A)',
    how: 'closeLabel renders as aria-label — "Remove Ward: Aneurin Bevan", not a bare "Remove"',
    test: 'Screen reader: each close button announces its own filter' },
  { req: 'Text meets 4.5:1 against its own fill',
    sc: '1.4.3 Contrast (Minimum) (AA)',
    how: 'Every type and variant pairing checked against the built tokens; the lowest is 5.19:1',
    test: 'Contrast checker against the built token values' },
  { req: 'Colour is never the only carrier of meaning',
    sc: '1.4.1 Use of Colour (A)',
    how: 'Status and filter tags carry text; a count carries a number',
    test: 'View the page in greyscale — every tag still reads' },
  { req: 'Tags scale with text',
    sc: '1.4.4 Resize Text (AA)',
    how: 'Inline elements sized from the type scale; the count disc grows with its content',
    test: 'Zoom to 200% and confirm nothing clips' },
])}`;
}

// ─── Components: Navigation ──────────────────────────────────────────────────
/**
 * Sidebar navigation (Figma 1307:16983). The component is `height: 100vh` and
 * `position: sticky` by design — Figma draws it full-frame in every variant.
 * Neither survives a documentation page, so each preview is wrapped in
 * `.nav-frame`, which lets the nav take its height from its own menu. That
 * override is the only thing the site does to this component, and the page
 * says so in a callout.
 */
function navigationBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'components', 'navigation', 'guidelines.md'), 'utf8')));
  const SECTIONS_NAV = [
    { label: 'Home', items: [{ icon: 'nav/dashboard', label: 'Dashboard', current: true }] },
    { label: 'Patients', items: [
      { icon: 'nav/search', label: 'Patient search' },
      { icon: 'nav/sort', label: 'Referrals', badge: '20', children: true },
      { icon: 'schedule/appointment', label: 'Appointments', badge: '20', children: true },
      { icon: 'schedule/waiting-list', label: 'Watchlists' },
    ] },
    { label: 'Clinical', items: [
      { icon: 'people/specialist', label: 'Specialists' },
      { icon: 'clinical/test', label: 'Tests' },
    ] },
    { label: 'Nursing', items: [
      { icon: 'people/patient', label: 'Adults' },
      { icon: 'people/contact', label: 'Paediatrics' },
    ] },
  ];
  const FOOTER_NAV = [
    { icon: 'nav/settings', label: 'Settings' },
    { icon: 'nav/log-out', label: 'Log out' },
  ];
  const navItem = (it) => `<button type="button" class="sr-nav__item" aria-label="${it.badge ? `${it.label}, ${it.badge} items` : it.label}"${
    it.current ? ' aria-current="page"' : ''}${it.children ? ' aria-expanded="false"' : ''}>
  <span class="sr-nav__item-main">
    <span class="sr-nav__item-icon">${iconMarkup(it.icon)}</span>
    <span class="sr-nav__item-label">${it.label}</span>
    ${it.badge ? `<span class="sr-badge" aria-hidden="true">${it.badge}</span>` : ''}
  </span>
  ${it.children ? `<span class="sr-nav__item-chevron">${iconMarkup('nav/chevron-down')}</span>` : ''}
</button>`;
  const nav = (mod) => `<nav class="sr-nav${mod}" aria-label="Primary">
  <div class="sr-nav__header">
    <span class="sr-nav__logo"><img src="${logoFullSrc}" alt="DHCW Single Record" height="40"></span>
    <button type="button" class="sr-nav__collapse" aria-label="Collapse navigation">
      <span class="sr-nav__item-icon">${iconMarkup('nav/chevron-left')}</span>
    </button>
  </div>
  <div class="sr-nav__body">
${SECTIONS_NAV.map((s) => `    <div class="sr-nav__section">
      <span class="sr-nav__section-label">${s.label}</span>
      <div class="sr-nav__list">${s.items.map(navItem).join('')}</div>
    </div>`).join('\n')}
  </div>
  <div class="sr-nav__footer">${FOOTER_NAV.map(navItem).join('')}</div>
</nav>`;
  const frame = (mod) => `<div class="nav-frame">${nav(mod)}</div>`;
  const snippets = {
    HTML: '<nav class="sr-nav" aria-label="Primary">\n  <div class="sr-nav__header">…</div>\n  <div class="sr-nav__body">\n    <div class="sr-nav__section">\n      <span class="sr-nav__section-label">Patients</span>\n      <div class="sr-nav__list">\n        <button class="sr-nav__item" aria-label="Patient search">…</button>\n      </div>\n    </div>\n  </div>\n  <div class="sr-nav__footer">…</div>\n</nav>\n\n<!-- Collapsed states -->\n<nav class="sr-nav sr-nav--rail">…</nav>       <!-- 108px, labels kept -->\n<nav class="sr-nav sr-nav--collapsed">…</nav>  <!-- 48px, icon only -->',
    React: '<Navigation\n  type="sectioned"          // "sectioned" | "linear"\n  collapsed={navState}      // false (220px) | "rail" (108px) | "icon" (48px)\n  sections={sections}\n  footerItems={footerItems}\n  current="Dashboard"\n  onCollapseToggle={cycleNavState}\n/>',
    Blazor: '@* Stylesheet only — no SrNavigation component ships. A parent with children\n   is a button with aria-expanded; a leaf is a link. *@\n<nav class="sr-nav" aria-label="Primary">\n  <div class="sr-nav__header">…</div>\n  <div class="sr-nav__body">\n    @foreach (var section in Sections)\n    {\n      <div class="sr-nav__section">\n        <span class="sr-nav__section-label">@section.Label</span>\n        <div class="sr-nav__list">\n          @foreach (var item in section.Items)\n          {\n            <a class="sr-nav__item" href="@item.Href"\n               aria-current="@(item.Label == Current ? "page" : null)">@item.Label</a>\n          }\n        </div>\n      </div>\n    }\n  </div>\n  <div class="sr-nav__footer">…</div>\n</nav>',
    MAUI: '<!-- No MAUI equivalent. A 248px persistent rail is a browser-width\n     pattern; MAUI is mobile only (phone, tablet). Mobile primary\n     navigation is BottomNav — see the Footer page, Type: Mobile. -->',
  };
  return `
<p class="breadcrumbs">Components</p>
<h1>Navigation</h1>
<p class="lede">The persistent list down the left of an application: where staff are, and everywhere
else they can go. Two types — Sectioned and Linear — and three widths.</p>
<div class="callout"><p>The component is full height and sticky, because Figma draws it that way in
every variant. The previews below take their height from the menu instead, so every destination is
visible without scrolling a sidebar inside a page; that framing is the only thing this site changes
about it.</p></div>

<h2>Type: Sectioned — expanded</h2>
<p class="muted">248px. Icon and label, with named groups a user would recognise (Patients, Clinical,
Nursing). Use Sectioned only when those labels do real work — do not invent groups to justify it.
A parent with children is a button with <code>aria-expanded</code>; a leaf is a link. Badges count
things to act on, and nothing else.</p>
${showcase(frame(''), 'navigation', snippets)}

<h2>Collapsed — rail</h2>
<p class="muted">108px. <strong>Not a truncated expanded row</strong>: the icon moves above the
label, both centre, and the label drops to caption (12px) so "Patient search" fits without
truncating. Section labels, badges and chevrons are dropped — the rail is for recognition, not
detail.</p>
<div class="showcase"><div class="showcase__preview">${frame(' sr-nav--rail')}</div></div>

<h2>Collapsed — icon only</h2>
<p class="muted">48px. No persistent label; the label is revealed on hover <em>and</em> on
focus-visible. Both, not just hover — a keyboard user can reach an item but can never trigger hover,
so hover alone fails SC 1.4.13. Products need not adopt every width: Case Note Tracking ships
expanded and rail only.</p>
<div class="showcase"><div class="showcase__preview">${frame(' sr-nav--collapsed')}</div></div>
<hr>
${renderMarkdown(md)}
${accessibilityTable([
    { req: 'Navigation landmark with a name', sc: '1.3.1', how: 'A real nav element labelled "Primary", once per page — the sidebar, not the header, is the primary navigation when both are present.', test: 'Landmark review' },
    { req: 'Current destination is marked', sc: '4.1.2', how: 'aria-current="page" on the active item, not a bespoke active class, so it is announced and not only coloured.', test: 'Screen reader announce' },
    { req: 'Collapsed items keep their name', sc: '4.1.2', how: 'Every item carries aria-label whatever the width, so the icon-only rail is never a set of unlabelled buttons.', test: 'Screen reader, collapse first' },
    { req: 'Hidden labels reveal on focus, not only hover', sc: '1.4.13 / 2.1.1', how: 'The icon-only label appears on :hover AND :focus-visible. Hover alone is unreachable from the keyboard.', test: 'Keyboard tab through collapsed nav' },
    { req: 'Expandable parents announce their state', sc: '4.1.2', how: 'Parents are buttons with aria-expanded; the submenu is hidden, not merely off-screen.', test: 'Screen reader, expand and collapse' },
    { req: 'Collapse control says what it will do', sc: '2.4.6', how: '"Expand navigation" / "Collapse navigation" — the outcome, not the glyph.', test: 'Screen reader announce' },
    { req: 'Focus visible', sc: '2.4.7', how: 'SR cyan ring, inset so the rail edge cannot clip it.', test: 'Keyboard tab at every width' },
  ])}`;
}

// ─── Styles: token translator ─────────────────────────────────────────────────
const TRANSLATOR_SCRIPT = (colourData, spaceData) => `<script>
(function(){
  var COLOURS = ${JSON.stringify(colourData)};
  var SPACES = ${JSON.stringify(spaceData)};
  function hexToRgb(h){ h=h.replace('#',''); if(h.length===3){h=h[0]+h[0]+h[1]+h[1]+h[2]+h[2];} return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)]; }
  function rgbToLab(rgb){
    var r=rgb.map(function(c){ c/=255; return c>0.04045?Math.pow((c+0.055)/1.055,2.4):c/12.92; });
    var x=(r[0]*0.4124+r[1]*0.3576+r[2]*0.1805)/0.95047,
        y=(r[0]*0.2126+r[1]*0.7152+r[2]*0.0722),
        z=(r[0]*0.0193+r[1]*0.1192+r[2]*0.9505)/1.08883;
    function f(t){ return t>0.008856?Math.cbrt(t):(7.787*t+16/116); }
    x=f(x);y=f(y);z=f(z);
    return [116*y-16, 500*(x-y), 200*(y-z)];
  }
  function dE(a,b){ var la=rgbToLab(a),lb=rgbToLab(b); return Math.sqrt(Math.pow(la[0]-lb[0],2)+Math.pow(la[1]-lb[1],2)+Math.pow(la[2]-lb[2],2)); }
  var LABS = COLOURS.map(function(c){ return { n:c.n, hex:c.hex, rgb:hexToRgb(c.hex) }; });
  function matchColour(hex){
    var rgb=hexToRgb(hex), best=null, bd=1e9;
    LABS.forEach(function(c){ var d=dE(rgb,c.rgb); if(d<bd){bd=d;best=c;} });
    return { token:best, dE:bd };
  }
  function matchSpace(px){
    var best=null,bd=1e9; SPACES.forEach(function(s){ var d=Math.abs(s.px-px); if(d<bd){bd=d;best=s;} });
    return { token:best, diff:bd };
  }
  function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;'); }
  function run(){
    var src=document.getElementById('src').value;
    var hexes=(src.match(/#[0-9a-fA-F]{3,6}\\b/g)||[]);
    var pxs=(src.match(/\\b\\d+(?:\\.\\d+)?px\\b/g)||[]).map(function(p){return parseFloat(p);});
    var exact=[], close=[], none=[];
    hexes.forEach(function(h){
      var m=matchColour(h);
      var row={ kind:'colour', input:h, token:m.token.n, tokenHex:m.token.hex, note:'ΔE '+m.dE.toFixed(1) };
      if(m.dE<1) exact.push(row); else if(m.dE<10) close.push(row); else none.push(row);
    });
    pxs.forEach(function(p){
      var m=matchSpace(p);
      var row={ kind:'space', input:p+'px', token:m.token.n, tokenHex:null, note:(m.diff===0?'exact':'nearest, off-grid by '+m.diff+'px') };
      if(m.diff===0) exact.push(row); else if(m.diff<=2) close.push(row); else none.push(row);
    });
    render(exact, close, none, hexes.length+pxs.length);
  }
  function bucket(title, rows, cls){
    if(!rows.length) return '';
    return '<h3><span class="bucket bucket--'+cls+'">'+title+' ('+rows.length+')</span></h3><div class="table-wrap"><table><thead><tr><th>Input</th><th>Nearest token</th><th>Note</th></tr></thead><tbody>'+
      rows.map(function(r){
        var sw = r.tokenHex ? '<span class="dot" style="background:'+r.tokenHex+'"></span>' : '';
        return '<tr><td><code>'+esc(r.input)+'</code></td><td>'+sw+'<code>'+esc(r.token)+'</code></td><td>'+esc(r.note)+'</td></tr>';
      }).join('')+'</tbody></table></div>';
  }
  function render(exact, close, none, total){
    var el=document.getElementById('report');
    if(!total){ el.innerHTML='<p>No hex colours or px values found.</p>'; return; }
    el.innerHTML = bucket('Exact', exact, 'exact') + bucket('Close, review', close, 'close') +
      bucket('No match', none, 'none') +
      '<p class="muted">Anything with no match should go through a component or token request. The translator never changes your code.</p>';
  }
  document.getElementById('run').addEventListener('click', run);
  document.getElementById('sample').addEventListener('click', function(){
    document.getElementById('src').value = 'color: #325083;\\nbackground: #f4f5f8;\\nborder: 1px solid #d9dde0;\\npadding: 15px 16px;\\ncolor: #ff4400;';
    run();
  });
})();
</script>`;

// ─── Styles: Icons ────────────────────────────────────────────────────────────
// Every icon on this page is rendered from the built icon set, so the gallery can
// never fall out of step with what products actually consume.
const ICON_DOMAINS = {
  nav: 'Navigation and UI chrome',
  action: 'Actions and editing',
  status: 'Status and feedback',
  people: 'Patients and people',
  clinical: 'Clinical records and data',
  schedule: 'Scheduling and appointments',
  location: 'Location and organisation',
  comms: 'Communication and messaging',
  file: 'Documents and files',
  data: 'Data and analytics',
  device: 'Device and hardware',
};

function iconsBody() {
  const byDomain = new Map(Object.keys(ICON_DOMAINS).map((d) => [d, []]));
  for (const name of iconNames) {
    const domain = name.split('/')[0];
    if (!byDomain.has(domain)) byDomain.set(domain, []);
    byDomain.get(domain).push(name);
  }

  const tile = (name) =>
    `<button class="icon-tile" type="button" data-name="${name}" title="Copy ${name}">
       <span class="sr-icon sr-icon--lg sr-icon--default">${iconMarkup(name)}</span>
       <span class="icon-tile__name">${name}</span>
     </button>`;

  const gallery = [...byDomain.entries()].map(([domain, names]) =>
    `<section class="icon-group" data-domain="${domain}">
       <h3>${ICON_DOMAINS[domain] || domain} <span class="icon-group__count">${names.length}</span></h3>
       <div class="icon-grid">${names.sort().map(tile).join('')}</div>
     </section>`).join('');

  const sizeSpecimen = ['xs', 'sm', 'md', 'lg'].map((s) =>
    `<figure class="icon-spec">
       <span class="sr-icon sr-icon--${s} sr-icon--default">${iconMarkup('clinical/vitals')}</span>
       <figcaption><code>sr-icon--${s}</code></figcaption>
     </figure>`).join('');

  const colourRoles = [
    ['default', 'Default icon colour, matched to body text'],
    ['subtle', 'Supporting icons that must not compete with the label'],
    ['interactive', 'Icons inside links and interactive controls'],
    ['critical', 'Errors, invalid fields, critical alerts'],
    ['warning', 'Attention required, unverified data'],
    ['success', 'Confirmed and completed states'],
    ['info', 'Informational and in-progress states'],
  ];
  const colourSpecimen = colourRoles.map(([role]) =>
    `<figure class="icon-spec">
       <span class="sr-icon sr-icon--lg sr-icon--${role}">${iconMarkup('status/info')}</span>
       <figcaption><code>sr-icon--${role}</code></figcaption>
     </figure>`).join('');
  const colourTable = `<div class="table-wrap"><table>
    <thead><tr><th>Class</th><th>Colour token</th><th>Use for</th></tr></thead>
    <tbody>${colourRoles.map(([role, use]) => {
      const token = { default: 'sr.color.text.primary', subtle: 'sr.color.text.secondary',
        interactive: 'sr.color.interactive.primary', critical: 'sr.color.status.error',
        warning: 'sr.color.status.warning', success: 'sr.color.status.success',
        info: 'sr.color.status.info' }[role];
      return `<tr><td><code>sr-icon--${role}</code></td><td><code>${token}</code></td><td>${use}</td></tr>`;
    }).join('')}
    <tr><td><code>sr-icon--inverse</code></td><td><code>sr.color.text.inverse</code></td><td>Icons on a dark or saturated fill</td></tr>
    <tr><td><code>sr-icon--inherit</code></td><td>Inherited</td><td>Icons inside a coloured component, such as a button, that must track the component colour</td></tr>
    </tbody></table></div>`;

  const basicSnippets = {
    HTML: `<!-- Decorative: the visible text carries the meaning. -->
<span class="sr-icon sr-icon--md sr-icon--default">
  <svg aria-hidden="true" focusable="false"><!-- clinical/vitals --></svg>
</span>
<span>Observations</span>`,
    React: `import { Icon } from '@dhcw/sr-react';

<Icon name="clinical/vitals" size="md" color="default" />
<span>Observations</span>`,
    Blazor: `@* Stylesheet only — no SrIcon component ships. Reference the sprite that
   comes with the NuGet package; the sr-icon wrapper carries size and colour. *@
<span class="sr-icon sr-icon--md sr-icon--default">
  <svg aria-hidden="true" focusable="false">
    <use href="_content/DHCW.SingleRecord.Blazor/css/sprite.svg#icon-clinical-vitals"></use>
  </svg>
</span>
<span>Observations</span>`,
    MAUI: `<!-- Icons ship as geometry in Icons.xaml, so the stroke is a token and
     follows the theme. Leave Fill unset: these are outlines, and filling them
     closes shapes meant to read as strokes. -->
<Path Data="{sr:Icon ClinicalVitals}"
      Aspect="Uniform" HeightRequest="24" WidthRequest="24"
      StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
      Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}" />`,
  };

  const a11ySnippets = {
    HTML: `<!-- Decorative. Paired with visible text, so the icon is hidden from
     assistive technology and the text is announced on its own. -->
<button class="sr-button sr-button--secondary" type="button">
  <span class="sr-icon sr-icon--sm sr-icon--inherit"><svg aria-hidden="true" focusable="false"></svg></span>
  Print summary
</button>

<!-- Meaningful. No visible text, so the control carries the name. -->
<button class="sr-button sr-button--secondary" type="button" aria-label="Print summary">
  <span class="sr-icon sr-icon--sm sr-icon--inherit"><svg aria-hidden="true" focusable="false"></svg></span>
</button>`,
    React: `{/* Decorative: the button text is the accessible name. */}
<Button variant="secondary">
  <Icon name="action/print" size="sm" color="inherit" />
  Print summary
</Button>

{/* Meaningful: name the control, not the icon. */}
<Button variant="secondary" aria-label="Print summary">
  <Icon name="action/print" size="sm" color="inherit" />
</Button>`,
    Blazor: `@* Stylesheet only — no SrButton or SrIcon component ships.
   Decorative: the button text is the accessible name. *@
<button type="button" class="sr-button sr-button--secondary">
  <span class="sr-icon sr-icon--sm sr-icon--inherit">
    <svg aria-hidden="true" focusable="false">
      <use href="_content/DHCW.SingleRecord.Blazor/css/sprite.svg#icon-action-print"></use>
    </svg>
  </span>
  Print summary
</button>

@* Meaningful: name the control, not the icon. *@
<button type="button" class="sr-button sr-button--secondary" aria-label="Print summary">
  <span class="sr-icon sr-icon--sm sr-icon--inherit">
    <svg aria-hidden="true" focusable="false">
      <use href="_content/DHCW.SingleRecord.Blazor/css/sprite.svg#icon-action-print"></use>
    </svg>
  </span>
</button>`,
    MAUI: `<!-- Decorative: the visible label carries the meaning, so the icon is kept
     out of the accessibility tree. -->
<HorizontalStackLayout Spacing="8">
    <Path Data="{sr:Icon ActionPrint}"
          Aspect="Uniform" HeightRequest="16" WidthRequest="16" VerticalOptions="Center"
          StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
          Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
          AutomationProperties.IsInAccessibleTree="False" />
    <Label Text="Print record" StyleClass="FieldLabel" VerticalOptions="Center" />
</HorizontalStackLayout>

<!-- Icon-only: it must carry its own accessible name. -->
<Path Data="{sr:Icon ActionDelete}"
      Aspect="Uniform" HeightRequest="24" WidthRequest="24"
      StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
      Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary}, Dark={StaticResource SrColorTextPrimaryDark}}"
      SemanticProperties.Description="Delete note" />`,
  };

  const statusSnippets = {
    HTML: `<!-- Correct: colour and icon reinforce a label that already says it. -->
<p>
  <span class="sr-icon sr-icon--sm sr-icon--critical"><svg aria-hidden="true" focusable="false"></svg></span>
  Allergy: penicillin
</p>

<!-- Wrong: a bare red icon leaves the meaning to colour and shape alone. -->
<span class="sr-icon sr-icon--sm sr-icon--critical"><svg aria-hidden="true"></svg></span>`,
    React: `{/* The type scale is a class, not a component — there is no <Text>. */}
<p className="sr-type-body-s">
  <Icon name="status/warning" size="sm" color="critical" />
  Allergy: penicillin
</p>`,
    Blazor: `@* Stylesheet only — no SrText or SrIcon component ships. *@
<p class="sr-type-body-s">
  <span class="sr-icon sr-icon--sm sr-icon--critical">
    <svg aria-hidden="true" focusable="false">
      <use href="_content/DHCW.SingleRecord.Blazor/css/sprite.svg#icon-status-warning"></use>
    </svg>
  </span>
  Allergy: penicillin
</p>`,
    MAUI: `<!-- A status icon takes the status token and is always paired with text.
     Colour is never the only signal (WCAG 1.4.1). -->
<HorizontalStackLayout Spacing="8">
    <Path Data="{sr:Icon StatusWarning}"
          Aspect="Uniform" HeightRequest="16" WidthRequest="16" VerticalOptions="Center"
          StrokeThickness="2" StrokeLineCap="Round" StrokeLineJoin="Round"
          Stroke="{StaticResource SrColorStatusWarning}"
          AutomationProperties.IsInAccessibleTree="False" />
    <Label Text="Result outside reference range" StyleClass="BodyS"
           VerticalOptions="Center" />
</HorizontalStackLayout>`,
  };

  const buttonRow = `
<button class="sr-button sr-button--secondary" type="button">
  <span class="sr-icon sr-icon--sm sr-icon--inherit">${iconMarkup('action/print')}</span>
  Print summary
</button>
<button class="sr-button sr-button--secondary" type="button" aria-label="Print summary">
  <span class="sr-icon sr-icon--sm sr-icon--inherit">${iconMarkup('action/print')}</span>
</button>`;

  const statusRow = ['critical', 'warning', 'success', 'info'].map((role) => {
    const [name, label] = { critical: ['status/warning', 'Allergy: penicillin'],
      warning: ['status/pending', 'Result not yet verified'],
      success: ['status/success', 'Discharge summary sent'],
      info: ['status/info', 'Referral in progress'] }[role];
    return `<p class="icon-status-row">
      <span class="sr-icon sr-icon--sm sr-icon--${role}">${iconMarkup(name)}</span>
      <span>${label}</span>
    </p>`;
  }).join('');

  return `
<p class="breadcrumbs">Styles</p>
<h1>Icons</h1>
<p class="lede">The Single Record icon set, and the size and colour rules that keep it legible in
dense clinical screens.</p>

<h2>The set</h2>
<p>Single Record uses <a href="https://lucide.dev" target="_blank" rel="noopener">Lucide</a>, an
open-source icon set published under the ISC licence. Every icon is drawn on a 24 by 24 grid with a
1px stroke, round caps and round joins, so icons sit together evenly whatever the mix on screen.</p>
<p>${iconNames.length} icons are published, grouped into ${byDomain.size} domains that follow how
clinical and administrative staff talk about their work: navigation, actions, status, people,
clinical records, scheduling, location, communication, files, data and device.</p>
<p><strong>One glyph carries one meaning.</strong> A drawing is never reused for two different
concepts, because the person reading the screen sees the picture, not the name behind it. The build
fails if two Single Record names ever resolve to the same Lucide drawing.</p>
<p>Icons are referenced by their Single Record name, such as <code>clinical/medication</code>, not by
the underlying Lucide file name. The Single Record name is stable: if an upstream drawing is renamed
or replaced, the name your product uses does not change.</p>

<h2>Using an icon</h2>
<p>An icon is a <code>sr-icon</code> wrapper around an inline SVG. The wrapper carries the size and
the colour role; the SVG itself is drawn with <code>currentColor</code> and inherits from it.</p>
${showcase(`<div class="icon-specs">${sizeSpecimen}</div>`, 'icon-basic', basicSnippets)}

<h2>Sizes</h2>
<p>Four sizes are published. <strong>Stroke stays at 1px in all of them</strong> — it is not
thinned at small sizes or thickened at large ones. One stroke weight across the set is what makes a
row of mixed icons look like one family.</p>
<div class="table-wrap"><table>
<thead><tr><th>Class</th><th>Size</th><th>Use for</th></tr></thead>
<tbody>
<tr><td><code>sr-icon--xs</code></td><td>16px</td><td>Inline within dense content, such as a table cell</td></tr>
<tr><td><code>sr-icon--sm</code></td><td>20px</td><td>Standard inline icons, including icons inside buttons</td></tr>
<tr><td><code>sr-icon--md</code></td><td>24px</td><td>Default size</td></tr>
<tr><td><code>sr-icon--lg</code></td><td>32px</td><td>Prominent icons, empty states, feature panels</td></tr>
</tbody></table></div>
<p>An icon that is itself a control needs a target of at least 44 by 44px. Keep the icon at its
published size and add padding to the button around it, rather than scaling the drawing up.</p>

<h2>Colour</h2>
<p>Icons take their colour from a role, not from a value. Roles map onto the same semantic colour
tokens the rest of the interface uses, so an icon shifts with the theme without being re-specified.</p>
<div class="icon-specs">${colourSpecimen}</div>
${colourTable}
<p>Inside a component that already sets a colour, such as a button, use
<code>sr-icon--inherit</code> so the icon tracks the component rather than fighting it.</p>
<div class="callout"><p><strong>The warning role is an exception.</strong> Every colour role above
clears 3:1 against a light surface except <code>sr-icon--warning</code>, which is a fill colour
rather than a stroke colour and reaches only 1.6:1 on white. Never let a warning icon carry the
message on its own: give it a text label, and where the icon has to read on its own use
<code>sr-icon--critical</code> or the warning surface behind a labelled banner. A darker warning
value is under review.</p></div>

<h2>On each platform</h2>
<p>Sizes, stroke and the colour roles are published as design tokens from a single source, so the
same size is the same number wherever you build. Reach for the token rather than typing 24px.</p>
<div class="table-wrap"><table>
<thead><tr><th>Platform</th><th>Icon</th><th>Size and colour</th></tr></thead>
<tbody>
<tr><td>Web / Blazor</td><td><code>&lt;svg&gt;&lt;use href="sprite.svg#icon-nav-search"&gt;</code>, or the <code>sr-icon</code> wrapper</td><td><code>var(--sr-icon-size-md)</code>, <code>var(--sr-icon-color-subtle)</code></td></tr>
<tr><td>React</td><td><code>&lt;Icon name="nav/search" /&gt;</code></td><td><code>size="md"</code>, <code>color="subtle"</code></td></tr>
<tr><td>.NET MAUI</td><td><code>&lt;Path Data="{sr:Icon NavSearch}" /&gt;</code></td><td><code>{StaticResource SrIconSizeMd}</code>, <code>{StaticResource SrIconStroke}</code>, <code>{StaticResource SrIconColorSubtle}</code></td></tr>
<tr><td>Delphi</td><td>Rasterised PNG exported from the SVG</td><td>Export at 16, 20, 24 and 32px</td></tr>
</tbody></table></div>
<p>MAUI receives the icons as XAML path geometry rather than images, so an icon takes its colour
from a token like everything else and stays sharp at any density. <code>SrIconStroke</code> is a
<code>Double</code>, ready to bind to a <code>Path</code>'s <code>StrokeThickness</code>.</p>

<h2>Icons with text</h2>
<p>Most icons in Single Record sit next to a label. In that pairing the text carries the meaning and
the icon is decorative, so it is hidden from screen readers. When an icon stands alone, the control
around it must be named instead.</p>
${showcase(buttonRow, 'icon-a11y', a11ySnippets)}

<h2>Status icons</h2>
<p>Clinical status must never be carried by colour or by icon shape alone. Every status icon needs a
text label next to it. Staff working at speed, on varied screens, in varied light, read the label.</p>
${showcase(statusRow, 'icon-status', statusSnippets)}

<h2>When not to use an icon</h2>
<ul>
<li>In dense data views, where a decorative icon in every row adds noise and no meaning.</li>
<li>As the only signal for a state, an action, or a piece of clinical information.</li>
<li>To replace a word that is short and unambiguous. A labelled control is faster to read than an
icon a member of staff has to learn.</li>
<li>Alongside icons from another set. Mixing sets breaks the shared stroke and grid, and the result
reads as two different products.</li>
</ul>
<p>Do not redraw or edit the SVG paths, and do not rotate an icon to mean something new. If the set
does not cover what you need, request the icon rather than improvising one.</p>

<h2>Browse the set</h2>
<p>Select an icon to copy its name.</p>
<div class="icon-browser">
  <label class="sr-only" for="icon-filter">Filter icons by name</label>
  <input id="icon-filter" class="icon-filter" type="search" autocomplete="off"
         placeholder="Filter, for example medication or chevron">
  <p class="icon-browser__status" id="icon-count" role="status"></p>
</div>
<div id="icon-gallery">${gallery}</div>

${accessibilityTable([
    { req: 'Decorative icons are not announced', sc: '1.1.1', how: 'Icons paired with visible text ship with `aria-hidden="true"` and `focusable="false"`, so the label is announced once.', test: 'Screen reader, NVDA and VoiceOver' },
    { req: 'Standalone icons have an accessible name', sc: '4.1.2', how: 'An icon-only control is named on the button or link with `aria-label`, describing the action rather than the drawing.', test: 'Screen reader, accessibility inspector' },
    { req: 'Meaning is not carried by colour alone', sc: '1.4.1', how: 'Status icons are always paired with a text label. Colour and shape reinforce the label, they do not replace it.', test: 'Greyscale review' },
    { req: 'Icons meet non-text contrast', sc: '1.4.11', how: 'Icon colour roles resolve to semantic tokens checked at 3:1 against the surface behind them. The warning role is the one exception and must always be paired with a text label.', test: 'Automated contrast' },
    { req: 'Icon controls are large enough to hit', sc: '2.5.8', how: 'Icon-only controls use a 44 by 44px target, with the drawing kept at its published size and padding added around it.', test: 'Measure, touch device' },
    { req: 'Icons scale with text', sc: '1.4.4', how: 'Icons are drawn at 1em and sized from the type scale, so they enlarge with the surrounding text at 200% zoom.', test: 'Browser zoom to 200%' },
  ])}`;
}

const ICONS_JS = `<script>
(function(){
  var input = document.getElementById('icon-filter');
  var gallery = document.getElementById('icon-gallery');
  var count = document.getElementById('icon-count');
  if(!input || !gallery) return;
  var tiles = [].slice.call(gallery.querySelectorAll('.icon-tile'));
  var groups = [].slice.call(gallery.querySelectorAll('.icon-group'));

  function filter(){
    var q = input.value.trim().toLowerCase();
    var shown = 0;
    tiles.forEach(function(t){
      var match = !q || t.getAttribute('data-name').indexOf(q) !== -1;
      t.hidden = !match;
      if(match) shown++;
    });
    groups.forEach(function(g){
      g.hidden = !g.querySelector('.icon-tile:not([hidden])');
    });
    count.textContent = q ? shown + ' of ' + tiles.length + ' icons' : '';
  }
  input.addEventListener('input', filter);

  gallery.addEventListener('click', function(e){
    var tile = e.target.closest ? e.target.closest('.icon-tile') : null;
    if(!tile) return;
    var name = tile.getAttribute('data-name');
    var done = function(){
      tile.classList.add('is-copied');
      setTimeout(function(){ tile.classList.remove('is-copied'); }, 1200);
    };
    if(navigator.clipboard && navigator.clipboard.writeText){
      navigator.clipboard.writeText(name).then(done, function(){});
    }
  });
})();
</script>`;

// ─── "Planned" page: honest status plus upstream links ────────────────────────
function plannedBody({ title, crumb, intro, links = [], prefix = '' }) {
  links = links.map((l) => (/^https?:/.test(l.href) ? l : { ...l, href: prefix + l.href }));
  return `
<p class="breadcrumbs">${crumb}</p>
<h1>${title}</h1>
<p class="lede">${intro}</p>
<div class="callout"><p><strong>Status: planned.</strong> This page is part of the design system
structure but its content is not yet written. It is listed so the structure is visible and
reviewable, rather than shipping an empty page or invented guidance.</p></div>
${links.length ? `<h2>In the meantime</h2><ul>${links.map((l) => `<li><a href="${l.href}"${/^https?:/.test(l.href) ? ' target="_blank" rel="noopener"' : ''}>${l.label}</a>: ${l.note}</li>`).join('')}</ul>` : ''}`;
}

// ─── read guideline sources ───────────────────────────────────────────────────
const spacingMd = publicise(readFileSync(resolve(ROOT, 'foundations', 'tokens', 'spacing.guidelines.md'), 'utf8'));

// ─── register pages ───────────────────────────────────────────────────────────
addPage({
  file: 'index.html', url: 'index.html', title: 'Single Record Design System', section: 'Get started',
  sectionId: 'get-started', activeHref: 'index.html', prefix: '',
  body: `
<h1>Single Record Design System</h1>
<p class="lede">The design system for the Single Record programme in NHS Wales (DHCW). It supports
clinical and administrative products across web, Blazor/.NET, React and .NET MAUI. Every page here
is a real implementation of the system, rendered from the built design tokens and the actual
reference components, not a mockup.</p>
<div class="cards">
  <a class="card" href="styles/typography.html">${cardIcon('action/edit')}<h3>Styles</h3><p>Typography, colour, spacing, and the token translator.</p></a>
  <a class="card" href="components/button.html">${cardIcon('clinical/record')}<h3>Components</h3><p>Every component, with live previews and framework code.</p></a>
  <a class="card" href="figma.html">${cardIcon('nav/dashboard')}<h3>Figma &amp; catalogue</h3><p>The Figma library and the component catalogue.</p></a>
  <a class="card" href="contributions.html">${cardIcon('action/send')}<h3>Contribute</h3><p>Report an issue or request a component or change.</p></a>
</div>
<h2>Principles</h2>
<ul>
  <li><strong>Accessibility is a hard requirement.</strong> WCAG 2.2 AA is the minimum, AAA where feasible.</li>
  <li><strong>Consistency over novelty.</strong> Align with GDS and NHS England before inventing.</li>
  <li><strong>Tokens are the source of truth.</strong> Figma variables build to the same tokens this site consumes.</li>
</ul>
<h2>How content works here</h2>
<p>For general UX guidance we link out to <a href="https://www.nhs.uk/" target="_blank" rel="noopener">NHS.UK</a> and
<a href="https://www.gov.uk/" target="_blank" rel="noopener">GOV.UK</a> rather than duplicate content that is
maintained upstream. We write original guidance only for Single Record specifics: tokens, clinical
rationale, and how our components behave.</p>`,
});

addPage({
  file: 'how-to-use.html', url: 'how-to-use.html', title: 'How to use', section: 'Get started',
  sectionId: 'get-started', activeHref: 'how-to-use.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>How to use</h1>
<p class="lede">How to pick up the design system, whether you are designing a screen or building one.</p>

<h2>If you are designing</h2>
<ul>
  <li>Start from the Figma library. Its variables are the same tokens this site publishes, so a
  screen built from the library is already using real values.</li>
  <li>Choose styles by role rather than by size. A heading is a heading because of where it sits in
  the page structure, not because of how big you want it.</li>
  <li>Check whether a component already exists before drawing a new one. Most needs are a variant of
  something the system already has.</li>
</ul>

<h2>If you are building</h2>
<ul>
  <li>Consume the published token stylesheet and reference the semantic custom properties, for
  example <code>var(--sr-color-interactive-primary)</code>. Do not copy hex values into your code.</li>
  <li>Use the component classes shown on each page. Every code sample here is copyable and matches
  the live preview above it.</li>
  <li>On legacy .NET Framework screens, the tokens are still available as CSS custom properties even
  where the components are not.</li>
</ul>

<h2>Getting the actual files</h2>
<p>Every code sample on this site assumes the design system's stylesheet is already loaded. See
<a href="get-the-files.html">Get the files</a> for the one CSS file to download and link, the icon
sprite, and what does and does not need JavaScript.</p>

<h2>Check your work against the tokens</h2>
<p>If you are bringing an existing screen into the system, paste its CSS into the
<a href="styles/token-translator.html">token translator</a>. It matches the colours and spacing you
already use against the published tokens and shows you what is an exact match, what is close enough
to review, and what has no equivalent yet.</p>

<h2>Frameworks</h2>
<p>Every code sample is shown for the four supported targets, in the same order: HTML, React, Blazor
and MAUI. HTML is the reference implementation; React and Blazor wrap the same markup and tokens.</p>
<p><strong>MAUI is different, and deliberately so.</strong> It is a native platform with its own
layout engine, so it does not share markup with the web: there is no web view and no shared HTML.
What it does share is the layer that keeps things consistent, the design tokens, delivered as XAML
resource dictionaries generated from the same source as the web stylesheet. Native MAUI styles are
in progress, so a MAUI tab currently either shows real XAML or says plainly that it does not exist
yet.</p>

<h2>Using with Bootstrap</h2>
<p>You can load <code>@dhcw/sr-web</code> on a page that already uses Bootstrap. The two do not
collide by design:</p>
<ul>
  <li><strong>Classes are prefixed.</strong> Every component class starts <code>sr-</code>, so none
  match a Bootstrap class.</li>
  <li><strong>No element resets.</strong> The stylesheet styles classes only. It does not restyle
  <code>body</code>, headings, buttons or form elements on their own, so Bootstrap's Reboot stays in
  charge of everything outside a design system component.</li>
  <li><strong>Custom properties do not overlap.</strong> Bootstrap's start <code>--bs-</code>; ours
  start <code>--sr-</code>, <code>--color-</code>, <code>--space-</code> or <code>--radius-</code>.</li>
</ul>
<p>Two things to know:</p>
<ul>
  <li>Do not mix the two on one element: an <code>sr-button</code> with Bootstrap's
  <code>btn</code> class gets both sets of rules. Use one system per component.</li>
  <li>Reboot still applies to the plain elements inside our components (for example a
  <code>p</code> or <code>label</code>). Where a component sets a property it wins, because a class
  outranks an element selector; where it does not, you see Bootstrap's value. If something inside a
  component looks off next to the examples on this site, that is the first place to look, and please
  <a href="${REPORT_ISSUE_URL}" target="_blank" rel="noopener">report it</a>.</li>
</ul>
<p>This has been checked against the stylesheet, not yet tested in a browser alongside Bootstrap.</p>

<h2>If something is missing or wrong</h2>
<p>Use <a href="${REPORT_ISSUE_URL}" target="_blank" rel="noopener">Report an issue</a> for anything
broken, incorrect or inaccessible. Use
<a href="contributions.html">Contributions</a> if you need a component, variant or token that does
not exist yet.</p>`,
});

/* Get the files: a chooser page plus one page per technology.
 *
 * It used to be one long page with every technology on it and anchors between
 * them. People landed in the wrong section and mixed up the instructions (a
 * React developer following the NuGet steps, a Blazor developer installing
 * Node), and the page assumed you already had a working project. Each page now
 * stands alone and starts from what you need to install. */
const GET_FILES_OTHERS = `<p>Not your technology? <a href="get-the-files.html">Choose another one</a>.</p>`;

addPage({
  file: 'get-the-files.html', url: 'get-the-files.html', title: 'Get the files',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>Get the files</h1>
<p class="lede">Pick the page for what your project is built with. Each page has everything for that
one technology, from installing the tools to showing your first component. You do not need to read
the others.</p>

<h2>Which one is my project?</h2>
<div class="table-wrap"><table>
<thead><tr><th>If your project&hellip;</th><th>Go to</th></tr></thead>
<tbody>
<tr><td>Has web pages ending <code>.html</code>, <code>.cshtml</code> or <code>.aspx</code>, or you only want the styling</td><td><a href="get-the-files-html.html">HTML, Razor or ASP.NET</a></td></tr>
<tr><td>Is a React app, or you are starting a new one</td><td><a href="get-the-files-react.html">React</a></td></tr>
<tr><td>Is a .NET solution with <code>.razor</code> files</td><td><a href="get-the-files-blazor.html">Blazor</a></td></tr>
<tr><td>Is the phone or tablet app, with <code>.xaml</code> files</td><td><a href="get-the-files-maui.html">.NET MAUI</a></td></tr>
</tbody></table></div>
<p><strong>Not sure?</strong> Ask your team lead before you install anything. The tools for each one
are different, and installing the wrong ones is the most common way to lose a morning.</p>

<div class="cards">
  <a class="card" href="get-the-files-html.html"><h3>HTML, Razor or ASP.NET</h3><p>Nothing to install. Download one stylesheet and link it.</p></a>
  <a class="card" href="get-the-files-react.html"><h3>React</h3><p>Install from npm. Starts from an empty computer if you need it to.</p></a>
  <a class="card" href="get-the-files-blazor.html"><h3>Blazor</h3><p>Install the NuGet package. Needs a GitHub token first.</p></a>
  <a class="card" href="get-the-files-maui.html"><h3>.NET MAUI</h3><p>Install the NuGet package. Needs a GitHub token first.</p></a>
</div>

<h2>What each one needs on your computer</h2>
<div class="table-wrap"><table>
<thead><tr><th>Technology</th><th>Editor</th><th>Also install</th><th>The design system comes from</th></tr></thead>
<tbody>
<tr><td>HTML, Razor or ASP.NET</td><td>Whatever you already use</td><td>Nothing</td><td>A file you download from this site</td></tr>
<tr><td>React</td><td><strong>VS Code</strong></td><td>Node.js (npm comes with it)</td><td>npm</td></tr>
<tr><td>Blazor</td><td><strong>Visual Studio</strong></td><td>A GitHub token</td><td>GitHub Packages (NuGet)</td></tr>
<tr><td>.NET MAUI</td><td><strong>Visual Studio</strong></td><td>The .NET MAUI workload and a GitHub token</td><td>GitHub Packages (NuGet)</td></tr>
</tbody></table></div>
<div class="callout"><p><strong>VS Code and Visual Studio are different programs.</strong> The names
are nearly the same, but VS Code is a light editor used for React and web work, and Visual Studio is
the large Microsoft tool used for .NET (Blazor and MAUI). Install the one your technology needs.</p></div>

<h2 id="files">All the files</h2>
<p>Every stylesheet and icon file, to download directly. Most people only need the first one, and
only for <a href="get-the-files-html.html">HTML, Razor or ASP.NET</a>.</p>
<div class="table-wrap"><table>
<thead><tr><th>File</th><th>What it is</th><th>Do you need it?</th></tr></thead>
<tbody>
<tr><td><a href="downloads/single-record.css" download><code>single-record.css</code></a></td>
    <td>Font, tokens, typography utilities and every component, in one file.</td>
    <td><strong>Yes.</strong> Start here.</td></tr>
<tr><td><a href="downloads/foundations.css" download><code>foundations.css</code></a></td>
    <td>Font, tokens and typography utilities &mdash; <em>no</em> component styles.</td>
    <td>If you use the React package. Each component brings its own stylesheet, so this is the other half.</td></tr>
<tr><td><a href="downloads/single-record-dark.css" download><code>single-record-dark.css</code></a></td>
    <td>Dark-mode token overrides. Load it <em>after</em> the file above.</td>
    <td>Only if your product supports dark mode. These values are still provisional.</td></tr>
<tr><td><a href="downloads/icons.js" download><code>icons.js</code></a></td>
    <td>The icon set as an ES module: <code>iconMarkup(name)</code> returns the SVG.</td>
    <td>If you are building markup in JavaScript.</td></tr>
<tr><td><a href="downloads/sprite.svg" download><code>sprite.svg</code></a></td>
    <td>The same icons as one SVG sprite, referenced with <code>&lt;use&gt;</code>.</td>
    <td>If you are writing plain HTML or Razor, with no JavaScript.</td></tr>
<tr><td><code>downloads/components/&lt;name&gt;.css</code></td>
    <td>One component's stylesheet on its own.</td>
    <td>Only if you are adopting a single component and cannot take the whole file.</td></tr>
</tbody></table></div>
<div class="callout"><p>These files are generated from the same source this website renders, every
time the site is built. There is no hand-maintained copy to fall out of date — but equally, they are
a snapshot: re-download after a release rather than assuming what you have is current.</p></div>

<h2>Where the JavaScript is</h2>
<p>Mostly, there isn't any, and that is deliberate. The HTML layer is markup and CSS: a button is a
<code>&lt;button&gt;</code>, a table is a <code>&lt;table&gt;</code>. Behaviour that genuinely needs
code, such as opening a modal or a date picker, lives in the framework wrappers rather than in a
loose script you have to wire up:</p>
<ul>
  <li><strong>React</strong> — the components in <code>packages/react</code>. JSX source, which any
  React setup compiles as part of its own build; there is no pre-built browser file, and one is only
  needed by a project with no build step at all.</li>
  <li><strong>Blazor</strong> — nothing to wire up, because there are no Blazor components. You
  write the markup with the <code>sr-*</code> classes and bind your own handlers, exactly as the
  Blazor tab in every code window on this site shows.</li>
  <li><strong>MAUI</strong> — native XAML, with its own token and style layer. It does not use the
  web layer at all.</li>
</ul>

<h2>If something is not working</h2>
<p>Every component page has a code window with an HTML, React, Blazor and MAUI tab; the markup there
is checked on every build. If a file or a package is wrong, missing or out of date, say so on
<a href="contributions.html">Contributions</a>.</p>

<p>Working in a checkout of the repository itself, rather than using it as a dependency? Clone
<a href="https://github.com/DHCW-Digital-Health-and-Care-Wales/single-record-design-system" target="_blank" rel="noopener">the org repo</a>, then:</p>
<div class="codepanel"><pre><code>npm install
npm run build:web    # writes packages/web/dist/</code></pre></div>`,
});

addPage({
  file: 'get-the-files-html.html', url: 'get-the-files-html.html', title: 'Get the files: HTML, Razor or ASP.NET',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files-html.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started &rsaquo; <a href="get-the-files.html">Get the files</a></p>
<h1>HTML, Razor or ASP.NET</h1>
<p class="lede">For web pages you write by hand: plain HTML, Razor (<code>.cshtml</code>) or
ASP.NET (<code>.aspx</code>), including .NET Framework 4.8. Nothing to install and no build step.</p>
${GET_FILES_OTHERS}

<h2>1. Download the stylesheet</h2>
<p>Download <a href="downloads/single-record.css" download>single-record.css</a> and put it in your
project, for example in a <code>css</code> folder.</p>

<h2>2. Link it</h2>
<p>Add this line inside the <code>&lt;head&gt;</code> of your page, or of your layout page so every
page gets it. Change the path if you put the file somewhere else.</p>
<div class="codepanel"><pre><code>&lt;link rel="stylesheet" href="/css/single-record.css"&gt;</code></pre></div>
<p>It contains the font, every design token, the typography utilities and all
${WEB_COMPONENT_COUNT} component stylesheets, so nothing else has to be fetched or configured.</p>

<h2>3. Copy markup from a component page</h2>
<p>Every component page on this site has a code window. Choose its <strong>HTML</strong> tab, copy the
markup into your page and it will look right.</p>
<div class="codepanel"><pre><code>&lt;button class="sr-button sr-button--primary" type="submit"&gt;Save record&lt;/button&gt;</code></pre></div>

<div class="callout"><p><strong>No npm, no build step, no network.</strong> Roboto is embedded in the
stylesheet itself, so there is no font request to be blocked by a firewall or proxy. If
<code>npm install</code> is failing on your machine, this route works regardless &mdash; and the
design system adds no third-party dependencies of its own, so whatever is failing is in the
toolchain rather than in these packages.</p></div>
<p>This also suits a React app where you write the markup yourself and only want the styling. What it
does not give you is the React components &mdash; for those, see
<a href="get-the-files-react.html">React</a>.</p>

<h2 id="icons">Using an icon</h2>
<p>Download <a href="downloads/sprite.svg" download>sprite.svg</a>, put it in your project, and point
to an icon in it by name. No JavaScript is needed.</p>
<div class="codepanel"><pre><code>&lt;span class="sr-icon sr-icon--sm"&gt;
  &lt;svg aria-hidden="true" focusable="false"&gt;&lt;use href="/assets/sprite.svg#icon-nav-search"&gt;&lt;/use&gt;&lt;/svg&gt;
&lt;/span&gt;</code></pre></div>
<div class="callout"><p><strong>The sprite has to be served over HTTP from your own site.</strong>
Browsers refuse to read it on a page opened straight from disk (<code>file://</code>) or from
another domain, and the icon is simply missing, with no error. If your icons do not appear, check
that first. Building pages in JavaScript instead? Use
<a href="downloads/icons.js" download>icons.js</a>, which has no such limit.</p></div>

<h2>Updating</h2>
<p>Download the file again after a release and replace yours. The <a href="changelog.html">changelog</a>
says whether a release needs anything else from you. Most do not.</p>`,
});

addPage({
  file: 'get-the-files-react.html', url: 'get-the-files-react.html', title: 'Get the files: React',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files-react.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started &rsaquo; <a href="get-the-files.html">Get the files</a></p>
<h1>React</h1>
<p class="lede">The design system's React components, installed from npm. If you have never set up a
React project, <a href="#start-here">start here</a>. If you already have one, go to
<a href="#install">Add the design system</a>.</p>
${GET_FILES_OTHERS}

<h2 id="start-here">New to this? Start here</h2>
<p>This takes you from a computer with nothing installed to a React app running in your browser.
You do it once per computer (steps 1 and 2) and once per project (steps 3 to 6).</p>

<h3>1. Install two programs</h3>
<div class="table-wrap"><table>
<thead><tr><th>Program</th><th>What it is</th><th>Where to get it</th></tr></thead>
<tbody>
<tr><td><strong>Node.js</strong></td><td>The engine that runs JavaScript tools on your computer. It
includes <strong>npm</strong>, the tool that downloads packages, so there is nothing separate to
install for npm.</td><td><a href="https://nodejs.org" target="_blank" rel="noopener">nodejs.org</a>.
Choose the version marked <strong>LTS</strong> (long-term support).</td></tr>
<tr><td><strong>VS Code</strong></td><td>A free code editor. You write your code and type commands
in it.</td><td><a href="https://code.visualstudio.com" target="_blank" rel="noopener">code.visualstudio.com</a></td></tr>
</tbody></table></div>
<div class="callout"><p><strong>VS Code, not Visual Studio.</strong> Visual Studio is a different,
much larger program used for .NET work (Blazor and MAUI). You do not need it for React.</p>
<p>On an NHS Wales laptop you may not be allowed to install programs yourself. Ask your IT service
desk for <strong>Node.js LTS</strong> and <strong>Visual Studio Code</strong>.</p></div>
<p>React itself is <strong>not</strong> installed on your computer. Every project gets its own copy,
in step 4.</p>

<h3>2. Open a terminal and check</h3>
<p>A <strong>terminal</strong> is a window where you type commands. Every command on this page is
typed in a terminal, followed by <kbd>Enter</kbd> &mdash; not in a code file.</p>
<p>In VS Code, open one from the menu: <strong>Terminal &rarr; New Terminal</strong>. It appears at
the bottom of the window. Type each of these and press <kbd>Enter</kbd>:</p>
<div class="codepanel"><pre><code>node -v</code></pre></div>
<div class="codepanel"><pre><code>npm -v</code></pre></div>
<p>Each one should print a version number, such as <code>v24.11.0</code>. If either says it is
<strong>not recognised</strong>, close VS Code completely and open it again (a terminal only sees
programs installed before it was opened). If it still fails, Node.js is not installed.</p>
<div class="callout callout--warning"><p><strong>"Running scripts is disabled on this
system"?</strong> Windows PowerShell, the default terminal on Windows, is blocking npm. Switch the
terminal to Command Prompt instead: in the terminal panel, select the small arrow next to the
<strong>+</strong> and choose <strong>Command Prompt</strong>, then run the command again. Do not
change the security setting on a managed laptop; ask IT if Command Prompt is not available.</p></div>

<h3>3. Go to the folder for your projects</h3>
<p>Choose where your projects will live, for example a <code>Projects</code> folder in your
Documents. Create it in File Explorer if it does not exist. Then move the terminal into it with
<code>cd</code> (short for "change directory"):</p>
<div class="codepanel"><pre><code>cd Documents\\Projects</code></pre></div>
<p>The text before your cursor in the terminal shows the folder you are in. Commands act on that
folder, which is why the folder matters.</p>

<h3>4. Create the React project</h3>
<div class="codepanel"><pre><code>npm create vite@latest my-app -- --template react</code></pre></div>
<p>This uses <strong>Vite</strong>, the standard tool for starting a React project. It creates a new
folder with a working React app inside it.</p>
<p><strong><code>my-app</code> is the name of your project &mdash; replace it with your own.</strong>
Use lowercase letters and hyphens, with no spaces, for example <code>ward-transfer</code>. The name
you choose is used in three places:</p>
<div class="table-wrap"><table>
<thead><tr><th>Where</th><th>What it means</th></tr></thead>
<tbody>
<tr><td>The folder that is created</td><td>Your project lives in <code>Projects\\ward-transfer</code></td></tr>
<tr><td>The <code>"name"</code> line in <code>package.json</code></td><td>The project's name for npm. You can leave it as it is</td></tr>
<tr><td>The next command, <code>cd my-app</code></td><td>Type your own name there too: <code>cd ward-transfer</code></td></tr>
</tbody></table></div>
<p>The name is <strong>not</strong> what users see. The title in the browser tab is set in
<code>index.html</code>, and you can change it whenever you like.</p>
<p>The tool may ask one or two questions. Press <kbd>Enter</kbd> to accept the suggested answer. If
it installs and starts the app for you, go to step 6.</p>

<h3>5. Go into the project and install</h3>
<div class="codepanel"><pre><code>cd my-app</code></pre></div>
<div class="codepanel"><pre><code>npm install</code></pre></div>
<p><code>npm install</code> reads the project's <code>package.json</code> (the list of packages the
project needs, React included) and downloads them into a folder called <code>node_modules</code>.
It takes a minute or two. Warnings in yellow are normal; red errors are not.</p>
<p>Now open the project in VS Code: <strong>File &rarr; Open Folder</strong>, and choose your project
folder. From now on, a new terminal in VS Code opens inside the project automatically.</p>

<h3>6. Start the app</h3>
<div class="codepanel"><pre><code>npm run dev</code></pre></div>
<p>It prints an address such as <code>http://localhost:5173</code>. Open it in your browser to see
the app. Leave the terminal running: when you save a file, the browser updates by itself.</p>
<p>To stop the app, click in the terminal and press <kbd>Ctrl</kbd>+<kbd>C</kbd>. To start it again
another day, open the project folder in VS Code, open a terminal and run <code>npm run dev</code>.
You do not need <code>npm install</code> again unless <code>package.json</code> has changed.</p>

<h3>What is in your project folder</h3>
<div class="table-wrap"><table>
<thead><tr><th>File or folder</th><th>What it is</th><th>Do you edit it?</th></tr></thead>
<tbody>
<tr><td><code>package.json</code></td><td>The list of packages your project uses, and the commands such as <code>dev</code></td><td>Rarely. <code>npm install</code> updates it for you</td></tr>
<tr><td><code>node_modules</code></td><td>The downloaded packages. Large, and rebuilt by <code>npm install</code></td><td>Never. Do not copy it, email it or commit it to Git</td></tr>
<tr><td><code>src/main.jsx</code></td><td>The <strong>entry file</strong>: the first file that runs</td><td>Once, to add the design system (below)</td></tr>
<tr><td><code>src/App.jsx</code></td><td>Your app's first screen</td><td>Yes. This is where you start</td></tr>
<tr><td><code>index.html</code></td><td>The web page the app runs in. Holds the browser tab title</td><td>Only the title</td></tr>
<tr><td><code>.gitignore</code></td><td>Tells Git which files to leave out. Already leaves out <code>node_modules</code></td><td>No</td></tr>
</tbody></table></div>

<h3>Joining a project that already exists</h3>
<p>If your team already has a React project, skip steps 3 and 4. Get the project folder (usually with
Git), open it in VS Code with <strong>File &rarr; Open Folder</strong>, then in a terminal run
<code>npm install</code> once, followed by the start command in the project's README, usually
<code>npm run dev</code>.</p>

<h2 id="install">Add the design system</h2>
<p>The packages are on npmjs.org. No registry configuration, no <code>.npmrc</code>, no token
&mdash; a plain <code>npm install</code> works on your machine and in CI alike.</p>
${IS_PRERELEASE ? `<div class="callout callout--warning"><p><strong>${RELEASE_VERSION} is a release
candidate, published under the <code>next</code> tag.</strong> It is not picked up by a version
range and reaches nobody who does not ask for it by name, which is why the commands below carry
<code>@next</code>. Take it if you have been asked to help test; otherwise wait for the stable
release.</p></div>` : ''}
<h3>1. Install</h3>
<p>In a terminal, <strong>inside your project folder</strong>, run this. Install all four together:
the React package depends on the other three, so installing it alone fails.</p>
<div class="codepanel"><pre><code>${NPM_INSTALL}</code></pre></div>
<p>npm adds the four packages to your <code>package.json</code>, so anyone who runs
<code>npm install</code> on the project later gets them too.</p>

<h3>2. Load the foundations once, in the entry file</h3>
<p>Open <code>src/main.jsx</code> (the entry file in a Vite project) and add this line near the
top, with the other <code>import</code> lines:</p>
<div class="codepanel"><pre><code>// Font, tokens and typography. Once, for the whole app.
import "@dhcw/sr-web/foundations";</code></pre></div>
<div class="callout"><p><strong>Import <code>foundations</code>, not <code>single-record.css</code>,
when you are using the React package.</strong> Every React component already imports its own
stylesheet, so loading the complete file on top of that ships every component stylesheet plus a
second copy of each one you actually use. On a screen using seven components that is 238KB rather
than 131KB &mdash; the same styling, 45% less of it.</p></div>

<h3>3. Use a component</h3>
<p>In any file that shows a component, import it at the top. For example, replace everything in
<code>src/App.jsx</code> with:</p>
<div class="codepanel"><pre><code>import { Button } from "@dhcw/sr-react";

export default function App() {
  return &lt;Button type="primary"&gt;Save record&lt;/Button&gt;;
}</code></pre></div>
<p>Save the file and look at the browser: the button appears. Import only the components a file
uses, for example <code>import { Button, Input, PatientBanner } from "@dhcw/sr-react";</code>. A
single component can also be imported on its own, such as
<code>import Icon from "@dhcw/sr-react/icon";</code>. These paths are checked on every release: a
release that cannot be installed and imported does not publish.</p>
<p>Every component page on this site has a code window with a <strong>React</strong> tab to copy
from.</p>

<h3 id="icons">Using an icon</h3>
<div class="codepanel"><pre><code>import Icon from "@dhcw/sr-react/icon";

&lt;Icon name="nav/search" size="sm" /&gt;</code></pre></div>

<h3>Updating later</h3>
<p>${IS_PRERELEASE
  ? `While you are on a release candidate, re-run the install command to move to a newer one. Once a
     stable release exists, install it without <code>@next</code> and updates arrive through
     <code>npm update</code> from then on.`
  : `Nothing to edit. Your <code>package.json</code> carries a version range, so run this in the
     terminal, inside your project folder:`}</p>
${IS_PRERELEASE ? '' : `<div class="codepanel"><pre><code>npm update @dhcw/sr-tokens @dhcw/sr-icons @dhcw/sr-web @dhcw/sr-react</code></pre></div>`}
<p>The <a href="changelog.html">changelog</a> says whether a release needs anything from you. Most
do not.</p>

<h2>Questions people ask</h2>
<div class="table-wrap"><table>
<thead><tr><th>Question</th><th>Answer</th></tr></thead>
<tbody>
<tr><td>Where do I type <code>npm install</code>?</td><td>In the terminal, inside your project folder. Never in a code file</td></tr>
<tr><td>Which file says what to install?</td><td><code>package.json</code>. <code>npm install</code> reads it and downloads everything it lists</td></tr>
<tr><td>Is React already on my computer?</td><td>No. Each project has its own copy, listed in its <code>package.json</code></td></tr>
<tr><td>Where do <code>import</code> lines go?</td><td>At the top of your code files (<code>.jsx</code>). <code>package.json</code> says what to download; <code>import</code> says which part this file uses</td></tr>
<tr><td>Do I make the project folder myself?</td><td>Only the folder that holds your projects. <code>npm create vite</code> makes the project folder</td></tr>
<tr><td>Do I install everything again for every project?</td><td>Node.js and VS Code: no, once per computer. Packages: yes, <code>npm install</code> once in each project</td></tr>
<tr><td>Should <code>node_modules</code> go into Git?</td><td>No. It is rebuilt by <code>npm install</code>, and the project's <code>.gitignore</code> already leaves it out</td></tr>
</tbody></table></div>

<h2 id="offline">No access to npmjs.org</h2>
<p>Use this only if npmjs.org is unreachable from your build machine, or a policy pins you to
artefacts fetched from a known URL. Otherwise <a href="#install">install from npm</a>, which is
easier. Each release attaches the packages as tarballs, which plain npm installs directly from a
GitHub release rather than from a registry.</p>
<p>The cost is that a version is baked into eight URLs, so <strong>updating means editing all of
them</strong> and re-running <code>npm install</code>. The one-liner in each release's notes does
the rewrite for you; doing it by hand is where the 404s come from, because the version appears
twice per dependency.</p>
<p>Add all four to <code>package.json</code> and run <code>npm install</code>:</p>
${RELEASE_DEPENDENCIES}
<p><strong>All four are needed together.</strong> The React package depends on the other three, so
installing it alone will fail. Take the tag from the
<a href="https://github.com/DHCW-Digital-Health-and-Care-Wales/single-record-design-system/releases" target="_blank" rel="noopener">releases page</a>
and keep it pinned; bump it deliberately rather than tracking a moving branch. Imports are the same
as above.</p>

<div class="callout callout--warning"><p><strong>Installing this repository from GitHub does not
work, and any guide telling you to do so is out of date.</strong> This is a monorepo: the thing at
the repository root is a private workspace container, not a package. Both of these fail, and they
fail in a confusing way rather than with a clear error:</p>
<div class="codepanel"><pre><code># Installs ONE package called @dhcw/sr-design-system.
# @dhcw/sr-react is not in node_modules afterwards.
npm install github:DHCW-Digital-Health-and-Care-Wales/single-record-design-system#main

# Installs the same repository root under a different name. The package it
# fetches is private, has no entry point, and importing from it throws
# ERR_MODULE_NOT_FOUND.
"@dhcw/sr-react": "github:DHCW-Digital-Health-and-Care-Wales/single-record-design-system#main"</code></pre></div>
<p>npm has no way to install a single workspace out of a git repository. Use the install command
above &mdash; and if you have <code>resolve.alias</code> entries in a Vite config pointing inside
<code>node_modules/@dhcw</code> to work around this, you can delete them.</p></div>`,
});

addPage({
  file: 'get-the-files-blazor.html', url: 'get-the-files-blazor.html', title: 'Get the files: Blazor',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files-blazor.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started &rsaquo; <a href="get-the-files.html">Get the files</a></p>
<h1>Blazor</h1>
<p class="lede"><code>DHCW.SingleRecord.Blazor</code> is a <strong>token and style layer, not a
component library</strong>. It ships the stylesheets; you write the markup with the same
<code>sr-</code> classes every other framework uses.</p>
${GET_FILES_OTHERS}

<h2>Before you start</h2>
<ul>
  <li><strong>Visual Studio</strong>, with the <strong>ASP.NET and web development</strong> workload.
  This is Visual Studio, not VS Code. On an NHS Wales laptop, ask your IT service desk if you cannot
  install it yourself.</li>
  <li><strong>A GitHub account</strong>, to make the token in step 1.</li>
  <li><strong>A Blazor project</strong> open in Visual Studio. The commands below are typed in a
  terminal inside the project folder: in Visual Studio, <strong>View &rarr; Terminal</strong>.</li>
</ul>

<h2>1. Get access to the feed</h2>
<p>The package is on GitHub Packages, which needs a GitHub token even to read. Follow
<a href="get-the-files-dotnet-access.html">Get access to the .NET feed</a> once; after that,
installing is one command.</p>
<h2>2. Install</h2>
<div class="codepanel"><pre><code>dotnet add package DHCW.SingleRecord.Blazor</code></pre></div>
<p>Or use <strong>Manage NuGet Packages</strong> in Visual Studio and search for
<code>DHCW.SingleRecord.Blazor</code> in the feed you added in step 1.</p>
<h2>3. Link the stylesheets</h2>
<p>The package serves them as static web assets, so a Blazor host references them by URL rather than
importing anything. Add these to <code>App.razor</code> or <code>_Host.cshtml</code>:</p>
<div class="codepanel"><pre><code>&lt;link rel="stylesheet" href="_content/DHCW.SingleRecord.Blazor/css/single-record.css" /&gt;

&lt;!-- Dark mode is opt-in and must load SECOND: it overrides the tokens above. --&gt;
&lt;link rel="stylesheet" href="_content/DHCW.SingleRecord.Blazor/css/single-record-dark.css" /&gt;</code></pre></div>
<p>Then set <code>data-theme="dark"</code> on <code>&lt;html&gt;</code> to switch.</p>
<h2>4. Write markup</h2>
<div class="codepanel"><pre><code>&lt;button class="sr-button sr-button--primary" @onclick="Confirm"&gt;Confirm patient&lt;/button&gt;</code></pre></div>
<p>Every component page on this site has a code window with a <strong>Blazor</strong> tab to copy
from. The package carries the same files as the <a href="get-the-files.html#files">downloads</a>,
from the same build, so Blazor and web cannot drift:</p>
<table>
  <thead><tr><th>Path</th><th>Contents</th></tr></thead>
  <tbody>
    <tr><td><code>css/single-record.css</code></td><td>Everything: font, tokens, type utilities, all components</td></tr>
    <tr><td><code>css/single-record-dark.css</code></td><td>Dark-mode overrides. Opt-in, loaded second</td></tr>
    <tr><td><code>css/foundations.css</code></td><td>Tokens and type only, no components</td></tr>
    <tr><td><code>css/sprite.svg</code></td><td>The icon set, for <code>&lt;use&gt;</code> references</td></tr>
    <tr><td><code>css/components/*.css</code></td><td>One component at a time</td></tr>
  </tbody>
</table>
<div class="callout"><p><strong>There are no Razor components in the package, and that is
deliberate.</strong> It is a style layer, matching what the MAUI package does. Shipping one wrapped
component out of ${WEB_COMPONENT_COUNT} would imply a set that does not exist &mdash; you would still
be writing your own markup for the rest. Behaviour such as opening a modal is yours to bind with
<code>@onclick</code> and friends.</p></div>

<h2 id="icons">Using an icon</h2>
<div class="codepanel"><pre><code>@* Same sprite, served from the NuGet package's static web assets. *@
&lt;span class="sr-icon sr-icon--sm"&gt;
  &lt;svg aria-hidden="true" focusable="false"&gt;
    &lt;use href="_content/DHCW.SingleRecord.Blazor/css/sprite.svg#icon-nav-search"&gt;&lt;/use&gt;
  &lt;/svg&gt;
&lt;/span&gt;</code></pre></div>

<h2>Updating</h2>
<p>Run <code>dotnet add package</code> again, or bump the <code>Version</code> on the
<code>PackageReference</code>. Blazor and MAUI move together, so take the same version for both if
you use both.</p>`,
});

addPage({
  file: 'get-the-files-maui.html', url: 'get-the-files-maui.html', title: 'Get the files: .NET MAUI',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files-maui.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started &rsaquo; <a href="get-the-files.html">Get the files</a></p>
<h1>.NET MAUI</h1>
<p class="lede"><code>DHCW.SingleRecord.Maui</code> is a <strong>token and style layer, not a
component library</strong>: three ResourceDictionaries and the brand marks. Your app keeps its own
XAML.</p>
${GET_FILES_OTHERS}

<h2>Before you start</h2>
<ul>
  <li><strong>Visual Studio</strong>, with the <strong>.NET Multi-platform App UI development</strong>
  workload. This is Visual Studio, not VS Code. On an NHS Wales laptop, ask your IT service desk if
  you cannot install it yourself.</li>
  <li><strong>A GitHub account</strong>, to make the token in step 1.</li>
  <li><strong>A MAUI project</strong> open in Visual Studio. The commands below are typed in a
  terminal inside the project folder: in Visual Studio, <strong>View &rarr; Terminal</strong>.</li>
</ul>

<h2>1. Get access to the feed</h2>
<p>The package is on GitHub Packages, which needs a GitHub token even to read. Follow
<a href="get-the-files-dotnet-access.html">Get access to the .NET feed</a> once.</p>
<h2>2. Install</h2>
<div class="codepanel"><pre><code>dotnet add package DHCW.SingleRecord.Maui</code></pre></div>
<p>Targets <code>net10.0-android</code>, <code>net10.0-ios</code> and
<code>net10.0-maccatalyst</code>. <code>net10.0</code> matches what this repository builds with; if
your app targets an earlier .NET it can be lowered.</p>
<h2>3. Merge the dictionaries in <code>App.xaml</code></h2>
<div class="codepanel"><pre><code>&lt;!-- Merged BY TYPE, which is the only form that works across an assembly
     boundary. SrStyles goes last: it resolves against the other two. --&gt;
&lt;Application xmlns:sr="clr-namespace:DHCW.SingleRecord.Maui;assembly=DHCW.SingleRecord.Maui"&gt;
    &lt;Application.Resources&gt;
        &lt;ResourceDictionary&gt;
            &lt;ResourceDictionary.MergedDictionaries&gt;
                &lt;sr:SrColors /&gt;
                &lt;sr:SrIcons /&gt;
                &lt;sr:SrStyles /&gt;
            &lt;/ResourceDictionary.MergedDictionaries&gt;
        &lt;/ResourceDictionary&gt;
    &lt;/Application.Resources&gt;
&lt;/Application&gt;</code></pre></div>
<table>
  <thead><tr><th>Dictionary</th><th>Contents</th></tr></thead>
  <tbody>
    <tr><td><code>SrColors</code></td><td>Every primitive and semantic colour token, the two elevation shadows, and a <code>&hellip;Dark</code> twin for the semantics that change with the theme</td></tr>
    <tr><td><code>SrIcons</code></td><td>The icon set as XAML path geometry, one <code>x:String</code> per icon</td></tr>
    <tr><td><code>SrStyles</code></td><td>Implicit and keyed control styles, the <code>StyleClass</code> type scale, and <code>VisualStateManager</code> states</td></tr>
  </tbody>
</table>
<p><strong>Order matters:</strong> <code>SrStyles</code> references keys from the other two, so
merging it first fails at runtime rather than at build. If your app already has its own
<code>Colors.xaml</code>, merge yours <em>after</em> the Single Record ones so yours win where they
overlap.</p>
<h2 id="icons">4. Use icons and brand marks</h2>
<p><strong>Icons are geometry, not images.</strong> MAUI rasterises an SVG at build time through
<code>MauiImage</code> and bakes the colour into the PNG. These are outline icons that have to take
their colour from a token and follow the theme, so they ship as <code>Path</code> data:</p>
<div class="codepanel"><pre><code>&lt;Path Data="{sr:Icon NavSearch}"
      Stroke="{AppThemeBinding Light={StaticResource SrColorTextPrimary},
                               Dark={StaticResource SrColorTextPrimaryDark}}"
      StrokeThickness="1" StrokeLineCap="Round" StrokeLineJoin="Round"
      Aspect="Uniform" HeightRequest="24" WidthRequest="24" /&gt;</code></pre></div>
<p><code>Fill</code> is deliberately unset &mdash; filling closes shapes meant to read as strokes.
<code>StrokeThickness="1"</code> is correct at a 24px render; MAUI's <code>StrokeThickness</code>
does not scale with <code>Aspect</code> the way SVG <code>stroke-width</code> scales inside a
viewBox, so scale it down proportionally at smaller sizes.</p>
<p><strong>Brand marks come with it</strong>, registered as <code>MauiImage</code> in your app
automatically. Reference the rasterised output, not the source:
<code>&lt;Image Source="srsymwcpblue.png" /&gt;</code>. <code>sym</code> is the icon-only mark,
<code>logo</code> the full lockup &mdash; different artwork, not a crop of one another. Each mark
ships one file per ink because brand artwork must never be recoloured; pick the variant that suits
the background. To opt out, add this to your app's project file:</p>
<div class="codepanel"><pre><code>&lt;SrIncludeBrandImages&gt;false&lt;/SrIncludeBrandImages&gt;</code></pre></div>
<div class="callout"><p><strong>Copying the XAML by hand still works.</strong> Take
<code>Colors.xaml</code>, <code>Icons.xaml</code> and <code>Styles.xaml</code> from
<code>packages/maui</code>, add them as <code>MauiXaml</code>, and merge them by
<code>Source</code> instead of by type &mdash; the copies are plain dictionaries with no
<code>x:Class</code>, so the <code>&lt;sr:SrColors /&gt;</code> form will not compile against them.
Same order rule applies.</p></div>

<h2>Updating</h2>
<p>Run <code>dotnet add package</code> again. Blazor and MAUI move together, so take the same
version for both if you use both.</p>`,
});

addPage({
  file: 'get-the-files-dotnet-access.html', url: 'get-the-files-dotnet-access.html', title: 'Get access to the .NET feed',
  section: 'Get started', sectionId: 'get-started', activeHref: 'get-the-files-dotnet-access.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started &rsaquo; <a href="get-the-files.html">Get the files</a></p>
<h1>Get access to the .NET feed</h1>
<p class="lede">For <a href="get-the-files-blazor.html">Blazor</a> and
<a href="get-the-files-maui.html">.NET MAUI</a> only. You do this once; React and plain HTML do not
need it.</p>
<p>Both .NET packages are on GitHub Packages, which asks for a token on every install, including
public packages. There is no special group to join. <strong>Your GitHub password will not work: it
gets a 401.</strong> You need a token instead.</p>
<div class="callout"><p><strong>Why it needs a token.</strong> The MAUI package carries the NHS
Wales and DHCW brand marks, which are trademarked artwork not covered by its MIT licence, so a feed
that cannot be read anonymously is the right place for it. Reasoning in DDR&#8209;024. npm cannot
serve a .NET app, so the npm packages are not an alternative.</p></div>
<ol>
  <li><strong>Create a classic personal access token.</strong> GitHub &rarr; Settings &rarr;
  Developer settings &rarr; Personal access tokens &rarr; <strong>Tokens (classic)</strong> &rarr;
  Generate new token. Tick <strong><code>read:packages</code></strong>. Fine-grained tokens do not
  work with the GitHub Packages NuGet feed.</li>
  <li><strong>Authorise the token for the organisation.</strong> If the
  DHCW-Digital-Health-and-Care-Wales organisation uses single sign-on, click <strong>Configure
  SSO</strong> next to the token and authorise it. A token that is not authorised gets a 401 even
  with the right scope.</li>
  <li><strong>Give the token to NuGet.</strong> Either add the <code>nuget.config</code> below beside
  your solution, or add the feed in Visual Studio (Tools &rarr; Options &rarr; NuGet Package Manager
  &rarr; Package Sources) and, when it asks you to sign in, enter your <strong>GitHub
  username</strong> and paste the <strong>token as the password</strong>.</li>
</ol>
<div class="codepanel"><pre><code>&lt;?xml version="1.0" encoding="utf-8"?&gt;
&lt;configuration&gt;
  &lt;packageSources&gt;
    &lt;add key="dhcw" value="https://nuget.pkg.github.com/DHCW-Digital-Health-and-Care-Wales/index.json" /&gt;
  &lt;/packageSources&gt;
  &lt;packageSourceCredentials&gt;
    &lt;dhcw&gt;
      &lt;add key="Username" value="YOUR_GITHUB_USERNAME" /&gt;
      &lt;add key="ClearTextPassword" value="%GITHUB_PACKAGES_TOKEN%" /&gt;
    &lt;/dhcw&gt;
  &lt;/packageSourceCredentials&gt;
&lt;/configuration&gt;</code></pre></div>
<p><code>%GITHUB_PACKAGES_TOKEN%</code> reads an environment variable, so this file is safe to commit
and your token is not in it. Set the variable in your shell profile locally, or from a secret in
Azure DevOps. Never commit the token itself.</p>
<h2>Still getting a 401?</h2>
<div class="table-wrap"><table>
<thead><tr><th>Check</th><th>Fix</th></tr></thead>
<tbody>
<tr><td>You typed your GitHub password</td><td>Use the token as the password</td></tr>
<tr><td>The token is fine-grained</td><td>Make a <strong>classic</strong> token with <code>read:packages</code></td></tr>
<tr><td>The token is not authorised for the organisation</td><td><strong>Configure SSO</strong> next to the token on GitHub</td></tr>
<tr><td>Visual Studio saved an old login</td><td>Remove the <code>nuget.pkg.github.com</code> entry from Windows Credential Manager and sign in again</td></tr>
<tr><td>Your account cannot see the package</td><td>Ask the design system team to check you are in the organisation, or have an organisation admin give you read access under the package's <strong>Package settings &rarr; Manage access</strong></td></tr>
</tbody></table></div>`,
});


const FIGMA_LIBRARY_URL = 'https://www.figma.com/design/x5fwyefxxgD03csz8ld7SZ/SINGLE-RECORD-DESIGN-SYSTEM?node-id=1307-16983&t=eafR64jJMZD5ez6T-1';

addPage({
  file: 'figma.html', url: 'figma.html', title: 'Using Figma', section: 'Get started',
  sectionId: 'get-started', activeHref: 'figma.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>Using Figma</h1>
<p class="lede">The Single Record Figma library is the canonical source for variables, components and
usage notes. Its variables build to the same tokens this website consumes.</p>
<div class="cards">
  <a class="card" href="${FIGMA_LIBRARY_URL}" target="_blank" rel="noopener">${cardIcon('nav/dashboard')}<h3>Figma design system file</h3><p>The canonical library: components, variables and usage notes, authored directly in Figma.</p></a>
</div>
<h2>Keeping design and code in step</h2>
<p>Changes to variables in Figma flow into the published token artifact, and this site rebuilds from
that artifact. If a value here does not match what you see in Figma, the token has not been
published yet. Report it rather than working around it.</p>
<h2>Naming</h2>
<p>Figma component and variable names match the token names this site publishes, so a name you read
in the library is the name you type in code. Where they differ, the token JSON in
<code>foundations/tokens/</code> wins and the Figma name is out of date.</p>`,
});

/**
 * What's new: CHANGELOG.md as an accordion, one panel per `## ` section.
 * The newest section is first in the file, so it is the one left open; older
 * releases stay one click away. Native <details>/<summary>, so it works without
 * script and every browser gives it the keyboard and screen reader behaviour.
 */
function changelogBody() {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'CHANGELOG.md'), 'utf8')));
  const [intro, ...sections] = md.split(/\n(?=## )/);
  // The `---` rules between releases are redundant once each is its own panel.
  const clean = (t) => t.replace(/^---\s*$/gm, '');
  const panels = sections.map((sec, i) => {
    const [title, ...rest] = sec.split('\n');
    return `<details class="release"${i === 0 ? ' open' : ''}>
  <summary class="release__summary">${title.replace(/^##\s+/, '')}</summary>
  <div class="release__body">
${renderMarkdown(clean(rest.join('\n')))}
  </div>
</details>`;
  }).join('\n');
  return `${renderMarkdown(clean(intro))}
<div class="releases">
${panels}
</div>`;
}

addPage({
  file: 'changelog.html', url: 'changelog.html', title: "What's new", section: 'Get started',
  sectionId: 'get-started', activeHref: 'changelog.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>What's new</h1>
<p class="lede">What changed in each release, and whether you need to do anything about it.</p>
${changelogBody()}`,
});
addPage({
  file: 'working-with-ai.html', url: 'working-with-ai.html', title: 'Working with AI', section: 'Get started',
  sectionId: 'get-started', activeHref: 'working-with-ai.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>Working with AI</h1>
<p class="lede">Give Claude, Copilot or ChatGPT our guide, and the prototypes it makes will use Single
Record colours, type and components from the first draft.</p>

<p>AI tools are quick at turning an idea into a clickable prototype. Left alone, they invent their
own styles, so the result looks nothing like Single Record and has to be redrawn. The guide below tells
the tool which stylesheet to load, which classes and tokens to use, which icons exist, and how we
write names, dates and NHS numbers.</p>

<p><a class="sr-button sr-button--primary sr-button--default download-button" href="single-record-ai-guide.md" download>Download the AI guide (.md)</a></p>

<h2>How to use it</h2>
<ol>
  <li><strong>Download the guide.</strong> Get a fresh copy each time you start. It is rebuilt with the
  website, so it always matches what is published here.</li>
  <li><strong>Give it to the tool.</strong> Attach the file to your conversation. In a Claude
  Project, add it to the project knowledge so every chat uses it.</li>
  <li><strong>Ask for what you need.</strong> Describe the screen, the user and the task. You do not
  need to mention styles; the guide covers them.</li>
  <li><strong>Check the result</strong> against the list below before you share it.</li>
</ol>

<h2>Example prompt</h2>
<pre><code>Using the attached Single Record AI guide, build a single HTML page prototype of
a ward nurse's patient list. Show 8 patients with name, NHS number, bed and a
"View patient record" button. Add patient search at the top. Mobile width.</code></pre>

<h2>What the guide covers</h2>
<div class="table-wrap"><table>
<thead><tr><th>Section</th><th>What it gives the tool</th></tr></thead>
<tbody>
<tr><td>Setup</td><td>The stylesheet and icon links to paste in, pinned to the current release</td></tr>
<tr><td>Rules</td><td>Use our classes and tokens, never invent colours, and meet WCAG 2.2 AA</td></tr>
<tr><td>Content</td><td>How to write names, dates, times, NHS numbers, empty fields and button labels</td></tr>
<tr><td>Tokens</td><td>Every colour, spacing, radius and type token, with what each is for</td></tr>
<tr><td>Components</td><td>Each component with its classes, React name and example markup taken from this site</td></tr>
<tr><td>Icons and changes</td><td>Every icon name, and what changed in the latest releases</td></tr>
</tbody></table></div>

<h2>Check before you share</h2>
<ul>
  <li>Colours and type match this site. Nothing is a colour the tool made up.</li>
  <li>Icons are from our set and drawn with a thin line.</li>
  <li>Every field has a label, and you can use the whole screen with the keyboard.</li>
  <li>Patient data is made up.</li>
  <li>Anything the tool built that is not on this site is marked as new. Raise it with the design team
  rather than treating it as part of the system.</li>
</ul>

<h2>Limits</h2>
<ul>
  <li>A prototype made this way is for ideas and testing. It is not production code and has not had
  an accessibility review.</li>
  <li>The tool loads the published packages. A change listed as "Unreleased" on
  <a href="changelog.html">What's new</a> is described in the guide but is not in the stylesheet yet.</li>
  <li>Never paste real patient information into an AI tool.</li>
</ul>`,
});
addPage({
  file: 'storybook.html', url: 'storybook.html', title: 'Using Storybook', section: 'Get started',
  sectionId: 'get-started', activeHref: 'storybook.html', prefix: '',
  body: `
<p class="breadcrumbs">Get started</p>
<h1>Using Storybook</h1>
<p class="lede">The interactive playground. Every reference component rendered with all of its
variants and controls, so you can try a component before you build with it.</p>
<div class="cards">
  <a class="card" href="${STORYBOOK_URL}">${cardIcon('action/eye')}<h3>Open Storybook</h3><p>Browse every component and change its props live.</p></a>
</div>

<h2>What it is for</h2>
<p>This website documents <em>when</em> to use a component and how it should behave. Storybook shows
you <em>what it does</em>: change a prop and the component re-renders, so you can see every variant,
size and state without writing a page first.</p>
<p>Reach for it when you are choosing between two components, checking whether a variant already
exists before building one, or confirming how a component behaves at a state you cannot easily
reproduce in your own app.</p>

<h2>How it relates to this site</h2>
<p>Both are built from the same source. A component's page here and its Storybook entry render the
same files from <code>packages/react</code> and <code>packages/web</code>, so they cannot disagree
about behaviour. If they appear to, the site build is stale &mdash; report it.</p>

<h2>What it does not cover</h2>
<p>Storybook renders the React reference implementation. It is not a Blazor or MAUI preview, and it
does not carry the usage guidance, accessibility requirements or content rules that live on the
component pages here. Use both: this site for the decision, Storybook for the behaviour.</p>

<h2>Running it locally</h2>
<p>If you are working in the repository rather than reading the published copy:</p>
${codePanel('storybook-run', {
    HTML: 'npm install\\nnpm run storybook',
    React: 'npm install\\nnpm run storybook',
    Blazor: '<!-- Storybook renders the React reference implementation.\\n     For Blazor, run the Blazor sample app in packages/blazor. -->',
    MAUI: '<!-- Storybook renders the React reference implementation.\\n     For MAUI, build packages/maui/testbed and run it on a device. -->',
  })}`,
});

addPage({
  file: 'styles/typography.html', url: 'styles/typography.html', title: 'Typography', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/typography.html', prefix: '../', body: typographyBody(),
});
addPage({
  file: 'styles/colour.html', url: 'styles/colour.html', title: 'Colour', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/colour.html', prefix: '../', body: colourBody(),
});
addPage({
  file: 'styles/spacing.html', url: 'styles/spacing.html', title: 'Spacing and elevation', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/spacing.html', prefix: '../',
  body: `<p class="breadcrumbs">Styles</p>${renderMarkdown(spacingMd)}<hr>
    <h2>The spacing scale</h2>
    <p>Bar widths are set with the built spacing custom properties.</p><div class="space-scale">${spacingScale}</div>
    <h2>Radius</h2><div class="radii">${radiusSamples}</div>
    <h2>Elevation</h2>
    <p>Shadow separates surfaces that sit above the page. Single Record uses two
    steps and no more, both tinted from Navy 900 rather than black so they stay
    subdued on clinical displays. Buttons carry no shadow: they show affordance
    through fill, border and colour.</p>
    <div class="elevations">${elevationSamples}</div>
    <p class="muted">Do not stack elevations, and do not use shadow to signal that
    something is interactive. Focus is handled by the focus ring, not by elevation.</p>`,
});
addPage({
  file: 'styles/icons.html', url: 'styles/icons.html', title: 'Icons', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/icons.html', prefix: '../',
  body: iconsBody(),
  extraScript: ICONS_JS,
});
addPage({
  file: 'styles/grids.html', url: 'styles/grids.html', title: 'Grids', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/grids.html', prefix: '../',
  body: gridsBody(flat),
});
addPage({
  file: 'styles/token-translator.html', url: 'styles/token-translator.html', title: 'Token translator', section: 'Styles',
  sectionId: 'styles', activeHref: 'styles/token-translator.html', prefix: '../',
  body: `
<p class="breadcrumbs">Styles</p>
<h1>Token translator</h1>
<p class="lede">Paste in CSS and see which published tokens your values already match.</p>
<blockquote><p>The translator matches <strong>values</strong>, not intent. It will not decide whether
a colour is "primary" or "warning", which stays a design decision. It never changes your code, and
<strong>nothing leaves your browser</strong>. Always review flagged items before applying them.</p></blockquote>
<p>Paste CSS, or any text containing hex colours and px spacing, then match it against the published tokens.</p>
<textarea id="src" rows="8" placeholder="e.g.  color: #325083;  padding: 15px;  border: 1px solid #d8dde0;"></textarea>
<div class="showcase__toolbar" style="border:0;background:none;padding:12px 0">
  <button id="run" class="sr-button sr-button--primary sr-button--default" type="button">Match to tokens</button>
  <button id="sample" class="sr-button sr-button--ghost sr-button--default" type="button">Load sample</button>
</div>
<div id="report"></div>`,
  extraScript: TRANSLATOR_SCRIPT(colourEntries.map(([k, v]) => ({ n: '--' + k, hex: v })), spaceEntries.map(([k, px]) => ({ n: '--' + k, px }))),
});

addPage({
  file: 'components/button.html', url: 'components/button.html', title: 'Buttons', section: 'Components',
  sectionId: 'components', activeHref: 'components/button.html', prefix: '../',
  body: buttonBody(), extraScript: BUTTON_SCRIPT,
});
addPage({
  file: 'components/table.html', url: 'components/table.html', title: 'Tables', section: 'Components',
  sectionId: 'components', activeHref: 'components/table.html', prefix: '../', body: tableBody(),
});

addPage({
  file: 'components/header.html', url: 'components/header.html', title: 'Header', section: 'Components',
  sectionId: 'components', activeHref: 'components/header.html', prefix: '../',
  body: headerBody(),
});
addPage({
  file: 'components/footer.html', url: 'components/footer.html', title: 'Footer', section: 'Components',
  sectionId: 'components', activeHref: 'components/footer.html', prefix: '../',
  body: footerBody(),
});
addPage({
  file: 'components/breadcrumbs.html', url: 'components/breadcrumbs.html', title: 'Breadcrumbs',
  section: 'Components', sectionId: 'components', activeHref: 'components/breadcrumbs.html',
  prefix: '../', body: breadcrumbsBody(),
});
addPage({
  file: 'components/tags.html', url: 'components/tags.html', title: 'Tags',
  section: 'Components', sectionId: 'components', activeHref: 'components/tags.html',
  prefix: '../', body: tagsBody(),
});
addPage({
  file: 'components/toggles.html', url: 'components/toggles.html', title: 'Toggles',
  section: 'Components', sectionId: 'components', activeHref: 'components/toggles.html',
  prefix: '../', body: togglesBody(),
});
addPage({
  file: 'components/input.html', url: 'components/input.html', title: 'Input',
  section: 'Components', sectionId: 'components', activeHref: 'components/input.html',
  prefix: '../', body: inputBody(), extraScript: INPUT_SCRIPT,
});
addPage({
  file: 'components/navigation.html', url: 'components/navigation.html', title: 'Navigation',
  section: 'Components', sectionId: 'components', activeHref: 'components/navigation.html',
  prefix: '../', body: navigationBody(),
});
addPage({
  file: 'components/checkbox.html', url: 'components/checkbox.html', title: 'Checkbox',
  section: 'Components', sectionId: 'components', activeHref: 'components/checkbox.html',
  prefix: '../', body: checkboxBody(), extraScript: CHOICE_SCRIPT,
});
addPage({
  file: 'components/radio.html', url: 'components/radio.html', title: 'Radio',
  section: 'Components', sectionId: 'components', activeHref: 'components/radio.html',
  prefix: '../', body: radioBody(),
});
addPage({
  file: 'components/select.html', url: 'components/select.html', title: 'Select',
  section: 'Components', sectionId: 'components', activeHref: 'components/select.html',
  prefix: '../', body: selectBody(),
});
addPage({
  file: 'components/search.html', url: 'components/search.html', title: 'Search',
  section: 'Components', sectionId: 'components', activeHref: 'components/search.html',
  prefix: '../', body: searchBody(), extraScript: SEARCH_SCRIPT,
});

addPage({
  file: 'components/error-summary.html', url: 'components/error-summary.html', title: 'Error summary',
  section: 'Components', sectionId: 'components', activeHref: 'components/error-summary.html',
  prefix: '../', body: errorSummaryBody(),
});
addPage({
  file: 'components/avatar.html', url: 'components/avatar.html', title: 'Avatar',
  section: 'Components', sectionId: 'components', activeHref: 'components/avatar.html',
  prefix: '../', body: avatarBody(),
});
addPage({
  file: 'components/badge.html', url: 'components/badge.html', title: 'Badge',
  section: 'Components', sectionId: 'components', activeHref: 'components/badge.html',
  prefix: '../', body: badgeBody(),
});
addPage({
  file: 'components/progress-indicators.html', url: 'components/progress-indicators.html',
  title: 'Progress indicators',
  section: 'Components', sectionId: 'components', activeHref: 'components/progress-indicators.html',
  prefix: '../', body: progressIndicatorsBody(),
});
addPage({
  file: 'components/notification-banner.html', url: 'components/notification-banner.html',
  title: 'Notification banner',
  section: 'Components', sectionId: 'components', activeHref: 'components/notification-banner.html',
  prefix: '../', body: notificationBannerBody(),
});
addPage({
  file: 'components/inset-text.html', url: 'components/inset-text.html', title: 'Inset text',
  section: 'Components', sectionId: 'components', activeHref: 'components/inset-text.html',
  prefix: '../', body: insetTextBody(),
});
addPage({
  file: 'components/link.html', url: 'components/link.html', title: 'Link',
  section: 'Components', sectionId: 'components', activeHref: 'components/link.html',
  prefix: '../', body: linkBody(),
});
addPage({
  file: 'components/stat-card.html', url: 'components/stat-card.html', title: 'Stat card',
  section: 'Components', sectionId: 'components', activeHref: 'components/stat-card.html',
  prefix: '../', body: statCardBody(),
});
addPage({
  file: 'components/tabs.html', url: 'components/tabs.html', title: 'Tabs',
  section: 'Components', sectionId: 'components', activeHref: 'components/tabs.html',
  prefix: '../', body: tabsBody(), extraScript: TABS_SCRIPT,
});
addPage({
  file: 'patterns/patient-banner.html', url: 'patterns/patient-banner.html',
  title: 'Patient banner', section: 'Patterns',
  sectionId: 'patterns', activeHref: 'patterns/patient-banner.html', prefix: '../',
  body: patientBannerBody(),
});
function patternGuidelinesBody(title, lede, dir, examples = '') {
  const md = stripLeadingH1(publicise(readFileSync(resolve(ROOT, 'patterns', dir, 'guidelines.md'), 'utf8')));
  return `
<p class="breadcrumbs">Patterns</p>
<h1>${title}</h1>
<p class="lede">${lede}</p>
${examples}
<hr>
${renderMarkdown(md)}`;
}

// ─── Patterns: Dialogs ───────────────────────────────────────────────────────
// Shown in place with <dialog open> and static positioning so the page can
// display several at once. In a product the dialog is opened with showModal(),
// which adds the backdrop, traps focus and returns it on close.
const DLG_CLOSE = '<button type="button" class="sr-modal__close" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg></button>';
function dlg({ id, title, body, actions, role = 'dialog', close = true }) {
  return `<dialog open class="sr-modal sr-modal--small" role="${role}" aria-labelledby="${id}" style="position:static;margin:0">
  <div class="sr-modal__header"><h2 class="sr-modal__title" id="${id}">${title}</h2>${close ? DLG_CLOSE : ''}</div>
  <div class="sr-modal__body">${body}</div>
  <div class="sr-modal__footer">${actions}</div>
</dialog>`;
}
const BTN = (type, label, extra = '') => `<button type="button" class="sr-button sr-button--${type} sr-button--default"${extra}>${label}</button>`;
function dialogsExamples() {
  const snippets = (title, body, cancel, confirm, type, role) => ({
    HTML: `<dialog class="sr-modal sr-modal--small"${role === 'alertdialog' ? ' role="alertdialog"' : ''} aria-labelledby="dlg-title">
  <div class="sr-modal__header">
    <h2 class="sr-modal__title" id="dlg-title">${title}</h2>
    <button type="button" class="sr-modal__close" aria-label="Close"><!-- nav/close --></button>
  </div>
  <div class="sr-modal__body"><p>${body}</p></div>
  <div class="sr-modal__footer">
    <button type="button" class="sr-button sr-button--secondary sr-button--default">${cancel}</button>
    <button type="button" class="sr-button sr-button--${type} sr-button--default">${confirm}</button>
  </div>
</dialog>
<!-- Open with dialog.showModal(): backdrop, focus trap, Escape and focus return come with it. -->`,
    React: `<Modal
  open={open}
  onClose={() => setOpen(false)}
  title="${title}"
  size="small"
  footer={<>
    <Button type="secondary" onClick={() => setOpen(false)}>${cancel}</Button>
    <Button type="${type}" onClick={confirm}>${confirm}</Button>
  </>}
>
  <p>${body}</p>
</Modal>`,
    Blazor: `@* Stylesheet only. Open the dialog with JS interop: dialog.showModal(). *@
<dialog class="sr-modal sr-modal--small" aria-labelledby="dlg-title" @ref="Dialog">
  <div class="sr-modal__header"><h2 class="sr-modal__title" id="dlg-title">${title}</h2></div>
  <div class="sr-modal__body"><p>${body}</p></div>
  <div class="sr-modal__footer">
    <button type="button" class="sr-button sr-button--secondary" @onclick="Cancel">${cancel}</button>
    <button type="button" class="sr-button sr-button--${type}" @onclick="Confirm">${confirm}</button>
  </div>
</dialog>`,
  });
  const stack = (html) => `<div style="display:flex;flex-wrap:wrap;gap:24px;align-items:flex-start">${html}</div>`;
  return `
<h2>Confirmation: standard</h2>
<p class="muted">A significant step the user can still view afterwards. The main button names the action.</p>
${showcase(dlg({ id: 'd1', title: 'Mark assessment complete?', body: '<p>Once marked complete, this assessment will be locked for editing. You can still view it.</p>', actions: BTN('secondary', 'Cancel') + BTN('primary', 'Mark complete') }), 'dlg-standard', snippets('Mark assessment complete?', 'Once marked complete, this assessment will be locked for editing. You can still view it.', 'Cancel', 'Mark complete', 'primary', 'dialog'), { wide: true })}
<h2>Confirmation: destructive</h2>
<p class="muted">Permanent loss. The destructive style is kept for this case only.</p>
${showcase(dlg({ id: 'd2', role: 'alertdialog', title: 'Delete this record?', body: '<p>This permanently deletes the attendance record and cannot be undone.</p>', actions: BTN('secondary', 'Cancel') + BTN('destructive', 'Delete record') }), 'dlg-destructive', snippets('Delete this record?', 'This permanently deletes the attendance record and cannot be undone.', 'Cancel', 'Delete record', 'destructive', 'alertdialog'), { wide: true })}
<h2>Confirmation: unsaved changes and session expiring</h2>
<div class="showcase showcase--wide"><div class="showcase__preview">${stack(
    dlg({ id: 'd3', title: 'Leave without saving?', body: '<p>You have unsaved changes. If you leave now, they will be lost.</p>', actions: BTN('secondary', 'Leave anyway') + BTN('primary', 'Stay on page') })
  + dlg({ id: 'd4', title: 'Session expiring soon', close: false, body: '<p>For security, you will be signed out in 2 minutes because there has been no activity.</p>', actions: BTN('primary', 'Stay signed in') }))}</div></div>
<h2>Confirmation: high stakes</h2>
<p class="muted">Clinical risk. The main button stays disabled until the user ticks the statement, and the override is recorded against their name.</p>
<div class="showcase showcase--wide"><div class="showcase__preview">${dlg({ id: 'd5', role: 'alertdialog', title: 'Override clinical alert?', body: `<p>Overriding this allergy alert will be recorded against your name.</p>
    <div class="sr-checkbox"><input class="sr-checkbox__input" type="checkbox" id="d5-ack"><label class="sr-checkbox__label" for="d5-ack">I understand the clinical risk and take responsibility for this override.</label></div>`, actions: BTN('secondary', 'Cancel') + BTN('destructive', 'Override alert', ' disabled') })}</div></div>
<h2>Result: success and error</h2>
<p class="muted">After the action. Success offers the next step; an error says the data is kept and offers a retry.</p>
<div class="showcase showcase--wide"><div class="showcase__preview">${stack(
    dlg({ id: 'd6', title: 'Referral submitted', body: '<p>Your referral has been sent to the receiving team.</p>', actions: BTN('secondary', 'Back to dashboard') + BTN('primary', 'View referral') })
  + dlg({ id: 'd7', role: 'alertdialog', title: 'Submission failed', body: '<p>The referral could not be sent because of a connection problem. Your data has been kept.</p>', actions: BTN('secondary', 'Cancel') + BTN('primary', 'Try again') }))}</div></div>`;
}

// ─── Patterns: Patient search ────────────────────────────────────────────────
const PS_ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.34-4.34"/></svg>';
function psSegmented(advanced) {
  return `<div class="sr-segmented" role="group" aria-label="Search type">
  <button type="button" class="sr-segmented__option" aria-pressed="${!advanced}">Quick search</button>
  <button type="button" class="sr-segmented__option" aria-pressed="${advanced}">Advanced</button>
</div>`;
}
function psInput(id, label, { hint, value = '', error, placeholder = '' } = {}) {
  const desc = error ? `${id}-error` : hint ? `${id}-hint` : '';
  return `<div class="sr-input${error ? ' sr-input--error' : ''}">
  <label class="sr-input__label" for="${id}">${label}</label>
  ${hint ? `<span class="sr-input__hint" id="${id}-hint">${hint}</span>` : ''}
  <div class="sr-input__field"><input class="sr-input__control" id="${id}" value="${value}" placeholder="${placeholder}"${desc ? ` aria-describedby="${desc}"` : ''}${error ? ' aria-invalid="true"' : ''}></div>
  ${error ? `<span class="sr-input__error" id="${id}-error">${error}</span>` : ''}
</div>`;
}
function psRadios(legend, name) {
  const opt = (v, i) => `<div class="sr-radio"><input class="sr-radio__input" type="radio" id="${name}-${i}" name="${name}"${i === 0 ? ' checked' : ''}><label class="sr-radio__label" for="${name}-${i}">${v}</label></div>`;
  return `<fieldset class="sr-radio-group">
  <legend class="sr-radio-group__legend">${legend}</legend>
  <div class="sr-radio-group__options">${['Containing', 'Exact match', 'Sounds like'].map(opt).join('')}</div>
</fieldset>`;
}
function patientSearchExamples() {
  const quick = `<div style="display:flex;flex-direction:column;gap:16px;max-width:560px">
${psSegmented(false)}
<div class="sr-search">
  <label class="sr-visually-hidden" for="ps-q">NHS number or case number</label>
  <div class="sr-search__row">
    <div class="sr-search__control"><div class="sr-search__field">
      <span class="sr-search__icon">${PS_ICON_SEARCH}</span>
      <input type="search" class="sr-search__control-input" id="ps-q" placeholder="Search by NHS number or case number" autocomplete="off">
    </div></div>
    <button type="submit" class="sr-search__submit">Search</button>
  </div>
</div>
</div>`;
  const advanced = `<div style="display:flex;flex-direction:column;gap:16px;max-width:560px">
${psSegmented(true)}
${psInput('ps-nhs', 'NHS number or case number', { hint: 'Optional' })}
${psInput('ps-sn', 'Surname')}
${psRadios('How to match the surname', 'ps-snm')}
${psInput('ps-fn', 'Forename')}
${psRadios('How to match the forename', 'ps-fnm')}
${psInput('ps-dob', 'Date of birth', { hint: 'For example, 15 06 1939' })}
${psInput('ps-pc', 'Postcode', { hint: 'For example, CF10 1AA' })}
<div style="display:flex;gap:12px">${BTN('primary', 'Search')}${BTN('secondary', 'Clear')}</div>
</div>`;
  const error = `<div style="max-width:560px">${psInput('ps-err', 'NHS number or case number', { value: '444 353 987', error: 'NHS number must be 10 digits. You have entered 9.' })}</div>`;
  const snippets = {
    HTML: `<div class="sr-segmented" role="group" aria-label="Search type">
  <button type="button" class="sr-segmented__option" aria-pressed="true">Quick search</button>
  <button type="button" class="sr-segmented__option" aria-pressed="false">Advanced</button>
</div>
<div class="sr-search">
  <label class="sr-visually-hidden" for="q">NHS number or case number</label>
  <div class="sr-search__row">
    <div class="sr-search__control"><div class="sr-search__field">
      <span class="sr-search__icon"><!-- nav/search --></span>
      <input type="search" class="sr-search__control-input" id="q"
             placeholder="Search by NHS number or case number" autocomplete="off">
    </div></div>
    <button type="submit" class="sr-search__submit">Search</button>
  </div>
</div>`,
    Blazor: `@* Stylesheet only. Same markup; bind the input and the pressed state. *@
<div class="sr-segmented" role="group" aria-label="Search type">
  <button type="button" class="sr-segmented__option" aria-pressed="@(!Advanced)" @onclick="() => Advanced = false">Quick search</button>
  <button type="button" class="sr-segmented__option" aria-pressed="@Advanced" @onclick="() => Advanced = true">Advanced</button>
</div>`,
  };
  return `
<h2>Quick search</h2>
<p class="muted">The default. One field for an NHS number or a case number. On mobile a scan button sits beside it.</p>
${showcase(quick, 'ps-quick', snippets, { wide: true })}
<h2>Advanced search</h2>
<p class="muted">When the number is not known. Every field is optional; surname or date of birth gives the best match.</p>
<div class="showcase showcase--wide"><div class="showcase__preview">${advanced}</div></div>
<h2>Error</h2>
<p class="muted">Say exactly what is wrong and keep what the user typed.</p>
<div class="showcase showcase--wide"><div class="showcase__preview">${error}</div></div>`;
}
addPage({
  file: 'patterns/dialogs.html', url: 'patterns/dialogs.html',
  title: 'Dialogs', section: 'Patterns',
  sectionId: 'patterns', activeHref: 'patterns/dialogs.html', prefix: '../',
  body: patternGuidelinesBody('Dialogs', 'Confirmation dialogs stop the user before an action that matters. Result dialogs say how an action went and what to do next. Both are built on Modal.', 'dialogs', dialogsExamples()),
});
addPage({
  file: 'patterns/patient-search.html', url: 'patterns/patient-search.html',
  title: 'Patient search', section: 'Patterns',
  sectionId: 'patterns', activeHref: 'patterns/patient-search.html', prefix: '../',
  body: patternGuidelinesBody('Patient search', 'How staff find the right patient: by NHS number or case number, by name and date of birth, or by scanning the wristband. Every route ends with the user confirming who the patient is.', 'patient-search', patientSearchExamples()),
});
// ─── Prototypes ───────────────────────────────────────────────────────────────
addPage({
  file: 'prototypes.html', url: 'prototypes.html', title: 'Prototypes', section: 'Prototypes',
  sectionId: 'prototypes', activeHref: 'prototypes.html', prefix: '',
  body: `
<p class="breadcrumbs">Prototypes</p>
<h1>Prototypes</h1>
<p class="lede">Working product prototypes, built entirely from this design system. Each one runs
live in your browser with its full source alongside it, so you can click the flow through and read
the code that produces it.</p>
<div class="cards">
${PROTOTYPES.map((p) => `  <a class="card" href="prototypes/${p.slug}.html"><h3>${p.title}</h3>
    <p>${p.summary}</p>
    <p><strong>Status: ${p.status}</strong></p></a>`).join('\n')}
</div>
<h2>What a prototype is</h2>
<p>A reference implementation of a product's screens, authored by design. Every control comes from
the design system — nothing here restyles a component. If something looks wrong in a prototype, the
design system is wrong, and finding that out is the point.</p>
<p>Prototypes are useful in three ways: they show the design intent running rather than as a static
picture, they give engineering a readable starting template for the UI layer, and they test the
design system against a real product before it reaches production.</p>
<h2>What a prototype is not</h2>
<div class="callout"><p><strong>Do not ship a prototype.</strong> They run on mock data held in
memory, with no API integration, no authentication or authorisation, no error or loading handling,
no tests, and no performance or security review. A prototype is a starting skeleton for the
<strong>user interface layer only</strong> — not a foundation for a deployable application.</p></div>
<h2>Using a prototype</h2>
<p>Each one opens full-screen, with no design-system navigation around it — the bar at its top is
the whole of its chrome: a link back to this page on the left, its name in the middle, and a
Preview/Code toggle on the right. The preview pane runs the prototype; the file tree and editor
behind the Code toggle hold the exact same source, generated fresh from the actual design-system
components every time this website is built. There is no hand-maintained copy to fall out of date.</p>
<h2>Running one locally instead</h2>
<p>Clone the repository and run it from the <strong>repository root</strong>, not the prototype's own
folder — its design-system dependencies are unpublished workspace members, resolved by symlink, so
installing from inside the folder alone will fail.</p>
${PROTOTYPES.map((p) => `<p><strong>${p.title}:</strong></p>
<div class="codepanel"><pre><code>npm install
npm run ${p.startScript}</code></pre></div>`).join('\n')}`,
});

for (const p of PROTOTYPES) {
  addPage({
    file: `prototypes/${p.slug}.html`, url: `prototypes/${p.slug}.html`, title: p.title,
    section: 'Prototypes', sectionId: 'prototypes', activeHref: `prototypes/${p.slug}.html`,
    prefix: '../', bare: true,
    body: `
<h1 class="sr-only">${p.title}</h1>
<div id="sandpack-${p.slug}" class="embed embed--full">
  <p class="embed__loading">Loading the prototype…</p>
</div>
<script type="importmap">
${jsonForScript({
  imports: {
    'react': 'https://esm.sh/react@18',
    'react/': 'https://esm.sh/react@18/',
    'react-dom': 'https://esm.sh/react-dom@18',
    'react-dom/': 'https://esm.sh/react-dom@18/',
    '@codesandbox/sandpack-react': 'https://esm.sh/@codesandbox/sandpack-react@2?deps=react@18,react-dom@18',
  },
})}
</script>
<script type="module">
import React from 'react';
import { createRoot } from 'react-dom/client';
import {
  SandpackProvider, SandpackLayout, SandpackPreview, SandpackCodeEditor, SandpackFileExplorer,
} from '@codesandbox/sandpack-react';

const files = ${jsonForScript(buildSandpackFiles(p))};

function PrototypeEmbed() {
  const [view, setView] = React.useState('preview');
  // Both panels stay mounted the whole time — toggling only their visibility,
  // never unmounting SandpackPreview — because unmounting it drops Sandpack's
  // live bundler connection; remounting it later renders blank until a full
  // page reload re-establishes that connection.
  //
  // SandpackPreview is rendered on its own, outside SandpackLayout, so it can
  // take the full width of its own container: SandpackLayout applies a grid
  // that splits width evenly between however many panels it wraps, which
  // otherwise left the preview stuck at half-width even when the code panel
  // was hidden. The file explorer + editor pairing genuinely wants that grid
  // (to split file tree from code), so only those two stay inside it.
  return React.createElement('div', { className: 'embed__inner' },
    React.createElement('div', { className: 'embed__bar' },
      React.createElement('a', { className: 'embed__back', href: '../prototypes.html' },
        React.createElement('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, 'aria-hidden': 'true' },
          React.createElement('path', { d: 'M15 18l-6-6 6-6' })),
        'Back to design system'),
      React.createElement('p', { className: 'embed__title' }, ${jsonForScript(p.title)}),
      React.createElement('div', { className: 'embed__toggle', role: 'group', 'aria-label': 'View' },
        React.createElement('button', {
          type: 'button', className: view === 'preview' ? 'is-active' : '', onClick: () => setView('preview'),
        }, 'Preview'),
        React.createElement('button', {
          type: 'button', className: view === 'code' ? 'is-active' : '', onClick: () => setView('code'),
        }, 'Code'))),
    // initMode 'immediate' is required, not a preference. Sandpack defaults to
    // 'lazy', which starts the bundler only when an IntersectionObserver on
    // sandpack.lazyAnchorRef fires. That single ref is attached to every
    // SandpackLayout, so with two layouts here it ends up on whichever mounted
    // last — the hidden Code panel. An observer on a display:none element never
    // fires, so the bundler never started and Preview stayed blank until you
    // toggled to Code (making it visible) and back.
    React.createElement(SandpackProvider, {
      template: 'react', files, options: { activeFile: '/App.js', initMode: 'immediate' },
    },
      // Sizing lives entirely in site.css (.embed__panel and below) rather than
      // in inline styles here — Sandpack's height comes from its own
      // --sp-layout-height custom property, which needs a definite parent to
      // resolve against, so it can't be fixed by inline heights alone.
      // SandpackPreview stays inside its own SandpackLayout: that is where
      // --sp-layout-height takes effect. It is the sole child, so there is no
      // width-split with anything else.
      React.createElement('div', { className: 'embed__panel' + (view === 'preview' ? '' : ' is-hidden') },
        React.createElement(SandpackLayout, null,
          React.createElement(SandpackPreview, {
            showOpenInCodeSandbox: false, showRefreshButton: true,
          }))),
      React.createElement('div', { className: 'embed__panel embed__panel--code' + (view === 'code' ? '' : ' is-hidden') },
        React.createElement(SandpackLayout, null,
          React.createElement(SandpackFileExplorer, null),
          React.createElement(SandpackCodeEditor, { showTabs: true, showLineNumbers: true })))));
}

createRoot(document.getElementById('sandpack-${p.slug}')).render(React.createElement(PrototypeEmbed));
</script>`,
  });
}

addPage({
  file: 'contributions.html', url: 'contributions.html', title: 'Contributions', section: 'Contributions',
  sectionId: 'contributions', activeHref: 'contributions.html', prefix: '',
  body: `
<p class="breadcrumbs">Contributions</p>
<h1>Contributing</h1>
<p class="lede">One form, two paths. Its first question asks which you are doing and sends you down
the right set of questions, so either card below gets you to the same place.</p>
<div class="cards">
  <a class="card" href="${REPORT_ISSUE_URL}" target="_blank" rel="noopener">${cardIcon('status/flagged')}<h3>Report an issue</h3>
    <p>Something is broken, wrong, or inaccessible on this site, in a component, or in the
    guidance.</p></a>
  <a class="card" href="${CONTRIBUTION_URL}" target="_blank" rel="noopener">${cardIcon('action/add')}<h3>Request a component or change</h3>
    <p>A new component, variant or token, or a change to one that already exists.</p></a>
</div>
<div class="callout"><p><strong>Please do not put patient-identifiable information in the form.</strong>
No names, NHS numbers or dates of birth, and redact any screenshot before you attach it. Responses
land in a standard OneDrive, not a clinical record store. Describe the record as "a patient with two
active alerts" rather than naming one.</p></div>
<h2>Before you request a new component</h2>
<ul>
  <li>Check <a href="https://design-system.service.gov.uk/components/" target="_blank" rel="noopener">GDS</a> and
    <a href="https://service-manual.nhs.uk/design-system/components" target="_blank" rel="noopener">NHS England</a>.
    We align with them before inventing something new.</li>
  <li>Run your product values through the <a href="styles/token-translator.html">token translator</a>.
    Many needs that look new turn out to be tokens we already publish.</li>
  <li>Describe the user need and where it occurs, not just the control you have in mind. That is what
    lets the request be assessed against everything else in the queue.</li>
</ul>`,
});

// ─── site script: search, framework tabs, copy, language toggle ───────────────
const SITE_JS = `/* Site chrome behaviour. No dependencies. */
(function(){
  var prefix = window.__PREFIX__ || '';

  /* ── framework tabs + copy ───────────────────────────────────────────── */
  function wire(scope){
    scope.querySelectorAll('.codepanel__tab').forEach(function(tab){
      if(tab.__wired) return; tab.__wired = true;
      tab.addEventListener('click', function(){
        var id = tab.dataset.target;
        var snips = (window.__snips || {})[id] || {};
        tab.parentNode.querySelectorAll('.codepanel__tab').forEach(function(t){
          t.classList.remove('is-active'); t.setAttribute('aria-selected','false');
        });
        tab.classList.add('is-active'); tab.setAttribute('aria-selected','true');
        var code = document.getElementById(id + '-code');
        if(code) code.textContent = snips[tab.dataset.fw] || '';
      });
    });
    scope.querySelectorAll('.codepanel__copy').forEach(function(btn){
      if(btn.__wired) return; btn.__wired = true;
      btn.addEventListener('click', function(){
        var code = document.getElementById(btn.dataset.copy + '-code');
        if(code && navigator.clipboard) navigator.clipboard.writeText(code.textContent);
        btn.textContent = 'Copied'; setTimeout(function(){ btn.textContent = 'Copy code'; }, 1200);
      });
    });
  }
  window.__wireCode = wire;
  wire(document);

  /* ── language toggle (stub until Welsh content lands) ────────────────── */
  var langBtn = document.getElementById('lang');
  if(langBtn){
    langBtn.addEventListener('click', function(){
      var root = document.documentElement;
      var cy = root.getAttribute('lang') === 'cy';
      root.setAttribute('lang', cy ? 'en' : 'cy');
      langBtn.setAttribute('aria-pressed', String(!cy));
      langBtn.querySelector('span').textContent = cy ? langBtn.dataset.en : langBtn.dataset.cy;
      langBtn.title = cy ? '' : 'Welsh content is in progress, showing English for now';
    });
  }

  /* ── search ──────────────────────────────────────────────────────────── */
  var input = document.getElementById('site-search');
  var panel = document.getElementById('search-results');
  var index = window.__SEARCH__ || [];
  if(!input || !panel) return;
  var results = [], cursor = -1;

  function score(entry, q){
    var t = entry.t.toLowerCase(), s = (entry.s||'').toLowerCase(), x = entry.x.toLowerCase();
    if(t === q) return 100;
    if(t.indexOf(q) === 0) return 80;
    if(t.indexOf(q) > -1) return 60;
    if(entry.h.some(function(h){ return h.toLowerCase().indexOf(q) > -1; })) return 40;
    if(s.indexOf(q) > -1) return 20;
    if(x.indexOf(q) > -1) return 10;
    return 0;
  }
  function snippet(entry, q){
    var i = entry.x.toLowerCase().indexOf(q);
    if(i < 0) return entry.s;
    var start = Math.max(0, i - 30);
    return (start ? '…' : '') + entry.x.slice(start, start + 90).trim() + '…';
  }
  function close(){
    panel.hidden = true; input.setAttribute('aria-expanded','false'); cursor = -1;
  }
  function render(q){
    if(q.length < 2){ close(); return; }
    results = index.map(function(e){ return { e: e, n: score(e, q) }; })
      .filter(function(r){ return r.n > 0; })
      .sort(function(a,b){ return b.n - a.n; })
      .slice(0, 8).map(function(r){ return r.e; });
    if(!results.length){
      panel.innerHTML = '<p class="search__empty">No results for "' +
        q.replace(/&/g,'&amp;').replace(/</g,'&lt;') + '".</p>';
    } else {
      panel.innerHTML = results.map(function(e, i){
        return '<a class="search__result" role="option" aria-selected="false" id="sr-opt-' + i + '" href="' +
          prefix + e.u + '"><strong>' + e.t + '</strong><span>' + snippet(e, q) + '</span></a>';
      }).join('');
    }
    panel.hidden = false; input.setAttribute('aria-expanded','true'); cursor = -1;
  }
  function move(step){
    var opts = panel.querySelectorAll('.search__result');
    if(!opts.length) return;
    if(cursor > -1) opts[cursor].classList.remove('is-active');
    cursor = (cursor + step + opts.length) % opts.length;
    opts[cursor].classList.add('is-active');
    opts[cursor].setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant', opts[cursor].id);
  }
  input.addEventListener('input', function(){ render(input.value.trim().toLowerCase()); });
  input.addEventListener('keydown', function(e){
    if(e.key === 'ArrowDown'){ e.preventDefault(); move(1); }
    else if(e.key === 'ArrowUp'){ e.preventDefault(); move(-1); }
    else if(e.key === 'Enter'){
      var opts = panel.querySelectorAll('.search__result');
      if(cursor > -1 && opts[cursor]){ e.preventDefault(); window.location.href = opts[cursor].href; }
      else if(opts.length){ e.preventDefault(); window.location.href = opts[0].href; }
    }
    else if(e.key === 'Escape'){ close(); input.blur(); }
  });
  document.addEventListener('click', function(e){
    if(!e.target.closest('.search')) close();
  });
})();
`;

// ─── build ────────────────────────────────────────────────────────────────────
rmSync(DIST, { recursive: true, force: true });
mkdirSync(resolve(DIST, 'assets'), { recursive: true });
mkdirSync(resolve(DIST, 'styles'), { recursive: true });
mkdirSync(resolve(DIST, 'components'), { recursive: true });
mkdirSync(resolve(DIST, 'patterns'), { recursive: true });
mkdirSync(resolve(DIST, 'prototypes'), { recursive: true });

for (const f of ['fonts.css', 'tokens.css', 'typography.css']) copyFileSync(resolve(TOKENS, 'css', f), resolve(DIST, 'assets', f));
for (const c of SITE_COMPONENT_CSS) {
  const from = resolve(ROOT, 'packages', 'web', 'src', c, `${c}.css`);
  if (!existsSync(from)) {
    throw new Error(`SITE_COMPONENT_CSS lists "${c}" but packages/web/src/${c}/${c}.css does not exist.`);
  }
  copyFileSync(from, resolve(DIST, 'assets', `${c}.css`));
}
copyFileSync(resolve(ROOT, 'packages', 'icons', 'src', 'icon.css'), resolve(DIST, 'assets', 'icon.css'));
copyFileSync(resolve(ROOT, 'figma', 'assets', 'dhcw-logo-white.png'), resolve(DIST, 'assets', 'dhcw-logo-white.png'));

/* The distributable web assets, served from the site so a developer can take
   the files without cloning the repository or waiting on an npm registry.
   Built by packages/web/build.mjs; `npm run build:site` runs it first. */
const WEB_DIST = resolve(ROOT, 'packages', 'web', 'dist');
if (!existsSync(resolve(WEB_DIST, 'single-record.css'))) {
  throw new Error(
    'packages/web/dist is missing. Run `npm run build:web` (or `npm run build:site`, '
    + 'which runs it) before building the website.'
  );
}
// Mirror the whole tree rather than listing known subdirectories: this used to
// special-case `components/`, and adding `logos/` to the web build broke the
// site with EISDIR. A recursive copy takes any future subdirectory for free.
const mirror = (from, to) => {
  mkdirSync(to, { recursive: true });
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    const src = resolve(from, entry.name);
    const dst = resolve(to, entry.name);
    if (entry.isDirectory()) mirror(src, dst);
    else copyFileSync(src, dst);
  }
};
mirror(WEB_DIST, resolve(DIST, 'downloads'));
writeFileSync(resolve(DIST, 'assets', 'site.css'), readFileSync(resolve(__dirname, 'site.css'), 'utf8'));
writeFileSync(resolve(DIST, 'assets', 'site.js'), SITE_JS);

// Search index, derived from the rendered body of every page.
const stripTags = (html) => html
  .replace(/<script[\s\S]*?<\/script>/g, ' ')
  .replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();

const searchIndex = pages.map((p) => ({
  t: p.title,
  s: p.section,
  u: p.url,
  h: (p.body.match(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/g) || []).map((h) => stripTags(h)),
  x: stripTags(p.body).slice(0, 1200),
}));
if (snippetProblems.length) {
  console.error(`\n${snippetProblems.length} code snippet problem(s):\n`);
  for (const p of snippetProblems) console.error(`  ${p}`);
  console.error(
    '\nReact snippets are checked against each component\'s own props; MAUI snippets\n'
    + 'against the resources @dhcw/sr-maui ships. Fix the snippet, or the component if\n'
    + 'the snippet is what we meant to ship.\n'
  );
  process.exit(1);
}

writeFileSync(resolve(DIST, "assets", "search-index.js"), `window.__SEARCH__=${jsonForScript(searchIndex)};`);

for (const p of pages) {
  const html = p.bare
    ? bareShell({ title: p.title, prefix: p.prefix, body: p.body, extraScript: p.extraScript })
    : shell({
        title: p.title, prefix: p.prefix, sectionId: p.sectionId, activeHref: p.activeHref,
        body: p.body, extraScript: p.extraScript,
      });
  writeFileSync(resolve(DIST, p.file), html);
}

// Written after the pages, because it reads their rendered examples.
writeFileSync(resolve(DIST, 'single-record-ai-guide.md'), buildAiGuide());

// ── Published pages must carry no internal references ────────────────────────
// publicise() strips decision-record citations out of guidelines markdown, but
// page content written directly in this file never passes through it — and that
// is exactly where six DDR citations reached the public site. A rule nobody can
// see enforced is a rule that decays, so this checks the built output.
//
// Prototype embeds are excluded: they inline the components' real source, and
// those files carry DDR references in their own code comments. Stripping
// comments out of source we are publishing *as source* would misrepresent it.
{
  const leaks = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const f = resolve(dir, entry.name);
      if (entry.isDirectory()) { walk(f); continue; }
      if (!f.endsWith('.html')) continue;
      if (f.includes(`${sep}prototypes${sep}`)) continue; // inlined source, see above
      const html = readFileSync(f, 'utf8');
      for (const m of new Set([...html.matchAll(/DDR-\d+/g)].map((x) => x[0]))) {
        leaks.push(`${relative(DIST, f)} — ${m}`);
      }
    }
  };
  walk(DIST);
  if (leaks.length) {
    console.error(`\n${leaks.length} internal reference(s) on published pages:\n`);
    for (const l of leaks) console.error(`  ${l}`);
    console.error(
      '\nDecision records are internal. If the point matters to a reader, make it in\n'
      + 'their terms; if it does not, drop it. Guidelines markdown is stripped\n'
      + 'automatically — this is page content written in build.mjs.\n'
    );
    process.exit(1);
  }
}

// ── No raw markdown on a published page ─────────────────────────────────────
//
// Every component page ends with its guidelines file, and every one of them is
// supposed to go through renderMarkdown(). tabsBody() interpolated `${md}`
// directly instead, so the Tabs page published its entire guidelines document
// as one unbroken paragraph of markdown source — "> Switch between views …
// --- ## When to use - **Sections of one record**, …" — from the day the page
// was written until someone happened to scroll to the bottom of it.
//
// Nothing caught it because the page BUILT fine: raw markdown is valid text,
// so there is no error to throw and no broken link to find. It is only wrong
// to a human looking at it. This checks the rendered output for the markers
// that cannot survive renderMarkdown(), which makes it a check on the thing
// being shipped rather than on the source that produced it.
//
// Code samples legitimately contain these characters, so <pre> and <code> are
// removed before looking.
{
  const MARKERS = [
    [/(^|\n)\s*#{2,4} [A-Z]/, 'a markdown heading (## Something)'],
    [/\|\s*-{3,}\s*\|/, 'a markdown table separator (|---|)'],
    [/(^|\n)\s*- \*\*[A-Z]/, 'a markdown bullet with bold (- **Something**)'],
  ];
  const raw = [];
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const f = resolve(dir, entry.name);
      if (entry.isDirectory()) { walk(f); continue; }
      if (!f.endsWith('.html')) continue;
      if (f.includes(`${sep}prototypes${sep}`)) continue; // inlined source
      const prose = readFileSync(f, 'utf8')
        .replace(/<pre[\s\S]*?<\/pre>/gi, '')
        .replace(/<code[\s\S]*?<\/code>/gi, '')
        .replace(/<script[\s\S]*?<\/script>/gi, '');
      for (const [re, what] of MARKERS) {
        if (re.test(prose)) raw.push(`${relative(DIST, f)} — ${what}`);
      }
    }
  };
  walk(DIST);
  if (raw.length) {
    console.error(`\n${raw.length} page(s) publishing raw markdown:\n`);
    for (const r of raw) console.error(`  ${r}`);
    console.error(
      '\nA page body interpolated its guidelines file without rendering it.\n'
      + 'Use `${renderMarkdown(md)}`, not `${md}`.\n'
    );
    process.exit(1);
  }
}

// ── Every component class on a page must have its stylesheet linked ──────────
// SITE_COMPONENT_CSS being one list stopped the three lists drifting from each
// other, but not from the pages: it is still hand-maintained, and a page that
// uses a component whose CSS is not in it renders as unstyled native controls.
// That shipped once for input.css and again for checkbox/radio/select, both
// times looking plausible enough in the build log to miss. This reads the
// built HTML instead: any `sr-<component>` class whose component directory
// exists in packages/web/src but is not linked is a build failure.
//
// Verified by removing 'radio' from the list and confirming the build fails.
{
  const componentDirs = readdirSync(resolve(ROOT, 'packages', 'web', 'src'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && existsSync(resolve(ROOT, 'packages', 'web', 'src', d.name, `${d.name}.css`)))
    .map((d) => d.name)
    // Longest first, so `bottom-nav` wins over `bottom` and `radio-group` maps
    // to `radio` only when no longer directory matches.
    .sort((a, b) => b.length - a.length);
  const linked = new Set(SITE_COMPONENT_CSS);
  const missing = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const f = resolve(dir, entry.name);
      if (entry.isDirectory()) { walk(f); continue; }
      if (!f.endsWith('.html')) continue;
      const html = readFileSync(f, 'utf8');
      // class attributes only — a class name inside a code sample is showing
      // markup, not rendering it, and must not drag in a stylesheet.
      for (const attr of html.matchAll(/\sclass="([^"]*)"/g)) {
        for (const cls of attr[1].split(/\s+/)) {
          if (!cls.startsWith('sr-')) continue;
          const dir = componentDirs.find((d) => cls === `sr-${d}` || cls.startsWith(`sr-${d}-`) || cls.startsWith(`sr-${d}_`));
          if (!dir || linked.has(dir)) continue;
          if (!missing.has(dir)) missing.set(dir, new Set());
          missing.get(dir).add(`${relative(DIST, f)} (${cls})`);
        }
      }
    }
  };
  walk(DIST);
  if (missing.size) {
    console.error(`\n${missing.size} component stylesheet(s) used but not linked:\n`);
    for (const [dir, where] of missing) {
      console.error(`  ${dir} — ${[...where].slice(0, 3).join(', ')}`);
    }
    console.error(
      "\nAdd them to SITE_COMPONENT_CSS. Without it the preview renders as an\n"
      + 'unstyled native control, which is easy to miss in a screenshot and\n'
      + 'impossible to miss for a reader copying the markup.\n'
    );
    process.exit(1);
  }
}

console.log('Website built to', DIST);
console.log('Pages:', pages.length, '| search entries:', searchIndex.length);
console.log('Tokens available:', colourEntries.length, 'colours,', spaceEntries.length, 'space,', radiusEntries.length, 'radius');

/** The first element carrying `cls` in `html`, with its children (tags balanced). */
function firstElement(html, cls) {
  if (!cls) return '';
  const at = html.search(new RegExp(`class="${cls}[ "]`));
  if (at < 0) return '';
  const start = html.lastIndexOf('<', at);
  const tag = html.slice(start + 1).match(/^\w+/)[0];
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = start;
  let depth = 0;
  for (let m; (m = re.exec(html));) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) {
      const out = html.slice(start, re.lastIndex);
      return out.length < 4000 ? out : '';
    }
  }
  return '';
}

// ── AI guide ─────────────────────────────────────────────────────────────────
// single-record-ai-guide.md, the file the "Working with AI" page offers for
// download. Hand-written rules (docs/ai/ai-guide-intro.md) plus sections
// GENERATED here from the same sources as the site: the token CSS, the
// component pages and their live examples, the icon set and the changelog.
// Generated so it cannot drift: a component that ships on the site is in the
// guide on the same build, with the markup the site itself renders.
function buildAiGuide() {
  const version = JSON.parse(readFileSync(resolve(ROOT, 'packages', 'web', 'package.json'), 'utf8')).version;
  const today = new Date().toISOString().slice(0, 10);
  const intro = readFileSync(resolve(ROOT, 'docs', 'ai', 'ai-guide-intro.md'), 'utf8').replaceAll('{{VERSION}}', version);

  // Tokens: every custom property in the light token file, with its note.
  const tokenLines = (file, test) => readFileSync(resolve(TOKENS, 'css', file), 'utf8').split('\n')
    .map((l) => l.match(/^\s*(--[a-z0-9-]+):\s*([^;]+);\s*(?:\/\*\*\s*(.*?)\s*\*\/)?/))
    .filter((m) => m && test(m[1]))
    .map((m) => `| \`${m[1]}\` | \`${m[2]}\` | ${(m[3] || '').replace(/\s*\(?DDR-\d+[^)]*\)?/g, '').replace(/\|/g, '/').slice(0, 140)} |`);
  const table = (rows) => `| Token | Light value | Use |\n|---|---|---|\n${rows.join('\n')}`;
  const colour = tokenLines('tokens.css', (n) => n.startsWith('--sr-color-') && !n.includes('critical'));
  const icon = tokenLines('tokens.css', (n) => n.startsWith('--sr-icon-'));
  const space = tokenLines('tokens.css', (n) => /^--space-\d+$/.test(n));
  const radius = tokenLines('tokens.css', (n) => /^--radius-(none|sm|md|lg|full)$/.test(n));
  const typeClasses = [...new Set(readFileSync(resolve(TOKENS, 'css', 'typography.css'), 'utf8')
    .match(/\.sr-type-[a-z0-9-]+/g))].map((c) => `\`${c.slice(1)}\``).join(', ');

  // React exports, by source folder.
  const reactIndex = readFileSync(resolve(ROOT, 'packages', 'react', 'src', 'index.js'), 'utf8');
  const reactFor = (dir) => [...reactIndex.matchAll(/export \{ default as (\w+)(?:, ([\w, ]+))? \} from '\.\/([\w-]+)\//g)]
    .filter((m) => m[3] === dir).flatMap((m) => [m[1], ...(m[2] ? m[2].split(/,\s*/) : [])]);

  // Components: one entry per component page on the site.
  const DIR_FOR = { button: 'button', table: 'table', toggles: 'switch', tags: 'tags' };
  const components = pages.filter((p) => p.file.startsWith('components/')).map((p) => {
    const slug = p.file.replace(/^components\/|\.html$/g, '');
    const dir = DIR_FOR[slug] || slug;
    const cssDir = resolve(ROOT, 'packages', 'web', 'src', dir);
    const classes = existsSync(cssDir)
      ? [...new Set(readdirSync(cssDir).filter((f) => f.endsWith('.css'))
        .flatMap((f) => readFileSync(resolve(cssDir, f), 'utf8').match(/\.sr-[a-z0-9_-]+/g) || []))]
        .map((c) => c.slice(1)).filter((c) => !c.startsWith('sr-type-') && c !== 'sr-visually-hidden')
      : [];
    const react = reactFor(dir);
    const lede = (p.body.match(/<p class="lede">([\s\S]*?)<\/p>/) || [])[1] || '';
    // The first live example small enough to read; long ones are left to the site.
    // Pages built as a configurator have no showcase, so fall back to the first
    // element in the page carrying the component's own block class.
    const example = (p.examples || []).find((h) => h.length < 4000)
      || firstElement(p.body, classes.find((c) => !c.includes('__') && !c.includes('--')));
    return `### ${p.title}

${stripTags(lede)}

- Website: ${SITE_BASE}${p.url}
${classes.length ? `- Classes: ${classes.slice(0, 40).map((c) => `\`${c}\``).join(', ')}\n` : ''}${react.length ? `- React: ${react.map((r) => `\`${r}\``).join(', ')}\n` : ''}${example ? `\nExample markup, as the website renders it:\n\n\`\`\`html\n${example.trim()}\n\`\`\`\n` : ''}`;
  });

  // Styled in the stylesheet but with no page of their own yet.
  const paged = new Set(pages.filter((p) => p.file.startsWith('components/'))
    .map((p) => DIR_FOR[p.file.replace(/^components\/|\.html$/g, '')] || p.file.replace(/^components\/|\.html$/g, '')));
  const unpaged = readdirSync(resolve(ROOT, 'packages', 'web', 'src'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && !paged.has(d.name) && !['assets', 'foundations'].includes(d.name))
    .map((d) => {
      const block = `sr-${d.name}`;
      const react = reactFor(d.name);
      return `- \`${d.name}\`: block class \`${block}\`${react.length ? `, React ${react.map((r) => `\`${r}\``).join(', ')}` : ''}`;
    });

  const patterns = pages.filter((p) => p.file.startsWith('patterns/'))
    .map((p) => `- **${p.title}**: ${stripTags((p.body.match(/<p class="lede">([\s\S]*?)<\/p>/) || [])[1] || '')} ${SITE_BASE}${p.url}`);

  // Demo patients: generated and checked by scripts/demo-patients.mjs.
  const demo = JSON.parse(readFileSync(resolve(ROOT, 'docs', 'content', 'demo-patients.json'), 'utf8'));
  const demoRows = demo.patients.map(({ display: d, tests }) =>
    `| ${d.name} | ${d.nhsNumber} | ${d.dateOfBirth} | ${d.genderIdentity} | ${d.address.join(', ')} | ${tests} |`);

  // What changed: the newest two sections of the changelog.
  const changelog = publicise(readFileSync(resolve(ROOT, 'CHANGELOG.md'), 'utf8'))
    .split(/\n(?=## )/).slice(1, 3).join('\n').replace(/^---\s*$/gm, '').replace(/^## /gm, '### ');

  return `${intro.trim()}

---

<!-- Everything below is generated by packages/website/build.mjs. Do not edit by hand. -->

## Version

- Design system packages: **${version}** (the version in the CDN links above)
- Guide generated: ${today}
- Changes listed as "Unreleased" below are on the website but not yet in the ${version} packages.

## Tokens

Colours change in dark mode; always use the token, never the value.

### Colour

${table(colour)}

### Spacing

${table(space)}

### Radius

${table(radius)}

### Icon size and colour

${table(icon)}

### Type

Use the classes ${typeClasses}. Each also exists as \`var(--sr-type-{name}-font)\` and
\`var(--sr-type-{name}-letter-spacing)\`. Body text is \`sr-type-body-m\` (16/24).

## Components

${components.join('\n')}

### Also in the stylesheet

These are styled and coded but have no website page yet. Check the class names
in the stylesheet before using them.

${unpaged.join('\n')}

## Patterns

${patterns.join('\n')}

## Demo patients

Fictional patients that pass the content rules. Use them, by name, instead of inventing patients.
Ages are as at ${demo.asOf}. NHS numbers start 999: test numbers never given to real patients.

| Name | NHS number | Date of birth | Gender | Address | Use it to test |
|---|---|---|---|---|---|
${demoRows.join('\n')}

## Icons

Use these names with \`iconMarkup(name)\`. Nothing else is in the set.

${iconNames.map((n) => `\`${n}\``).join(', ')}

## Recent changes

${changelog}
`;
}
