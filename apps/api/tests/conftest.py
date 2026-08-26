from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.events.bus import EventBus
from app.main import create_app
from app.repositories.company import SQLiteCompanyRepository


DEMO_PASSWORD = "operra-demo"


def login(client: TestClient, email: str) -> dict[str, object]:
    response = client.post(
        "/v1/auth/login",
        json={"email": email, "password": DEMO_PASSWORD},
    )
    assert response.status_code == 200
    return response.json()["user"]


@pytest.fixture
def repository(tmp_path: Path) -> SQLiteCompanyRepository:
    repo = SQLiteCompanyRepository(tmp_path / "test.db")
    repo.reset_and_seed()
    return repo


@pytest.fixture
def events() -> EventBus:
    return EventBus()


@pytest.fixture
def client(tmp_path: Path):
    app = create_app(tmp_path / "api-test.db")
    with TestClient(app) as test_client:
        yield test_client
