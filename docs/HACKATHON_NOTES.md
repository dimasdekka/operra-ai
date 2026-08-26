# Hackathon Strategy Notes

## Mission

**Win the AssemblyAI Voice Agent Hackathon.**

That means optimizing for the judging criteria, not for completeness.

---

## Judging Lens

### 1. Application of Technology

AssemblyAI must look essential to the product.

Show:
- real-time speech
- turn-taking
- interruption
- voice output
- tool calling
- live transcript

Do not reduce AssemblyAI to “we used speech-to-text.”

---

### 2. Business Value

Every demo scene must map to a business metric.

| Agent | Business Value |
|---|---|
| Care | fewer human support calls, faster resolution |
| Recruit | less first-round interview workload |
| Collect | faster collections, blocked invoice discovery |
| Procure | less admin, faster request-to-approval |
| Sales | more qualified leads per salesperson |

Avoid vague claims like “increase productivity.”

---

### 3. Originality

The originality is not that each department has an AI agent.

The originality is:

> **A governed AI workforce that operates across departments through shared company context, tools, approvals, and auditability.**

Repeat this distinction in the pitch.

---

### 4. Presentation

Presentation quality can decide the result.

Every important voice utterance should create a visible state change.

The dashboard should feel alive:
- live transcript
- tool execution
- KPI updates
- approval requests
- activity feed

Avoid terminal-heavy demos.

---

## Scope Discipline

### Current Product Decision

Finish Operra Care as a complete customer-service product slice before enabling
another department. This includes a no-account customer channel, tenant-owned
customer data, standalone and embedded surfaces, chat and voice entry, support
cases, audit logs, and a visible real-agent handoff.

The no-account channel must feel conversational, not like another login page:
Care asks for the customer's name and one simple company reference, matches the
tenant-owned record, and only then unlocks business tools.

Other department workspaces remain an honest product roadmap. They must not
expose business actions until their own vertical slices are approved.

### Must Build

- Care end-to-end
- Recruit end-to-end
- Collect end-to-end
- shared tool system
- permission checks
- approval flow
- live dashboard
- one cross-department workflow

### Nice to Have

- Procure voice flow
- Sales qualification flow
- Twilio phone integration
- executive voice summary

### Do Not Build Unless Everything Else Is Stable

- legal agent
- IT agent
- marketing agent
- payroll
- complicated agent-to-agent messaging
- vector database architecture
- knowledge graph
- Kubernetes
- microservices
- enterprise SSO

---

## Winning Product Narrative

### Problem

Companies have already bought software for every function, yet employees still manually coordinate work across calls, CRM, ERP, HRIS, finance tools, and support systems.

### Insight

Voice is not just an interface for answers.

Voice can become the fastest way to initiate and complete business workflows.

### Solution

Operra gives departments specialized voice agents connected to the same company operating layer.

### Trust

AI autonomy is permissioned.

Humans retain control of high-impact decisions.

---

## Product Principles

1. **Action over conversation**
2. **Visible tools over hidden magic**
3. **Human control over unrestricted autonomy**
4. **Three excellent agents over ten weak agents**
5. **Deterministic demo over ambitious integration**
6. **Business metrics over AI buzzwords**
7. **One company story over disconnected demos**

---

## Recommended Build Sequence

### Milestone 1
Care works in text with real tools.

### Milestone 2
Care works with AssemblyAI voice.

### Milestone 3
Dashboard shows transcript + tool actions live.

### Milestone 4
Recruit and Collect use the same agent/tool framework.

### Milestone 5
Approval engine + Procure.

### Milestone 6
Cross-department refund flow.

### Milestone 7
Polish, transitions, seeded metrics, presentation.

### Milestone 8
Telephony if the core is already reliable.

---

## Codex Instructions

When asking Codex to work on the project, always point it to these files first.

Recommended first prompt:

```text
Read README.md and every file in docs/.

You are helping build Operra for the AssemblyAI Voice Agent Hackathon.
The goal is to maximize judging score while keeping the MVP reliable.

Do not expand the product scope.
Do not build all agents at once.
Do not introduce infrastructure that is not required by the documented MVP.

First:
1. summarize the product architecture,
2. propose the exact repo structure under apps/ and packages/,
3. identify the first end-to-end vertical slice,
4. list the first 10 implementation tasks in dependency order,
5. stop before writing code.
```

After the plan is approved:

```text
Implement only the first vertical slice:
Operra Care → get_order → get_refund_status → voice response → dashboard event.

Use seeded data and keep every external dependency behind an adapter.
Add tests for business tools before moving to the next agent.
```

---

## Final Reminder

The hackathon submission should feel like a startup with a large vision and a narrow, excellent MVP.

The judge should leave remembering one sentence:

> **Most AI agents can talk. Operra can actually operate a company.**
