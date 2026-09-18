from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login


def _open_anonymous_session(
    client: TestClient,
    *,
    channel: str = "chat",
) -> dict[str, object]:
    response = client.post(
        "/v1/public/care/novatech/sessions",
        json={
            "channel": channel,
            "surface": "standalone",
            "voice_adapter": "browser-demo",
        },
    )
    assert response.status_code == 200
    return response.json()


def _identify_customer(
    client: TestClient,
    session: dict[str, object],
    *,
    name: str = "Maya Pranoto",
    reference: str = "maya.pranoto@example.com",
) -> dict[str, object]:
    response = client.post(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/identify",
        headers={"X-Care-Session-Token": str(session["access_token"])},
        json={"name": name, "reference": reference},
    )
    assert response.status_code == 200
    return response.json()


def _open_public_session(
    client: TestClient,
    *,
    name: str = "Maya Pranoto",
    reference: str = "maya.pranoto@example.com",
    channel: str = "chat",
) -> dict[str, object]:
    session = _open_anonymous_session(client, channel=channel)
    return _identify_customer(client, session, name=name, reference=reference)


def test_public_care_starts_without_account_or_identity_form(
    client: TestClient,
) -> None:
    bootstrap = client.get("/v1/public/care/novatech")
    assert bootstrap.status_code == 200
    assert bootstrap.json()["company_name"] == "NovaTech"
    assert bootstrap.json()["channels"] == ["chat", "voice"]
    assert "verification_code" not in bootstrap.json()["demo"]

    session = _open_anonymous_session(client)
    assert session["customer_id"] is None
    assert session["customer_name"] is None
    assert session["next_prompt"] == "What is your full name?"
    assert session["access_token"]


def test_public_care_requires_conversational_identity_before_business_tools(
    client: TestClient,
) -> None:
    session = _open_anonymous_session(client)
    response = client.post(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/respond",
        headers={"X-Care-Session-Token": str(session["access_token"])},
        json={"transcript": "I haven't received my refund."},
    )
    assert response.status_code == 409


def test_public_care_identifies_by_name_and_email_or_order_number(
    client: TestClient,
) -> None:
    by_email = _open_public_session(client)
    assert by_email["customer_name"] == "Maya Pranoto"
    assert by_email["customer_id"] == "CUS-1047"

    anonymous = _open_anonymous_session(client)
    by_order = _identify_customer(
        client,
        anonymous,
        name="Maya Pranoto",
        reference="ORD-4821",
    )
    assert by_order["customer_id"] == "CUS-1047"


def test_public_care_rejects_unmatched_name_and_reference(client: TestClient) -> None:
    session = _open_anonymous_session(client)
    response = client.post(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/identify",
        headers={"X-Care-Session-Token": str(session["access_token"])},
        json={
            "name": "Not Maya",
            "reference": "maya.pranoto@example.com",
        },
    )
    assert response.status_code == 404


def test_public_refund_flow_resolves_and_logs_identification(client: TestClient, monkeypatch) -> None:
    from app.integrations.assemblyai.chat import AssemblyAIChat
    from tests.test_care_chat import call, answer
    replies = iter([call("get_order"), call("get_refund_status"), answer("Your refund status is available.")])
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: next(replies))
    session = _open_public_session(client)
    response = client.post(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/respond",
        headers={"X-Care-Session-Token": str(session["access_token"])},
        json={"transcript": "I haven't received my refund."},
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["outcome"] == "resolved"
    assert [item["name"] for item in payload["tool_results"]] == [
        "get_order",
        "get_refund_status",
    ]

    login(client, "raka@novatech.demo")
    dashboard = client.get("/v1/care/dashboard")
    assert dashboard.status_code == 200
    assert dashboard.json()["ai_resolved"] == 1
    assert dashboard.json()["audited_tool_executions"] == 4

    audit = client.get(f"/v1/care/sessions/{session['session_id']}/audit")
    assert audit.status_code == 200
    identification = audit.json()[0]
    assert identification["tool_name"] == "verify_customer"
    assert identification["arguments"]["name"] == "Maya Pranoto"
    assert identification["arguments"]["reference"] == "[REDACTED]"


def test_serious_voice_issue_enters_queue_and_real_agent_accepts(
    client: TestClient,
    monkeypatch,
) -> None:
    from app.integrations.assemblyai.chat import AssemblyAIChat
    from tests.test_care_chat import call, answer
    replies = iter([call("escalate_to_human", {"reason": "Account hacked", "priority": "urgent"}),
                    answer("Your case is queued for human review.")])
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *_: next(replies))
    session = _open_public_session(
        client,
        name="Rina Setiawan",
        reference="rina.setiawan@example.com",
        channel="voice",
    )
    response = client.post(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/respond",
        headers={"X-Care-Session-Token": str(session["access_token"])},
        json={
            "transcript": "I think my account was hacked. Connect me to a real agent."
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["outcome"] == "escalated"
    assert payload["handoff"]["status"] == "waiting"
    handoff_id = payload["handoff"]["handoff_id"]

    login(client, "raka@novatech.demo")
    dashboard = client.get("/v1/care/dashboard").json()
    assert dashboard["waiting_handoffs"] == 1
    assert dashboard["handoffs"][0]["customer_name"] == "Rina Setiawan"

    accepted = client.post(f"/v1/care/handoffs/{handoff_id}/accept")
    assert accepted.status_code == 200
    assert accepted.json()["status"] == "assigned"
    assert accepted.json()["assigned_user_name"] == "Raka Wirawan"

    public_status = client.get(
        f"/v1/public/care/novatech/sessions/{session['session_id']}/handoffs/{handoff_id}",
        headers={"X-Care-Session-Token": str(session["access_token"])},
    )
    assert public_status.status_code == 200
    assert public_status.json()["status"] == "assigned"
    assert public_status.json()["assigned_user_name"] == "Raka Wirawan"
