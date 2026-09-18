from __future__ import annotations

from dataclasses import dataclass, field
from threading import Lock
from datetime import datetime, timezone
from secrets import token_urlsafe
from uuid import uuid4


@dataclass
class CareSession:
    id: str
    agent_id: str
    tenant_id: str
    tenant_slug: str
    customer_id: str | None
    customer_name: str | None
    channel: str
    surface: str
    voice_adapter: str
    owner_user_id: str | None
    public_access_token: str
    created_at: datetime
    chat_turns: int = 0
    chat_lock: object = field(default_factory=Lock, repr=False)


class SessionStore:
    def __init__(self) -> None:
        self._sessions: dict[str, CareSession] = {}

    def create(
        self,
        *,
        tenant_id: str,
        tenant_slug: str,
        customer_id: str | None = None,
        customer_name: str | None = None,
        channel: str,
        surface: str,
        voice_adapter: str,
        owner_user_id: str | None = None,
    ) -> CareSession:
        session = CareSession(
            id=str(uuid4()),
            agent_id="care",
            tenant_id=tenant_id,
            tenant_slug=tenant_slug,
            customer_id=customer_id,
            customer_name=customer_name,
            channel=channel,
            surface=surface,
            voice_adapter=voice_adapter,
            owner_user_id=owner_user_id,
            public_access_token=token_urlsafe(24),
            created_at=datetime.now(timezone.utc),
        )
        self._sessions[session.id] = session
        return session

    def identify(
        self,
        session_id: str,
        *,
        customer_id: str,
        customer_name: str,
    ) -> CareSession:
        session = self.get(session_id)
        session.customer_id = customer_id
        session.customer_name = customer_name
        return session

    def get(self, session_id: str) -> CareSession:
        try:
            return self._sessions[session_id]
        except KeyError as exc:
            raise KeyError(f"Unknown session: {session_id}") from exc

    def authorize_public(self, session_id: str, access_token: str) -> CareSession:
        session = self.get(session_id)
        if not access_token or access_token != session.public_access_token:
            raise PermissionError("Invalid Care session access")
        return session

    def clear(self) -> None:
        self._sessions.clear()
