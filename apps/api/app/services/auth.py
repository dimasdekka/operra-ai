from __future__ import annotations

import base64
import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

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
    def __init__(self, secret: str, token_ttl_seconds: int = 8 * 60 * 60, *, enabled: bool = True):
        self.secret = secret.encode("utf-8")
        self.token_ttl_seconds = token_ttl_seconds
        self.enabled = enabled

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
        return account.user

    def issue_token(self, user: AuthUser) -> str:
        self._require_enabled()
        payload = {
            "sub": user.id,
            "exp": int(time.time()) + self.token_ttl_seconds,
        }
        payload_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
        encoded_payload = self._encode(payload_bytes)
        signature = hmac.new(
            self.secret,
            encoded_payload.encode("ascii"),
            hashlib.sha256,
        ).digest()
        return f"{encoded_payload}.{self._encode(signature)}"

    def verify_token(self, token: str) -> AuthUser:
        self._require_enabled()
        try:
            encoded_payload, encoded_signature = token.split(".", maxsplit=1)
            expected_signature = hmac.new(
                self.secret,
                encoded_payload.encode("ascii"),
                hashlib.sha256,
            ).digest()
            supplied_signature = self._decode(encoded_signature)
            if not hmac.compare_digest(expected_signature, supplied_signature):
                raise AuthenticationError("Invalid session")
            payload = json.loads(self._decode(encoded_payload))
            if int(payload["exp"]) < int(time.time()):
                raise AuthenticationError("Session expired")
            user_id = str(payload["sub"])
        except (ValueError, KeyError, TypeError, json.JSONDecodeError) as exc:
            raise AuthenticationError("Invalid session") from exc

        for user in DEMO_USERS:
            if user.id == user_id:
                return user
        raise AuthenticationError("Unknown user")

    @staticmethod
    def _encode(value: bytes) -> str:
        return base64.urlsafe_b64encode(value).rstrip(b"=").decode("ascii")

    @staticmethod
    def _decode(value: str) -> bytes:
        padding = "=" * (-len(value) % 4)
        return base64.urlsafe_b64decode(value + padding)
