import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import pytest

from app.api.dependencies import get_current_user
from app.features.collect import portal
from app.features.collect.repository import CollectRepository
from app.features.collect.backfill import inspect_database
from app.features.collect.lifecycle import verify_lifecycle
from tests.conftest import login


BASE = "/v1/collect/invoices/INV-8821"
PUBLIC = "/v1/public/collect"


@pytest.fixture
def api(client):
    # Exercise main's real router registration and lifespan initialization.
    return client


def store(api):
    return CollectRepository(api.app.state.container.repository.database_path)


def grant(api, base=BASE):
    login(api, "dimas@novatech.demo")
    response = api.post(base + "/portal-access")
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store"
    return {"Authorization": "Bearer " + response.json()["access_token"]}


def submission(kind="help", **overrides):
    body = {"request_id": str(uuid4()), "kind": kind, "note": "Please review this invoice"}
    if kind == "promise":
        body.update(amount_cents=10000, promised_date="2099-01-01")
    return {**body, **overrides}


def review(**overrides):
    return {"request_id": str(uuid4()), "decision": "accepted", "note": "Reviewed by Finance staff",
            "confirmation": True, **overrides}


def resolve_url(body, base=BASE):
    return base + "/customer-requests/" + body["request_id"] + "/resolve"


def submit(api, headers, body):
    response = api.post(PUBLIC + "/requests", headers=headers, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def test_grants_random_hash_only_expiry_revocation_and_restart(api):
    first, second = grant(api), grant(api)
    assert first != second
    raw = first["Authorization"].split()[1]
    with store(api)._connection() as db:
        rows = db.execute("SELECT * FROM collect_portal_grants").fetchall()
        row = next(row for row in rows if row["token_hash"] == hashlib.sha256(raw.encode()).hexdigest())
        assert raw not in json.dumps([dict(row) for row in rows])
        assert datetime.fromisoformat(row["expires_at"]) - datetime.fromisoformat(row["created_at"]) == timedelta(days=7)
    portal.initialize_portal(store(api).database_path)
    assert api.get(PUBLIC + "/invoice", headers=first).status_code == 200
    assert api.post(BASE + "/portal-access/revoke").json() == {"revoked": True}
    assert api.post(BASE + "/portal-access/revoke").status_code == 200
    for headers in (first, second):
        assert api.get(PUBLIC + "/invoice", headers=headers).status_code == 401
        assert api.post(PUBLIC + "/requests", headers=headers, json=submission()).status_code == 401
    fresh = grant(api)
    assert api.get(PUBLIC + "/invoice", headers=fresh).status_code == 200
    with store(api)._connection() as db:
        db.execute("UPDATE collect_portal_grants SET expires_at=?",
                   ((datetime.now(timezone.utc) - timedelta(seconds=1)).isoformat(),))
    assert api.get(PUBLIC + "/invoice", headers=fresh).status_code == 401
    assert api.post(PUBLIC + "/requests", headers=fresh, json=submission()).status_code == 401


@pytest.mark.parametrize("headers", [{}, {"Authorization": "Bearer nope"}, {"Authorization": "Basic nope"},
                                     {"Authorization": "Bearer"}, {"Authorization": "Bearer a b"}])
def test_public_requires_bearer_even_when_staff_signed_in(api, headers):
    login(api, "dimas@novatech.demo")
    response = api.get(PUBLIC + "/invoice", headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
    assert api.post(PUBLIC + "/requests", headers=headers, json=submission()).status_code == 401


@pytest.mark.parametrize("kind", ["promise", "dispute", "payment_claim", "help"])
def test_submission_flat_private_persistent_and_no_invoice_mutation(api, kind):
    headers = grant(api)
    before = store(api).get_invoice("nova-tech", "INV-8821")
    body = submission(kind)
    result = submit(api, headers, body)
    assert result["id"] == body["request_id"]
    assert result["status"] == "pending"
    assert set(result) == ({"id", "kind", "note", "created_at", "status"} |
                           ({"amount_cents", "promised_date"} if kind == "promise" else set()))
    assert submit(api, headers, body) == result
    assert api.post(PUBLIC + "/requests", headers=headers, json={**body, "note": "Changed content"}).status_code == 409
    portal.initialize_portal(store(api).database_path)
    public = api.get(PUBLIC + "/invoice", headers=headers)
    assert public.headers["cache-control"] == "no-store"
    assert public.json()["requests"] == [result]
    assert set(public.json()["invoice"]) == set(portal.INVOICE_FIELDS)
    assert store(api).get_invoice("nova-tech", "INV-8821") == before
    assert store(api).actions("nova-tech", "INV-8821") == []
    assert api.get(BASE + "/customer-requests").json() == [result]


def test_invoice_grant_and_tenant_isolation(api):
    first = grant(api)
    replacement = grant(api)
    other_invoice = grant(api, BASE.replace("8821", "8822"))
    body = submission()
    submit(api, first, body)
    for headers in (replacement, other_invoice):
        assert api.get(PUBLIC + "/invoice", headers=headers).json()["requests"] == []
    assert api.post(PUBLIC + "/requests", headers=replacement, json=body).status_code == 409
    # Same UUID on a different invoice is independent and cannot redirect the grant.
    submit(api, other_invoice, body)
    assert api.get(PUBLIC + "/invoice", headers=other_invoice).json()["invoice"]["id"] == "INV-8822"
    another = submission()
    submit(api, first, another)
    assert api.post(resolve_url(another, BASE.replace("8821", "8822")), json=review()).status_code == 404
    with store(api)._connection() as db:
        db.execute("INSERT INTO collect_invoices SELECT 'other-company',id,customer_name,description,amount_cents,"
                   "currency,due_date,po_number,status FROM collect_invoices WHERE tenant_id='nova-tech' AND id='INV-8821'")
    user = api.app.state.container.auth.verify_token(api.cookies.get("operra_session"))
    api.app.dependency_overrides[get_current_user] = lambda: user.model_copy(update={"company_id": "other-company"})
    try:
        assert api.get(BASE + "/customer-requests").json() == []
        assert api.post(resolve_url(body), json=review()).status_code == 404
        assert api.post(BASE + "/portal-access/revoke").status_code == 200
        assert api.get(PUBLIC + "/invoice", headers=first).status_code == 200
        other_grant = api.post(BASE + "/portal-access").json()
        assert api.get(PUBLIC + "/invoice", headers={"Authorization": "Bearer " + other_grant["access_token"]}).json()["requests"] == []
    finally:
        api.app.dependency_overrides.clear()


@pytest.mark.parametrize("kind,status", [("promise", "promised"), ("dispute", "disputed"),
                                        ("help", "overdue"), ("payment_claim", "overdue")])
@pytest.mark.parametrize("decision", ["accepted", "declined"])
def test_atomic_review_flat_response_and_idempotency(api, kind, status, decision):
    headers = grant(api)
    body = submission(kind)
    submit(api, headers, body)
    payload = review(decision=decision)
    first = api.post(resolve_url(body), json=payload)
    assert first.status_code == 200, first.text
    assert first.json()["resolution_note"] == payload["note"]
    assert first.json()["status"] == decision
    assert api.post(resolve_url(body), json=payload).json() == first.json()
    assert api.post(resolve_url(body), json=review(decision=decision)).status_code == 409
    assert api.post(resolve_url(body), json={**payload, "note": "Different review"}).status_code == 409
    assert api.get(PUBLIC + "/invoice", headers=headers).json()["requests"] == [first.json()]
    assert api.get(BASE + "/customer-requests").json() == [first.json()]
    expected = status if decision == "accepted" else "overdue"
    invoice = store(api).get_invoice("nova-tech", "INV-8821")
    assert invoice["status"] == expected
    assert invoice["amount_cents"] == 1480000
    assert inspect_database(store(api).database_path)["ready"]
    with store(api)._connection() as db:
        verify_lifecycle(db)
    assert invoice["balance_status"] == "outstanding"
    assert invoice["promise_status"] == ("recorded" if expected == "promised" else "none")
    assert invoice["dispute_status"] == ("under_review" if expected == "disputed" else "none")
    public_invoice = api.get(PUBLIC + "/invoice", headers=headers).json()["invoice"]
    staff_invoice = api.get(BASE).json()["invoice"]
    for field in ("balance_status", "promise_status", "dispute_status", "amount_cents"):
        assert public_invoice[field] == staff_invoice[field] == invoice[field]
    assert len(store(api).actions("nova-tech", "INV-8821")) == int(expected != "overdue")
    with store(api)._connection() as db:
        rows = db.execute("SELECT * FROM collect_portal_reviews").fetchall()
        assert len(rows) == 1
        assert rows[0]["previous_status"] == "overdue"
        assert rows[0]["resulting_status"] == expected
        assert rows[0]["actor_id"]
    portal.initialize_portal(store(api).database_path)
    assert api.post(resolve_url(body), json=payload).json() == first.json()


@pytest.mark.parametrize("prior", ["promise", "dispute"])
def test_explicit_outcome_review_then_promise_and_retry_never_reopens_new_outcome(api, prior):
    headers = grant(api)
    first, promise = submission(prior), submission("promise")
    submit(api, headers, first)
    assert api.post(resolve_url(first), json=review()).status_code == 200
    submit(api, headers, promise)
    acceptance = review()
    assert api.post(resolve_url(promise), json=acceptance).status_code == 409
    reopening = {"request_id": str(uuid4()), "note": "Existing outcome reviewed and cleared", "confirmation": True,
                 "expected_outcome_id": store(api).actions("nova-tech", "INV-8821")[-1]["id"]}
    response = api.post(BASE + "/review-outcome", json=reopening)
    assert response.status_code == 200
    assert response.json()["kind"] == "outcome_review"
    assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "overdue"
    reopened = api.get(PUBLIC + "/invoice", headers=headers).json()["invoice"]
    assert (reopened["balance_status"], reopened["promise_status"], reopened["dispute_status"]) == ("outstanding", "none", "none")
    assert reopened["amount_cents"] == 1480000
    plan = next(item for item in inspect_database(store(api).database_path)["plans"]
                if item["invoice_id"] == "INV-8821")
    assert plan["active_outcome_id"] is None
    assert plan["outcomes"][0]["state"] == "reopened"
    with store(api)._connection() as db:
        verify_lifecycle(db)
    assert api.post(BASE + "/review-outcome", json={**reopening, "request_id": str(uuid4())}).status_code == 409
    assert api.post(resolve_url(promise), json=acceptance).status_code == 200
    assert api.post(BASE + "/review-outcome", json=reopening).json() == response.json()
    assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "promised"
    assert len(store(api).actions("nova-tech", "INV-8821")) == 3
    assert api.post(BASE + "/review-outcome", json={**reopening, "note": "Different reopening"}).status_code == 409


@pytest.mark.parametrize("change", [{"tenant_id": "other"}, {"invoice_id": "INV-8822"}, {"actor_id": "staff"},
                                    {"kind": "paid"}, {"note": "    "}, {"note": "a" * 2001},
                                    {"request_id": "bad"}, {"amount_cents": True}, {"amount_cents": 1.1},
                                    {"amount_cents": "100"}, {"amount_cents": 0}, {"amount_cents": 2**63},
                                    {"promised_date": "invalid"}, {"kind": "promise"}])
def test_submission_validation(api, change):
    headers = grant(api)
    assert api.post(PUBLIC + "/requests", headers=headers, json={**submission(), **change}).status_code == 422


@pytest.mark.parametrize("change", [{"amount_cents": 2000000}, {"promised_date": "2000-01-01"}])
def test_invalid_promise_has_no_submission(api, change):
    headers = grant(api)
    assert api.post(PUBLIC + "/requests", headers=headers, json=submission("promise", **change)).status_code == 409
    assert api.get(BASE + "/customer-requests").json() == []


@pytest.mark.parametrize("change", [{"confirmation": False}, {"confirmation": 1}, {"confirmation": "true"},
                                    {"note": "x"}, {"decision": "paid"}, {"actor_id": "other"},
                                    {"reopen_dispute": True}])
def test_review_validation(api, change):
    headers = grant(api)
    body = submission()
    submit(api, headers, body)
    assert api.post(resolve_url(body), json=review(**change)).status_code == 422


def test_staff_permissions_and_missing_resources(api):
    body = submission()
    endpoints = [("post", BASE + "/portal-access", None), ("post", BASE + "/portal-access/revoke", None),
                 ("get", BASE + "/customer-requests", None), ("post", resolve_url(body), review()),
                 ("post", BASE + "/review-outcome", {"request_id": str(uuid4()), "note": "Review outcome", "confirmation": True,
                                                     "expected_outcome_id": str(uuid4())})]
    for email, expected in [(None, 401), ("raka@novatech.demo", 403)]:
        if email:
            login(api, email)
        for method, path, data in endpoints:
            assert api.request(method, path, **({"json": data} if data else {})).status_code == expected
    login(api, "dimas@novatech.demo")
    for method, path, data in endpoints:
        assert api.request(method, path.replace("INV-8821", "missing"), **({"json": data} if data else {})).status_code == 404
    assert api.post(resolve_url(body), json=review()).status_code == 404


@pytest.mark.parametrize("email,allowed", [
    ("anika@novatech.demo", True),
    ("dimas@novatech.demo", True),
    ("raka@novatech.demo", False),
    ("sinta@novatech.demo", False),
    ("laila@novatech.demo", False),
    ("arman@novatech.demo", False),
])
def test_portal_role_matrix_with_existing_customer_request(api, email, allowed):
    headers = grant(api)
    body = submission("dispute")
    submit(api, headers, body)
    before = store(api).get_invoice("nova-tech", "INV-8821")
    actor = login(api, email)
    expected = 200 if allowed else 403
    for url in ("/v1/collect/invoices", "/v1/collect/tasks",
                "/v1/collect/customer-requests", BASE, BASE + "/customer-requests"):
        assert api.get(url).status_code == expected
    assert api.post(BASE + "/portal-access").status_code == expected
    assert api.post(resolve_url(body), json=review()).status_code == expected
    assert api.post(BASE + "/portal-access/revoke").status_code == expected
    if allowed:
        assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "disputed"
        assert api.get(BASE + "/customer-requests").json()[0]["status"] == "accepted"
        actions = store(api).actions("nova-tech", "INV-8821")
        assert actions[0]["actor_id"] == actor["id"]
        assert api.get(PUBLIC + "/invoice", headers=headers).status_code == 401
    else:
        # Denied operations neither review the request nor revoke customer access.
        public = api.get(PUBLIC + "/invoice", headers=headers)
        assert public.status_code == 200
        assert public.json()["requests"][0]["status"] == "pending"
        assert store(api).get_invoice("nova-tech", "INV-8821") == before
        assert store(api).actions("nova-tech", "INV-8821") == []


def test_concurrent_submissions_and_reviews(api):
    headers = grant(api)
    body = submission("promise")
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: api.post(PUBLIC + "/requests", headers=headers, json=body), range(4)))
    assert [r.status_code for r in responses] == [200] * 4
    assert all(r.json() == responses[0].json() for r in responses)
    payload = review()
    with ThreadPoolExecutor(max_workers=4) as pool:
        responses = list(pool.map(lambda _: api.post(resolve_url(body), json=payload), range(4)))
    assert [r.status_code for r in responses] == [200] * 4
    assert len(store(api).actions("nova-tech", "INV-8821")) == 1
    assert len(api.get(BASE + "/customer-requests").json()) == 1


