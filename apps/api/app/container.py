from __future__ import annotations

from dataclasses import dataclass

from app.events.bus import EventBus
from app.repositories.company import SQLiteCompanyRepository
from app.features.care.flow import CareFlowService
from app.services.auth import AuthService
from app.services.sessions import SessionStore
from app.tools.executor import ToolExecutor


@dataclass
class Container:
    repository: SQLiteCompanyRepository
    events: EventBus
    sessions: SessionStore
    executor: ToolExecutor
    care_flow: CareFlowService
    auth: AuthService
    demo_mode: bool = True


def build_container(repository: SQLiteCompanyRepository, auth_secret: str, *, demo_mode: bool = True) -> Container:
    events = EventBus()
    sessions = SessionStore()
    executor = ToolExecutor(repository, events)
    return Container(
        repository=repository,
        events=events,
        sessions=sessions,
        executor=executor,
        care_flow=CareFlowService(executor, events, repository),
        auth=AuthService(auth_secret, database_path=repository.database_path, enabled=demo_mode),
        demo_mode=demo_mode,
    )
