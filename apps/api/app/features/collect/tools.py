"""Provider-independent, tenant-scoped Collect business tools."""
from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from app.features.collect.repository import CollectRepository


class InvoiceInput(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    tenant_id: str
    invoice_id: str = Field(min_length=1, max_length=80)


class InvoiceResult(BaseModel):
    id: str
    customer_name: str
    description: str
    amount_cents: int
    currency: str
    due_date: date
    po_number: str
    status: str
    balance_status: Literal["outstanding", "unknown"]
    promise_status: Literal["recorded", "none", "unknown"]
    dispute_status: Literal["under_review", "none", "unknown"]


class ActionInput(InvoiceInput):
    request_id: UUID
    actor_id: str = Field(min_length=1)


class PromiseInput(ActionInput):
    amount_cents: int = Field(gt=0, strict=True)
    promised_date: date
    confirmation: Literal[True]
    note: str = Field(min_length=5, max_length=1000)


class DisputeInput(ActionInput):
    reason: str = Field(min_length=5, max_length=1000)


class FollowupInput(ActionInput):
    due_date: date
    note: str = Field(min_length=5, max_length=1000)


class CorrectionInput(ActionInput):
    proposed_po: str = Field(min_length=2, max_length=80)
    reason: str = Field(min_length=5, max_length=1000)


class ResolveTaskInput(ActionInput):
    task_id: UUID
    status: Literal["completed", "cancelled"]
    note: str = Field(min_length=5, max_length=1000)
    confirmation: Literal[True]


class ActionResult(BaseModel):
    id: str
    invoice_id: str
    kind: str
    payload: dict
    actor_id: str
    created_at: str


def get_invoice(repository, data: InvoiceInput):
    return InvoiceResult.model_validate(CollectRepository(repository.database_path).get_invoice(data.tenant_id, data.invoice_id))


def record_payment_promise(repository, data: PromiseInput):
    result = CollectRepository(repository.database_path).record_action(data.tenant_id, data.invoice_id,
        str(data.request_id), "promise", {"amount_cents": data.amount_cents,
        "promised_date": data.promised_date.isoformat(), "note": data.note}, data.actor_id)
    return ActionResult.model_validate(result)


def create_invoice_dispute(repository, data: DisputeInput):
    result = CollectRepository(repository.database_path).record_action(data.tenant_id, data.invoice_id,
        str(data.request_id), "dispute", {"reason": data.reason}, data.actor_id)
    return ActionResult.model_validate(result)


def _record_task(repository, data: ActionInput, kind: str) -> ActionResult:
    payload = data.model_dump(mode="json", exclude={"tenant_id", "invoice_id", "request_id", "actor_id"})
    return ActionResult.model_validate(CollectRepository(repository.database_path).record_action(
        data.tenant_id, data.invoice_id, str(data.request_id), kind, payload, data.actor_id))


def schedule_followup(repository, data: FollowupInput) -> ActionResult:
    return _record_task(repository, data, "followup")


def request_invoice_correction(repository, data: CorrectionInput) -> ActionResult:
    return _record_task(repository, data, "correction")


def escalate_to_finance(repository, data: DisputeInput) -> ActionResult:
    return _record_task(repository, data, "escalation")


def resolve_collection_task(repository, data: ResolveTaskInput) -> ActionResult:
    return _record_task(repository, data, "task_resolution")
