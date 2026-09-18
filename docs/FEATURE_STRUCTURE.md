# Feature-oriented structure

Business workflows live together by department; shared infrastructure stays shared.

```text
apps/api/app/
  features/
    care/       routes, context, voice, chat, flow, tools, voice_tools
    collect/    routes, repository, tools
    sales/      routes, repository, schemas, service, tools
  integrations/assemblyai/  LLM Gateway adapter
  storage/                 shared SQLite connection handling
  tools/                   executor, permissions, registry, shared refund tool
  agents/                  agent definitions and allowed tools
  api/                     authentication, health, shared dependencies
  repositories/            existing company/Care persistence
apps/web/src/features/
  care/
  collect/
  sales/
  auth/
  voice/
  workspace/
apps/web/src/lib/feature-http.ts  shared Collect/Sales HTTP transport
packages/contracts/             shared cross-app contracts
```

Care's existing company persistence and frontend transport remain in place to limit
regression risk while Care is being tested. New feature repositories reuse SQLite
connection handling, not the full Care repository. No extra service or database is
introduced. UI additions use Tailwind and installed BoardUI components.

Routes derive tenant and actor from authenticated sessions. Business tools are
independent of voice and run through the common audited executor. AI produces a
Sales draft only; reviewed data is saved through validated business tools.
