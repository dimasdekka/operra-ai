# Operra Architecture

## 1. Architecture Principle

Keep the system boring where possible.

The product innovation should appear in the voice experience, business actions, cross-department coordination, and governance — not in unnecessary infrastructure complexity.

---

## 2. High-Level Architecture

```text
Browser / Phone
      │
      ▼
AssemblyAI Voice Agent API
      │
      ▼
Operra Backend
      │
      ├── Agent Registry
      ├── Tool Registry
      ├── Permission Engine
      ├── Approval Engine
      ├── Audit Service
      └── Realtime Event Bus
      │
      ▼
PostgreSQL / Seeded Company Data
      │
      ▼
Next.js Dashboard
```

---

## 3. Recommended Repository Direction

```text
/operra
  /apps
    /web        # Next.js dashboard + browser voice UI
    /api        # FastAPI backend
  /packages
    /contracts  # shared schemas / generated types if needed
  /docs
```

Do not create more packages until a real dependency boundary exists.

---

## 4. Backend Responsibilities

FastAPI should own:
- session metadata
- agent configuration
- tool execution
- business data access
- permission validation
- approval creation
- audit logging
- dashboard events

AssemblyAI should own the real-time conversational voice loop.

---

## 5. Agent Configuration

Represent each agent as configuration plus registered tools.

Example conceptual model:

```python
AgentConfig(
    id="care",
    role="Customer Service",
    instructions="...",
    tools=[
        "verify_customer",
        "get_order",
        "get_refund_status",
        "create_ticket",
        "escalate_to_human",
    ],
    permissions=[
        "customers:read",
        "orders:read",
        "tickets:write",
        "refunds:read",
    ],
)
```

Avoid building a second LLM orchestration layer unless required.

---

## 6. Tool Execution Contract

Every tool must:
1. validate input
2. validate agent permission
3. read/write deterministic business state
4. emit audit event
5. return structured result

Example:

```text
Voice Agent
  → tool.call(get_order)
  → Operra validates permission
  → DB query
  → audit event
  → tool.result
  → Voice Agent responds
```

---

## 7. Seeded Data Strategy

For hackathon reliability, use seeded fake company data.

Recommended fictional company:

**NovaTech**

Seed:
- 20 candidates
- 15 jobs
- 30 customers
- 40 orders
- 25 tickets
- 30 invoices
- 20 leads
- 10 vendors
- 10 purchase requests

Include exact records required for the demo so outcomes are repeatable.

---

## 8. Realtime Dashboard Events

The backend should emit lightweight events such as:

```json
{
  "type": "tool.executed",
  "agent": "care",
  "tool": "get_refund_status",
  "entity_id": "REF-8821"
}
```

Other event types:
- `conversation.started`
- `transcript.delta`
- `tool.started`
- `tool.executed`
- `approval.requested`
- `approval.resolved`
- `conversation.escalated`
- `conversation.completed`

Use WebSocket or SSE to push events to the dashboard.

---

## 9. Permission Model

Start with simple string-based permissions.

Examples:

```text
customers:read
orders:read
refunds:read
refunds:request
candidates:read
interviews:write
invoices:read
collections:write
purchase_requests:write
approvals:request
```

Do not build enterprise IAM during the hackathon.

---

## 10. Approval Model

A tool can declare risk policy.

Example:

```text
create_ticket        → auto
schedule_interview   → auto
create_purchase      → approval if amount > threshold
refund               → approval if amount > threshold
```

If approval is required:

```text
Tool request
  → create pending approval
  → UI shows request
  → manager approves
  → backend executes action
  → audit event emitted
```

---

## 11. Cross-Department Design

Do not implement agent-to-agent chat.

For the MVP, cross-department collaboration should happen through shared tools and permissions.

Example:

```text
Care agent
  → get_order()
  → get_refund_status()  # finance-owned business capability
  → answer customer
```

This is easier to reason about, safer, and more reliable than autonomous agent conversations.

---

## 12. Telephony

Browser voice is milestone 1.

Phone integration comes only after the main voice/tool path works.

```text
Phone
  → Twilio
  → WebSocket bridge
  → AssemblyAI
  → Operra backend tools
```

Do not let telephony block the core demo.

---

## 13. Failure Handling

Demo must degrade gracefully.

If a tool fails:
- agent should acknowledge it
- create an escalation or retry path
- UI should display failure state

If AssemblyAI session drops:
- dashboard should show disconnected state
- allow restart without resetting seeded company data

---

## 14. Implementation Order

1. Next.js shell + dashboard layout
2. FastAPI health endpoint
3. seeded DB
4. tool registry
5. Care agent tool flow
6. AssemblyAI browser voice
7. live transcript + tool events
8. Recruit agent
9. Collect agent
10. approval engine
11. Procure showcase
12. Sales showcase
13. cross-department refund flow
14. telephony if stable
15. polish and demo hardening

---

## 15. Current Operra Care Boundary

Operra Care separates end-customer access from employee access:

```text
End customer without an Operra account
  → standalone page, embedded surface, or voice channel
  → short-lived anonymous public Care session
  → Care asks for full name plus email or order number
  → matched NovaTech customer identity
  → tenant-scoped Care tools
  → resolved support case or human handoff

NovaTech employee with an Operra role
  → authenticated Customer Service workspace
  → conversation activity and tool audit
  → real-agent handoff queue
```

Every customer, conversation, ticket, handoff, and tool execution carries a
`tenant_id`. A public Care session receives an opaque session token, not an
employee login or reusable client credential.

The anonymous session does not create a dashboard conversation or unlock
business tools. `verify_customer` runs only after the conversational name and
reference steps, records a redacted audit entry, and then binds the session to
the matched tenant customer. Production clients may add OTP for sensitive
actions later without changing this Care session or business-tool boundary.

Standalone and embedded Care are channel surfaces, not separate agents. They
reuse the same Care service, tool registry, permission checks, data repository,
and audit pipeline.

Actual AssemblyAI and phone providers remain behind adapter boundaries. Their
absence must not change business tool contracts or block the deterministic demo.
