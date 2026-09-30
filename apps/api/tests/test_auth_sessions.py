import base64
import hashlib
import hmac
import json
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.services.auth import AuthService, AuthenticationError, DEMO_USERS
from tests.conftest import login


@pytest.fixture
def auth(tmp_path):
    service = AuthService("synthetic-session-secret", database_path=tmp_path / "sessions.db")
    service.initialize()
    return service


def test_logout_revokes_copied_cookie_and_is_idempotent(client):
    login(client, "dimas@novatech.demo")
    token = client.cookies.get("operra_session")
    assert client.post("/v1/auth/logout").status_code == 204
    for _ in range(2):
        client.cookies.set("operra_session", token)
        assert client.get("/v1/auth/me").status_code == 401
        assert client.get("/v1/collect/invoices").status_code == 401
        assert client.post("/v1/auth/logout").status_code == 204


def test_sessions_are_unique_independent_and_persist_across_restart(auth):
    first = auth.issue_token(DEMO_USERS[3])
    second = auth.issue_token(DEMO_USERS[3])
    other = auth.issue_token(DEMO_USERS[1])
    assert len({first, second, other}) == 3
    restarted = AuthService("synthetic-session-secret", database_path=auth.sessions.database_path)
    restarted.initialize()
    assert restarted.verify_token(first) == DEMO_USERS[3]
    restarted.revoke_token(first)
    with pytest.raises(AuthenticationError):
        auth.verify_token(first)
    assert restarted.verify_token(second) == DEMO_USERS[3]
    assert restarted.verify_token(other) == DEMO_USERS[1]


def test_http_session_survives_app_restart_but_revocation_does_not_reset(client):
    login(client, "dimas@novatech.demo")
    token = client.cookies.get("operra_session")
    path = client.app.state.container.repository.database_path
    with TestClient(create_app(path)) as restarted:
        restarted.cookies.set("operra_session", token)
        assert restarted.get("/v1/auth/me").status_code == 200
        assert restarted.post("/v1/auth/logout").status_code == 204
    assert client.get("/v1/auth/me").status_code == 401


def test_database_never_contains_raw_token_and_migration_does_not_seed(auth):
    with sqlite3.connect(auth.sessions.database_path) as db:
        assert db.execute("SELECT count(*) FROM auth_sessions").fetchone()[0] == 0
    token = auth.issue_token(DEMO_USERS[3])
    with sqlite3.connect(auth.sessions.database_path) as db:
        values = db.execute("SELECT * FROM auth_sessions").fetchone()
        assert token not in values
        assert values[0] == auth._token_hash(token)
        assert db.execute("SELECT version FROM operra_schema_migrations WHERE scope='auth' ORDER BY version").fetchall() == [(1,), (2,), (3,)]
    auth.initialize()
    assert auth.verify_token(token) == DEMO_USERS[3]


def test_expiry_is_exclusive_at_exact_boundary(auth, monkeypatch):
    monkeypatch.setattr("app.services.auth.time.time", lambda: 1000)
    token = auth.issue_token(DEMO_USERS[3])
    monkeypatch.setattr("app.services.auth.time.time", lambda: 1000 + auth.token_ttl_seconds - 1)
    assert auth.verify_token(token) == DEMO_USERS[3]
    monkeypatch.setattr("app.services.auth.time.time", lambda: 1000 + auth.token_ttl_seconds)
    with pytest.raises(AuthenticationError):
        auth.verify_token(token)


@pytest.mark.parametrize("token", [None, "", "a.b", "x" * 44, "é" * 43, "!" * 43, "x" * 43])
def test_invalid_and_unknown_tokens_fail_closed_and_logout_is_safe(auth, token):
    with pytest.raises(AuthenticationError):
        auth.verify_token(token)
    auth.revoke_token(token)


def test_signed_legacy_token_is_not_accepted(auth):
    payload = base64.urlsafe_b64encode(json.dumps({"sub": DEMO_USERS[3].id, "exp": 9999999999}).encode()).rstrip(b"=")
    signature = base64.urlsafe_b64encode(hmac.new(auth.secret, payload, hashlib.sha256).digest()).rstrip(b"=")
    with pytest.raises(AuthenticationError):
        auth.verify_token((payload + b"." + signature).decode())


def test_rotated_secret_or_different_database_cannot_use_session(auth, tmp_path):
    token = auth.issue_token(DEMO_USERS[3])
    rotated = AuthService("different-secret", database_path=auth.sessions.database_path)
    separate = AuthService("synthetic-session-secret", database_path=tmp_path / "other.db")
    separate.initialize()
    for service in (rotated, separate):
        with pytest.raises(AuthenticationError):
            service.verify_token(token)


def test_company_is_checked_and_role_is_not_trusted_from_cookie(auth):
    user = DEMO_USERS[3]
    with pytest.raises(AuthenticationError):
        auth.issue_token(user.model_copy(update={"company_id": "other-company"}))
    token = auth.issue_token(user)
    with sqlite3.connect(auth.sessions.database_path) as db:
        db.execute("UPDATE auth_sessions SET company_id='other-company'")
    with pytest.raises(AuthenticationError):
        auth.verify_token(token)


@pytest.mark.parametrize("lifetime", [0, -1, True, 1.5])
def test_invalid_lifetime_rejected(tmp_path, lifetime):
    with pytest.raises(ValueError):
        AuthService("test", token_ttl_seconds=lifetime, database_path=tmp_path / "unused.db")
    assert not (tmp_path / "unused.db").exists()


def test_disabled_mode_cannot_issue_or_verify_sessions(auth):
    token = auth.issue_token(DEMO_USERS[3])
    auth.enabled = False
    with pytest.raises(AuthenticationError):
        auth.issue_token(DEMO_USERS[3])
    with pytest.raises(AuthenticationError):
        auth.verify_token(token)
    auth.revoke_token(token)
    auth.enabled = True
    with pytest.raises(AuthenticationError):
        auth.verify_token(token)
