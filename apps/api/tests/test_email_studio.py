from uuid import uuid4

import pytest

from app.features.email_studio import routes
from app.features.email_studio.service import EmailStore, render, check_recipient
from .conftest import login


def payload(feature="care"):
    return {"feature": feature, "subject": "Update {{reference}}", "body": "Hi {{name}}, {{summary}} — {{company}}",
            "revision": 0, "values": {"name": "Alex", "reference": "CASE-1", "summary": "We are reviewing your request.", "company": "Operra"},
            "recipient": "alex@example.com", "request_id": str(uuid4())}


def test_email_permissions_and_render(client):
    assert client.get("/v1/email").status_code == 401
    login(client, "raka@novatech.demo")
    assert [item["feature"] for item in client.get("/v1/email").json()["templates"]] == ["care"]
    assert client.post("/v1/email/drafts", json=payload("sales")).status_code == 403
    body = payload()
    assert client.post("/v1/email/drafts", json=body).status_code == 200
    assert client.post("/v1/email/drafts", json=body).status_code == 200
    assert len(client.get("/v1/email").json()["drafts"]) == 1
    assert client.post("/v1/email/drafts", json={**body, "recipient": "other@example.com"}).status_code == 409
    login(client, "dimas@novatech.demo")
    assert client.get("/v1/email").json()["drafts"] == []
    assert client.post(f"/v1/email/drafts/{body['request_id']}/cancel", json={"confirmed": True}).status_code == 404


@pytest.mark.parametrize("subject,body,values", [
    ("{{unknown}}", "body", {}), ("Hi {{name}}", "body", {"name": " "}),
    ("Hi {{name}}", "body", {"name": "Alex\nBcc: other@example.com"}),
    ("Hi", "{{name", {"name": "Alex"}),
])
def test_fail_closed_template(subject, body, values):
    with pytest.raises(ValueError): render(subject, body, values)


def test_template_revision_and_tenant_isolation(client):
    login(client, "raka@novatech.demo")
    body = {k: v for k, v in payload().items() if k in {"feature", "subject", "body", "revision"}}
    assert client.post("/v1/email/templates", json=body).status_code == 200
    assert client.post("/v1/email/templates", json=body).status_code == 409
    db = EmailStore(client.app.state.container.repository.database_path)
    assert db.templates("another-company", ["care"])[0]["revision"] == 0
    assert db.drafts("another-company", ["care"]) == []
    assert client.post("/v1/email/drafts", json={**payload(), "tenant": "other"}).status_code == 422


def test_send_requires_config_and_one_approval(client, monkeypatch):
    monkeypatch.delenv("OPERRA_EMAIL_TRANSPORTS", raising=False)
    login(client, "raka@novatech.demo")
    body = payload()
    client.post("/v1/email/drafts", json=body)
    path = f"/v1/email/drafts/{body['request_id']}/send"
    assert client.post(path, json={"confirmed": False}).status_code == 422
    assert client.post(path, json={"confirmed": True}).status_code == 409
    assert client.get("/v1/email").json()["drafts"][0]["status"] == "pending_approval"
    monkeypatch.setattr(routes, "transport", lambda tenant: {"from": "support@example.com", "allowed_recipients": ["alex@example.com"]})
    sent = []
    monkeypatch.setattr(routes, "deliver", lambda tenant, draft: sent.append(draft))
    assert client.post(path, json={"confirmed": True}).json()["status"] == "accepted"
    assert client.post(path, json={"confirmed": True}).status_code == 409
    assert len(sent) == 1


def test_uncertain_delivery_never_retries(client, monkeypatch):
    login(client, "arman@novatech.demo")
    body = payload("sales")
    client.post("/v1/email/drafts", json=body)
    monkeypatch.setattr(routes, "transport", lambda tenant: {"allowed_recipients": ["alex@example.com"]})
    def fail(*args): raise TimeoutError("sensitive upstream details")
    monkeypatch.setattr(routes, "deliver", fail)
    path = f"/v1/email/drafts/{body['request_id']}/send"
    response = client.post(path, json={"confirmed": True})
    assert response.status_code == 502
    assert "sensitive" not in response.text
    assert client.get("/v1/email").json()["drafts"][0]["status"] == "delivery_unknown"
    assert client.post(path, json={"confirmed": True}).status_code == 409


