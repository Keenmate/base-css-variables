# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

`@keenmate/base-css-variables` is a **single-file, zero-build npm package**: `base-variables.css`
defines the shared `--base-*` CSS custom-property contract consumed by all Keenmate web
components (web-multiselect `--ms-*`, web-daterangepicker `--drp-*`, web-grid `--wg-*`,
web-treeview, …) and by `@keenmate/pure-css` / `@keenmate/pure-admin-core`.

There is no build, lint, or bundle step. Editing the CSS *is* the work; publishing is
`npm publish` (prepared by `/publish`). The package ships `base-variables.css` + `README.md` +
`CHANGELOG.md` + `LICENSE` + the five reference docs (`docs/usage.md`, `theming.md`, `variables.md`,
`examples.md`, `accessibility.md`), plus the component check `bin/check-contract.mjs` + `renames.json` +
`testing/parity.mjs` (see the `files` field) — the examples site, tests and `docs/design-decisions.md`
are repo-only. The README is a slim landing page (rulebook readme-structure, ≤ 400
lines); reference content goes in `docs/`.

**CHANGELOG / What's New format (rulebook canonical, since the devkit rc10 conversion):** headings are
`## [X.Y.Z] - YYYY-MM-DD` (plain ` - `, not an em-dash); the topmost heading without ` [PUBLISHED]`
is the WIP section — add to it, or create the next version's heading on the first edit after a
release. README keeps the two newest `## What's New in vX.Y.Z` sections (with the `v`). `/publish`
owns the release steps.

**Component check (shipped):** `bin/check-contract.mjs` (`npx base-contract-check src`) is run by
components (devDependency) in their build: C1 unknown `--base-*` reads or sets, C2 input fallbacks ≠
contract default, C3 derived fallbacks that are literals instead of formulas. It parses
`base-variables.css` itself — no second token list. **When you rename or remove a token, add it
to `renames.json`** (old → new, version) so the check tells components what to use. Unit tests:
`npm run test:check` (`test/check-contract.test.mjs`, `node:test`). Its runtime twin, also
shipped: `testing/parity.mjs` (`contractParity(page, …)`) — components call it from their own
Playwright e2e to compare every color token standalone vs. with the contract (light / dark, plus
an accent-override pass).

**Design decisions:** `docs/design-decisions.md` (repo-only) explains *why* the contract is built
the way it is — the paths taken and the ones turned down — plus the mistakes found in components
and the open questions. Read it before changing token structure; add to it when a decision is made.

**Examples + e2e (repo-only, dev-time):** the examples site uses the shared
`@keenmate/web-components-devkit` (registry library, port block 15300; config in
`package.json#kmwc`). Pages are root `examples-*.html` **fragments** (`kmwc:title` meta, one `.card`
+ `<h2>` per chapter, `kmwc:entry none` — there is no JS entry) plus the `index.html` landing;
every chapter heading starts with its page code and number, `<h2>TH01 · …</h2>` (TH theming, LD light / dark,
RO roles, SU surfaces, FO forms, IS item states, SZ sizing, IC icons, MO motion, LO loader, VA variables; design
notes: DE derived, FS fill states, RS role steps, DT drop target, CO contrast), so the user can point at one. Feature pages
come first in the index; the design notes carry a "Design note" badge. `examples-mock.css` / `examples-mock.js`
hold the shared mock app (plain CSS reading only `--base-*`), the vendor component loader and `resolveColor()`.
Run `npx base-contract-check examples-*.html examples-mock.*` after editing a page;
the devkit adds the layout, theme switch, chapter nav and copy-links. `npm run dev` serves them on
:15300; `vite.config.ts` also mounts the *local* builds of the sibling repos
(`../web-treeview/dist`, `../web-multiselect/dist`, `../pure-admin-themes` → `/lib/*`; without a sibling
checkout the two components come from their npm devDependencies) so the
pages show real components reading this checkout's tokens. Not `/vendor/`: the devkit's nginx.conf
drops any path containing `vendor` (anti-probe rule). The kit chrome reads `--base-*` too, so
a page that overrides a token re-themes its own chrome — scope demo overrides to the demo element
when that gets in the way. The examples container image (`make image-build` / `image-run`, port 15310)
uses the devkit's generated `Dockerfile`, `nginx.conf` and `.dockerignore` (`npx kmwc sync` — it skips
this repo's own `Makefile` and `CLAUDE.md`, see `kmwc.sync.skippedFiles`); the examples build copies the
two components into `dist-examples/lib/` (the npm builds in the image); pure-admin-themes isn't on npm,
so picking a pure-admin theme on examples-derived does nothing in the image. `npm run test:e2e` (Playwright,
`e2e/`) locks the item-state contract against the reference list *and* both components, and
the derivation contract (inputs → derived, `.base-scope`, removed names);
component specs skip when a sibling build is missing — run `npm run build` in those repos
first. One-time: `npm run test:e2e:install` (chromium, firefox, webkit). Makefile wrappers: `make setup` (deps + browsers +
sibling builds), `make build` (rebuilds the two sibling components — *not* this package),
`make dev`, `make test`, `make test-headed`.

