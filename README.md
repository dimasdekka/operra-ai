# Operra AI

A governed AI workforce prototype for customer support, collections and sales.
Operra connects customer conversations to scoped business tools, saved records
and staff review using AssemblyAI Voice Agent API and LLM Gateway.

## Current scope

- **Care:** public customer entry, customer matching, conversations, support tools
  and a staff inbox.
- **Collect:** private invoice links, customer promises and issues, Finance review,
  replies, lifecycle records and staff-owned tasks.
- **Sales:** lead discovery, optional AI drafts, staff review and internal follow-up
  records.
- **Company controls:** published Knowledge Base context, agent settings,
  department permissions, persisted staff sessions and Executive member review.

This is a local prototype with synthetic demo data, not a production release.
Recruit and Procure are future scope, not implemented agents.

## Important boundaries

- Real microphone conversations and full business-tool acceptance still need
  verification. Mocked tests do not prove live provider readiness.
- The latest recorded Open Demo text guide and Care refund lookup encountered
  AI-provider access failures. Those failures are shown, not replaced with fake success.
- A Collect payment promise is not a payment. Recording or accepting one does not
  reduce the outstanding invoice balance.
- Outgoing phone calls, automatic email delivery, CRM, external calendar bookings
  and payment reconciliation are not connected.
- Demo login and customer matching are not production identity verification.
  Production mode refuses demo access until real identity integration exists.
- Member disable revokes persisted sessions but does not forcibly close every
  already-open voice or event connection.

## Repository structure

```text
apps/web/            Next.js website, customer portals and staff workspaces
apps/api/            FastAPI business tools, permissions and SQLite storage
packages/contracts/  Shared TypeScript contracts
scripts/             Local development launcher and port checks
docs/                Product workflows, architecture and verification records
```

Video production, submission covers, slide decks, local AI tooling, graph exports,
databases and generated build metadata are intentionally excluded from Git.
They are not required to install, test or run the application.

## Local setup

Requirements: Node.js 20.20.2 (see [.nvmrc](.nvmrc)), pnpm 10.15.1 and Python 3.12+.

From the repository root:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e "apps/api[test]"
pnpm install
```

Configuration templates are [apps/api/.env.example](apps/api/.env.example) and
[apps/web/.env.example](apps/web/.env.example). Keep provider credentials on the
server. Do not commit private environment files.

### Create a new synthetic demo database

Seeding is explicit. Startup does not reset or populate an existing database.

```powershell
cd apps/api
..\..\.venv\Scripts\python.exe -m app.seed_demo --database operra.db
cd ../..
```

The seed command refuses an existing target. If you already have data, back it up
and inspect it before startup. Do not delete an existing database to run the seed
command. Use a different new database path and set `OPERRA_DATABASE_PATH` when needed.

### Start the application

```powershell
pnpm dev
```

The launcher checks that API port 8000 and web port 3000 are available, then starts
both services. It refuses occupied ports instead of silently choosing another
origin. Open `http://localhost:3000/login`.

Separate launch commands:

```powershell
# Terminal 1
cd apps/api
..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000

# Terminal 2, from repository root
pnpm dev:web
```

### Demo access

Use **Try a demo account** on the login screen. The seeded password is
`operra-demo`; this is deliberately local demo authentication.

- `anika@novatech.demo`: Executive overview and department workspaces.
- `raka@novatech.demo`: Customer Service.
- `dimas@novatech.demo`: Finance.
- `arman@novatech.demo`: Sales.

The customer Care portal is `/care/novatech`, with an embeddable version at
`/embed/care/novatech`. Collect customer access uses the temporary invoice link
created by authorized staff.

## Verification

```powershell
.\.venv\Scripts\python.exe -m pytest apps/api
pnpm test:web
pnpm typecheck
pnpm build:web
node --test scripts/dev-ports.test.mjs
```

Use the execution plan for dated test results and remaining acceptance work.
Provider probes are separate from local tests and can send synthetic data externally.

## Documentation

Start with [Project execution plan](docs/PROJECT_EXECUTION_PLAN.md).
It distinguishes completed implementation, local checks, browser evidence and
pending production work.

- [Product workflows](docs/PRODUCT_WORKFLOWS.md): customer and staff responsibilities.
- [Architecture](docs/ARCHITECTURE.md): system boundaries.
- [AssemblyAI voice integration](docs/ASSEMBLYAI_VOICE_INTEGRATION.md): transport and verification limits.
- [Collect slice](docs/COLLECT_SLICE.md): invoice workflow and payment boundaries.
- [Sales slice](docs/SALES_SLICE.md): discovery, review and internal follow-up.
- [Email Studio](docs/EMAIL_STUDIO.md): drafting and delivery boundaries.
- [M0 execution report](docs/M0_EXECUTION_REPORT.md): historical acceptance evidence.
- [AI handoff](docs/AI_HANDOFF.md): technical context and historical implementation notes.

Older planning documents describe product intent, not proof that every proposed
feature is implemented or production-ready.
