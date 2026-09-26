import httpx
import pytest

from app.integrations.assemblyai.chat import AssemblyAIChat, ChatUnavailable


@pytest.mark.parametrize("status,message", [(401, "access was denied"), (403, "access was denied"),
                                          (429, "usage limit"), (503, "temporarily unavailable")])
def test_provider_failures_are_actionable_without_leaking_body(monkeypatch, status, message):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "private-test-key")
    monkeypatch.setattr(httpx, "post", lambda url, **kwargs: httpx.Response(
        status, text="private-test-key upstream diagnostic", request=httpx.Request("POST", url)))
    with pytest.raises(ChatUnavailable, match=message) as error:
        AssemblyAIChat().complete([], [])
    assert "private-test-key" not in str(error.value)


@pytest.mark.parametrize("failure,message", [(httpx.ReadTimeout, "too long"),
                                           (httpx.ConnectError, "could not connect")])
def test_transport_failure_is_distinct(monkeypatch, failure, message):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key")
    def fail(*args, **kwargs):
        raise failure("sensitive connection details")
    monkeypatch.setattr(httpx, "post", fail)
    with pytest.raises(ChatUnavailable, match=message):
        AssemblyAIChat().complete([], [])


@pytest.mark.parametrize("provider_error,public_error", [
    ("Your account does not have access to this LLM Gateway model", "needs access"),
    ("model qwen3.5-4b-32k-fast does not support tools", "cannot use business tools"),
])
def test_actionable_configuration_error(monkeypatch, provider_error, public_error):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(httpx, "post", lambda *args, **kwargs: httpx.Response(
        400, json={"metadata": {"errors": [provider_error]}},
        request=httpx.Request("POST", "https://llm-gateway.assemblyai.com/v1/chat/completions")))
    with pytest.raises(ChatUnavailable, match=public_error) as error:
        AssemblyAIChat().complete([], [])
    assert "test-key-not-real" not in str(error.value)


def test_text_only_draft_omits_tools(monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key-not-real")
    def post(url, **kwargs):
        assert "tools" not in kwargs["json"]
        assert kwargs["json"]["model"] == "qwen3.5-4b-32k-fast"
        return httpx.Response(200, json={"choices": [{"message": {"content": "{}"}}]},
                              request=httpx.Request("POST", url))
    monkeypatch.setattr(httpx, "post", post)
    assert AssemblyAIChat().complete([], [], model="qwen3.5-4b-32k-fast")["content"] == "{}"


@pytest.mark.parametrize("body", [
    {"choices": []},
    {"choices": [{"message": {"content": "one"}}, {"message": {"content": "two"}}]},
    {"choices": [{"finish_reason": "length", "message": {"content": "partial"}}]},
    {"choices": [{"message": None}]},
    {"choices": [{"message": {"content": ["not text"]}}]},
    {"choices": [{"message": {"tool_calls": [{"id": "x"}]}}]},
    {"choices": [{"message": {"tool_calls": [{"id": "x", "type": "function",
        "function": {"name": "unapproved_action", "arguments": "{}"}}]}}]},
])
def test_invalid_completion_fails_closed(monkeypatch, body):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key-not-real")
    monkeypatch.setattr(httpx, "post", lambda url, **kwargs: httpx.Response(
        200, json=body, request=httpx.Request("POST", url)))
    with pytest.raises(ChatUnavailable):
        AssemblyAIChat().complete([], [])


def test_valid_tool_call_and_duplicate_rejection(monkeypatch):
    monkeypatch.setenv("ASSEMBLYAI_API_KEY", "test-key-not-real")
    call = {"id": "call-1", "type": "function", "function": {"name": "get_order", "arguments": "{}"}}
    calls = [call]
    monkeypatch.setattr(httpx, "post", lambda url, **kwargs: httpx.Response(
        200, json={"choices": [{"message": {"tool_calls": calls}}]}, request=httpx.Request("POST", url)))
    tools = [{"type": "function", "function": {"name": "get_order"}}]
    assert AssemblyAIChat().complete([], tools)["tool_calls"] == [call]
    calls.append(call)
    with pytest.raises(ChatUnavailable):
        AssemblyAIChat().complete([], tools)
