from __future__ import annotations

from fastapi.testclient import TestClient

from tests.conftest import login


def test_complete_care_refund_flow_and_audit(client: TestClient) -> None:
    login(client, "raka@novatech.demo")
    session_response = client.post(
        "/v1/care/sessions",
        json={"voice_adapter": "browser-demo"},
    )
    assert session_response.status_code == 200
    session_id = session_response.json()["session_id"]

    flow_response = client.post(
        f"/v1/care/sessions/{session_id}/respond",
        json={"transcript": "I haven't received my refund."},
    )

    assert flow_response.status_code == 200
    payload = flow_response.json()
    assert [item["name"] for item in payload["tool_results"]] == [
        "get_customer",
        "get_order",
        "get_refund_status",
        "create_ticket",
    ]
    assert payload["tool_results"][1]["result"]["order_id"] == "ORD-4821"
    assert payload["tool_results"][2]["result"]["refund_id"] == "REF-8821"
    assert payload["outcome"] == "resolved"
    assert "August 28" in payload["response_text"]

    audit_response = client.get(f"/v1/care/sessions/{session_id}/audit")
    assert audit_response.status_code == 200
    audit = audit_response.json()
    assert [entry["tool_name"] for entry in audit] == [
        "get_customer",
        "get_order",
        "get_refund_status",
        "create_ticket",
    ]
    assert all(entry["status"] == "succeeded" for entry in audit)


def test_assemblyai_mode_is_explicitly_unavailable(client: TestClient) -> None:
    login(client, "raka@novatech.demo")
    response = client.post(
        "/v1/care/sessions",
        json={"voice_adapter": "assemblyai"},
    )
    assert response.status_code == 503


def test_care_session_requires_authentication(client: TestClient) -> None:
    response = client.post(
        "/v1/care/sessions",
        json={"voice_adapter": "browser-demo"},
    )
    assert response.status_code == 401


def test_non_care_role_cannot_open_care_session(client: TestClient) -> None:
    login(client, "sinta@novatech.demo")
    response = client.post(
        "/v1/care/sessions",
        json={"voice_adapter": "browser-demo"},
    )
    assert response.status_code == 403
