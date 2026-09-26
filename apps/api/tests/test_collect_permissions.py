from uuid import uuid4
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.dependencies import get_current_user
from app.features.collect.permissions import (
    CollectPermission as P,
    has_collect_permission,
    require_collect_permission,
)
from app.features.collect.repository import CollectRepository
from app.services.auth import DEMO_USERS
from app.storage.sqlite import SQLiteStore


@pytest.mark.parametrize("user", DEMO_USERS, ids=lambda user: user.role)
@pytest.mark.parametrize("permission", list(P))
def test_role_capability_matrix(user, permission):
    allowed = user.role in {"executive", "finance_manager"}
    assert has_collect_permission(user, permission) is allowed
    dependency = require_collect_permission(permission)
    if allowed:
        assert dependency(user) is user
    else:
        with pytest.raises(HTTPException) as error:
            dependency(user)
        assert error.value.status_code == 403


@pytest.mark.parametrize("changes", [
    {"departments": []}, {"company_id": "  "}, {"id": ""},
    {"role": "care_manager", "departments": ["finance"]},
])
def test_inconsistent_identity_denied(changes):
    user = DEMO_USERS[3].model_copy(update=changes)
    assert all(not has_collect_permission(user, permission) for permission in P)


def test_unknown_capability_denied():
    assert not has_collect_permission(DEMO_USERS[3], "collect.read")
    with pytest.raises(ValueError, match="Unknown Collect permission"):
        require_collect_permission("collect.future")


# Every staff endpoint must deliberately choose one capability. Newly added routes
# fail this inventory until the authorization contract is explicitly extended.
EXPECTED = {
    ("GET", "/invoices"): P.READ,
    ("GET", "/tasks"): P.READ,
    ("GET", "/invoices/{invoice_id}"): P.READ,
    ("POST", "/invoices/{invoice_id}/promises"): P.RECORD_OUTCOME,
    ("POST", "/invoices/{invoice_id}/disputes"): P.RECORD_OUTCOME,
    ("POST", "/invoices/{invoice_id}/followups"): P.MANAGE_TASKS,
    ("POST", "/invoices/{invoice_id}/corrections"): P.MANAGE_TASKS,
    ("POST", "/invoices/{invoice_id}/escalations"): P.MANAGE_TASKS,
    ("POST", "/invoices/{invoice_id}/tasks/resolve"): P.MANAGE_TASKS,
    ("POST", "/invoices/{invoice_id}/portal-access"): P.MANAGE_ACCESS,
    ("POST", "/invoices/{invoice_id}/portal-access/revoke"): P.MANAGE_ACCESS,
    ("GET", "/invoices/{invoice_id}/customer-requests"): P.READ,
    ("GET", "/customer-requests"): P.READ,
    ("POST", "/invoices/{invoice_id}/customer-requests/{request_id}/resolve"): P.REVIEW_CUSTOMER,
    ("POST", "/invoices/{invoice_id}/review-outcome"): P.REOPEN_OUTCOME,
    ("POST", "/invoices/{invoice_id}/voice-sessions"): P.RECORD_OUTCOME,
    ("GET", "/voice-sessions/{session_id}"): P.RECORD_OUTCOME,
    ("POST", "/voice-sessions/{session_id}/confirm"): P.RECORD_OUTCOME,
}


def test_staff_route_capabilities_are_complete(client):
    from app.features.collect import routes, portal, voice

    actual = {}
    # Router definitions carry dependencies; OpenAPI verifies their mounted inventory.
    for route in [*routes.router.routes, *portal.router.routes, *voice.router.routes]:
        if not getattr(route, "path", "").startswith("/v1/collect/") or not hasattr(route, "methods"):
            continue
        guards = [dep.call for dep in route.dependant.dependencies
                  if hasattr(dep.call, "collect_permission")]
        assert len(guards) == 1, route.path
        assert any(dep.call is get_current_user for dep in
                   next(dep for dep in route.dependant.dependencies
                        if dep.call is guards[0]).dependencies)
        for method in route.methods:
            actual[method, route.path.removeprefix("/v1/collect")] = guards[0].collect_permission
    assert actual == EXPECTED
    mounted = {(method.upper(), path.removeprefix("/v1/collect"))
               for path, operations in client.app.openapi()["paths"].items()
               if path.startswith("/v1/collect/")
               for method in operations if method in {"get", "post", "put", "patch", "delete"}}
    assert mounted == set(EXPECTED)


def test_every_staff_route_denies_department_only_identity_without_mutation(client):
    repo = CollectRepository(client.app.state.container.repository.database_path)
    before = repo.get_invoice("nova-tech", "INV-8821")
    actions = repo.actions("nova-tech", "INV-8821")
    def portal_counts():
        with SQLiteStore(client.app.state.container.repository.database_path)._connection() as db:
            return tuple(db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                         for table in ("collect_portal_grants", "collect_portal_requests", "collect_portal_reviews"))
    portal_before = portal_counts()
    client.app.dependency_overrides[get_current_user] = lambda: DEMO_USERS[1].model_copy(
        update={"departments": ["finance"]})
    try:
        for (method, path) in EXPECTED:
            path = path.replace("{invoice_id}", "INV-8821").replace("{request_id}", str(uuid4()))
            response = client.request(method, "/v1/collect" + path,
                                      **({"json": {}} if method == "POST" else {}))
            assert response.status_code == 403, (method, path, response.text)
    finally:
        client.app.dependency_overrides.clear()
    assert repo.get_invoice("nova-tech", "INV-8821") == before
    assert repo.actions("nova-tech", "INV-8821") == actions
    assert portal_counts() == portal_before
    assert not client.app.state.collect_voice_sessions


def test_staff_routes_require_session_and_public_route_does_not_accept_staff_cookie(client):
    for (method, path) in EXPECTED:
        path = path.replace("{invoice_id}", "INV-8821").replace("{request_id}", str(uuid4()))
        response = client.request(method, "/v1/collect" + path,
                                  **({"json": {}} if method == "POST" else {}))
        assert response.status_code == 401, (method, path, response.text)
    from tests.conftest import login
    login(client, "dimas@novatech.demo")
    assert client.get("/v1/public/collect/invoice").status_code == 401


def test_voice_ownership_and_confirmation_recheck_capability(client):
    from app.features.collect.voice import VoiceSession, owned
    from app.features.collect.voice_tools import CollectVoiceTools

    user = DEMO_USERS[3]
    changed = user.model_copy(update={"role": "care_manager"})
    with pytest.raises(PermissionError):
        CollectVoiceTools(client.app.state.container, changed, "INV-8821")
    bridge = CollectVoiceTools(client.app.state.container, user, "INV-8821")
    session = VoiceSession(bridge)
    app = SimpleNamespace(state=SimpleNamespace(collect_voice_sessions={bridge.session_id: session}))
    assert owned(app, bridge.session_id, user) is session
    with pytest.raises(HTTPException) as error:
        owned(app, bridge.session_id, changed)
    assert error.value.status_code == 403
    with pytest.raises(PermissionError):
        bridge.confirm(changed, "not-a-proposal")
