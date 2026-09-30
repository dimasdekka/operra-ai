from __future__ import annotations

import time
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

from app.api.dependencies import get_container, get_current_user
from app.container import Container
from app.services.auth import (
    DEMO_PASSWORD,
    DEMO_USERS,
    AuthUser,
    AuthenticationError,
)

AUTH_COOKIE = "operra_session"

router = APIRouter(prefix="/v1/auth", tags=["auth"])


class LoginRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=1, max_length=200)


class AuthResponse(BaseModel):
    user: AuthUser


class DemoAccountSummary(BaseModel):
    name: str
    email: str
    role: str
    role_label: str
    departments: list[str]


class DemoAccountsResponse(BaseModel):
    password: str
    accounts: list[DemoAccountSummary]


@router.get("/demo-accounts", response_model=DemoAccountsResponse)
def demo_accounts(container: Container = Depends(get_container)) -> DemoAccountsResponse:
    if not container.demo_mode:
        raise HTTPException(status_code=404, detail="Demo accounts are disabled")
    return DemoAccountsResponse(
        password=DEMO_PASSWORD,
        accounts=[
            DemoAccountSummary(
                name=user.name,
                email=user.email,
                role=user.role,
                role_label=user.role_label,
                departments=list(user.departments),
            )
            for user in DEMO_USERS
        ],
    )


@router.post("/login", response_model=AuthResponse)
def login(
    request: LoginRequest,
    response: Response,
    container: Container = Depends(get_container),
) -> AuthResponse:
    if not container.demo_mode:
        raise HTTPException(status_code=503, detail="Production identity provider is not configured")
    try:
        user = container.auth.authenticate(request.email, request.password)
        token = container.auth.issue_token(user)
    except AuthenticationError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    response.set_cookie(
        key=AUTH_COOKIE,
        value=token,
        max_age=container.auth.token_ttl_seconds,
        httponly=True,
        secure=not container.demo_mode,
        samesite="lax",
        path="/",
    )
    return AuthResponse(user=user)


@router.get("/me", response_model=AuthResponse)
def me(user: AuthUser = Depends(get_current_user)) -> AuthResponse:
    return AuthResponse(user=user)


@router.post("/logout", status_code=204)
def logout(response: Response, session_token: str | None = Cookie(default=None, alias=AUTH_COOKIE),
           container: Container = Depends(get_container)) -> None:
    container.auth.revoke_token(session_token)
    response.delete_cookie(key=AUTH_COOKIE, path="/", samesite="lax",
                           httponly=True, secure=not container.demo_mode)


class MembershipStatusRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    status: Literal["active", "disabled"]
    expected_revision: int = Field(gt=0, strict=True)
    note: str = Field(min_length=5, max_length=1000)
    confirmation: StrictBool

    @model_validator(mode="after")
    def confirmed(self):
        if not self.confirmation:
            raise ValueError("Explicit confirmation is required")
        return self


@router.get("/members")
def members(response: Response, user: AuthUser = Depends(get_current_user),
            container: Container = Depends(get_container)):
    response.headers["Cache-Control"] = "no-store"
    try:
        return container.auth.sessions.members(user.company_id, user.id)
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None


@router.post("/members/{user_id}/status")
def member_status(user_id: str, request: MembershipStatusRequest, response: Response,
                  user: AuthUser = Depends(get_current_user), container: Container = Depends(get_container)):
    response.headers["Cache-Control"] = "no-store"
    try:
        return container.auth.sessions.set_member_status(
            user.company_id, user.id, user_id, request.status, request.expected_revision,
            str(request.request_id), request.note, int(time.time()))
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from None


class MembershipHistoryItem(BaseModel):
    request_id: str
    actor_id: str
    user_id: str
    status: Literal["active", "disabled"]
    expected_revision: int
    resulting_revision: int
    note: str
    created_at: int


class MembershipHistoryResponse(BaseModel):
    items: list[MembershipHistoryItem]
    next_before_revision: int | None


@router.get("/members/{user_id}/history", response_model=MembershipHistoryResponse)
def member_history(user_id: str, response: Response,
                   limit: int = Query(default=20, ge=1, le=50),
                   before_revision: int | None = Query(default=None, ge=1),
                   user: AuthUser = Depends(get_current_user),
                   container: Container = Depends(get_container)):
    response.headers["Cache-Control"] = "no-store"
    try:
        return container.auth.sessions.member_history(user.company_id, user.id, user_id, limit, before_revision)
    except PermissionError as exc:
        raise HTTPException(403, str(exc)) from None
    except LookupError as exc:
        raise HTTPException(404, str(exc)) from None
