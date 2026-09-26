from __future__ import annotations

import asyncio
import json
from datetime import datetime
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, Header, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, ConfigDict, Field

from app.api.dependencies import get_container, require_department
from app.container import Container
from app.config import Settings
from app.domain.models import Handoff
from app.events.bus import ActivityEvent
from app.services.auth import AuthUser
from app.features.care.flow import CareFlowRequest, CareFlowResponse
from app.features.care.chat import respond_with_ai
from app.integrations.assemblyai.chat import ChatUnavailable
from app.tools.models import ToolCallRequest

router = APIRouter(prefix="/v1/care", tags=["care"])
public_router = APIRouter(prefix="/v1/public/care", tags=["public-care"])


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CreateSessionRequest(StrictModel):
    voice_adapter: Literal["browser-demo", "assemblyai"] = "browser-demo"
    channel: Literal["chat", "voice"] = "voice"


class CreateSessionResponse(BaseModel):
    session_id: str
    agent_id: str
    tenant_id: str
    customer_id: str
    customer_name: str
    channel: str
    surface: str
    voice_adapter: str
    suggested_utterance: str


class PublicDemoHints(BaseModel):
    customer_name: str
    customer_reference: str
    order_reference: str
    resolved_prompt: str
    escalation_prompt: str


class PublicTenantInfo(BaseModel):
    tenant_id: str
    tenant_slug: str
    company_name: str
    support_name: str
    agent_name: str = "Operra Care"
    channels: list[Literal["chat", "voice"]]
    embed_enabled: bool
    demo_mode: bool
    demo: PublicDemoHints


class PublicSessionRequest(StrictModel):
    channel: Literal["chat", "voice"]
    surface: Literal["standalone", "embedded"] = "standalone"
    voice_adapter: Literal["browser-demo", "assemblyai"] = "browser-demo"


class PublicIdentifyRequest(StrictModel):
    name: str = Field(min_length=2, max_length=120)
    reference: str = Field(min_length=1, max_length=200)


class PublicSessionResponse(BaseModel):
    session_id: str
    agent_id: str
    tenant_id: str
    customer_id: str | None
    customer_name: str | None
    channel: str
    surface: str
    voice_adapter: str
    suggested_utterance: str
    next_prompt: str
    access_token: str


class AuditEntry(BaseModel):
    call_id: str
    tool_name: str
    status: str
    arguments: dict[str, object]
    result: dict[str, object] | None
    error: str | None
    duration_ms: float


class DashboardConversation(BaseModel):
    id: str
    customer_id: str
    customer_name: str
    channel: str
    surface: str
    status: str
    severity: str
    summary: str
    updated_at: datetime


class DashboardCustomer(BaseModel):
    id: str
    name: str
    email: str
    phone: str
    segment: str


class HandoffResponse(BaseModel):
    id: str
    conversation_id: str
    customer_id: str
    customer_name: str
    channel: str
    status: str
    priority: str
    reason: str
    assigned_user_name: str | None
    created_at: datetime
    accepted_at: datetime | None


class CareDashboardResponse(BaseModel):
    tenant_id: str
    company_name: str
    conversations_total: int
    ai_resolved: int
    waiting_handoffs: int
    audited_tool_executions: int
    customers_total: int
    conversations: list[DashboardConversation]
    handoffs: list[HandoffResponse]
    customers: list[DashboardCustomer]


def _handoff_response(handoff: Handoff) -> HandoffResponse:
    return HandoffResponse(
        id=handoff.id,
        conversation_id=handoff.conversation_id,
        customer_id=handoff.customer_id,
        customer_name=handoff.customer_name,
        channel=handoff.channel,
        status=handoff.status,
        priority=handoff.priority,
        reason=handoff.reason,
        assigned_user_name=handoff.assigned_user_name,
        created_at=handoff.created_at,
        accepted_at=handoff.accepted_at,
    )


def _publish_session_opened(container: Container, session) -> None:
    container.events.publish(
        ActivityEvent(
            type="conversation.started",
            tenant_id=session.tenant_id,
            session_id=session.id,
            data={
                "customer_id": session.customer_id,
                "customer_name": session.customer_name,
                "channel": session.channel,
                "surface": session.surface,
                "voice_adapter": session.voice_adapter,
            },
        )
    )


