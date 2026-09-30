from __future__ import annotations

import hashlib
import hmac
import json
import re
import secrets
import time
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from app.storage.auth_sessions import AuthSessionStore

DepartmentId = Literal[
    "customer_service",
    "recruitment",
    "finance",
    "procurement",
    "sales",
]

RoleId = Literal[
    "executive",
    "care_manager",
    "hr_manager",
    "finance_manager",
    "procurement_manager",
    "sales_manager",
]


class AuthUser(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str
    name: str
    email: str = Field(pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    role: RoleId
    role_label: str
    company_id: str
    company_name: str
    departments: list[DepartmentId]


@dataclass(frozen=True)
class DemoAccount:
    user: AuthUser
    password_hash: str


DEMO_PASSWORD = "operra-demo"
PASSWORD_SALT = b"operra-demo-accounts-v1"
ALL_DEPARTMENTS: list[DepartmentId] = [
    "customer_service",
    "recruitment",
    "finance",
    "procurement",
    "sales",
]


def _password_hash(email: str, password: str) -> str:
    return hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        PASSWORD_SALT + email.encode("utf-8"),
        120_000,
    ).hex()


def _user(
    *,
    user_id: str,
    name: str,
    email: str,
    role: RoleId,
    role_label: str,
    departments: list[DepartmentId],
) -> AuthUser:
    return AuthUser(
        id=user_id,
        name=name,
        email=email,
        role=role,
        role_label=role_label,
        company_id="nova-tech",
        company_name="NovaTech",
        departments=departments,
    )


DEMO_USERS = [
    _user(
        user_id="USR-CEO-01",
        name="Anika Rahman",
        email="anika@novatech.demo",
        role="executive",
        role_label="Chief Operating Officer",
        departments=ALL_DEPARTMENTS,
    ),
    _user(
        user_id="USR-CARE-01",
        name="Raka Wirawan",
        email="raka@novatech.demo",
        role="care_manager",
        role_label="Customer Experience Manager",
        departments=["customer_service"],
    ),
    _user(
        user_id="USR-HR-01",
        name="Sinta Mahendra",
        email="sinta@novatech.demo",
        role="hr_manager",
        role_label="Talent Lead",
        departments=["recruitment"],
    ),
    _user(
        user_id="USR-FIN-01",
        name="Dimas Kurnia",
        email="dimas@novatech.demo",
        role="finance_manager",
        role_label="Finance Manager",
        departments=["finance"],
    ),
    _user(
        user_id="USR-PROC-01",
        name="Laila Kusuma",
        email="laila@novatech.demo",
        role="procurement_manager",
        role_label="Procurement Manager",
        departments=["procurement"],
    ),
    _user(
        user_id="USR-SALES-01",
        name="Arman Putra",
        email="arman@novatech.demo",
        role="sales_manager",
        role_label="Revenue Manager",
        departments=["sales"],
    ),
]

DEMO_ACCOUNTS = {
    user.email: DemoAccount(
        user=user,
        password_hash=_password_hash(user.email, DEMO_PASSWORD),
    )
    for user in DEMO_USERS
}


class AuthenticationError(ValueError):
    pass


class AuthService:
    def __init__(self, secret: str, token_ttl_seconds: int = 8 * 60 * 60, *, database_path, enabled: bool = True):
        if type(token_ttl_seconds) is not int or token_ttl_seconds <= 0:
            raise ValueError("Session lifetime must be a positive integer")
        self.secret = secret.encode("utf-8")
        self.token_ttl_seconds = token_ttl_seconds
        self.enabled = enabled
        self.sessions = AuthSessionStore(database_path)

    def initialize(self) -> None:
        self.sessions.initialize()

    def _require_enabled(self) -> None:
        if not self.enabled:
            raise AuthenticationError("Demo authentication is disabled")

    def authenticate(self, email: str, password: str) -> AuthUser:
        self._require_enabled()
        normalized_email = email.strip().lower()
        account = DEMO_ACCOUNTS.get(normalized_email)
        supplied_hash = _password_hash(normalized_email, password)
        expected_hash = account.password_hash if account else "0" * 64
        if account is None or not hmac.compare_digest(supplied_hash, expected_hash):
            raise AuthenticationError("Invalid email or password")
        member = self.sessions.member(account.user.company_id, account.user.id)
        if member is not None:
            if member["status"] != "active":
                raise AuthenticationError("Membership is disabled")
            return self._member_user(member)
        return account.user

    def issue_token(self, user: AuthUser) -> str:
        self._require_enabled()
        known = next((known for known in DEMO_USERS
                      if (known.id, known.company_id) == (user.id, user.company_id)), None)
        if known is None:
            raise AuthenticationError("Unknown user")
        token = secrets.token_urlsafe(32)
        now = int(time.time())
        try:
            self.sessions.create(self._token_hash(token), user.id, user.company_id,
                                 now, now + self.token_ttl_seconds, user.model_dump(mode="json"),
                                 known.model_dump(mode="json"))
        except ValueError as exc:
            raise AuthenticationError(str(exc)) from exc
        return token

    def verify_token(self, token: str) -> AuthUser:
        self._require_enabled()
        if not self._valid_token(token):
            raise AuthenticationError("Invalid session")
        session = self.sessions.active(self._token_hash(token), int(time.time()))
        if session is None:
            raise AuthenticationError("Invalid or expired session")
        return self._member_user(session)

    @staticmethod
    def _member_user(session) -> AuthUser:
        try:
            user = AuthUser.model_validate(json.loads(session["profile"]))
        except ValueError as exc:
            raise AuthenticationError("Invalid membership") from exc
        if (user.id, user.company_id) != (session["user_id"], session["company_id"]):
            raise AuthenticationError("Invalid membership")
        return user

    def revoke_token(self, token: str | None) -> None:
        # Logout is idempotent, including disabled demo mode and stale cookies.
        if self._valid_token(token):
            self.sessions.revoke(self._token_hash(token), int(time.time()))

    def _token_hash(self, token: str) -> str:
        # Binding the digest to the configured secret also invalidates sessions
        # after secret rotation. Raw bearer tokens are never stored.
        return hmac.new(self.secret, token.encode("ascii"), hashlib.sha256).hexdigest()

    @staticmethod
    def _valid_token(token) -> bool:
        return isinstance(token, str) and re.fullmatch(r"[A-Za-z0-9_-]{43}", token) is not None
