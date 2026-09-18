from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class AgentConfig:
    id: str
    role: str
    allowed_tools: frozenset[str]
    permissions: frozenset[str]


CARE_AGENT = AgentConfig(
    id="care",
    role="Customer Service",
    allowed_tools=frozenset(
        {
            "verify_customer",
            "get_customer",
            "get_order",
            "get_refund_status",
            "create_ticket",
            "escalate_to_human",
        }
    ),
    permissions=frozenset(
        {
            "customers:verify",
            "customers:read",
            "orders:read",
            "refunds:read",
            "tickets:write",
            "handoffs:write",
        }
    ),
)

COLLECT_AGENT = AgentConfig(id="collect", role="Accounts Receivable",
    allowed_tools=frozenset({"get_invoice", "record_payment_promise", "create_invoice_dispute",
                             "schedule_followup", "request_invoice_correction", "escalate_to_finance", "resolve_collection_task"}),
    permissions=frozenset({"invoices:read", "collections:write"}))

SALES_AGENT = AgentConfig(id="sales", role="Lead Qualification",
    allowed_tools=frozenset({"get_lead", "record_discovery", "schedule_sales_call", "resolve_sales_followup"}),
    permissions=frozenset({"leads:read", "leads:write"}))

AGENTS = {CARE_AGENT.id: CARE_AGENT, COLLECT_AGENT.id: COLLECT_AGENT, SALES_AGENT.id: SALES_AGENT}


def get_agent(agent_id: str) -> AgentConfig:
    try:
        return AGENTS[agent_id]
    except KeyError as exc:
        raise ValueError(f"Unknown agent: {agent_id}") from exc
