from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException

from app.api.dependencies import get_container, require_department
from app.container import Container
from app.integrations.assemblyai.chat import ChatUnavailable
from app.services.auth import AuthUser
from app.tools.models import ToolCallRequest
from .repository import SalesRepository
from .schemas import ReviewRequest, FollowupRequest, DraftRequest
from .service import analyze_discovery
from .schemas import ResolveFollowupRequest

router = APIRouter(prefix="/v1/sales", tags=["sales"])
sales_user = require_department("sales")


@router.post("/leads/{lead_id}/followups/resolve")
def resolve_followup(lead_id: str, request: ResolveFollowupRequest,
                     container: Container = Depends(get_container),
                     user: AuthUser = Depends(sales_user)):
    return execute(container, user, lead_id, "resolve_sales_followup",
                   {**request.model_dump(mode="json"), "actor_id": user.id})


def execute(container, user, lead_id: str, name: str, arguments: dict):
    try:
        return container.executor.execute(ToolCallRequest(call_id=str(uuid4()), tenant_id=user.company_id,
            session_id=f"sales:{user.company_id}:{lead_id}", agent_id="sales", name=name,
            arguments={**arguments, "lead_id": lead_id}))
    except LookupError:
        raise HTTPException(404, "Lead not found") from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None


@router.get("/leads")
def list_leads(container: Container = Depends(get_container), user: AuthUser = Depends(sales_user)):
    return SalesRepository(container.repository.database_path).list_leads(user.company_id)


@router.get("/leads/{lead_id}")
def detail(lead_id: str, container: Container = Depends(get_container), user: AuthUser = Depends(sales_user)):
    lead = execute(container, user, lead_id, "get_lead", {})
    return {"lead": lead.result, "actions": SalesRepository(container.repository.database_path).actions(user.company_id, lead_id)}


@router.post("/leads/{lead_id}/draft")
def draft(lead_id: str, request: DraftRequest, container: Container = Depends(get_container), user: AuthUser = Depends(sales_user)):
    execute(container, user, lead_id, "get_lead", {})
    try:
        return {"discovery": analyze_discovery(request.notes), "requires_review": True}
    except ChatUnavailable as exc:
        raise HTTPException(503, str(exc)) from None


@router.post("/leads/{lead_id}/discovery")
def discovery(lead_id: str, request: ReviewRequest, container: Container = Depends(get_container), user: AuthUser = Depends(sales_user)):
    return execute(container, user, lead_id, "record_discovery", {**request.model_dump(mode="json"), "actor_id": user.id})


@router.post("/leads/{lead_id}/followups")
def followup(lead_id: str, request: FollowupRequest, container: Container = Depends(get_container), user: AuthUser = Depends(sales_user)):
    return execute(container, user, lead_id, "schedule_sales_call", {**request.model_dump(mode="json"), "actor_id": user.id})
