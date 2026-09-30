import json
import sqlite3
from uuid import uuid4

import pytest

from app.api.dependencies import get_current_user
from app.services.auth import AuthService, AuthenticationError, DEMO_USERS
from app.storage.auth_sessions import AUTH_MIGRATIONS, AuthSessionStore
from app.storage.migrations import migrate
from tests.conftest import login


def change(status="disabled", revision=1, **updates):
    return {"request_id": str(uuid4()), "status": status, "expected_revision": revision,
            "note": "Synthetic membership review", "confirmation": True, **updates}


def provision(client):
    login(client, "dimas@novatech.demo")
    staff_token = client.cookies.get("operra_session")
    login(client, "anika@novatech.demo")
    return staff_token


PATH = "/v1/auth/members/USR-FIN-01/status"
HISTORY = "/v1/auth/members/USR-FIN-01/history"


def test_member_history_empty_recorded_and_idempotent(client):
    provision(client)
    assert client.get(HISTORY).json() == {"items": [], "next_before_revision": None}
    body = change(note="Access suspended for synthetic test")
    assert client.post(PATH, json=body).status_code == 200
    assert client.post(PATH, json=body).status_code == 200
    response = client.get(HISTORY)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    item, = response.json()["items"]
    assert item == {"request_id": body["request_id"], "actor_id": "USR-CEO-01",
                    "user_id": "USR-FIN-01", "status": "disabled", "expected_revision": 1,
                    "resulting_revision": 2, "note": body["note"], "created_at": item["created_at"]}
    assert isinstance(item["created_at"], int)
    assert response.json()["next_before_revision"] is None


def test_member_history_cursor_survives_new_changes_and_timestamp_ties(client):
    provision(client)
    store = client.app.state.container.auth.sessions
    for revision in range(1, 6):
        store.set_member_status("nova-tech", "USR-CEO-01", "USR-FIN-01",
                                "disabled" if revision % 2 else "active", revision,
                                str(uuid4()), "Synthetic same-time decision", 100)
    first = client.get(HISTORY, params={"limit": 2}).json()
    assert [row["resulting_revision"] for row in first["items"]] == [6, 5]
    assert first["next_before_revision"] == 5
    store.set_member_status("nova-tech", "USR-CEO-01", "USR-FIN-01", "active", 6,
                            str(uuid4()), "New decision between pages", 101)
    second = client.get(HISTORY, params={"limit": 2, "before_revision": 5}).json()
    assert [row["resulting_revision"] for row in second["items"]] == [4, 3]
    assert second["next_before_revision"] == 3
    last = client.get(HISTORY, params={"limit": 2, "before_revision": 3}).json()
    assert [row["resulting_revision"] for row in last["items"]] == [2]
    assert last["next_before_revision"] is None
    assert client.get(HISTORY).json()["items"][0]["resulting_revision"] == 7


@pytest.mark.parametrize("params", [{"limit": 0}, {"limit": 51}, {"limit": "abc"}, {"before_revision": 0}])
def test_member_history_rejects_invalid_pagination(client, params):
    provision(client)
    assert client.get(HISTORY, params=params).status_code == 422


@pytest.mark.parametrize("user", DEMO_USERS[1:], ids=lambda user: user.role)
def test_non_executive_cannot_read_access_notes(client, user):
    provision(client)
    assert client.post(PATH, json=change()).status_code == 200
    assert client.post(PATH, json=change("active", 2)).status_code == 200
    login(client, user.email)
    assert client.get(HISTORY).status_code == 403


def test_member_history_anonymous_foreign_and_stale_admin_denied(client):
    assert client.get(HISTORY).status_code == 401
    provision(client)
    assert client.post(PATH, json=change()).status_code == 200
    assert client.get("/v1/auth/members/missing/history").status_code == 404
    other = DEMO_USERS[0].model_copy(update={"company_id": "other"})
    store = client.app.state.container.auth.sessions
    with store._connection() as db:
        db.execute("INSERT INTO auth_memberships VALUES (?,?,?,'active',1)",
                   (other.company_id, other.id, json.dumps(other.model_dump(mode="json"))))
    client.app.dependency_overrides[get_current_user] = lambda: other
    try:
        assert client.get(HISTORY).status_code == 404
        with store._connection() as db:
            db.execute("UPDATE auth_memberships SET status='disabled' WHERE company_id='other'")
        assert client.get(HISTORY).status_code == 403
    finally:
        client.app.dependency_overrides.clear()


