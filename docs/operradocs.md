# OperraDocs

OperraDocs integrates the Trackdocs documentation interface into OPPERA. Open it from the office rail or at `/docs`. No account or login is required. All pages are shared with everyone who can reach this OPPERA instance. Favorites are stored in each browser.

The interface uses the original Trackdocs SF Pro Rounded font files, locally bundled Solar/Fluent icons, document typography, cover presets, blue accent, and light/dark token values from `C:/Users/bayum/Downloads/trackboard/trackboard-fe`. These styles are scoped to OperraDocs. The brand name is `operradocs`.

Design direction: the existing Trackdocs documentation workspace, ENERGY 2 / RHYTHM 1 / MOTION 1. The 272 px sidebar, 56 px header, rounded page frame, template dialog, selection toolbar, document title, and page feed follow that source. Login, private pages, invitations, AI, and Yjs cursor presence are not included in this shared, anonymous module. Concurrent edits use revision checks; refresh to retrieve changes made in another browser.

## Run and store

- Development: `pnpm dev`. The startup script serializes concurrent starts and reuses healthy OPPERA servers on ports 3003/3004. Vite proxies `/api` and `/ws` to Rust.
- Production: `pnpm build:web`, then `pnpm build:server`. Start the resulting Rust executable from the `web` directory. Rust serves the built frontend, documentation API, and office WebSocket from one port (3004 by default).
- Data: `data/documentation-state.json`, saved by replacing a temporary file before publishing the new in-memory state. Set `OPPERA_DATA_DIR` to choose another directory for all office data. The archive is excluded from Git.
- A page retains up to 40 earlier content/title versions. Trashing and restoring a parent includes its descendants.
- JSON import accepts Trackdocs editor JSON or an OperraDocs JSON export. Unsupported block or mark types are rejected before import to avoid silently dropping content.

## Fixes and verification

- Fixed the editor render loop by keeping BubbleMenu configuration stable across transactions.
- Removed login screens, account endpoints, session enforcement, and the temporary password dependency.
- Added the missing documentation API to the Rust router and the development API proxy.
- Fixed dark dialog inheritance, mobile drawer dismissal, sidebar keyboard navigation, and the profile test's React lazy/Suspense mock.
- Renamed the interface, browser title, office rail action, and command action to OperraDocs.
- Reduced stage action groups to 36 px high with 30 px pill buttons and 16 px icons. Touch devices retain larger controls.

Validation: `pnpm build:web`; `pnpm test:docs`; all 15 existing unit-check scripts; `cargo test --locked --offline --manifest-path apps/server/Cargo.toml` (13 tests); two concurrent invocations of `node scripts/dev.mjs` (both exit 0 and reuse the active servers).

`pnpm test:docs` creates isolated data and starts its own Rust process on an available port. It checks anonymous access, malformed input, cross-origin mutation rejection, stale revisions, subtree trash/restore, retained versions, all four page templates, document editing and reload, selection formatting, slash commands, favorites, history, sharing, export/import, icons, covers, page width, search, themes, dialogs, mobile overflow, and persistence across server restart. It leaves screenshots in `.local/test-artifacts/operradocs/`.

The stage action bar was also checked in the live office: measured 245 × 36 px; all six buttons measured 30 px high with a 999 px radius. The website popover and navigation into OperraDocs were exercised. Screenshot: `.local/test-artifacts/screenshots/compact-stage-actions.png`.

## Design delivery gate

- Hard gate PASS: desktop and 390 px mobile browser runs completed without page errors, render loops, horizontal overflow, or lost saved content; keyboard search, slash selection, Escape dismissal, and sidebar controls were exercised.
- Purpose gate PASS: original Trackdocs blue marks primary actions and focus; original fonts/icons/tokens preserve the requested identity; glass is reserved for action buttons and floating menus, while reading surfaces remain solid.
- Liveliness PASS: ENERGY 2 / RHYTHM 1 / MOTION 1 follows the original work-tool layout; page title and content lead each editor screen; blue accents identify the primary action; whitespace separates document sections from navigation.
- Craftsmanship PASS: templates contain explicit writer placeholders; no fabricated claims, statistics, or testimonials were added; API failures have retry feedback, empty pages have a usable creation path, and in-flight saves are flushed before module navigation.