def test_competing_outcomes_and_reviews_only_one_wins(api):
    headers = grant(api)
    bodies = [submission("promise"), submission("dispute")]
    for body in bodies:
        submit(api, headers, body)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda body: api.post(resolve_url(body), json=review()), bodies))
    assert sorted(r.status_code for r in results) == [200, 409]
    assert len(store(api).actions("nova-tech", "INV-8821")) == 1
    pending = next(row for row in api.get(BASE + "/customer-requests").json() if row["status"] == "pending")
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: api.post(resolve_url({"request_id": pending["id"]}),
                                                 json=review(decision="declined")), range(2)))
    assert sorted(r.status_code for r in results) == [200, 409]


def test_failed_audit_insert_rolls_back_action_and_status(api):
    headers = grant(api)
    body = submission("promise")
    submit(api, headers, body)
    with store(api)._connection() as db:
        db.execute("CREATE TRIGGER fail_portal_review BEFORE INSERT ON collect_portal_reviews "
                   "BEGIN SELECT RAISE(ABORT, 'forced audit failure'); END")
    import sqlite3
    with pytest.raises(sqlite3.IntegrityError, match="forced audit failure"):
        api.post(resolve_url(body), json=review())
    assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "overdue"
    assert store(api).actions("nova-tech", "INV-8821") == []
    assert api.get(BASE + "/customer-requests").json()[0]["status"] == "pending"
    with store(api)._connection() as db:
        assert db.execute("SELECT count(*) FROM collect_promises").fetchone()[0] == 0
        verify_lifecycle(db)


