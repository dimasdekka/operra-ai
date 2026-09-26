import pytest
import asyncio
import json
from contextlib import asynccontextmanager

from app.features.demo.voice import configuration, presentation_result


def test_presenter_has_only_presentation_tool():
    config = configuration()["session"]
    assert len(config["tools"]) == 1
    assert "show_section" in str(config["tools"])
    assert "get_order" not in str(config["tools"])


def test_presenter_allows_thinking_pauses_without_disabling_interruptions():
    detection = configuration()["session"]["input"]["turn_detection"]
    assert detection["min_silence"] == 1800
    assert detection["max_silence"] == 4500
    assert detection["interrupt_response"] is True


@pytest.mark.parametrize("name,args", [("get_order", {}), ("show_section", {"section": "https://example.com"}), ("show_section", {"section": "care", "command": "delete"})])
def test_invalid_presentation_commands(name, args):
    with pytest.raises(ValueError):
        presentation_result(name, args)


def test_valid_presentation_command():
    assert presentation_result("show_section", {"section": "care"}) == {"status": "succeeded", "section": "care"}


def test_voice_requires_consent_and_configuration(client, monkeypatch):
    assert client.post("/v1/public/demo/voice-sessions", json={}).status_code == 422
    assert client.post("/v1/public/demo/voice-sessions", json={"consent": False}).status_code == 422
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "")
    assert client.post("/v1/public/demo/voice-sessions", json={"consent": True}).status_code == 503


def test_voice_session_token_and_origin(client, monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key")
    assert client.post("/v1/public/demo/voice-sessions", json={"consent": True}, headers={"Origin": "https://elsewhere.example"}).status_code == 403
    response = client.post("/v1/public/demo/voice-sessions", json={"consent": True})
    assert response.status_code == 200
    assert len(response.json()["access_token"]) >= 32
    assert "test-key" not in response.text


def test_typed_followups_share_voice_session(client, monkeypatch):
    from app.features.demo import voice as module
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key")
    monkeypatch.setenv("WEB_ORIGIN", "http://localhost:3000")
    sent = []

    class Provider:
        def __init__(self):
            self.events = asyncio.Queue()

        async def send(self, raw):
            event = json.loads(raw)
            sent.append(event)
            if event["type"] == "session.update":
                await self.events.put({"type": "session.ready"})
                await self.events.put({"type": "reply.done"})
            elif event["type"] == "reply.create":
                await self.events.put({"type": "reply.started"})
                await self.events.put({"type": "transcript.agent.delta", "delta": "Operra", "reply_id": "reply"})
                await self.events.put({"type": "reply.audio", "data": "AAA="})
                await self.events.put({"type": "transcript.agent", "text": "Operra"})
                await self.events.put({"type": "reply.done"})

        def __aiter__(self):
            return self

        async def __anext__(self):
            return json.dumps(await self.events.get())

    @asynccontextmanager
    async def connect(*args, **kwargs):
        yield Provider()

    monkeypatch.setattr(module, "connect", connect)
    session = client.post("/v1/public/demo/voice-sessions", json={"consent": True}).json()
    with client.websocket_connect(f'/v1/public/demo/voice-sessions/{session["session_id"]}', headers={"origin": "http://localhost:3000"}) as socket:
        socket.send_json({"token": session["access_token"]})
        assert socket.receive_json()["type"] == "session.ready"
        assert socket.receive_json()["type"] == "reply.done"
        for question in ["Explain Operra", "Explain company knowledge"]:
            socket.send_json({"type": "input.text", "text": question})
            types = []
            while True:
                kind = socket.receive_json()["type"]
                types.append(kind)
                if kind == "reply.done":
                    break
            assert "demo.question.started" in types
            assert "reply.audio" in types
            assert "transcript.agent.delta" in types
        socket.send_json({"type": "session.end"})
    questions = [item["content"] for item in sent if item["type"] == "conversation.message"]
    assert questions == ["Explain Operra", "Explain company knowledge"]
