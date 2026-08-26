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

AGENTS = {CARE_AGENT.id: CARE_AGENT}


def get_agent(agent_id: str) -> AgentConfig:
    try:
        return AGENTS[agent_id]
    except KeyError as exc:
        raise ValueError(f"Unknown agent: {agent_id}") from exc
