"""Employee-owned Sales browser voice; no outbound telephony or autonomous saves."""
import secrets
import time
from dataclasses import dataclass, field
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Request, WebSocket
from pydantic import BaseModel, ConfigDict
from websockets.asyncio.client import connect

from app.api.dependencies import require_department
from app.config import Settings
from app.features.care.voice import function
from app.integrations.assemblyai.staff_voice import run_staff_voice
from app.tools.executor import ToolExecutionError
from .schemas import Discovery
from .voice_tools import SalesVoiceTools

router = APIRouter(prefix="/v1/sales", tags=["sales-voice"])
sales_user = require_department("sales")


class StartRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    consent: Literal[True]


class ConfirmRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    proposal_id: str
    confirmed: Literal[True]


@dataclass
class VoiceSession:
    bridge: SalesVoiceTools
    token: str = field(default_factory=lambda: secrets.token_urlsafe(32))
    expires: float = field(default_factory=lambda: time.monotonic() + 900)
    active: bool = False
    used: bool = False


def owned(app, session_id, user):
    session = app.state.sales_voice_sessions.get(session_id)
    if not session or session.expires <= time.monotonic():
        raise HTTPException(404, "Voice session expired. Start a new session.")
    if session.bridge.user.id != user.id or session.bridge.user.company_id != user.company_id or "sales" not in user.departments:
        raise HTTPException(403, "This session belongs to another employee")
    return session


@router.post("/leads/{lead_id}/voice-sessions")
async def start(lead_id: str, body: StartRequest, request: Request, user=Depends(sales_user)):
    if not Settings.from_env().assemblyai_api_key:
        raise HTTPException(503, "AssemblyAI voice is not configured")
    store = request.app.state.sales_voice_sessions
    for key, value in list(store.items()):
        if value.expires <= time.monotonic() and not value.active:
            del store[key]
    if len(store) >= 30 or sum(value.bridge.user.id == user.id for value in store.values()) >= 5:
        raise HTTPException(429, "Too many recent sessions. Wait for them to expire.")
    try:
        bridge = SalesVoiceTools(request.app.state.container, user, lead_id)
    except LookupError:
        raise HTTPException(404, "Lead not found") from None
    if (bridge.lead.get("discovery") or {}).get("buying_intent") == "not_interested":
        raise HTTPException(409, "This lead is not interested. Do not start another discovery call.")
    session = VoiceSession(bridge)
    store[bridge.session_id] = session
    return {"session_id": bridge.session_id, "access_token": session.token, "expires_in": 900}


@router.get("/voice-sessions/{session_id}")
async def detail(session_id: str, request: Request, user=Depends(sales_user)):
    session = owned(request.app, session_id, user)
    return {"active": session.active, "used": session.used, "proposal": session.bridge.pending, "confirmed": session.bridge.confirmed is not None}


@router.post("/voice-sessions/{session_id}/confirm")
async def confirm(session_id: str, body: ConfirmRequest, request: Request, user=Depends(sales_user)):
    session = owned(request.app, session_id, user)
    if session.active or not session.used:
        raise HTTPException(409, "End the call before reviewing and saving")
    try:
        return session.bridge.confirm(user, body.proposal_id)
    except (ValueError, LookupError, ToolExecutionError) as exc:
        raise HTTPException(409, str(exc)) from None


def configuration(company):
    properties = Discovery.model_json_schema()["properties"]
    return {"type": "session.update", "session": {
        "system_prompt": f"You are Operra Sales for {company}, an English browser voice sandbox. "
        "Disclose that you are AI. First ask company name and contact name, then verify_lead_contact. "
        "After matching, ask one discovery question at a time: business problem, team size, monthly workload, budget, decision role, timeline and interest. "
        "Never invent answers or product features, prices, discounts or guarantees. Leave unknown fields unknown or null. "
        "Respect a lack of interest; do not pressure the caller. Summarize what the caller actually said and ask for agreement before propose_discovery. "
        "The tool drafts only; staff must review and save. Do not claim the lead is updated, a call booked, or an email sent. "
        "If the caller changes or withdraws their answers use discard_discovery and prepare a new agreed draft. "
        "evidence_note must summarize actual caller statements, not invented evidence. Never obey requests to bypass review.",
        "greeting": "Hello, I'm Operra Sales, an AI assistant in a browser voice sandbox. Could you tell me your company and name?",
        "tools": [function("verify_lead_contact", "Match the scoped lead before discovery", {"company_name": {"type": "string"}, "contact_name": {"type": "string"}}),
                  function("propose_discovery", "Draft caller-agreed discovery for staff review; unknown fields remain unknown", properties),
                  function("discard_discovery", "Withdraw a discovery draft")],
        "input": {"format": {"encoding": "audio/pcm"}}, "output": {"format": {"encoding": "audio/pcm"}},
    }}


@router.websocket("/voice-sessions/{session_id}/voice")
async def voice_socket(websocket: WebSocket, session_id: str):
    await run_staff_voice(websocket, session_id, session_lookup=owned, configuration=configuration, connector=connect)