def _session_response(session) -> CreateSessionResponse:
    if session.customer_id is None or session.customer_name is None:
        raise ValueError("Care session has not identified a customer")
    return CreateSessionResponse(
        session_id=session.id,
        agent_id=session.agent_id,
        tenant_id=session.tenant_id,
        customer_id=session.customer_id,
        customer_name=session.customer_name,
        channel=session.channel,
        surface=session.surface,
        voice_adapter=session.voice_adapter,
        suggested_utterance="I haven't received my refund.",
    )


def _public_session_response(session) -> PublicSessionResponse:
    identified = session.customer_id is not None and session.customer_name is not None
    return PublicSessionResponse(
        session_id=session.id,
        agent_id=session.agent_id,
        tenant_id=session.tenant_id,
        customer_id=session.customer_id,
        customer_name=session.customer_name,
        channel=session.channel,
        surface=session.surface,
        voice_adapter=session.voice_adapter,
        suggested_utterance="I haven't received my refund.",
        next_prompt=(
            f"Thanks, {session.customer_name.split(' ')[0]}. How can I help today?"
            if identified
            else "What is your full name?"
        ),
        access_token=session.public_access_token,
    )


@router.post("/sessions", response_model=CreateSessionResponse)
def create_session(
    request: CreateSessionRequest,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> CreateSessionResponse:
    if request.voice_adapter == "assemblyai":
        raise HTTPException(
            status_code=503,
            detail="AssemblyAI adapter is not enabled yet. Use browser-demo.",
        )
    customer = container.repository.get_customer(user.company_id, "CUS-1047")
    if customer is None:
        raise HTTPException(status_code=404, detail="Seeded Care customer is unavailable")
    session = container.sessions.create(
        tenant_id=user.company_id,
        tenant_slug="novatech",
        customer_id=customer.id,
        customer_name=customer.name,
        channel=request.channel,
        surface="operator-demo",
        voice_adapter=request.voice_adapter,
        owner_user_id=user.id,
    )
    container.repository.create_conversation(
        session.id,
        session.tenant_id,
        session.customer_id,
        session.channel,
        session.surface,
    )
    _publish_session_opened(container, session)
    return _session_response(session)


@router.post("/sessions/{session_id}/respond", response_model=CareFlowResponse)
def respond(
    session_id: str,
    request: CareFlowRequest,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> CareFlowResponse:
    try:
        session = container.sessions.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if session.owner_user_id != user.id:
        raise HTTPException(status_code=403, detail="This session belongs to another user")
    try:
        return container.care_flow.handle(session=session, request=request)
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@router.get("/sessions/{session_id}/audit", response_model=list[AuditEntry])
def audit_log(
    session_id: str,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> list[AuditEntry]:
    if container.repository.get_conversation(user.company_id, session_id) is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    records = container.repository.list_tool_executions(session_id)
    return [
        AuditEntry(
            call_id=record.call_id,
            tool_name=record.tool_name,
            status=record.status,
            arguments=record.arguments,
            result=record.result,
            error=record.error,
            duration_ms=round(
                (record.completed_at - record.started_at).total_seconds() * 1000,
                2,
            ),
        )
        for record in records
    ]


@router.get("/sessions/{session_id}/messages")
def conversation_messages(session_id: str, container: Container = Depends(get_container),
                          user: AuthUser = Depends(require_department("customer_service"))) -> list[dict]:
    if container.repository.get_conversation(user.company_id, session_id) is None:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return container.repository.list_messages(user.company_id, session_id)


@router.get("/sessions/{session_id}/events")
async def events(
    session_id: str,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> StreamingResponse:
    try:
        session = container.sessions.get(session_id)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    if session.tenant_id != user.company_id:
        raise HTTPException(status_code=403, detail="This session belongs to another company")

    async def event_stream():
        queue = container.events.subscribe(session_id)
        try:
            for event in container.events.history(session_id):
                yield f"event: {event.type}\ndata: {json.dumps(event.model_dump(mode='json'))}\n\n"
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15)
                    yield f"event: {event.type}\ndata: {json.dumps(event.model_dump(mode='json'))}\n\n"
                except TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            container.events.unsubscribe(session_id, queue)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/dashboard", response_model=CareDashboardResponse)
def dashboard(
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> CareDashboardResponse:
    conversations = container.repository.list_conversations(user.company_id)
    handoffs = container.repository.list_handoffs(user.company_id)
    customers = container.repository.list_customers(user.company_id)
    audited_tools = sum(
        len(container.repository.list_tool_executions(conversation.id))
        for conversation in conversations
    )
    return CareDashboardResponse(
        tenant_id=user.company_id,
        company_name=user.company_name,
        conversations_total=len(conversations),
        ai_resolved=sum(item.status == "resolved" for item in conversations),
        waiting_handoffs=sum(item.status == "waiting" for item in handoffs),
        audited_tool_executions=audited_tools,
        customers_total=len(customers),
        conversations=[
            DashboardConversation(
                id=item.id,
                customer_id=item.customer_id,
                customer_name=item.customer_name,
                channel=item.channel,
                surface=item.surface,
                status=item.status,
                severity=item.severity,
                summary=item.summary,
                updated_at=item.updated_at,
            )
            for item in conversations
        ],
        handoffs=[_handoff_response(item) for item in handoffs],
        customers=[
            DashboardCustomer(
                id=item.id,
                name=item.name,
                email=item.email,
                phone=item.phone,
                segment=item.segment,
            )
            for item in customers
        ],
    )


@router.post("/handoffs/{handoff_id}/accept", response_model=HandoffResponse)
def accept_handoff(
    handoff_id: str,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> HandoffResponse:
    handoff = container.repository.accept_handoff(
        user.company_id,
        handoff_id,
        user.id,
        user.name,
    )
    if handoff is None:
        raise HTTPException(status_code=404, detail="Handoff not found")
    container.events.publish(
        ActivityEvent(
            type="handoff.assigned",
            tenant_id=user.company_id,
            session_id=handoff.conversation_id,
            data={
                "handoff_id": handoff.id,
                "status": handoff.status,
                "assigned_user_name": handoff.assigned_user_name,
            },
        )
    )
    return _handoff_response(handoff)


@router.post("/handoffs/{handoff_id}/resolve", response_model=HandoffResponse)
def resolve_handoff(
    handoff_id: str,
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> HandoffResponse:
    handoff = container.repository.resolve_handoff(user.company_id, handoff_id)
    if handoff is None:
        raise HTTPException(status_code=404, detail="Handoff not found")
    container.repository.update_conversation(
        handoff.conversation_id,
        user.company_id,
        "resolved",
        handoff.priority,
        f"Resolved by {handoff.assigned_user_name or 'NovaTech Care'}",
    )
    container.events.publish(
        ActivityEvent(
            type="handoff.resolved",
            tenant_id=user.company_id,
            session_id=handoff.conversation_id,
            data={"handoff_id": handoff.id, "status": handoff.status},
        )
    )
    return _handoff_response(handoff)


@router.get("/dashboard/events")
async def dashboard_events(
    container: Container = Depends(get_container),
    user: AuthUser = Depends(require_department("customer_service")),
) -> StreamingResponse:
    async def event_stream():
        queue = container.events.subscribe_tenant(user.company_id)
        try:
            while True:
                try:
                    event = await asyncio.wait_for(queue.get(), timeout=15)
                    if event.agent_id != "care":
                        continue
                    yield f"event: care.activity\ndata: {json.dumps(event.model_dump(mode='json'))}\n\n"
                except TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            container.events.unsubscribe_tenant(user.company_id, queue)

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.post("/demo/reset")
def reset_demo(
    container: Container = Depends(get_container),
    _: AuthUser = Depends(require_department("customer_service")),
) -> dict[str, str]:
    if not container.demo_mode:
        raise HTTPException(status_code=404, detail="Demo reset is disabled")
    container.repository.reset_and_seed()
    container.sessions.clear()
    container.events.clear()
    return {"status": "reset", "scenario": "care-complete"}


@public_router.get("/{tenant_slug}", response_model=PublicTenantInfo)
def public_tenant(
    tenant_slug: str,
    container: Container = Depends(get_container),
) -> PublicTenantInfo:
    tenant = container.repository.get_tenant_by_slug(tenant_slug)
    if tenant is None:
        raise HTTPException(status_code=404, detail="Care workspace not found")
    return PublicTenantInfo(
        tenant_id=tenant.id,
        tenant_slug=tenant.slug,
        company_name=tenant.name,
        support_name=tenant.support_name,
        channels=["chat", "voice"],
        embed_enabled=True,
        demo_mode=True,
        demo=PublicDemoHints(
            customer_name="Maya Pranoto",
            customer_reference="maya.pranoto@example.com",
            order_reference="ORD-4821",
            resolved_prompt="I haven't received my refund.",
            escalation_prompt="I think my account was hacked. Connect me to a real agent.",
        ),
    )


@public_router.post("/{tenant_slug}/sessions", response_model=PublicSessionResponse)
def create_public_session(
    tenant_slug: str,
    request: PublicSessionRequest,
    container: Container = Depends(get_container),
) -> PublicSessionResponse:
    tenant = container.repository.get_tenant_by_slug(tenant_slug)
    if tenant is None:
        raise HTTPException(status_code=404, detail="Care workspace not found")
    if request.voice_adapter == "assemblyai" and not Settings.from_env().assemblyai_api_key:
        raise HTTPException(
            status_code=503,
            detail="Configure ASSEMBLYAI_API_KEY on the server or use the chat demo.",
        )
    session = container.sessions.create(
        tenant_id=tenant.id,
        tenant_slug=tenant.slug,
        channel=request.channel,
        surface=request.surface,
        voice_adapter=request.voice_adapter,
    )
    return _public_session_response(session)


@public_router.post(
    "/{tenant_slug}/sessions/{session_id}/identify",
    response_model=PublicSessionResponse,
)
def identify_public_customer(
    tenant_slug: str,
    session_id: str,
    request: PublicIdentifyRequest,
    x_care_session_token: str = Header(default=""),
    container: Container = Depends(get_container),
) -> PublicSessionResponse:
    try:
        session = container.sessions.authorize_public(session_id, x_care_session_token)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if session.tenant_slug != tenant_slug:
        raise HTTPException(status_code=404, detail="Care session not found")
    if session.customer_id is not None:
        return _public_session_response(session)

    try:
        result = container.executor.execute(
            ToolCallRequest(
                call_id=str(uuid4()),
                tenant_id=session.tenant_id,
                session_id=session.id,
                agent_id="care",
                name="verify_customer",
                arguments={
                    "name": request.name,
                    "reference": request.reference,
                },
            )
        )
    except LookupError as exc:
        raise HTTPException(
            status_code=404,
            detail="I couldn't find a matching customer. Check your full name and email or order number.",
        ) from exc

    customer_id = str(result.result["customer_id"])
    customer_name = str(result.result["name"])
    session = container.sessions.identify(
        session.id,
        customer_id=customer_id,
        customer_name=customer_name,
    )
    container.repository.create_conversation(
        session.id,
        session.tenant_id,
        customer_id,
        session.channel,
        session.surface,
    )
    _publish_session_opened(container, session)
    container.events.publish(
        ActivityEvent(
            type="customer.identified",
            tenant_id=session.tenant_id,
            session_id=session.id,
            data={
                "customer_id": customer_id,
                "customer_name": customer_name,
                "channel": session.channel,
                "surface": session.surface,
            },
        )
    )
    return _public_session_response(session)


@public_router.post(
    "/{tenant_slug}/sessions/{session_id}/respond",
    response_model=CareFlowResponse,
)
def public_respond(
    tenant_slug: str,
    session_id: str,
    request: CareFlowRequest,
    x_care_session_token: str = Header(default=""),
    container: Container = Depends(get_container),
) -> CareFlowResponse:
    try:
        session = container.sessions.authorize_public(session_id, x_care_session_token)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if session.tenant_slug != tenant_slug:
        raise HTTPException(status_code=404, detail="Care session not found")
    if session.customer_id is None or session.customer_name is None:
        raise HTTPException(
            status_code=409,
            detail="Please tell Operra Care your name and customer reference first",
        )
    try:
        return respond_with_ai(container, session, request)
    except ChatUnavailable as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from None
    except LookupError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc


@public_router.get(
    "/{tenant_slug}/sessions/{session_id}/handoffs/{handoff_id}",
    response_model=HandoffResponse,
)
def public_handoff_status(
    tenant_slug: str,
    session_id: str,
    handoff_id: str,
    x_care_session_token: str = Header(default=""),
    container: Container = Depends(get_container),
) -> HandoffResponse:
    try:
        session = container.sessions.authorize_public(session_id, x_care_session_token)
    except KeyError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from exc
    if session.tenant_slug != tenant_slug:
        raise HTTPException(status_code=404, detail="Care session not found")
    handoff = container.repository.get_handoff(session.tenant_id, handoff_id)
    if handoff is None or handoff.conversation_id != session.id:
        raise HTTPException(status_code=404, detail="Handoff not found")
    return _handoff_response(handoff)
