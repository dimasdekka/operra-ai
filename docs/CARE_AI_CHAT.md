# Care AI chat

Public Care chat uses AssemblyAI LLM Gateway after the existing customer-matching step.
It does not fall back to the scripted operator demo when the provider fails.
The operator demo (`/v1/care/sessions/.../respond`) remains a separate deterministic test flow.

## Configuration

Set `ASSEMBLYAI_API_KEY` only in the backend environment (`apps/api/.env` locally).
Optional `ASSEMBLYAI_CHAT_MODEL` defaults to `claude-sonnet-4-6`, which supports tools.
The account must have access to the selected model. The quickstart model
`qwen3.5-4b-32k-fast` supports text completions but **not tools** and cannot run this flow.

Live check on 2026-09-10: the configured account could use Qwen text completions,
but Sonnet 4.6 and Gemini 2.5 Flash returned an account-access rejection. The live
order/refund/handoff smoke test is blocked until tool-capable model access is enabled.

Published tenant settings/knowledge and the last 20 conversation messages are sent
to the LLM Gateway. Drafts and other tenants' knowledge are excluded. Tool results
contain the matched customer's order/refund data. Obtain appropriate permission
before using real customer data; local tests use synthetic seed records.

## Boundaries

- Three concurrent chat turns per process; one active turn per session.
- Thirty turns per session, one-hour session age, six model rounds per turn.
- The model cannot choose tenant/customer IDs. Business tools enforce session scope.
- Model tools: order lookup, refund lookup, queue human review.
- General replies leave the conversation active; they do not automatically resolve it.
- Provider errors are explicit 503 responses, not synthetic successful answers.
- Customer matching is still a deterministic UI step, not free-form AI identification.
- Human review is a queue, not a connected human conversation or telephone transfer.

## Verification

`apps/api/scripts/check_chat_connection.py` tests a real completion without customer data.
`apps/api/scripts/check_care_chat.py` uses a temporary database and sends synthetic
customer/order/refund data to AssemblyAI. Run only with permission for that transfer.
Backend unit/integration tests stub only the model, while executing actual business tools.

Production still needs durable sessions, stronger customer verification, deployment-level
rate limits, consent/retention policy, and a complete live voice/chat acceptance test.
