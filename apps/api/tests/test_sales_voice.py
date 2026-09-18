import asyncio
import json
from uuid import uuid4

import pytest

from .conftest import login
from app.features.sales.repository import SalesRepository


def start(client, monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-only")
    login(client, "arman@novatech.demo")
    response = client.post("/v1/sales/leads/LEAD-301/voice-sessions", json={"consent": True})
    assert response.status_code == 200
    return response.json()


def draft():
    return {"pain_point": "Support team spends too long on repeat questions", "company_size": 40,
            "evidence_note": "Caller said the team has forty people and handles repeat support questions.", "buying_intent": "evaluating"}


@pytest.mark.parametrize("ending", ["normal", "interrupted", "disconnected"])
def test_sales_voice_drafts_then_requires_owner_approval(client, monkeypatch, ending):
    session = start(client, monkeypatch)
    sent = []

    class Provider:
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def send(self, value): sent.append(json.loads(value))
        async def __aiter__(self):
            yield json.dumps({"type": "session.ready", "secret": "private"})
            for index, (name, arguments) in enumerate([
                ("verify_lead_contact", {"company_name": "Pine & Paper", "contact_name": "Nadia Putri"}),
                ("propose_discovery", draft()),
            ]):
                yield json.dumps({"type": "tool.call", "name": name, "arguments": arguments, "call_id": str(index)})
                yield json.dumps({"type": "reply.done", "status": "completed"})
                await asyncio.sleep(0)
            if ending == "interrupted":
                yield json.dumps({"type": "reply.done", "status": "interrupted"})
            if ending != "disconnected":
                yield json.dumps({"type": "session.ended"})

    monkeypatch.setattr("app.features.sales.voice.connect", lambda *args, **kwargs: Provider())
    path = f"/v1/sales/voice-sessions/{session['session_id']}"
    with client.websocket_connect(path + "/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": session["access_token"]})
        assert socket.receive_json() == {"type": "session.ready"}
        while socket.receive_json()["type"] not in {"session.ended", "session.error"}: pass
    state = client.get(path).json()
    repo = SalesRepository(client.app.state.container.repository.database_path)
    assert repo.actions("nova-tech", "LEAD-301") == []
    assert not state["active"]
    assert len([item for item in sent if item["type"] == "tool.result"]) == 2
    if ending != "normal":
        assert state["proposal"] is None
        return
    body = {"proposal_id": state["proposal"]["request_id"], "confirmed": True}
    login(client, "anika@novatech.demo")
    assert client.post(path + "/confirm", json=body).status_code == 403
    login(client, "arman@novatech.demo")
    for _ in range(2):
        assert client.post(path + "/confirm", json=body).status_code == 200
    assert len(repo.actions("nova-tech", "LEAD-301")) == 1
    lead = repo.get_lead("nova-tech", "LEAD-301")
    assert lead["revision"] == 1
    assert lead["discovery"]["company_size"] == 40
    assert lead["score"] == 45


def test_sales_voice_scope_invalid_drafts_and_revision_conflict(client, monkeypatch):
    session = start(client, monkeypatch)
    stored = client.app.state.sales_voice_sessions[session["session_id"]]
    bridge = stored.bridge
    with pytest.raises(ValueError):
        bridge.execute("early", "propose_discovery", draft())
    bridge.execute("verify", "verify_lead_contact", {"company_name": "Pine & Paper", "contact_name": "Nadia Putri"})
    old = bridge.execute("old", "propose_discovery", draft())
    with pytest.raises(ValueError):
        bridge.execute("invalid", "propose_discovery", {**draft(), "lead_id": "LEAD-302"})
    assert bridge.pending is None
    with pytest.raises(ValueError):
        bridge.confirm(bridge.user, old["proposal_id"])
    with pytest.raises(ValueError):
        bridge.execute("bypass", "record_discovery", draft())
    fresh = bridge.execute("fresh", "propose_discovery", draft())
    stored.used = True
    repo = SalesRepository(bridge.container.repository.database_path)
    repo.record("nova-tech", "LEAD-301", str(uuid4()), "discovery", draft(), bridge.user.id, 0)
    path = f"/v1/sales/voice-sessions/{session['session_id']}/confirm"
    for _ in range(2):
        assert client.post(path, json={"proposal_id": fresh["proposal_id"], "confirmed": True}).status_code == 409
    assert len(repo.actions("nova-tech", "LEAD-301")) == 1


def test_sales_voice_requires_role_consent_and_respects_disinterest(client, monkeypatch):
    start(client, monkeypatch)
    path = "/v1/sales/leads/LEAD-301/voice-sessions"
    assert client.post(path, json={"consent": False}).status_code == 422
    login(client, "dimas@novatech.demo")
    assert client.post(path, json={"consent": True}).status_code == 403
    user = login(client, "arman@novatech.demo")
    repo = SalesRepository(client.app.state.container.repository.database_path)
    repo.record("nova-tech", "LEAD-301", str(uuid4()), "discovery", {**draft(), "buying_intent": "not_interested"}, user["id"], 0)
    assert client.post(path, json={"consent": True}).status_code == 409


def test_staff_can_edit_voice_draft_using_review_flow_without_duplicate_save(client, monkeypatch):
    session = start(client, monkeypatch)
    stored = client.app.state.sales_voice_sessions[session["session_id"]]
    bridge = stored.bridge
    bridge.execute("verify", "verify_lead_contact", {"company_name": "Pine & Paper", "contact_name": "Nadia Putri"})
    proposal = bridge.execute("draft", "propose_discovery", draft())
    stored.used = True
    body = {"request_id": str(uuid4()), "expected_revision": bridge.pending["expected_revision"],
            "confirmed": True, "discovery": {**bridge.pending["discovery"], "company_size": 25}}
    for _ in range(2):
        assert client.post("/v1/sales/leads/LEAD-301/discovery", json=body).status_code == 200
    repo = SalesRepository(bridge.container.repository.database_path)
    assert repo.get_lead("nova-tech", "LEAD-301")["discovery"]["company_size"] == 25
    assert len(repo.actions("nova-tech", "LEAD-301")) == 1
    assert client.post(f"/v1/sales/voice-sessions/{session['session_id']}/confirm",
        json={"proposal_id": proposal["proposal_id"], "confirmed": True}).status_code == 409
