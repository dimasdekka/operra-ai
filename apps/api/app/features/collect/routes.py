from datetime import date
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field

from app.api.dependencies import get_container
from app.features.collect.permissions import CollectPermission, require_collect_permission
from app.container import Container
from app.services.auth import AuthUser
from app.features.collect.repository import CollectRepository
from app.tools.models import ToolCallRequest

router = APIRouter(prefix="/v1/collect", tags=["collect"])
finance_user = require_collect_permission(CollectPermission.READ)


class PromiseRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    amount_cents: int = Field(gt=0, strict=True)
    promised_date: date
    confirmation: Literal[True]
    note: str = Field(min_length=5, max_length=1000)


class DisputeRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    reason: str = Field(min_length=5, max_length=1000)


class FollowupRequest(DisputeRequest):
    due_date: date


class CorrectionRequest(DisputeRequest):
    proposed_po: str = Field(min_length=2, max_length=80)


class ResolveTaskRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    task_id: UUID
    status: Literal["completed", "cancelled"]
    note: str = Field(min_length=5, max_length=1000)
    confirmation: Literal[True]


def execute(container, user, invoice_id, name, arguments):
    # Each attempt is audited; repository mutation IDs make network retries idempotent.
    try:
        return container.executor.execute(ToolCallRequest(call_id=str(uuid4()),
            tenant_id=user.company_id, session_id=f"collect:{user.company_id}:{invoice_id}",
            agent_id="collect", name=name, arguments={**arguments, "invoice_id": invoice_id}))
    except LookupError:
        raise HTTPException(404, "Invoice not found") from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None


@router.get("/invoices")
def list_invoices(container: Container = Depends(get_container), user: AuthUser = Depends(finance_user)):
    return CollectRepository(container.repository.database_path).list_invoices(user.company_id)


@router.get("/tasks")
def list_tasks(container: Container = Depends(get_container), user: AuthUser = Depends(finance_user)):
    return CollectRepository(container.repository.database_path).open_tasks(user.company_id)


@router.post("/invoices/{invoice_id}/tasks/resolve")
def resolve_task(invoice_id: str, request: ResolveTaskRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_TASKS))):
    return execute(container, user, invoice_id, "resolve_collection_task", {**request.model_dump(mode="json"), "actor_id": user.id})


@router.get("/invoices/{invoice_id}")
def detail(invoice_id: str, container: Container = Depends(get_container), user: AuthUser = Depends(finance_user)):
    invoice = execute(container, user, invoice_id, "get_invoice", {})
    return {"invoice": invoice.result, "actions": CollectRepository(container.repository.database_path).actions(user.company_id, invoice_id)}


@router.post("/invoices/{invoice_id}/promises")
def promise(invoice_id: str, request: PromiseRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.RECORD_OUTCOME))):
    return execute(container, user, invoice_id, "record_payment_promise", {**request.model_dump(mode="json"), "actor_id": user.id})


@router.post("/invoices/{invoice_id}/disputes")
def dispute(invoice_id: str, request: DisputeRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.RECORD_OUTCOME))):
    return execute(container, user, invoice_id, "create_invoice_dispute", {**request.model_dump(mode="json"), "actor_id": user.id})


@router.post("/invoices/{invoice_id}/followups")
def followup(invoice_id: str, request: FollowupRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_TASKS))):
    data = request.model_dump(mode="json")
    data["note"] = data.pop("reason")
    return execute(container, user, invoice_id, "schedule_followup", {**data, "actor_id": user.id})


@router.post("/invoices/{invoice_id}/corrections")
def correction(invoice_id: str, request: CorrectionRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_TASKS))):
    return execute(container, user, invoice_id, "request_invoice_correction", {**request.model_dump(mode="json"), "actor_id": user.id})


@router.post("/invoices/{invoice_id}/escalations")
def escalation(invoice_id: str, request: DisputeRequest, container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_TASKS))):
    return execute(container, user, invoice_id, "escalate_to_finance", {**request.model_dump(mode="json"), "actor_id": user.id})