## The core architecture: this file is the canonical contract

`base-variables.css` is the **single source of truth** ("LAYER 0" / the "one knob"). Everything
downstream derives from it and must not define a parallel source of truth:

- `@keenmate/pure-css` **mirrors this exact token list into SCSS** (`$base-*`), adds theme
  derivation + `.pc-mode-*`, and emits each `--pc-*` as `var(--base-*, <fallback>)`.
- `@keenmate/pure-admin-core` builds component tokens on top of `--pc-*`.
- Keenmate web components read `--base-*` directly with inline fallbacks
  (e.g. `--ms-accent-color: var(--base-primary-color, #3b82f6)`).

Because every downstream token is `var(--base-*, …)`, overriding **one** `--base-*` at runtime
re-themes pure-admin *and* the web components together. `docs/theming.md` → "The layer pipeline"
traces this end-to-end for the primary color — read it before touching token structure.

**Consequences for any edit:**
- **Do not add a token here that pure-css lacks, or remove/rename one it mirrors, without keeping
  pure-css in sync.** The two lists must match. This constraint is stated at the top of the CSS file.
- Naming is intentionally **not 1:1** with component variables (`--ms-primary-bg` reads
  `--base-hover-bg`; `--drp-primary-bg` reads `--base-main-bg`). Don't "fix" a name to match a consumer.
- When you add/change/remove a `--base-*` token, update the **Variable reference tables in
  `docs/variables.md`** to match — they are hand-maintained documentation, not generated.

## Token conventions (follow the existing patterns)

