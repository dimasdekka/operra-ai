# Operra Winning Demo Flow

## Current Submission Focus

The active build intentionally completes Customer Service before any other
agent. The reliable demo sequence is:

```text
Open /care/novatech
  → choose Chat and start immediately without an account
  → Care asks for the customer's full name
  → answer Maya Pranoto
  → Care asks for an email or order number
  → answer maya.pranoto@example.com or ORD-4821
  → Care matches the tenant-owned customer record
  → run Refund status
  → show structured tools and resolved case
  → run Serious issue
  → open the NovaTech Customer Service workspace
  → accept the live handoff
  → return to the customer channel and show Agent connected
  → show /embed/care/novatech as the client-app surface
```

Recruit, Collect, Procure, and Sales remain roadmap workspaces and are not part
of the working demo until Care is judged stable.

## Goal

The judge should understand the product in the first 15 seconds.

The demo should repeatedly show:

> **Speech → AI → Tool → Visible Business Result**

Avoid long explanations before showing the product.

---

## 0:00–0:15 — Opening

Show the dashboard.

Headline:

**Operra — One AI workforce. Every department.**

Say:

> “Most companies already have software for every department. The problem is that humans still spend their day connecting those systems. Operra turns business conversations directly into actions.”

Immediately start the first live voice scenario.

---

## 0:15–1:10 — Customer Service Hero Demo

Customer:

> “I haven’t received my refund.”

Operra Care:
- asks the customer for their name and one simple reference
- matches the NovaTech customer record without a customer login
- checks order
- checks return
- checks refund

The dashboard visibly shows:

```text
✓ get_customer()
✓ get_order()
✓ get_refund_status()
```

Operra begins responding.

Interrupt the agent mid-sentence:

> “Wait — when exactly should it arrive?”

The agent should stop and answer the new question.

This demonstrates:
- real-time voice
- natural turn-taking
- interruption
- tool calling
- cross-department access
- visible business action

---

## 1:10–1:50 — Recruitment

Open Operra Recruit.

Candidate answers one short question.

Agent asks one adaptive follow-up.

End with a structured assessment appearing on screen:

```text
Candidate #C1092

Relevant Experience: Strong
Communication: Good
Problem Solving: Strong

Recommendation:
Human Interview
```

Key message:

> “HR no longer needs to conduct every first-round interview, but humans still make the hiring decision.”

---

## 1:50–2:30 — Accounts Receivable

Show overdue invoice:

```text
INV-8821
$14,800
18 days overdue
```

Customer says:

> “We haven’t paid because the PO number is incorrect.”

Operra performs:

```text
✓ create_invoice_dispute()
✓ request_invoice_correction()
✓ schedule_followup()
```

Dashboard immediately changes invoice status.

Key message:

> “The AI doesn’t just ask for payment. It discovers why cash is blocked and creates the next action.”

---

## 2:30–3:00 — Human Approval

Employee says:

> “We need twenty USB-C monitors for the engineering team. Budget is four thousand dollars.”

Operra Procure creates request.

Dashboard:

```text
PR-291
20 USB-C monitors
Vendor A
$3,820

Approval required
```

Click **Approve**.

Show audit event.

Key message:

> “Operra can operate, but humans remain in control of important decisions.”

---

## 3:00–3:30 — Company View

Return to dashboard.

Show:

```text
TODAY

Recruitment
94 interviews
11 recommended

Sales
31 qualified leads

Collections
$114K payment commitments

Customer Care
79% resolved by AI

Procurement
8 requests completed
```

Then ask:

> “Operra, what needs management attention today?”

Agent returns 2–3 seeded executive items.

---

## Final Line

End on:

**OPERRA**

**One AI workforce. Every department.**

Then say:

> “Most AI agents can talk. Operra can actually operate a company.”

Stop.

Do not add another explanation after the final line.

---

# Demo Reliability Rules

- Use seeded data only.
- Prepare one exact happy path per agent.
- Keep voice responses short.
- Avoid live external APIs except AssemblyAI.
- Browser voice is the fallback for telephony.
- Have a reset-demo-data button.
- Have a manual “simulate incoming call” control.
- Never rely on random lead/candidate/invoice selection.
- Record a backup demo video after the MVP is stable.
