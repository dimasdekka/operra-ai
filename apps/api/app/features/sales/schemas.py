from datetime import date
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Discovery(StrictModel):
    pain_point: str = Field(default="", max_length=1000)
    company_size: int | None = Field(default=None, ge=1, le=1000000, strict=True)
    monthly_volume: int | None = Field(default=None, ge=0, le=1000000000, strict=True)
    budget_signal: Literal["unknown", "not_set", "allocated"] = "unknown"
    decision_role: Literal["unknown", "recommender", "decision_maker"] = "unknown"
    timeline: Literal["unknown", "later", "this_quarter", "this_month"] = "unknown"
    buying_intent: Literal["unknown", "exploring", "evaluating", "ready", "not_interested"] = "unknown"
    evidence_note: str = Field(default="", max_length=1200)


class ReviewRequest(StrictModel):
    request_id: UUID
    expected_revision: int = Field(ge=0)
    confirmed: Literal[True]
    discovery: Discovery


class FollowupRequest(StrictModel):
    request_id: UUID
    expected_revision: int = Field(ge=0)
    due_date: date
    note: str = Field(min_length=5, max_length=1000)
    confirmed: Literal[True]


class DraftRequest(StrictModel):
    notes: str = Field(min_length=20, max_length=5000)


class ResolveFollowupRequest(StrictModel):
    request_id: UUID
    expected_revision: int = Field(ge=0)
    followup_id: UUID
    outcome: Literal["completed", "cancelled"]
    note: str = Field(min_length=5, max_length=1000)
    confirmed: Literal[True]


class LeadInput(StrictModel):
    tenant_id: str
    lead_id: str = Field(min_length=1, max_length=80)


class ReviewInput(ReviewRequest, LeadInput):
    actor_id: str


class FollowupInput(FollowupRequest, LeadInput):
    actor_id: str


class ResolveFollowupInput(ResolveFollowupRequest, LeadInput):
    actor_id: str


class LeadResult(BaseModel):
    id: str
    company_name: str
    contact_name: str
    source: str
    status: str
    revision: int
    score: int
    recommendation: str
    discovery: Discovery | None = None


class ActionResult(BaseModel):
    id: str
    lead_id: str
    kind: str
    payload: dict
    actor_id: str
    created_at: str


def qualification(discovery: Discovery) -> tuple[int, str]:
    """Transparent routing heuristic, not probability of purchase or an AI decision."""
    if discovery.buying_intent == "not_interested":
        return 0, "Do not pursue"
    score = sum((
        20 if len(discovery.pain_point) >= 10 else 0,
        10 if discovery.company_size is not None else 0,
        10 if discovery.monthly_volume is not None else 0,
        20 if discovery.budget_signal == "allocated" else 0,
        15 if discovery.decision_role == "decision_maker" else 5 if discovery.decision_role == "recommender" else 0,
        10 if discovery.timeline in {"this_month", "this_quarter"} else 0,
        15 if discovery.buying_intent in {"ready", "evaluating"} else 0,
    ))
    return score, "Sales review recommended" if score >= 60 else "More discovery needed"
