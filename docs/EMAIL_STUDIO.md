# Email Studio

Route: `/workspace/email`. Care, Collect and Sales share a tenant-scoped studio;
each employee can access only the templates/drafts of their own departments.

## Implemented

- Editable plain-text subject/body templates, persisted per company and feature.
- Optimistic template revision checks prevent overwriting another staff edit.
- Append-only template history is available through authenticated
  `GET /v1/email/templates/{feature}/history?before=REVISION` (50 per page).
  Each new save records subject, body, actor and UTC timestamp atomically.
  Existing templates are backfilled with unknown timestamps rather than invented
  save dates. The workspace exposes paginated history and a safe restore flow:
  an older version loads into the editor, then Save creates a new revision instead
  of overwriting the audit trail.
- Explicit variables: `name`, `reference`, `summary`, `company`. Unknown/missing
  variables and multiline subjects block rendering. React renders previews as text.
- Manual reviewed-data entry, server-side preview, immutable approval drafts.
- Optional source binding: Care orders, Collect invoices and saved Sales discovery.
  Bound values are re-read server-side (client-provided values are ignored).
  Source fingerprints are checked during preview, draft creation and immediately
  before sending. Changed records require a new draft. Non-overdue invoices and
  uninterested/unreviewed leads are blocked in the bound workflow.
- Test draft addressed to the signed-in user's email; approval is still required.
- Approval/send and cancellation, actor/approver IDs, timestamp and durable status.
- Atomic claim before SMTP prevents a second click or network retry sending twice.
- STARTTLS SMTP adapter with certificate verification, server-only credentials.
- `accepted` means SMTP acceptance, not delivery/read. Errors after claiming become
  `delivery_unknown`; they must not be blindly retried. A process crash can leave
  `sending`; check provider records before any manual recovery.

## Connect a sender

An administrator configures `OPERRA_EMAIL_TRANSPORTS` in the API environment as a
JSON object keyed by the exact company ID. Example shape (not real credentials):

```json
{"company-id":{"host":"smtp.example.com","port":587,"username":"account","password":"APP_PASSWORD","from":"support@example.com","allowed_recipients":["your-test-inbox@example.com"]}}
```

Use a sender/domain authorized by the provider; complete its domain verification
outside Operra. This is a server configuration, not a verified-connection badge.
Restart the API after editing its environment. Never use a NEXT_PUBLIC variable.
From `apps/api`, run `python scripts/check_email.py COMPANY_ID` using the project
virtual environment to test TLS and SMTP authentication without sending an email.
Success does not verify sender-domain authorization or actual inbox delivery.
No credentials were configured and no external emails were sent during development.
Exact recipient allowlisting is mandatory while public demo login credentials are
in use. Never expose this sandbox as production authentication. A pilot send limit
also applies. Manual drafts cannot verify invoice status or customer consent;
use bound records for source checks, and only allow internal test inboxes for now.

## Deliberately not enabled yet

This initial slice is **manual, one-to-one operational correspondence**. Source
automated event triggers, scheduled workers, suppression/unsubscribe
lists, delivery/bounce webhooks, reply inbox integration and provider setup UI
are not implemented. Do not use for bulk marketing.
Source-bound drafts read existing local records; these records are still sandbox
data, not CRM synchronization. Invoice/lead recipient addresses are entered manually.
To enable automatic sending safely, add authenticated production users, recipient
verification, suppression rules and event deduplication. The current source check
is not an atomic transaction with SMTP; do not treat it as an automatic scheduler.

## Verification

`apps/api/tests/test_email_studio.py` covers authorization, tenant separation,
template validation, revision conflicts, idempotent draft creation, explicit
approval, absent configuration, duplicate send rejection and uncertain delivery.
SMTP is mocked in tests; delivery needs a company connection and a real test inbox.
