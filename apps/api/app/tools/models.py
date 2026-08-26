from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Callable, Literal

from pydantic import BaseModel, ConfigDict, Field

from app.repositories.company import CompanyRepository


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class GetOrderInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    customer_id: str = Field(min_length=1)


class GetOrderResult(StrictModel):
    order_id: str
    customer_id: str
    status: str
    item_summary: str
    total_cents: int
    currency: str
    ordered_at: datetime
    returned_at: datetime | None


class GetRefundStatusInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    order_id: str = Field(min_length=1)


class GetRefundStatusResult(StrictModel):
    refund_id: str
    order_id: str
    status: str
    amount_cents: int
    currency: str
    initiated_at: datetime
    expected_by: date
    destination: str


class VerifyCustomerInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    name: str = Field(min_length=2, max_length=120)
    reference: str = Field(min_length=1, max_length=200)


class CustomerResult(StrictModel):
    customer_id: str
    name: str
    email_masked: str
    phone_masked: str
    segment: str
    verified: bool = True


class GetCustomerInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    customer_id: str = Field(min_length=1)


class CreateTicketInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    conversation_id: str = Field(min_length=1)
    customer_id: str = Field(min_length=1)
    title: str = Field(min_length=1, max_length=160)
    status: Literal["open", "resolved"] = "open"
    priority: Literal["normal", "high", "urgent"] = "normal"


class CreateTicketResult(StrictModel):
    ticket_id: str
    conversation_id: str
    status: str
    priority: str


class EscalateToHumanInput(StrictModel):
    tenant_id: str = Field(min_length=1)
    conversation_id: str = Field(min_length=1)
    customer_id: str = Field(min_length=1)
    channel: Literal["chat", "voice"]
    reason: str = Field(min_length=1, max_length=300)
    priority: Literal["high", "urgent"] = "high"


class EscalateToHumanResult(StrictModel):
    handoff_id: str
    conversation_id: str
    status: str
    priority: str
    queue: str = "NovaTech Care"


ToolHandler = Callable[[CompanyRepository, BaseModel], BaseModel]


@dataclass(frozen=True)
class RegisteredTool:
    name: str
    permission: str
    description: str
    input_model: type[BaseModel]
    handler: ToolHandler
    sensitive_fields: frozenset[str] = frozenset()


class ToolCallRequest(StrictModel):
    call_id: str = Field(min_length=1)
    tenant_id: str = Field(min_length=1)
    session_id: str = Field(min_length=1)
    agent_id: str = "care"
    name: str = Field(min_length=1)
    arguments: dict[str, Any]


class ToolCallResult(StrictModel):
    call_id: str
    name: str
    status: str
    result: dict[str, Any]
    cached: bool = False
