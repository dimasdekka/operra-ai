# Care voice demo

## Product-guide entry (13 September update)

`/demo` now starts with a light product introduction, not the customer role-play.
The UI composition is inspired by the publicly inspected https://handhold.io/
demo: narrow conversation column, large presentation area and bottom controls.
No Handhold logos, videos, proprietary scripts or stylesheets are bundled.
Existing BoardUI buttons/inputs are reused. `demo-theme.css` is scoped so staff
workspaces retain their theme.

`POST /v1/public/demo/ask` calls the existing server-only AssemblyAI LLM Gateway
with fixed public product context and no business tools or repository access.
Responses select only overview/care/knowledge/teams. Inputs, output and history
are bounded; public requests have a per-process 20/minute cap and two concurrent
completions. These are hackathon limits, not distributed abuse protection.

Optional browser speech synthesis reads the response; this is explicitly NOT
the AssemblyAI managed voice session. Free-form microphone interaction for the
product presenter, audio-aligned streamed subtitles, remote browser streaming,
and automatic product navigation remain unimplemented. Care is entered via a
separate button and retains the existing microphone disclosure and adapter.
Provider errors are shown, never replaced by a scripted AI response. Presentation
topic buttons remain available independently of the AI service.

Backend coverage: `test_product_demo.py` checks routing allowlist, errors,
request bounds, origin checks and rate budget with mocked provider completions.

Local browser check on 13 September: entry and topic UI render. A real guide
request reached the backend but the provider adapter reported `ConnectError`,
returning 503. Live AI presenter success has NOT been verified. Do not describe
the mocked endpoint tests as live-provider acceptance.

## Care session

Added 13 September 2026. Entry: `/demo`, linked from the landing hero.

The Handhold-inspired layout pairs the existing AssemblyAI Care conversation
with a larger record view. This is a customer role-play, not a separate AI
presenter or an autonomous browser-driving agent.

- No email collection or employee login is required.
- Microphone capture starts only on Start voice call, with the existing disclosure.
- Existing public Care session, tenant scope, provider adapter and audited tools
  are reused without new backend permissions.
- Successful `care.tool` events switch the record view to customer matching,
  order, refund or support queue results. Previous results remain selectable.
- Only explicitly allowlisted customer-facing fields are displayed. Unknown,
  malformed or failed events do not create a success panel.
- The transcript uses actual provider events, not timed demonstration text.
- End, retry, navigation and unmount retain the voice adapter cleanup behavior.
- Seed data is disclosed. Handoff means queueing, not a connected human call.

Validation: `apps/web/tests/voice-evidence.test.mjs` tests event projection.
Actual microphone acceptance and spoken audio timing still require a live test.
This increment does not implement a narrated company onboarding tour, remote
browser streaming, automatic cursor control or Recruit/Procure workflows.
# September 14: public voice presenter

The entry screen now follows the reference split layout: a large Care preview
on the left, guide identity and Start demo on the right, within a rounded white
panel on a gray backdrop. The preview is the real public Care route, not tenant
staff records. It has no microphone permission and is non-interactive.

Active presenter calls expose microphone mute (track disabled plus audio frames
blocked), speaker mute (Web Audio gain), and end controls. Text entry is disabled
during live voice to prevent competing conversations. TypeScript and frontend
regression tests are run separately from live microphone acceptance.

The product introduction now offers explicit microphone consent and a separate
five-minute AssemblyAI voice session. Its only tool is `show_section`, restricted
to overview, care, knowledge, and teams. It cannot execute tenant business tools.
Ending the guide or entering Care disposes the microphone transport. Text Q&A is
still available separately; it does not silently replace failed voice sessions.

Verification: seven presenter validation tests pass. Live text-provider smoke
test reaches AssemblyAI but returns HTTP 400 and the public API returns a sanitized
503. Provider/model access still needs diagnosis; live microphone acceptance has
not been performed. Do not describe the public guide as end-to-end verified yet.

## September 14 correction: real workspace preview and guide model

The public customer-route iframe described above has been removed. The demo now
reuses `CareWorkspace` and `CareContextEditor` from the internal application in
explicit read-only preview mode. Preview mode suppresses API loading, polling,
subscriptions and writes. It displays an empty inbox rather than invented
customer records and never loads the signed-in tenant's knowledge or identity.
Knowledge and agent-settings navigation selects the production editor views;
the legacy `teams` presentation key now maps to agent settings.

The HTTP 400 was diagnosed as lack of account access to the configured Claude
LLM Gateway model. The public text guide alone now uses the existing configured
discovery model. A live provider request returned validated JSON with section
`knowledge`. Business-tool model configuration was not changed. TypeScript and
seven text-guide tests passed. Voice microphone acceptance, arbitrary browser
control and Handhold-equivalent end-to-end behavior remain unverified or absent;
this preview is not a live tenant editing session.
