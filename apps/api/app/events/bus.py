from __future__ import annotations

import asyncio
from collections import defaultdict
from datetime import datetime, timezone
from typing import Any
from uuid import uuid4

from pydantic import BaseModel, Field


class ActivityEvent(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid4()))
    type: str
    tenant_id: str = "nova-tech"
    session_id: str
    agent_id: str = "care"
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    data: dict[str, Any] = Field(default_factory=dict)


class EventBus:
    def __init__(self) -> None:
        self._subscribers: dict[str, set[asyncio.Queue[ActivityEvent]]] = defaultdict(set)
        self._history: dict[str, list[ActivityEvent]] = defaultdict(list)
        self._tenant_subscribers: dict[str, set[asyncio.Queue[ActivityEvent]]] = defaultdict(set)
        self._tenant_history: dict[str, list[ActivityEvent]] = defaultdict(list)

    def publish(self, event: ActivityEvent) -> None:
        history = self._history[event.session_id]
        history.append(event)
        if len(history) > 100:
            del history[:-100]
        tenant_history = self._tenant_history[event.tenant_id]
        tenant_history.append(event)
        if len(tenant_history) > 200:
            del tenant_history[:-200]
        for queue in tuple(self._subscribers[event.session_id]):
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(event)
        for queue in tuple(self._tenant_subscribers[event.tenant_id]):
            if queue.full():
                queue.get_nowait()
            queue.put_nowait(event)

    def subscribe(self, session_id: str) -> asyncio.Queue[ActivityEvent]:
        queue: asyncio.Queue[ActivityEvent] = asyncio.Queue(maxsize=100)
        self._subscribers[session_id].add(queue)
        return queue

    def unsubscribe(self, session_id: str, queue: asyncio.Queue[ActivityEvent]) -> None:
        subscribers = self._subscribers.get(session_id)
        if subscribers is None:
            return
        subscribers.discard(queue)
        if not subscribers:
            self._subscribers.pop(session_id, None)

    def history(self, session_id: str) -> list[ActivityEvent]:
        return list(self._history.get(session_id, []))

    def subscribe_tenant(self, tenant_id: str) -> asyncio.Queue[ActivityEvent]:
        queue: asyncio.Queue[ActivityEvent] = asyncio.Queue(maxsize=200)
        self._tenant_subscribers[tenant_id].add(queue)
        return queue

    def unsubscribe_tenant(
        self,
        tenant_id: str,
        queue: asyncio.Queue[ActivityEvent],
    ) -> None:
        subscribers = self._tenant_subscribers.get(tenant_id)
        if subscribers is None:
            return
        subscribers.discard(queue)
        if not subscribers:
            self._tenant_subscribers.pop(tenant_id, None)

    def tenant_history(self, tenant_id: str) -> list[ActivityEvent]:
        return list(self._tenant_history.get(tenant_id, []))

    def clear(self) -> None:
        self._history.clear()
        self._tenant_history.clear()
