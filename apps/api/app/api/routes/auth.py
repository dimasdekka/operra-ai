from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field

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
    except AuthenticationError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc

    response.set_cookie(
        key=AUTH_COOKIE,
        value=container.auth.issue_token(user),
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
def logout(response: Response) -> None:
    response.delete_cookie(key=AUTH_COOKIE, path="/", samesite="lax")
