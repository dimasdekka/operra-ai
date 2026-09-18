# Operra Sales — third slice

The user approved Sales after Care and Collect. Recruit and Procure remain unimplemented.

## Available workflow

Sign in as `arman@novatech.demo` with `operra-demo`, then open
`/workspace/departments/sales`.

Select a seeded lead → enter discovery notes → optionally request an AI draft →
review and edit the structured fields → confirm saving → review the qualification
score → confirm an internal follow-up request.

Manual entry works without AI. The AI draft uses AssemblyAI LLM Gateway with
`ASSEMBLYAI_DISCOVERY_MODEL` (default `qwen3.5-4b-32k-fast`). It sends notes only,
not the complete lead record, and does not require native tool calling. The UI
discloses this transfer. Invalid AI output is rejected rather than saved.

## Business boundaries

- `get_lead`, `record_discovery`, and `schedule_sales_call` use the audited executor.
- Qualification is a visible rules-based completeness/intent score, not a predicted
  conversion probability. The server computes it, not the AI or browser.
- Saves require human confirmation, a matching revision, and retry-safe request IDs.
- Tenant, role, actor, and agent-tool permissions are checked server-side.
- Uninterested leads cannot receive new follow-up requests.
- Follow-up is an internal request, not a sent email, booked calendar event, or call.
- Existing follow-up state survives discovery edits, preventing duplicate requests.
- Pending follow-ups can be completed or cancelled with a mandatory staff note.
  `resolve_sales_followup` records the outcome through the audited executor.
  Resolution is tied to a specific follow-up, company and lead; stale revisions,
  already-resolved requests and unauthorized roles are rejected. Retry IDs prevent
  duplicate writes. No external calendar or message is changed.
- The workspace shows the next action and pending request before discovery fields.
  Discovery notes and outcome notes use BoardUI multiline fields.

## Verification and remaining scope

Automated tests cover permissions, tenant isolation, draft validation, persistence,
confirmation, revision conflicts, idempotency, and qualification. AI draft tests
mock the provider; this Sales slice has not been verified in a real live call.

### Browser voice discovery

The Sales workspace now includes a browser voice sandbox for the selected lead.
Staff consent starts a microphone session; role-play uses the seed contact/company.
AssemblyAI asks discovery questions, prepares a structured draft, and waits for
staff approval after the call ends. All draft fields are displayed for review.
After the call ends, “Review and edit discovery” loads the voice draft into the
existing BoardUI discovery form. Staff can correct all fields before confirming;
there is no second AI request. Saving uses the draft's original lead revision and
the normal reviewed-discovery endpoint, with a fresh retry-safe request ID.
The voice session's direct-confirm flag is not used by this edited-save path.
A later attempt to approve the original draft conflicts rather than overwriting
the edited result. Saving refreshes qualification and action history.

Routes: POST `/v1/sales/leads/{lead_id}/voice-sessions`, GET
`/v1/sales/voice-sessions/{session_id}`, WS suffix `/voice`, POST suffix `/confirm`.
Only the originating Sales employee can inspect/approve the session. Sessions
expire after 15 minutes, run for at most 10 minutes, and share three concurrent
voice connections with Care/Collect. Single-use tokens and exact Origin checks
protect the WebSocket. Five recent sessions per employee and 30 per feature/process
are allowed. The model cannot call the save endpoint or schedule follow-ups.

`SalesVoiceTools` validates contact matching and discovery fields. Evidence is
required, but caller agreement/evidence accuracy still needs human review.
Unknown values remain unknown. Revisions, withdrawals, interruptions and abnormal
disconnects invalidate drafts. Saving uses the original lead revision and audited,
retry-safe `record_discovery`; concurrent edits produce 409 rather than overwrite.
Leads already marked not interested cannot start a new voice session.

Collect and Sales reuse `integrations/assemblyai/staff_voice.py` and
`features/voice/staff-voice-panel.tsx`; their business tools and review content stay
separate. No extra service or library was introduced. Session drafts and transcripts
are not durable; completed discovery and tool audits are persisted in SQLite.

Provider-mocked transport/approval tests and TypeScript pass. Actual microphone
and provider acceptance for Sales remains unverified. Calendar/CRM integrations,
external outreach, and outbound telephony remain unimplemented. Browser voice is
not a production customer identity or calling system.