def test_failed_lifecycle_reopen_rolls_back_review_action_and_invoice(api):
    headers = grant(api)
    body = submission("dispute")
    submit(api, headers, body)
    assert api.post(resolve_url(body), json=review()).status_code == 200
    repo = store(api)
    before = repo.actions("nova-tech", "INV-8821")
    with repo._connection() as db:
        db.execute("CREATE TRIGGER fail_reopen BEFORE UPDATE ON collect_disputes "
                   "BEGIN SELECT RAISE(ABORT, 'forced reopen failure'); END")
    import sqlite3
    with pytest.raises(sqlite3.IntegrityError, match="forced reopen failure"):
        api.post(BASE + "/review-outcome", json={"request_id": str(uuid4()), "expected_outcome_id": before[-1]["id"],
                 "confirmation": True, "note": "Review recorded dispute"})
    assert repo.actions("nova-tech", "INV-8821") == before
    assert repo.get_invoice("nova-tech", "INV-8821")["status"] == "disputed"
    with repo._connection() as db:
        verify_lifecycle(db)


def test_acceptance_rechecks_balance_and_date_and_staff_can_review_revoked_grant(api, monkeypatch):
    headers = grant(api)
    body = submission("promise")
    submit(api, headers, body)
    with store(api)._connection() as db:
        db.execute("UPDATE collect_invoices SET amount_cents=1 WHERE tenant_id='nova-tech' AND id='INV-8821'")
    assert api.post(resolve_url(body), json=review()).status_code == 409
    with store(api)._connection() as db:
        db.execute("UPDATE collect_invoices SET amount_cents=1480000 WHERE tenant_id='nova-tech' AND id='INV-8821'")
    from datetime import date
    class FutureDate(date):
        @classmethod
        def today(cls):
            return cls(2100, 1, 1)
    monkeypatch.setattr(portal, "date", FutureDate)
    assert api.post(resolve_url(body), json=review()).status_code == 409
    api.post(BASE + "/portal-access/revoke")
    assert api.post(resolve_url(body), json=review(decision="declined")).status_code == 200


