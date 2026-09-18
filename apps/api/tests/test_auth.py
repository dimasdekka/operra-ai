from __future__ import annotations

from fastapi.testclient import TestClient
import pytest

from tests.conftest import DEMO_PASSWORD, login


def test_demo_accounts_expose_roles_without_session(client: TestClient) -> None:
    response = client.get("/v1/auth/demo-accounts")

    assert response.status_code == 200
    payload = response.json()
    assert payload["password"] == DEMO_PASSWORD
    assert len(payload["accounts"]) == 6
    assert payload["accounts"][0]["role"] == "executive"


def test_login_sets_session_and_returns_current_user(client: TestClient) -> None:
    user = login(client, "anika@novatech.demo")
    assert user["role"] == "executive"
    assert len(user["departments"]) == 5

    me = client.get("/v1/auth/me")
    assert me.status_code == 200
    assert me.json()["user"]["name"] == "Anika Rahman"


def test_invalid_credentials_are_rejected(client: TestClient) -> None:
    response = client.post(
        "/v1/auth/login",
        json={"email": "anika@novatech.demo", "password": "wrong"},
    )
    assert response.status_code == 401


def test_logout_clears_session(client: TestClient) -> None:
    login(client, "dimas@novatech.demo")
    response = client.post("/v1/auth/logout")
    assert response.status_code == 204
    assert client.get("/v1/auth/me").status_code == 401


@pytest.mark.parametrize("email,department", [
    ("raka@novatech.demo", "customer_service"),
    ("sinta@novatech.demo", "recruitment"),
    ("dimas@novatech.demo", "finance"),
    ("laila@novatech.demo", "procurement"),
    ("arman@novatech.demo", "sales"),
])
def test_role_survives_session_restore(client: TestClient, email: str, department: str) -> None:
    login(client, email)
    restored = client.get("/v1/auth/me")
    assert restored.status_code == 200
    assert restored.json()["user"]["departments"] == [department]
    dashboard = client.get("/v1/care/dashboard")
    assert dashboard.status_code == (200 if department == "customer_service" else 403)
