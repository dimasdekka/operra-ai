# Operra Collect — second slice

## Operational roadmap (24 September 2026)

Execution order and current status: [PROJECT_EXECUTION_PLAN.md](PROJECT_EXECUTION_PLAN.md).
Latest backend evidence and remaining checklist: [PROJECT_EXECUTION_PLAN.md](PROJECT_EXECUTION_PLAN.md).
Historical baseline/browser evidence: [M0_EXECUTION_REPORT.md](M0_EXECUTION_REPORT.md).
See [PRODUCT_WORKFLOWS.md](PRODUCT_WORKFLOWS.md) for the complete target customer/staff
journeys, lifecycle migration, data/API contracts, delivery and payment boundaries,
implementation order, and acceptance gates. Those future workflows are not yet
implemented by this slice.

The invoice-scoped `/collect` portal is implemented for demo use: customer
submissions, receipt/history, staff review/reply and link revocation persist in
SQLite. Dispute submission → Finance reply → customer history and link revocation
have been exercised in the browser with synthetic data. A bearer link is not
verified billing identity. Payment claims never reduce the invoice balance.
Reopening a reviewed outcome resumes collection; it does not correct an invoice.

The staff workspace now includes an open-task queue across invoices, backed by
GET `/v1/collect/tasks`. It includes follow-ups, corrections and escalations that
have no resolution in the same tenant and invoice. Follow-ups are ordered by due
date; each entry opens the matching invoice's Tasks tab. Loading and failed loads
are distinct from an empty queue. Task closure remains a handling record, not an
invoice correction or payment. Assignment, filtering and pagination remain future
work. Queue tests cover response shape, tenant isolation, persistence, ordering,
authentication, and single route registration.

The user approved starting Collect while independently testing Care. This supersedes
the earlier Care-only implementation order, but does not authorize the other agents.

## Implemented: operator-assisted business workflow

Finance manager or Executive signs in → Finance → selects a seeded invoice →
records an explicitly confirmed payment promise or a payment blocker → sees the
persisted invoice status and activity after saving.

Use the demo Finance account `dimas@novatech.demo` / `operra-demo`.
Workspace: `/workspace/departments/finance`.

Six tools use the shared executor, permissions, audit log and event bus:

- `get_invoice`
- `record_payment_promise`
- `create_invoice_dispute`
- `schedule_followup`
- `request_invoice_correction`
- `escalate_to_finance`

Collect has its own SQLite tables in the existing database. Startup initializes
and migrates schemas; explicit demo provisioning into a new database supplies sample records.
Existing databases are never auto-seeded or reset. There is no new service or database.
Collect schema uses immutable versioned migrations. As of 26 September, v3
backfills separate promise/dispute records after a locked history check, while
preserving invoice/action rows and their ordering. Staff and portal writes maintain
the lifecycle records transactionally; startup rejects history/storage drift.
Migration v4 now reads active lifecycle records for staff list/detail, task snapshots,
and customer invoice views, preserving API shape and balances. Legacy status remains
a written compatibility/consistency field. The two-party dispute/reply/reopen browser
flow passed on a fresh synthetic v4 database. Payment ledger and complete
amendment/resolution lifecycles remain pending. Back up existing databases before
startup; see OP-04b in the execution plan for migration and recovery boundaries.
Care's activity stream excludes Collect events so support-only roles do not receive
Finance action data. Staff HTTP access requires explicit read/outcome/reopen/task/
access-management/customer-review capabilities; Finance Manager or Executive must
also have the Finance department and nonempty user/company identity. Voice checks
the outcome capability and session ownership. Tenant and actor IDs come from the
authenticated user, never from the browser. This policy is not persistent company
membership or production authentication. Staff sessions now persist with expiry
and server-side logout; old stateless cookies require login again. Latest backend
suite is recorded in the execution plan. Auth v2 now resolves the current membership
profile and blocks disabled staff; Executive status APIs revoke their sessions.
Executive member-management UI now provides search, reviewed disable/enable and
stale-change recovery; invitations remain pending. Active voice connections are
not automatically closed on logout or disable. Auth v1 sessions require login again
after the membership migration.

## Business rules

- Monetary amounts use integer cents, not floating-point currency.
- Promises must be explicitly confirmed, positive, no greater than invoice balance,
  and dated today or later. They do not mark money as received.
