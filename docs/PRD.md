# Product Requirements Document — Operra

## 1. Product

**Operra** is an AI workforce platform for companies.

Each department gets a specialized AI voice agent, but all agents operate through the same company layer for data access, tools, permissions, approvals, and audit logs.

### Product Thesis

Companies already have CRM, ERP, HRIS, accounting software, support systems, and internal databases. Humans are still the coordination layer between those systems.

Operra turns voice conversations into structured business actions.

> **Humans lead. AI operates. Software executes.**

---

## 2. Hackathon Goal

The hackathon MVP must prove:

> Multiple specialized real-time voice agents can perform useful company workflows, coordinate across business data, and escalate important decisions to humans.

The MVP is not a full ERP, HRIS, CRM, or autonomous company.

---

## 3. Primary User Experiences

### Operra Care — Customer Service

Customer calls or speaks in browser:

> “I haven’t received my refund.”

Operra:
1. verifies the customer
2. retrieves the order
3. checks return status
4. checks refund status
5. answers the customer
6. creates or updates the case
7. escalates if necessary

Core tools:
- `verify_customer`
- `get_customer`
- `get_order`
- `get_refund_status`
- `create_ticket`
- `update_ticket`
- `escalate_to_human`

Primary KPI:
- AI resolution rate

---

### Operra Recruit — Recruitment

Candidate completes first-round voice interview.

Operra:
1. retrieves candidate profile
2. retrieves job requirements
3. asks structured interview questions
4. asks adaptive follow-up questions
5. creates a structured interview summary
6. recommends whether HR should review the candidate

Core tools:
- `get_candidate`
- `get_job_description`
- `save_interview_summary`
- `recommend_human_review`
- `schedule_human_interview`

Important constraint:
- AI does not make final hiring decisions.

Primary KPI:
- interviews handled before human HR involvement

---

### Operra Collect — Accounts Receivable

Operra contacts a customer with an overdue invoice.

Example:

> Customer: “We haven’t paid because the PO number is wrong.”

Operra:
1. retrieves invoice
2. identifies blocker
3. records dispute reason
4. requests correction
5. captures promise-to-pay when available
6. schedules follow-up
7. escalates unusual cases

Core tools:
- `get_invoice`
- `create_invoice_dispute`
- `record_payment_promise`
- `request_invoice_correction`
- `schedule_followup`
- `escalate_to_finance`

Primary KPI:
- promise-to-pay amount
- disputes discovered

---

### Operra Procure — Procurement

Employee says:

> “We need twenty USB-C monitors for the new engineering team.”

Operra:
1. asks missing requirements
2. creates purchase request
3. checks approved vendors
4. compares seeded quotes
5. requests manager approval when threshold is exceeded

Core tools:
- `create_purchase_request`
- `get_approved_vendors`
- `get_vendor_quotes`
- `request_manager_approval`

Primary KPI:
- procurement requests converted from speech into structured workflow

---

### Operra Sales — Lead Qualification

Operra conducts a discovery call with an inbound lead.

It captures:
- pain point
- company size
- volume
- budget signal
- authority
- timeline
- buying intent

Core tools:
- `get_lead`
- `update_lead`
- `record_discovery`
- `set_lead_score`
- `schedule_sales_call`

Primary KPI:
- qualified leads generated for human sales

---

## 4. Operra Core Requirements

### Agent Registry

Each agent must define:
- role
- instructions
- allowed tools
- allowed data
- approval requirements

### Tool Registry

Business actions must be explicit backend functions, not hidden prompt behavior.

### Permission Engine

Agents may only access relevant business data.

Example:
- Recruit can access candidates and jobs
- Collect can access invoices and customer billing details
- Care can access orders and support cases

### Approval Engine

Low-risk actions may execute automatically.

Medium/high-risk actions create approval requests.

Examples requiring approval:
- high-value purchase
- large refund
- sensitive account change
- hiring decision

### Audit Log

Every tool action records:
- timestamp
- agent
- session
- user/customer/candidate
- tool
- parameters
- result
- approval status when applicable

---

## 5. Cross-Department Requirement

The MVP must include at least one real cross-department workflow.

Preferred demo:

```text
Customer asks about refund
  → Care checks order
  → Care uses Finance refund tool
  → Care answers customer
```

The user should not need to be transferred to another department.

---

## 6. Voice Requirements

Must demonstrate:
- real-time conversation
- natural turn-taking
- interruption / barge-in
- agent voice response
- visible live transcription
- tool calls during conversation

Browser voice is the reliability baseline.

Phone integration is optional until browser flow is stable.

---

## 7. Dashboard Requirements

### Overview
Show:
- active agents
- conversations today
- agent KPIs
- pending approvals

### Live Conversation
Show:
- live transcript
- current agent
- tool calls
- tool results
- escalations

### Approval Inbox
Show:
- requested action
- amount / risk
- requesting agent
- approve / reject

### Activity Feed
Show a real-time stream of agent actions.

---

## 8. MVP Success Criteria

- [ ] Three agents work end-to-end
- [ ] AssemblyAI voice interaction feels real-time
- [ ] Interruption works in demo
- [ ] At least five backend tools work
- [ ] Tool calls visibly change company state
- [ ] One cross-department workflow works
- [ ] One human approval flow works
- [ ] Audit log exists
- [ ] Dashboard updates in real time
- [ ] Demo works from seeded deterministic data

---

## 9. Out of Scope

Do not build:
- real payroll
- autonomous hiring decisions
- real banking
- production-grade multi-country compliance
- full ERP
- full CRM
- full HRIS
- autonomous legal decisions
- dozens of agents
- complex autonomous agent swarms

---

## 10. Product Positioning

Operra is not five chatbots.

Operra is:

> **A coordinated AI workforce that converts business conversations into governed company actions.**