def test_bound_invoice_uses_server_facts_and_blocks_changed_source(client, monkeypatch):
    login(client, "dimas@novatech.demo")
    source = client.get("/v1/email/sources/collect").json()[0]
    body = {**payload("collect"), "source_id": source["id"], "source_version": source["version"]}
    body["values"]["summary"] = "Forged amount"
    assert client.post("/v1/email/drafts", json=body).status_code == 200
    draft = client.get("/v1/email").json()["drafts"][0]
    assert "Forged amount" not in draft["body"]
    assert source["values"]["summary"] in draft["body"]
    client.post(f"/v1/collect/invoices/{source['id']}/disputes", json={"request_id": str(uuid4()), "reason": "Please investigate this discrepancy"})
    monkeypatch.setattr(routes, "transport", lambda tenant: {})
    def forbidden(*args): pytest.fail("Stale invoice must not be sent")
    monkeypatch.setattr(routes, "deliver", forbidden)
    assert client.post(f"/v1/email/drafts/{body['request_id']}/send", json={"confirmed": True}).status_code == 409
    assert client.get("/v1/email").json()["drafts"][0]["status"] == "pending_approval"


def test_sources_scope_and_template_round_trip(client):
    login(client, "raka@novatech.demo")
    assert client.get("/v1/email/sources/sales").status_code == 403
    template = client.get("/v1/email").json()["templates"][0]
    assert client.post("/v1/email/templates", json=template).status_code == 200
    saved = client.get("/v1/email").json()["templates"][0]
    assert client.post("/v1/email/templates", json=saved).status_code == 200
    assert client.get("/v1/email/sources/care").json()[0]["recipient"]


def test_pilot_allowlist_is_exact_and_required():
    for config in [{}, {"allowed_recipients": ["*@example.com"]}, {"allowed_recipients": "alex@example.com"}]:
        with pytest.raises(ValueError): check_recipient(config, "alex@example.com")
    check_recipient({"allowed_recipients": ["Alex@example.com"]}, "alex@example.com")


def test_pilot_limit_uses_attempt_time_not_draft_creation(client):
    store = EmailStore(client.app.state.container.repository.database_path)
    for i in range(21):
        store.enqueue("test-tenant", str(i), "care", "test@example.com", "Test", "Test", "staff")
    with store._connection() as db:
        db.execute("UPDATE email_drafts SET created_at='2020-01-01' WHERE tenant='test-tenant'")
    for i in range(20):
        store.claim("test-tenant", str(i), ["care"], "staff")
    with pytest.raises(ValueError, match="limit"):
        store.claim("test-tenant", "20", ["care"], "staff")


@pytest.mark.parametrize("raw", ['[]', '{', '{"nova-tech":42}', '{"nova-tech":{"host":4}}'])
def test_malformed_server_config_is_controlled(monkeypatch, raw):
    from app.features.email_studio.service import transport
    monkeypatch.setenv("OPERRA_EMAIL_TRANSPORTS", raw)
    with pytest.raises(ValueError, match="not configured"):
        transport("nova-tech")


def test_connection_diagnostic_never_sends(monkeypatch):
    from app.features.email_studio import service
    monkeypatch.setattr(service, "transport", lambda tenant: {"host": "smtp.example.com", "username": "test", "password": "test"})
    calls = []
    class SMTP:
        def __init__(self, *args, **kwargs): pass
        def __enter__(self): return self
        def __exit__(self, *args): pass
        def starttls(self, **kwargs): calls.append("tls")
        def login(self, *args): calls.append("auth")
        def noop(self): calls.append("noop"); return 250, b"OK"
        def send_message(self, *args): pytest.fail("Diagnostic must not send email")
    monkeypatch.setattr(service.smtplib, "SMTP", SMTP)
    service.verify_connection("nova-tech")
    assert calls == ["tls", "auth", "noop"]


def test_revision_history_preserves_content_and_permissions(client):
    path = "/v1/email/templates/care/history"
    assert client.get(path).status_code == 401
    user = login(client, "raka@novatech.demo")
    assert client.get(path).json()["revisions"] == []
    template = client.get("/v1/email").json()["templates"][0]
    for revision in range(2):
        assert client.post("/v1/email/templates", json={**template, "revision": revision, "subject": f"Update {revision}"}).status_code == 200
    rows = client.get(path).json()["revisions"]
    assert [row["subject"] for row in rows] == ["Update 1", "Update 0"]
    assert all(row["actor"] == user["id"] and row["saved_at"] for row in rows)
    assert len(client.get(path + "?before=2").json()["revisions"]) == 1
    assert client.post("/v1/email/templates", json=template).status_code == 409
    assert len(client.get(path).json()["revisions"]) == 2
    db = EmailStore(client.app.state.container.repository.database_path)
    db.initialize()
    assert len(db.history(user["company_id"], "care")) == 2
    assert db.history("other-tenant", "care") == []
    login(client, "dimas@novatech.demo")
    assert client.get(path).status_code == 403
