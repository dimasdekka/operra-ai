import asyncio
import json

import pytest

from app.features.care.voice import ToolTurnBuffer, session_config
from app.container import build_container
from app.features.care.voice_tools import CareVoiceTools


@pytest.fixture
def bridge(repository):
    container = build_container(repository, "test-secret")
    session = container.sessions.create(tenant_id="nova-tech", tenant_slug="novatech", channel="voice", surface="standalone", voice_adapter="assemblyai")
    return CareVoiceTools(container, session)


def identify(bridge):
    return bridge.execute("identify", "verify_customer", {"name": "Maya Pranoto", "reference": "ORD-4821"})


def test_voice_business_slice_and_audit(bridge):
    identify(bridge)
    order = bridge.execute("order", "get_order", {})
    refund = bridge.execute("refund", "get_refund_status", {})
    assert order["result"]["order_id"] == "ORD-4821"
    assert refund["result"]["order_id"] == "ORD-4821"
    bridge.transcript("customer", "Where is my refund?")
    bridge.transcript("care", "Your refund status is available.")
    audit = bridge.container.repository.list_tool_executions(bridge.session.id)
    assert [record.tool_name for record in audit] == ["verify_customer", "get_order", "get_refund_status", "create_ticket"]
    assert audit[0].arguments["reference"] == "[REDACTED]"
    assert bridge.container.repository.get_conversation("nova-tech", bridge.session.id).status == "resolved"
    assert len(bridge.container.repository.list_messages("nova-tech", bridge.session.id)) == 2


def test_voice_pushes_activity_only_to_own_company_subscribers(bridge):
    bus = bridge.container.events
    own = bus.subscribe_tenant("nova-tech")
    other = bus.subscribe_tenant("another-company")
    try:
        identify(bridge)
        bridge.execute("order", "get_order", {})
        bridge.execute("refund", "get_refund_status", {})
        bridge.transcript("care", "Your refund is processing.")
        received = []
        while not own.empty():
            received.append(own.get_nowait())
        assert any(event.type == "conversation.completed" for event in received)
        assert any(event.type == "assistant.response" for event in received)
        assert all(event.session_id == bridge.session.id for event in received)
        assert other.empty()
    finally:
        bus.unsubscribe_tenant("nova-tech", own)
        bus.unsubscribe_tenant("another-company", other)


def test_voice_requires_identity_and_order_sequence(bridge):
    with pytest.raises(ValueError, match="verify_customer"):
        bridge.execute("denied", "get_order", {})
    identify(bridge)
    with pytest.raises(ValueError, match="get_order first"):
        bridge.execute("early-refund", "get_refund_status", {})
    assert [record.status for record in bridge.container.repository.list_tool_executions(bridge.session.id)] == ["failed", "succeeded", "failed"]


def test_voice_never_accepts_another_customer_or_order(bridge):
    identify(bridge)
    for name, arguments in [("get_order", {"customer_id": "CUS-OTHER"}), ("get_refund_status", {"order_id": "ORD-OTHER"})]:
        with pytest.raises(ValueError, match="no arguments"):
            bridge.execute(name, name, arguments)


def test_handoff_does_not_resolve_on_next_agent_transcript(bridge):
    identify(bridge)
    bridge.execute("order", "get_order", {})
    bridge.execute("refund", "get_refund_status", {})
    result = bridge.execute("handoff", "escalate_to_human", {"reason": "Customer requested a person", "priority": "high"})
    bridge.transcript("care", "Your request is queued.")
    assert result["result"]["status"] == "waiting"
    assert bridge.container.repository.get_conversation("nova-tech", bridge.session.id).status == "escalated"
    assert bridge.execute("handoff-repeat", "escalate_to_human", {"reason": "again", "priority": "high"}) == result


def test_turn_buffer_waits_for_reply_done_and_discards_interrupted_results():
    buffer = ToolTurnBuffer()
    buffer.pending.append({"call_id": "a"})
    assert buffer.drain() == []
    buffer.observe({"type": "reply.done", "status": "completed"})
    assert buffer.drain() == [{"call_id": "a"}]
    buffer.observe({"type": "input.speech.started"})
    buffer.pending.append({"call_id": "b"})
    assert buffer.drain() == []
    buffer.observe({"type": "reply.done", "status": "interrupted"})
    assert buffer.drain() == []
    buffer.observe({"type": "reply.done", "status": "completed"})
    assert buffer.drain() == []


def open_session(client):
    return client.post("/v1/public/care/novatech/sessions", json={"channel": "voice"}).json()


def test_voice_no_key_is_explicit_and_never_exposes_secrets(client, monkeypatch):
    monkeypatch.delenv("ASSEMBLYAI_API_KEY", raising=False)
    assert client.get("/v1/public/care/novatech/voice/status").json()["available"] is False
    session = open_session(client)
    with client.websocket_connect(f"/v1/public/care/novatech/sessions/{session['session_id']}/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": session["access_token"]})
        assert socket.receive_json()["type"] == "session.error"


