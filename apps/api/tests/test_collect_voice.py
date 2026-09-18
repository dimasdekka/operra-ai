import asyncio
import json
from datetime import date, timedelta

import pytest

from .conftest import login


def start(client, monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-only")
    login(client, "dimas@novatech.demo")
    response = client.post("/v1/collect/invoices/INV-8821/voice-sessions", json={"consent": True})
    assert response.status_code == 200
    return response.json()


def test_session_requires_consent_finance_and_owner(client, monkeypatch):
    session = start(client, monkeypatch)
    assert client.post("/v1/collect/invoices/INV-8821/voice-sessions", json={"consent": False}).status_code == 422
    path = f"/v1/collect/voice-sessions/{session['session_id']}"
    assert client.post(path + "/confirm", json={"proposal_id": "none", "confirmed": True}).status_code == 409
    login(client, "anika@novatech.demo")
    assert client.get(path).status_code == 403
    login(client, "raka@novatech.demo")
    assert client.post("/v1/collect/invoices/INV-8821/voice-sessions", json={"consent": True}).status_code == 403


@pytest.mark.parametrize("withdraw", [False, True, "interrupted", "disconnected"])
def test_voice_transport_draft_and_staff_approval(client, monkeypatch, withdraw):
    session = start(client, monkeypatch)
    sent = []

    class Provider:
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def send(self, raw): sent.append(json.loads(raw))
        async def __aiter__(self):
            yield json.dumps({"type": "session.ready", "secret": "must-not-forward"})
            calls = [
                ("verify_invoice_contact", {"company_name": "Atlas Studio", "po_number": "PO-2048"}),
                ("get_invoice", {}),
                ("propose_payment_promise", {"amount_cents": 10000, "promised_date": (date.today() + timedelta(days=7)).isoformat(), "note": "Agreed during sandbox call"}),
            ]
            for index, (name, arguments) in enumerate(calls):
                yield json.dumps({"type": "tool.call", "call_id": str(index), "name": name, "arguments": arguments})
                yield json.dumps({"type": "reply.done", "status": "completed"})
                await asyncio.sleep(0)
            if withdraw == "interrupted":
                yield json.dumps({"type": "reply.done", "status": "interrupted"})
            elif withdraw == "disconnected":
                return
            elif withdraw:
                yield json.dumps({"type": "input.speech.started"})
            yield json.dumps({"type": "session.ended"})

    monkeypatch.setattr("app.features.collect.voice.connect", lambda *args, **kwargs: Provider())
    path = f"/v1/collect/voice-sessions/{session['session_id']}"
    with client.websocket_connect(path + "/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": session["access_token"]})
        assert socket.receive_json() == {"type": "session.ready"}
        while socket.receive_json()["type"] not in {"session.ended", "session.error"}: pass
    detail = client.get(path).json()
    assert not detail["active"]
    assert detail["used"]
    assert len([event for event in sent if event["type"] == "tool.result"]) == 3
    bridge = client.app.state.collect_voice_sessions[session["session_id"]].bridge
    from app.features.collect.repository import CollectRepository
    repo = CollectRepository(bridge.container.repository.database_path)
    assert repo.actions("nova-tech", "INV-8821") == []
    if withdraw:
        assert detail["proposal"] is None
        return
    body = {"proposal_id": detail["proposal"]["request_id"], "confirmed": True}
    assert client.post(path + "/confirm", json=body).status_code == 200
    assert client.post(path + "/confirm", json=body).status_code == 200
    assert len(repo.actions("nova-tech", "INV-8821")) == 1
    assert repo.get_invoice("nova-tech", "INV-8821")["status"] == "promised"


def test_changed_invoice_confirmation_retry_is_conflict_not_server_error(client, monkeypatch):
    session = start(client, monkeypatch)
    stored = client.app.state.collect_voice_sessions[session["session_id"]]
    bridge = stored.bridge
    bridge.execute("verify", "verify_invoice_contact", {"company_name": "Atlas Studio", "po_number": "PO-2048"})
    proposal = bridge.execute("draft", "propose_payment_promise", {
        "amount_cents": 10000, "promised_date": (date.today() + timedelta(days=7)).isoformat(), "note": "Agreed"})
    stored.used = True
    from app.features.collect.repository import CollectRepository
    repo = CollectRepository(bridge.container.repository.database_path)
    repo.record_action("nova-tech", "INV-8821", "other-outcome", "dispute", {"reason": "Invoice disputed by staff"}, bridge.user.id)
    path = f"/v1/collect/voice-sessions/{session['session_id']}/confirm"
    for _ in range(2):
        assert client.post(path, json={"proposal_id": proposal["proposal_id"], "confirmed": True}).status_code == 409
    assert bridge.confirmed is None
    assert len(repo.actions("nova-tech", "INV-8821")) == 1


@pytest.mark.parametrize("blocked", ["token", "used", "capacity"])
def test_rejected_socket_never_opens_provider(client, monkeypatch, blocked):
    session = start(client, monkeypatch)
    stored = client.app.state.collect_voice_sessions[session["session_id"]]
    if blocked == "used":
        stored.used = True
    if blocked == "capacity":
        client.app.state.voice_sessions.update({"care-a", "care-b", "care-c"})

    def unexpected_provider(*args, **kwargs):
        pytest.fail("Rejected connection must not contact AssemblyAI")

    monkeypatch.setattr("app.features.collect.voice.connect", unexpected_provider)
    path = f"/v1/collect/voice-sessions/{session['session_id']}"
    with client.websocket_connect(path + "/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": "wrong" if blocked == "token" else session["access_token"]})
        assert socket.receive_json()["type"] == "session.error"
    assert not stored.active
    assert stored.bridge.pending is None
    if blocked == "capacity":
        assert client.app.state.voice_sessions == {"care-a", "care-b", "care-c"}


def test_expired_session_and_active_approval_are_rejected(client, monkeypatch):
    session = start(client, monkeypatch)
    stored = client.app.state.collect_voice_sessions[session["session_id"]]
    path = f"/v1/collect/voice-sessions/{session['session_id']}"
    stored.used = stored.active = True
    body = {"proposal_id": "any", "confirmed": True}
    assert client.post(path + "/confirm", json=body).status_code == 409
    stored.expires = 0
    assert client.get(path).status_code == 404
    assert client.post(path + "/confirm", json=body).status_code == 404
