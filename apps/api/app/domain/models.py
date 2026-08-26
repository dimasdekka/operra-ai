from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime


@dataclass(frozen=True)
class Tenant:
    id: str
    slug: str
    name: str
    support_name: str


@dataclass(frozen=True)
class Customer:
    id: str
    tenant_id: str
    name: str
    email: str
    phone: str
    segment: str


@dataclass(frozen=True)
class Order:
    id: str
    tenant_id: str
    customer_id: str
    status: str
    item_summary: str
    total_cents: int
    currency: str
    ordered_at: datetime
    returned_at: datetime | None


@dataclass(frozen=True)
class Refund:
    id: str
    tenant_id: str
    order_id: str
    status: str
    amount_cents: int
    currency: str
    initiated_at: datetime
    expected_by: date
    destination: str


@dataclass(frozen=True)
class ToolExecutionRecord:
    call_id: str
    tenant_id: str
    session_id: str
    agent_id: str
    tool_name: str
    arguments: dict[str, object]
    result: dict[str, object] | None
    status: str
    error: str | None
    started_at: datetime
    completed_at: datetime


@dataclass(frozen=True)
class Conversation:
    id: str
    tenant_id: str
    customer_id: str
    customer_name: str
    channel: str
    surface: str
    status: str
    severity: str
    summary: str
    created_at: datetime
    updated_at: datetime


@dataclass(frozen=True)
class SupportTicket:
    id: str
    tenant_id: str
    conversation_id: str
    customer_id: str
    title: str
    status: str
    priority: str
    created_at: datetime


@dataclass(frozen=True)
class Handoff:
    id: str
    tenant_id: str
    conversation_id: str
    customer_id: str
    customer_name: str
    channel: str
    status: str
    priority: str
    reason: str
    assigned_user_id: str | None
    assigned_user_name: str | None
    created_at: datetime
    accepted_at: datetime | None