def test_pending_queue_scoped_flat_and_resolved_requests_leave_queue(api):
    queue = "/v1/collect/customer-requests"
    assert api.get(queue).status_code == 401
    login(api, "raka@novatech.demo")
    assert api.get(queue).status_code == 403
    headers = grant(api)
    other_headers = grant(api, BASE.replace("8821", "8822"))
    first, second = submission(), submission("payment_claim")
    first_result = submit(api, headers, first)
    second_result = submit(api, other_headers, second)
    api.post(BASE + "/portal-access/revoke")
    response = api.get(queue)
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == [
        {**first_result, "invoice_id": "INV-8821", "customer_name": "Atlas Studio"},
        {**second_result, "invoice_id": "INV-8822", "customer_name": "Luma Retail"},
    ]
    user = api.app.state.container.auth.verify_token(api.cookies.get("operra_session"))
    api.app.dependency_overrides[get_current_user] = lambda: user.model_copy(update={"company_id": "other-company"})
    try:
        assert api.get(queue).json() == []
    finally:
        api.app.dependency_overrides.clear()
    assert api.post(resolve_url(first), json=review()).status_code == 200
    assert [row["id"] for row in api.get(queue).json()] == [second["request_id"]]
    assert api.get(BASE + "/customer-requests").json()[0]["status"] == "accepted"
    assert api.post(resolve_url(second, BASE.replace("8821", "8822")), json=review(decision="declined")).status_code == 200
    assert api.get(queue).json() == []