def test_history_index_upgrade_preserves_existing_audit(tmp_path):
    store = AuthSessionStore(tmp_path / "history-upgrade.db")
    with store._connection() as db:
        migrate(db, "auth", AUTH_MIGRATIONS[:2])
    for user in (DEMO_USERS[0], DEMO_USERS[3]):
        profile = user.model_dump(mode="json")
        store.create(user.id.ljust(64, "x"), user.id, user.company_id, 1, 1000, profile, profile)
    store.set_member_status("nova-tech", "USR-CEO-01", "USR-FIN-01", "disabled", 1,
                            str(uuid4()), "Preserve this audit note", 10)
    before = store.member_history("nova-tech", "USR-CEO-01", "USR-FIN-01")
    store.initialize()
    store.initialize()
    assert store.member_history("nova-tech", "USR-CEO-01", "USR-FIN-01") == before
    with store._connection() as db:
        assert db.execute("SELECT name FROM sqlite_master WHERE name='auth_membership_history'").fetchone()


def test_disable_revokes_all_sessions_login_cannot_restore_and_enable_needs_new_login(client):
    first = provision(client)
    auth = client.app.state.container.auth
    second = auth.issue_token(DEMO_USERS[3])
    body = change()
    result = client.post(PATH, json=body)
    assert result.status_code == 200
    assert result.json() == {"user_id": "USR-FIN-01", "status": "disabled", "revision": 2}
    assert client.post(PATH, json=body).json() == result.json()
    assert client.get("/v1/auth/me").status_code == 200
    for token in (first, second):
        with pytest.raises(AuthenticationError):
            auth.verify_token(token)
    denied = client.post("/v1/auth/login", json={"email": "dimas@novatech.demo", "password": "operra-demo"})
    assert denied.status_code == 401
    assert "set-cookie" not in denied.headers
    assert client.post(PATH, json=change("active", 2)).status_code == 200
    # An old retry cannot disable the membership again after it was re-enabled.
    assert client.post(PATH, json=body).json() == result.json()
    assert next(m for m in client.get("/v1/auth/members").json() if m["user"]["id"] == "USR-FIN-01")["status"] == "active"
    with pytest.raises(AuthenticationError):
        auth.verify_token(first)
    login(client, "dimas@novatech.demo")
    assert client.get("/v1/collect/invoices").status_code == 200


@pytest.mark.parametrize("user", DEMO_USERS[1:], ids=lambda user: user.role)
def test_non_executive_cannot_list_or_change_members(client, user):
    login(client, user.email)
    assert client.get("/v1/auth/members").status_code == 403
    assert client.post(PATH, json=change()).status_code == 403


def test_anonymous_and_self_disable_are_denied(client):
    assert client.get("/v1/auth/members").status_code == 401
    assert client.post(PATH, json=change()).status_code == 401
    login(client, "anika@novatech.demo")
    assert client.post("/v1/auth/members/USR-CEO-01/status", json=change()).status_code == 403
    assert client.get("/v1/auth/me").status_code == 200


def test_member_list_only_contains_registered_company_members_without_tokens(client):
    provision(client)
    response = client.get("/v1/auth/members")
    assert response.headers["cache-control"] == "no-store"
    assert {member["user"]["id"] for member in response.json()} == {"USR-CEO-01", "USR-FIN-01"}
    assert "token" not in response.text
    assert "password" not in response.text


def test_stale_revision_conflicting_retry_and_noop_do_not_mutate(client):
    provision(client)
    body = change()
    assert client.post(PATH, json=body).status_code == 200
    assert client.post(PATH, json=change("active", 1)).status_code == 409
    assert client.post(PATH, json={**body, "note": "Different review"}).status_code == 409
    assert client.post(PATH, json=change("disabled", 2)).status_code == 409
    store = client.app.state.container.auth.sessions
    with store._connection() as db:
        assert db.execute("SELECT count(*) FROM auth_membership_changes").fetchone()[0] == 1


@pytest.mark.parametrize("updates", [
    {"confirmation": False}, {"confirmation": 1}, {"confirmation": "true"},
    {"expected_revision": True}, {"expected_revision": 0}, {"status": "owner"},
    {"company_id": "other"}, {"role": "executive"}, {"note": " "},
])
def test_strict_review_contract(client, updates):
    provision(client)
    assert client.post(PATH, json=change(**updates)).status_code == 422


