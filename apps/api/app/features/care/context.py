"""Tenant-owned, versioned context. Drafts never affect active voice sessions."""
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from app.api.dependencies import get_container, get_current_user
from app.container import Container
from app.services.auth import AuthUser

router = APIRouter(prefix="/v1/care/context", tags=["care-context"])


class CareContext(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    company_description: str = Field(default="", max_length=2000)
    tone: str = Field(default="Friendly, concise, and professional.", max_length=300)
    support_hours: str = Field(default="", max_length=300)
    knowledge: str = Field(default="", max_length=12000)


def manager(user: AuthUser = Depends(get_current_user)) -> AuthUser:
    if user.role not in {"executive", "care_manager"}:
        raise HTTPException(403, "Only company administrators and Care managers can configure Care.")
    return user


class AgentSettings(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    company_description: str = Field(max_length=2000)
    tone: str = Field(max_length=300)
    support_hours: str = Field(max_length=300)


class KnowledgeDraft(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    knowledge: str = Field(max_length=12000)


@router.post("/settings/draft")
def settings_draft(body: AgentSettings, user: AuthUser = Depends(manager), container: Container = Depends(get_container)):
    return {"revision": container.repository.save_care_context(user.company_id, body.model_dump(), False, user.id, merge=True)}


@router.post("/knowledge/draft")
def knowledge_draft(body: KnowledgeDraft, user: AuthUser = Depends(manager), container: Container = Depends(get_container)):
    return {"revision": container.repository.save_care_context(user.company_id, body.model_dump(), False, user.id, merge=True)}


@router.get("")
def read(user: AuthUser = Depends(manager), container: Container = Depends(get_container)):
    return {
        "draft": container.repository.get_care_context(user.company_id),
        "published": container.repository.get_care_context(user.company_id, True),
    }


@router.post("/draft")
def draft(body: CareContext, user: AuthUser = Depends(manager), container: Container = Depends(get_container)):
    revision = container.repository.save_care_context(user.company_id, body.model_dump(), False, user.id)
    return {"revision": revision}


@router.post("/publish")
def publish(body: CareContext, user: AuthUser = Depends(manager), container: Container = Depends(get_container)):
    if not body.company_description or not body.knowledge:
        raise HTTPException(422, "Add a company description and support knowledge before publishing.")
    revision = container.repository.save_care_context(user.company_id, body.model_dump(), True, user.id)
    return {"revision": revision}