def test_review_id_cannot_be_reused_for_another_submission_or_actor(api):
    headers = grant(api)
    first, second = submission(), submission()
    submit(api, headers, first)
    submit(api, headers, second)
    payload = review()
    assert api.post(resolve_url(first), json=payload).status_code == 200
    assert api.post(resolve_url(second), json=payload).status_code == 409
    login(api, "anika@novatech.demo")
    assert api.post(resolve_url(first), json=payload).status_code == 409


def test_concurrent_revoke_and_submit_linearize_without_post_revoke_writes(api):
    headers = grant(api)
    body = submission()
    with ThreadPoolExecutor(max_workers=2) as pool:
        saving = pool.submit(api.post, PUBLIC + "/requests", headers=headers, json=body)
        revoking = pool.submit(api.post, BASE + "/portal-access/revoke")
        assert revoking.result().status_code == 200
        result = saving.result()
    assert result.status_code in {200, 401}
    assert len(api.get(BASE + "/customer-requests").json()) == int(result.status_code == 200)
    assert api.post(PUBLIC + "/requests", headers=headers, json=submission()).status_code == 401


def test_outcome_review_guard_validation_and_action_collision(api):
    grant(api)
    body = {"request_id": str(uuid4()), "note": "Review the existing outcome", "confirmation": True,
            "expected_outcome_id": str(uuid4())}
    assert api.post(BASE + "/review-outcome", json=body).status_code == 409
    for change in ({"confirmation": False}, {"confirmation": 1}, {"confirmation": "true"},
                   {"note": "x"}, {"actor_id": "other"}):
        assert api.post(BASE + "/review-outcome", json={**body, **change}).status_code == 422
    store(api).record_action("nova-tech", "INV-8821", body["request_id"], "dispute",
                             {"reason": "Incorrect invoice amount"}, "staff")
    assert api.post(BASE + "/review-outcome", json=body).status_code == 409
    assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "disputed"