- **Default theme is pure-admin "Corporate"** (slate surfaces, cyan info) **with a blue-500 primary
  `#3b82f6`** (since 2.0.0-rc05; Corporate's sky `#0ea5e9` read too light as text and on its own tint).
  Light values = Corporate light mode, dark = Corporate dark mode.
- **Inputs vs derived (2.0.0):** `:root` holds the hand-set INPUTS (main/page bg, text-color-1,
  role colors, role text colors, overlay, shadow color, palette) plus the
  non-color tokens. Every token calculated from another lives in the second block,
  `:root, [data-theme], .base-scope { … }` — formulas (`color-mix`, OKLCH relative colors), so a
  re-themed scope recalculates. A new derived token goes there, never as a pasted literal.
  `examples-derived.html` compares the formulas against the compiled pure-admin themes;
  `examples-fill-states.html` shows text on fills (WCAG 2 vs APCA pick) and button hover / press states;
  `examples-contrast.html` shows the contrast limits (focus color 3:1, primary text 4.5:1 for any primary);
  `examples-variables.html` lists every token in groups (input / derived, light + dark values).
- **What belongs here (three categories):** INPUTS = what a theme decides (keep few);
  DERIVED = shared formulas for anything more than one consumer asks (hover / active steps,
  tints, text levels, text on fills…) — free to grow, a theme never sets them; COMPONENT tokens =
  one component's design choices (button state fill / text / border, variants) — they stay in the
  component (`--pa-btn-*`, `--drp-button-apply-*`) and default to the contract. Promote a
  component token into the contract (as a derived default) when a second consumer draws the same
  thing. Don't add per-state button tokens here. `docs/theming.md` → "What belongs in the contract".
- **Light/dark** is done with CSS `light-dark()`, driven by `color-scheme`. `:root` sets
  `color-scheme: light dark` (auto/OS). `[data-theme="light"|"dark"]` blocks force a mode on a
  subtree. Mode-invariant tokens (icons, spacing/shadow/motion/z-index scales, typography
  multipliers, brand palette slots) are plain single values, not `light-dark()`.
- **Loader:** one loader for the app and every component — `--base-loader-icon / -rotate /
  -duration / -size`, drawn as a mask + rotate animation (`docs/variables.md` → Loader). Its duration is the
  one exception to the four speeds and slows (never stops) under reduced motion. `e2e/loader.spec.ts`
  runs in Chromium, Firefox and WebKit, as do `e2e/motion.spec.ts` and `e2e/contrast.spec.ts` (the only three specs in the firefox / webkit projects).
- **Motion:** components use only the four `--base-duration-*` speeds and the `--base-ease-*`
  easings (no one-off durations; snappy over animated). Motion off: the durations at `0s` in CSS,
  or the shortcut `data-motion="none"`. Motion levels `[data-motion="none|snappy|smooth"]` (one
  rule per level, selector alone at the start of its line) set the four speeds and
  `--base-scroll-behavior`; web-components-core ships the same values (`MOTION_PRESETS`) and its
  `motion.test.ts` compares them with this file — change both together. `prefers-reduced-motion`
  zeroes the durations on `:root, [data-motion]` in its own `@media` block, which must come after
  the levels so the OS beats even `smooth`. The loader is not part of the levels.
- **Unitless multipliers:** font sizes, radii, input heights, and the spacing scale are stored as
  bare numbers, combined by consumers as `calc(var(--base-…) * var(--base-rem))` (`--base-rem: 10px` since 2.2.0 —
  px on purpose, not a rem: design-decisions §11).
  Keep new sizing tokens unitless to match.
- **Aliases** point back via `var()`: `--base-icon-clear`/`-remove` follow `--base-icon-close`.
  2.0.0 removed the `accent` ↔ `primary` pair — `primary` is the only name.
- **Role color model** (primary/secondary/success/danger/warning/info): **every role has the same
  seven tokens** — keep it that way when adding a role or a step. `-color` = vivid fill identity
  (also the solid fill); `-color-hover`/`-active` = darker steps; `-bg-subtle`/`-bg-subtle-hover` =
  the tint (a `color-mix` of `-color`, so it follows it); `-text-color` = role as foreground on a
  surface (input for the status roles, derived for primary / secondary);
  `--base-on-<role>-text-color` = readable text *on* the fill (derived: black or white by APCA
  contrast, so it follows the fill). Disabled is not a role step: one `--base-disabled-opacity`
  for everything. Derive from the source token with `var()` / `color-mix()` — never paste its literal.
- **Names state their type (2.0.0):** a token ends in what it is — `-color` (any color value),
  `-bg` (background color), or the CSS shorthand it feeds (`-border`, `-outline`, `-box-shadow`),
  e.g. `--base-input-text-color`, not `--base-input-text`. Item states are `-bg` / `-text-color` /
  `-outline`; `-outline` tokens are drawn inset by `--base-outline-width`.
- **Surface elevation ladder:** `page` < `subtle` < `main` < `elevated`; `hover`/`active`/`disabled`
  are the interaction-state axis. Role-specific surfaces (`--base-input-bg`, `--base-dropdown-bg`,
  `--base-tooltip-bg`) default into this scale but stay distinct tokens so they can be retargeted alone.
- **Icons** are inline `data:image/svg+xml` (Lucide glyphs), rendered by consumers via
  `mask: var(--base-icon-*); background: currentColor`.

## Related repos

- `@keenmate/pure-css`, `@keenmate/pure-admin-core` — downstream consumers described above.
- `@keenmate/theme-designer` (github.com/keenmate/theme-designer) — generates `--base-*` values
  from 3 input colors.