def test_voice_requires_session_token(client):
    session = open_session(client)
    with client.websocket_connect(f"/v1/public/care/novatech/sessions/{session['session_id']}/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": "not-the-token"})
        assert "invalid" in socket.receive_json()["message"]


def test_managed_voice_transport_with_fake_provider(client, monkeypatch):
    """Actual ASGI WebSocket route, fake upstream only. Does not spend API credits."""
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-only-secret")
    sent = []
    events = [
        {"type": "session.ready", "resume_token": "private-resume", "config": {"system_prompt": "private-context"}},
        {"type": "transcript.user.delta", "text": "Where is"},
        {"type": "tool.call", "call_id": "verify", "name": "verify_customer", "arguments": {"name": "Maya Pranoto", "reference": "ORD-4821"}},
        {"type": "reply.done", "status": "completed"},
        {"type": "transcript.user", "text": "Where is my refund?"},
        {"type": "reply.started"},
        {"type": "tool.call", "call_id": "order", "name": "get_order", "arguments": {}},
        {"type": "reply.done", "status": "completed"},
        {"type": "reply.started"},
        {"type": "tool.call", "call_id": "refund", "name": "get_refund_status", "arguments": {}},
        {"type": "reply.done", "status": "completed"},
        {"type": "transcript.agent", "text": "I checked your refund status."},
        {"type": "session.ended"},
    ]
    class Provider:
        async def __aenter__(self): return self
        async def __aexit__(self, *args): pass
        async def send(self, message): sent.append(json.loads(message))
        async def __aiter__(self):
            for event in events:
                await asyncio.sleep(0)
                yield json.dumps(event)
    monkeypatch.setattr("app.features.care.voice.connect", lambda *args, **kwargs: Provider())
    session = open_session(client)
    received = []
    with client.websocket_connect(f"/v1/public/care/novatech/sessions/{session['session_id']}/voice", headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": session["access_token"]})
        while True:
            event = socket.receive_json()
            received.append(event)
            if event["type"] == "session.ended": break
    assert sent[0] == session_config("NovaTech")
    assert {"type": "transcript.user.delta", "text": "Where is"} in received
    assert [event["call_id"] for event in sent if event["type"] == "tool.result"] == ["verify", "order", "refund"]
    assert len([event for event in received if event["type"] == "care.tool"]) == 3
    assert "test-only-secret" not in json.dumps(received)
    assert "private-resume" not in json.dumps(received)
    assert "private-context" not in json.dumps(received)
    assert all(event["is_error"] is False for event in sent if event["type"] == "tool.result")
    assert not client.app.state.voice_sessions
    assert any(event["type"] == "session.end" for event in sent)
    # Verify the same transport call reaches the staff dashboard and activity feed.
    assert client.get("/v1/care/dashboard").status_code == 401
    client.post("/v1/auth/login", json={"email": "raka@novatech.demo", "password": "operra-demo"})
    dashboard = client.get("/v1/care/dashboard").json()
    conversation = next(item for item in dashboard["conversations"] if item["id"] == session["session_id"])
    assert conversation["channel"] == "voice"
    assert conversation["status"] == "resolved"
    messages = client.get(f"/v1/care/sessions/{session['session_id']}/messages").json()
    assert any(item["text"] == "I checked your refund status." for item in messages)
    activity = client.app.state.container.events.tenant_history("nova-tech")
    call_events = [event for event in activity if event.session_id == session["session_id"]]
    assert any(event.type == "assistant.response" for event in call_events)
    assert any(event.type == "conversation.completed" for event in call_events)
    assert {event.data.get("tool") for event in call_events if event.type == "tool.executed"} >= {"get_order", "get_refund_status"}


def test_new_tool_call_requires_its_own_reply_boundary():
    buffer = ToolTurnBuffer()
    buffer.observe({"type": "reply.done", "status": "completed"})
    buffer.observe({"type": "tool.call"})
    buffer.pending.append({"call_id": "new"})
    assert buffer.drain() == []
    buffer.observe({"type": "reply.done", "status": "completed"})
    assert buffer.drain() == [{"call_id": "new"}]


def test_speech_interrupt_clears_results_even_without_interrupted_reply_done():
    buffer = ToolTurnBuffer()
    buffer.pending.append({"call_id": "stale"})
    buffer.observe({"type": "input.speech.started"})
    buffer.observe({"type": "reply.done", "status": "completed"})
    assert buffer.drain() == []


def test_persisted_transcript_is_operator_only(client):
    session = open_session(client)
    client.post(f"/v1/public/care/novatech/sessions/{session['session_id']}/identify", headers={"X-Care-Session-Token": session["access_token"]}, json={"name": "Maya Pranoto", "reference": "ORD-4821"})
    path = f"/v1/care/sessions/{session['session_id']}/messages"
    assert client.get(path).status_code == 401
    client.post("/v1/auth/login", json={"email": "raka@novatech.demo", "password": "operra-demo"})
    assert client.get(path).status_code == 200
    assert client.get("/v1/care/sessions/unknown/messages").status_code == 404