def test_expiry_boundary_and_no_public_internal_history(api, monkeypatch):
    headers = grant(api)
    store(api).record_action("nova-tech", "INV-8821", str(uuid4()), "escalation",
                             {"reason": "Confidential internal risk review"}, "private-actor")
    result = api.get(PUBLIC + "/invoice", headers=headers)
    assert "Confidential" not in result.text
    assert "private-actor" not in result.text
    assert "tenant_id" not in result.text
    with store(api)._connection() as db:
        expires = db.execute("SELECT expires_at FROM collect_portal_grants").fetchone()[0]
    monkeypatch.setattr(portal, "_now", lambda: datetime.fromisoformat(expires))
    assert api.get(PUBLIC + "/invoice", headers=headers).status_code == 401


def test_stale_reopening_after_other_staff_review_and_new_promise(api):
    headers = grant(api)
    dispute = submission("dispute")
    submit(api, headers, dispute)
    assert api.post(resolve_url(dispute), json=review()).status_code == 200
    old_id = store(api).actions("nova-tech", "INV-8821")[-1]["id"]
    stale = {"request_id": str(uuid4()), "expected_outcome_id": old_id,
             "note": "Reviewed the original dispute", "confirmation": True}
    login(api, "anika@novatech.demo")
    other = {**stale, "request_id": str(uuid4())}
    reopened = api.post(BASE + "/review-outcome", json=other)
    assert reopened.status_code == 200
    promise = submission("promise")
    submit(api, headers, promise)
    assert api.post(resolve_url(promise), json=review()).status_code == 200
    assert api.post(BASE + "/review-outcome", json=other).json() == reopened.json()
    assert api.post(BASE + "/review-outcome", json={**other, "expected_outcome_id": str(uuid4())}).status_code == 409
    login(api, "dimas@novatech.demo")
    assert api.post(BASE + "/review-outcome", json=stale).status_code == 409
    assert store(api).get_invoice("nova-tech", "INV-8821")["status"] == "promised"
    assert len(store(api).actions("nova-tech", "INV-8821")) == 3


