# AI workforce

Each employee has a formal avatar, desk position, job title, instructions and a
provider/model assignment. Employees participate through existing office DMs;
their replies are private to the person who addressed them. AI identities are
explicitly labelled and excluded from WebRTC peers.

Provider protocols: OpenAI-compatible (including 9Router, OpenRouter, Ollama and
custom compatible endpoints), Anthropic Messages, and Gemini generateContent.
Model IDs come from the configured provider or can be entered manually. Muse
requires a compatible API endpoint; a consumer subscription alone is not an API.

Implementation sequence:
1. Persist provider/employee metadata, validate inputs and resolve secrets only
   on the server from named environment variables.
2. Add authenticated management, model discovery and employee CRUD endpoints.
3. Reconcile AI avatars into the realtime hub and generate DM replies with
   isolated bounded context, concurrency limits, timeouts and honest failures.
4. Add a compact workforce manager with provider/model/role/avatar/desk setup.
5. Verify adapters against a local mock provider and office integration tests.

Management requires `OPERRA_AI_ADMIN_TOKEN`; open the AI workforce manager and
enter that token. Provider forms store the name of an environment variable
(e.g. `NINE_ROUTER_API_KEY`), never its value. The `.env` file at the project root
is loaded by `pnpm dev`; production processes should receive the same environment.
9Router's usual local base URL is `http://127.0.0.1:20128/v1`.

## Task studio

Select a saved employee and open **Studio tugas**. The authenticated endpoint
`POST /api/ai/employees/{id}/tasks` takes a sector and a brief (up to 8,000
characters). Each request uses the employee's configured model and instructions
without importing DM history. Choose video, promotion, sales, customer support,
operations, analysis or a custom brief. Review and download drafts before
leaving the studio. No automatic publishing or external execution is performed.

Use **Muat model** and search for Muse. Pick the exact ID returned by your
gateway, for example `oc/muse-spark-1.3-contributor-free` if present. A public
local catalog does not establish account access. Configure NINE_ROUTER_API_KEY
and the upstream account in 9Router to run authenticated requests.

Video uses editable lines from a text model or manual input. The browser
renders silent 720×1280 animated typography (3 seconds per line, up to 12
lines) via Canvas and MediaRecorder. Keep the tab active. Export uses WebM
or MP4 depending on browser support. This does not call a generative footage
API. Run `pnpm test:ai:browser` against Vite on port 3013 to test the real
download using a simulated provider.
