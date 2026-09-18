import json

import pytest

from app.integrations.assemblyai.chat import AssemblyAIChat, ChatUnavailable
from tests.test_public_care import _open_public_session


def call(name, args=None):
    return {"role": "assistant", "content": None, "tool_calls": [{
        "id": name, "type": "function", "function": {"name": name, "arguments": json.dumps(args or {})}
    }]}


def answer(text):
    return {"role": "assistant", "content": text}


def send(client, session, text="Where is my refund?"):
    return client.post(f"/v1/public/care/novatech/sessions/{session['session_id']}/respond",
        headers={"X-Care-Session-Token": session["access_token"]}, json={"transcript": text})


def test_ai_selects_tools_and_records_actual_answer(client, monkeypatch):
    replies = iter([call("get_order"), call("get_refund_status"), answer("The recorded refund is processing.")])
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: next(replies))
    session = _open_public_session(client)
    result = send(client, session)
    assert result.status_code == 200
    assert result.json()["response_text"] == "The recorded refund is processing."
    assert result.json()["outcome"] == "resolved"
    repo = client.app.state.container.repository
    assert [r.tool_name for r in repo.list_tool_executions(session["session_id"])] == [
        "verify_customer", "get_order", "get_refund_status", "create_ticket"]
    assert repo.list_messages("nova-tech", session["session_id"])[-1]["text"] == result.json()["response_text"]


def test_general_question_only_uses_tenant_published_context(client, monkeypatch):
    repo = client.app.state.container.repository
    repo.save_care_context("nova-tech", {"knowledge": "Open weekdays"}, True, "test")
    repo.save_care_context("nova-tech", {"knowledge": "DRAFT SECRET"}, False, "test")
    repo.save_care_context("other", {"knowledge": "OTHER TENANT SECRET"}, True, "test")
    def complete(_, messages, tools):
        assert "Open weekdays" in messages[0]["content"]
        assert "SECRET" not in messages[0]["content"]
        return answer("We are open on weekdays.")
    monkeypatch.setattr(AssemblyAIChat, "complete", complete)
    session = _open_public_session(client)
    result = send(client, session, "When are you open?")
    assert result.json()["outcome"] == "active"
    assert result.json()["tool_results"] == []


def test_model_cannot_override_customer_scope(client, monkeypatch):
    replies = iter([call("get_order", {"customer_id": "OTHER"}), answer("I cannot access that record.")])
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: next(replies))
    session = _open_public_session(client)
    assert send(client, session).status_code == 200
    audit = client.app.state.container.repository.list_tool_executions(session["session_id"])
    assert audit[-1].status == "failed"
    assert audit[-1].result is None


def test_provider_failure_does_not_fallback_to_scripted_success(client, monkeypatch):
    def fail(*_):
        raise ChatUnavailable("AI unavailable")
    monkeypatch.setattr(AssemblyAIChat, "complete", fail)
    session = _open_public_session(client)
    result = send(client, session)
    assert result.status_code == 503
    assert len(client.app.state.container.repository.list_tool_executions(session["session_id"])) == 1


def test_chat_turns_are_bounded(client, monkeypatch):
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: call("get_order"))
    session = _open_public_session(client)
    assert send(client, session).status_code == 503


@pytest.fixture
def ai_refund(monkeypatch):
    replies = iter([call("get_order"), call("get_refund_status"), answer("Your refund status has been checked.")])
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: next(replies))
