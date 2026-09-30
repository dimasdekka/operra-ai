# M0 execution evidence

Updated: 25 September 2026. Scope: safe local startup, demo isolation, and Collect regression/acceptance checks. This is not a production release or completion of the full execution plan.

## Reading this report after Collect v4

This is historical M0 evidence, not the latest full-suite result. The current
[execution plan](PROJECT_EXECUTION_PLAN.md) records **437 backend tests passed**
after auth memberships v2 (following sessions v1 and Collect read cutover v4),
rerun on 29 September in 71.32 seconds with one existing deprecation warning.
The backend auth increment had no new browser acceptance. A separate Members UI
increment on 29 September verified Executive disable/enable, disabled login denial,
restored Finance login, Finance route denial, and stale two-tab conflict recovery on
a synthetic database. Members list and review use existing BoardUI components;
360/768 layouts were visually inspected and measured without horizontal overflow.
The initial production build in `.next-members-check` was stopped after more than
seven minutes compiling and roughly 10 GB worker RAM. A later Phosphor import
optimization reduced traced icon-module entries from 4,541 to 118 and compiled in
23.4 seconds. A logged rerun completed with exit 0, type validation, and 13 static
pages (15-second compile). Local production HTTP smoke checks passed for home,
login and Members; this is not a repeat of authenticated browser acceptance.
Typecheck and 12 existing frontend tests passed. See the current plan for details.
1440 DOM width was checked, but the viewport screenshot was clipped by the browser
capture surface; this is not full desktop visual acceptance. Invitations and
production identity remain unfinished. Disabled members lose their sessions atomically. The v2 upgrade revokes
pre-membership sessions once and requires login again. Startup now runs versioned migrations,
including validated promise/dispute backfill, and checks lifecycle/audit parity;
it still never automatically resets or seeds data. API/UI reads now use active
lifecycle records. The v4 browser dispute/reply/reopen flow passed on a separate
synthetic database; no operational database was migrated. Older test counts below
remain dated evidence, not full UI acceptance.

## Follow-up acceptance (25 September)

- Care account direct navigation to Finance shows the forbidden-role page, without invoice details. Finance login opens its invoice workspace.
- Customer keyboard flow exercised: End selects Ask Finance; Tab reaches Review request; Enter opens review; focus moves to the review heading; Tab reaches confirmation; Enter saves and focus moves to the receipt heading. The saved request appears in history and the staff pending queue.
- Finance revoked invoice links through the confirmation UI. Customer Refresh history then removed all invoice details and showed the expired/revoked recovery message. Reload showed the private-link entry state, without the previous invoice.
- Tablet portal inspection verified `window.innerWidth=768`, content width 758 and client width 758 (scrollbar accounted for). Other attempted viewport overrides on newly created staff tabs did not apply; they are not counted as successful 360/1440 checks.
- Fixed a discovered navigation accessibility defect: the offscreen mobile sidebar remained in the accessibility tree. Closed navigation now uses visibility hiding below desktop, Enter opens it and focuses Close navigation, and Escape closes it and returns focus to Open navigation. The corrected accessibility tree and focus transitions were checked in the browser.
- Added an API role matrix covering all six demo roles against real synthetic pending requests: Finance/Executive can read, issue links, review and revoke; Care/HR/Procurement/Sales cannot. Rejected operations preserve both pending requests and active customer access; accepted operations retain the authenticated actor.
- Portal suite after these changes: **63 passed**, one existing Starlette/httpx deprecation warning (32.32 seconds). TypeScript check after the navigation fix: **passed**. Final production build after this fix: **passed**, including type validation and all 12 static pages; isolated output `.next-check`.
- Full backend rerun: **262 passed**, one existing deprecation warning (98.94 seconds). OpenAPI inventory: 64 paths / 64 operations, including 20 Collect paths. This count is inventory evidence, not a full authorization audit.
- Documentation navigation now starts in PROJECT_EXECUTION_PLAN, with M0 evidence linked separately. Historical handoff/setup claims are explicitly marked; no historical files were deleted.

