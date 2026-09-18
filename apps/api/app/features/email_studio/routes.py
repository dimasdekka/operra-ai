from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.api.dependencies import get_container, get_current_user
from .service import EmailStore, render, transport, deliver, check_recipient
from .sources import sources, resolve

router = APIRouter(prefix="/v1/email", tags=["email"])
DEPARTMENTS = {"care": "customer_service", "collect": "finance", "sales": "sales"}


class Template(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    feature: Literal["care", "collect", "sales"]
    subject: str = Field(min_length=1, max_length=300)
    body: str = Field(min_length=1, max_length=10000)
    revision: int = Field(ge=0)


class Preview(Template):
    values: dict[str, str] = Field(max_length=4)
    source_id: str | None = Field(default=None, min_length=1, max_length=100)
    source_version: str | None = Field(default=None, min_length=64, max_length=64)

    @model_validator(mode="after")
    def source_pair(self):
        if bool(self.source_id) != bool(self.source_version):
            raise ValueError("Source ID and version must be supplied together")
        return self


class Draft(Preview):
    request_id: UUID
    recipient: str = Field(max_length=254, pattern=r"^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$")


class Approval(BaseModel):
    model_config = ConfigDict(extra="forbid")
    confirmed: Literal[True]


def features(user):
    return [key for key, department in DEPARTMENTS.items() if department in user.departments]


def guard(user, feature):
    if feature not in features(user):
        raise HTTPException(403, "This email feature is not available to your role")


def store(container):
    return EmailStore(container.repository.database_path)


@router.get("")
def overview(user=Depends(get_current_user), container=Depends(get_container)):
    configured, sender = False, None
    try:
        config = transport(user.company_id)
        configured, sender = True, config["from"]
    except (ValueError, TypeError, KeyError):
        pass
    return {"templates": store(container).templates(user.company_id, features(user)),
            "drafts": store(container).drafts(user.company_id, features(user)),
            "configured": configured, "sender": sender, "test_recipient": user.email}


@router.post("/templates")
def save(request: Template, user=Depends(get_current_user), container=Depends(get_container)):
    guard(user, request.feature)
    try:
        store(container).save(user.company_id, request.feature, request.subject, request.body, request.revision, user.id)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None
    return {"saved": True}


@router.get("/templates/{feature}/history")
def template_history(feature: Literal["care", "collect", "sales"], before: int | None = Query(default=None, ge=1),
                     user=Depends(get_current_user), container=Depends(get_container)):
    guard(user, feature)
    rows = store(container).history(user.company_id, feature, before)
    return {"revisions": rows, "next_before": rows[-1]["revision"] if len(rows) == 50 else None}


@router.post("/preview")
def preview(request: Preview, user=Depends(get_current_user), container=Depends(get_container)):
    guard(user, request.feature)
    if any(len(value) > 4000 for value in request.values.values()):
        raise HTTPException(422, "Variable values are too long")
    try:
        values = request.values
        if request.source_id:
            values = resolve(container, user, request.feature, request.source_id, request.source_version)["values"]
        return render(request.subject, request.body, values)
    except ValueError as exc:
        raise HTTPException(422, str(exc)) from None


@router.post("/drafts")
def create(request: Draft, user=Depends(get_current_user), container=Depends(get_container)):
    rendered = preview(Preview(**request.model_dump(exclude={"request_id", "recipient"})), user, container)
    try:
        store(container).enqueue(user.company_id, str(request.request_id), request.feature, request.recipient, rendered["subject"], rendered["body"], user.id, request.source_id, request.source_version)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None
    return {"id": str(request.request_id)}


@router.post("/drafts/{id}/{action}")
def process(id: UUID, action: Literal["send", "cancel"], request: Approval,
            user=Depends(get_current_user), container=Depends(get_container)):
    repository = store(container)
    try:
        original = repository.get_draft(user.company_id, str(id), features(user))
        if action == "send":
            binding = repository.binding(user.company_id, str(id))
            if binding:
                guard(user, binding["feature"])
                resolve(container, user, binding["feature"], binding["source_id"], binding["version"])
            config = transport(user.company_id)  # Do not consume approval when configuration is absent.
            check_recipient(config, original["recipient"])
        draft = repository.claim(user.company_id, str(id), features(user), user.id, action == "cancel")
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None
    if action == "cancel":
        return {"status": "cancelled"}
    try:
        deliver(user.company_id, draft)
    except Exception:
        # Network errors after DATA can mean acceptance: never automatically retry.
        repository.finish(user.company_id, str(id), "delivery_unknown")
        raise HTTPException(502, "Delivery could not be confirmed. Check your mail provider before sending another email.") from None
    repository.finish(user.company_id, str(id), "accepted")
    return {"status": "accepted"}


@router.get("/sources/{feature}")
def list_sources(feature: Literal["care", "collect", "sales"], user=Depends(get_current_user), container=Depends(get_container)):
    guard(user, feature)
    return sources(container, user, feature)
