import pytest

from app.features.demo.voice import configuration, presentation_result


def test_presenter_has_only_presentation_tool():
    config = configuration()["session"]
    assert len(config["tools"]) == 1
    assert "show_section" in str(config["tools"])
    assert "get_order" not in str(config["tools"])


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