def test_reopening_latest_outcome_uses_rowid_tie_break_and_ignores_tasks(api):
    grant(api)
    repo = store(api)
    old_id, latest_id = str(UUID(int=2)), str(UUID(int=1))
    with repo._connection() as db:
        for action_id, kind in [(old_id, "dispute"), (latest_id, "outcome_review"), (str(uuid4()), "escalation")]:
            db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                       ("nova-tech", action_id, "INV-8821", kind, "{}", "staff", "2099-01-01T00:00:00+00:00"))
        db.execute("UPDATE collect_invoices SET status='disputed' WHERE tenant_id='nova-tech' AND id='INV-8821'")
    body = {"request_id": str(uuid4()), "expected_outcome_id": old_id,
            "note": "Review latest invoice outcome", "confirmation": True}
    history = api.get(BASE).json()["actions"]
    latest_outcome = next(item for item in reversed(history) if item["kind"] in {"promise", "dispute", "outcome_review"})
    assert latest_outcome["id"] == latest_id
    assert api.post(BASE + "/review-outcome", json=body).status_code == 409
    # The latest event is already a review, not an active lifecycle outcome.
    # Corrupt legacy status must no longer permit a second reopening.
    assert api.post(BASE + "/review-outcome", json={**body, "expected_outcome_id": latest_id}).status_code == 409
    assert len(repo.actions("nova-tech", "INV-8821")) == 3


def test_reopening_schema_separate_from_resolution_and_submission_note_contract(api):
    headers = grant(api)
    body = {"request_id": str(uuid4()), "note": "Review existing outcome", "confirmation": True}
    assert api.post(BASE + "/review-outcome", json=body).status_code == 422
    assert api.post(BASE + "/review-outcome", json={**body, "expected_outcome_id": "bad"}).status_code == 422
    schemas = api.app.openapi()["components"]["schemas"]
    assert "expected_outcome_id" in schemas["OutcomeReview"]["required"]
    assert "expected_outcome_id" not in schemas["Resolution"]["properties"]
    note_schema = schemas["Submission"]["properties"]["note"]
    assert note_schema["minLength"] == 5 and note_schema["maxLength"] == 2000
    assert schemas["Submission"]["additionalProperties"] is False
    for note in ("  abcd  ", "x" * 2001, None, 12345):
        assert api.post(PUBLIC + "/requests", headers=headers, json=submission(note=note)).status_code == 422
    for note in ("  abcde  ", "x" * 2000):
        result = submit(api, headers, submission(note=note))
        assert result["note"] == note.strip()