The development server restarted once at its configured Node memory threshold while compiling another route. Browser checks resumed after recovery using the same synthetic database. This is not evidence of production-runtime stability or a completed load test.

## Implemented

- API startup creates schemas without inserting demo records or resetting data. Missing sample customers no longer trigger a reset.
- Demo provisioning is explicit: from `apps/api`, run `../../.venv/Scripts/python.exe -m app.seed_demo --database <new-path.db>`, then set `OPERRA_DATABASE_PATH` to that path. The parent directory must exist. Existing paths are refused, including empty files; there is no force option. A provisioning failure can leave the newly created file for inspection.
- Production mode validates the authentication secret and HTTPS web origin, disables demo login/token verification, and does not mount public demo routes. Real identity-provider integration is still pending; this mode intentionally refuses access rather than pretending to provide production authentication.
- Collect customer-response loading uses its own request state, search distinguishes no results, Customer-tab state survives tab switches, and reopening requires the current recorded outcome.
- Action ordering now uses insertion order for timestamp ties, consistent with the server's stale-outcome check.
- BoardUI components and semantic tokens were retained for UI changes; no separate visual system was introduced.

## Evidence

Automated checks performed during this increment:

- Full backend suite: 256 passed, one Starlette/httpx deprecation warning. Follow-up focused tests cover subsequent changes.
- Frontend behavioral tests: 13 passed (managed voice, voice evidence, dev ports).
- Focused startup-safety and Collect portal suite after final backend changes: 75 passed, one deprecation warning (28.43 seconds).
- TypeScript check passed. Final Next.js production build also passed, including type validation and generation of all 12 static pages, using isolated output directory `.next-check`.
- Latest-outcome timestamp-tie regression: passed.

Browser acceptance used a separate synthetic database, `.codex-tmp/milestone-zero-browser.db`, not the existing application database:

1. Finance issued an invoice-specific customer link.
2. Customer opened the portal, submitted a dispute through review and confirmation, and saw a pending receipt/history entry.
3. Finance refreshed its queue, accepted the dispute with a reply, and saw the invoice become disputed.
4. Customer refreshed history and saw both the accepted decision and Finance's reply.
5. Finance reopened collection with an internal note; the invoice returned to overdue. The balance remained USD 14,800 throughout.
6. Customer access continued after staff logout, independently of the staff cookie.
7. Customer portal was inspected at 360px viewport width, including receipt/history; no page-level horizontal overflow was observed. Desktop Finance and portal were also inspected.

No real email, payment, or provider delivery was performed. Browser observations are manual acceptance evidence, not a persisted automated browser suite.

Runtime used: Python 3.14.3, Node 24.19.0, Next.js 15.5.23. This does not establish compatibility with every supported runtime.

## Remaining gates

- Forbidden Care→Finance navigation, revoked links, tablet portal layout and the keyboard request/navigation flows above are now checked. Full multi-role browser coverage, staff 360/768/1440 layout matrix, zoom 200%, light/dark combinations and broader accessibility/UAT remain outstanding. No WCAG compliance claim is made.
- OP-01 baseline is recorded, not an exhaustive review of every legacy feature. OP-02 has implementation and regression coverage. OP-03's primary submission/review/reload/revoke path is verified; broader release UI acceptance is still partial.
- Production identity and broader access acceptance, real customer verification,
  delivery/reconciliation, and pilot gates remain in the execution plan. Versioned
  Collect migrations, v3 backfill, v4 read cutover and recovery helpers now exist;
  remaining domain/table migrations and operational recovery drills are unfinished.
  A shareable bearer link is not proof of billing identity.
- M0 is not marked fully complete. Continue remaining acceptance checks before advancing the release gate; M1 domain/data work is the next implementation milestone.

Graphify's code graph was refreshed after code changes. AST-only updates do not refresh document semantics; community names may be generated from hubs when prior labels no longer match.