- One outcome per invoice in this slice. Amendments require a later Finance review flow.
- Disputes record a reason for review; they do not rewrite invoice/PO values.
- Atomic action IDs make retries safe; conflicting reuse is rejected.
- Action history identifies the employee recording the outcome, not a simulated AI.
- Invoice seed dates are fixed. No fabricated "today" KPIs are displayed.

## Still pending

### Voice tool foundation

`voice_tools.py` now provides an invoice-scoped bridge constructed by an
authenticated Finance employee. It supports company/PO matching, invoice lookup,
and proposing a payment promise. Proposals do not mutate the invoice. Only the
originating employee can confirm the latest proposal through an application-only
method; confirmation is deliberately not exposed as an AI tool. Confirmation
uses the existing audited business executor and retry-safe repository writes.

The bridge is now connected through `voice.py` and the Finance invoice's
`CollectVoicePanel`, using the shared ManagedVoiceAdapter and installed BoardUI
buttons. This is explicitly a browser role-play sandbox, not an outgoing call.
Company name/PO matching is not production-grade identity verification.
Audio and scoped invoice results are sent to AssemblyAI only when started.
The employee must finish the call before reviewing and saving a proposal.
New caller speech invalidates the draft; the AI can also discard it explicitly.
An attempted revision also invalidates the old draft even if the new amount/date
fails validation. Replaying a withdrawn or replaced proposal's tool call cannot
revive it or return a misleading successful proposal; a fresh agreement and
new proposal are required. A duplicate of the current proposal remains retry-safe.
Interrupted replies, unexpected provider disconnects, and browser disconnects
also invalidate drafts. End the call normally to preserve a reviewable proposal.
If another employee records an invoice outcome before approval, confirmation and
its retries return a conflict instead of overwriting that outcome or reporting success.
Saved outcomes refresh the invoice and its action history.

Session endpoints: POST `/v1/collect/invoices/{invoice_id}/voice-sessions`,
GET `/v1/collect/voice-sessions/{session_id}`, WS suffix `/voice`, POST suffix
`/confirm`. Sessions require employee cookies, owner/tenant scope and single-use
tokens; WebSockets also check Origin. TTL is 15 minutes and call duration is
10 minutes, with three concurrent connections shared with Care. Drafts are
in memory and expire or disappear on restart. Transcripts are browser-local.
Tests cover no-write-before-approval, role/company/invoice scope, replaced drafts,
duplicate tool calls, invalid amounts/dates, and confirmation retries.

This is **not yet an end-to-end AI collections caller**. No calls, emails, payments,
discounts or invoice corrections are sent or executed.

Next: actual microphone/provider acceptance testing, stronger customer identity,
then delivery and resolution of the recorded internal requests.
Correction requests, dated follow-up requests and Finance escalation are now recorded
with confirmation and audit history. They do not send notifications, run a scheduler,
or change invoice amounts or PO values.
Keep AssemblyAI behind the adapter and verify actual model access before enabling
AI controls. Collection customer data has not been sent to an external AI provider.

## Verification

### Internal task closure

Finance staff can now review and close follow-up, PO-correction, and escalation
requests from Recorded activity. The BoardUI review panel requires a handling
note and explicit completed/cancelled confirmation. The original task is retained;
an append-only `task_resolution` action records the actor, time, note and status.

POST `/v1/collect/invoices/{invoice_id}/tasks/resolve` accepts `request_id`,
`task_id`, `status` (`completed` or `cancelled`), `note`, and `confirmation: true`.
It uses the audited `resolve_collection_task` business tool, not a voice model tool.
The server assigns tenant/actor. Resolution is invoice-scoped and transactional:
identical retries return the same result, changed retries or another resolution
conflict. Promises and disputes cannot be closed with this endpoint.

Closing a request records work handled by staff; it does not execute a PO change,
send a message, record received payment, or change any invoice field. No new
database or service is introduced. The activity view shows the closure note;
dedicated task filtering/assignment is not included in this increment.

Backend tests cover role/tenant isolation, agent tool separation, monetary/date
validation, disputes, persistence, idempotent retries and preservation of Care data.
Restart the backend after completing any ongoing Care test to register the new routes.
Transport regression coverage also checks wrong tokens, used sessions, shared
capacity, expiry, active-call approval, interruption, and provider disconnects.