def test_scope_comes_from_current_actor_and_live_admin_membership(client):
    provision(client)
    auth = client.app.state.container.auth
    other = DEMO_USERS[0].model_copy(update={"company_id": "other"})
    profile = other.model_dump(mode="json")
    with auth.sessions._connection() as db:
        db.execute("INSERT INTO auth_memberships VALUES (?,?,?,'active',1)",
                   (other.company_id, other.id, json.dumps(profile)))
    client.app.dependency_overrides[get_current_user] = lambda: other
    try:
        assert client.post(PATH, json=change()).status_code == 404
        assert len(client.get("/v1/auth/members").json()) == 1
        # Even a stale/injected AuthUser cannot override the persisted admin status.
        with auth.sessions._connection() as db:
            db.execute("UPDATE auth_memberships SET status='disabled' WHERE company_id='other'")
        assert client.post(PATH, json=change()).status_code == 403
    finally:
        client.app.dependency_overrides.clear()
    assert auth.sessions.members("nova-tech", "USR-CEO-01")[1]["status"] == "active"


def test_audit_failure_rolls_back_membership_and_revocations(client):
    token = provision(client)
    auth = client.app.state.container.auth
    with auth.sessions._connection() as db:
        db.execute("CREATE TRIGGER reject_test_audit BEFORE INSERT ON auth_membership_changes "
                   "BEGIN SELECT RAISE(ABORT, 'synthetic audit failure'); END")
    with pytest.raises(sqlite3.IntegrityError):
        client.post(PATH, json=change())
    assert auth.verify_token(token) == DEMO_USERS[3]
    assert next(m for m in auth.sessions.members("nova-tech", "USR-CEO-01")
                if m["user"]["id"] == "USR-FIN-01")["revision"] == 1


def test_v1_upgrade_never_seeds_members_and_old_session_requires_login(tmp_path):
    path = tmp_path / "upgrade.db"
    store = AuthSessionStore(path)
    with store._connection() as db:
        migrate(db, "auth", AUTH_MIGRATIONS[:1])
        db.execute("INSERT INTO auth_sessions VALUES (?, 'USR-FIN-01', 'nova-tech', 1, 9999999999, NULL)", ("a" * 64,))
    store.initialize()
    store.initialize()
    with store._connection() as db:
        assert db.execute("SELECT count(*) FROM auth_memberships").fetchone()[0] == 0
        assert db.execute("SELECT count(*) FROM auth_sessions").fetchone()[0] == 1
    assert store.active("a" * 64, 2) is None
    profile = DEMO_USERS[3].model_dump(mode="json")
    store.create("b" * 64, "USR-FIN-01", "nova-tech", 1, 9999999999, profile, profile)
    assert store.active("a" * 64, 2) is None
    assert store.active("b" * 64, 2) is not None


def test_disabled_membership_survives_restart_and_current_profile_is_read(client):
    token = provision(client)
    auth = client.app.state.container.auth
    with auth.sessions._connection() as db:
        profile = DEMO_USERS[3].model_dump(mode="json")
        profile.update(role="care_manager", departments=["customer_service"], role_label="Care Manager")
        db.execute("UPDATE auth_memberships SET profile=? WHERE user_id='USR-FIN-01'", (json.dumps(profile),))
    assert auth.verify_token(token).departments == ["customer_service"]
    login(client, "dimas@novatech.demo")
    assert client.get("/v1/collect/invoices").status_code == 403
    assert client.get("/v1/auth/me").json()["user"]["role"] == "care_manager"
    login(client, "anika@novatech.demo")
    assert client.post(PATH, json=change()).status_code == 200
    restarted = AuthService(auth.secret.decode(), database_path=auth.sessions.database_path)
    restarted.initialize()
    with pytest.raises(AuthenticationError):
        restarted.issue_token(DEMO_USERS[3])
    with pytest.raises(AuthenticationError):
        restarted.verify_token(token)


def test_first_registration_cannot_supply_elevated_profile(client):
    auth = client.app.state.container.auth
    forged = DEMO_USERS[3].model_copy(update={"role": "executive"})
    with pytest.raises(AuthenticationError):
        auth.issue_token(forged)
    assert auth.sessions.member("nova-tech", "USR-FIN-01") is None


def test_login_racing_disable_never_leaves_an_active_staff_session(client):
    from concurrent.futures import ThreadPoolExecutor

    provision(client)
    auth = client.app.state.container.auth
    def issue():
        try:
            return auth.issue_token(DEMO_USERS[3])
        except AuthenticationError:
            return None
    with ThreadPoolExecutor(max_workers=2) as executor:
        pending = executor.submit(issue)
        auth.sessions.set_member_status("nova-tech", "USR-CEO-01", "USR-FIN-01", "disabled",
                                        1, str(uuid4()), "Synthetic disable race", 10000000000)
        token = pending.result()
    if token:
        with pytest.raises(AuthenticationError):
            auth.verify_token(token)
    with auth.sessions._connection() as db:
        assert db.execute("SELECT count(*) FROM auth_sessions WHERE user_id='USR-FIN-01' AND revoked_at IS NULL").fetchone()[0] == 0
