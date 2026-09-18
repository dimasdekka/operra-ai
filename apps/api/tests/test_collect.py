from datetime import date, timedelta
from uuid import uuid4

import pytest

from app.agents.registry import COLLECT_AGENT
from app.features.collect.repository import CollectRepository
from app.tools.executor import ToolPermissionError
from app.tools.models import ToolCallRequest
from tests.conftest import login


def promise_payload(**overrides):
    return {"request_id": str(uuid4()), "amount_cents": 10000,
            "promised_date": (date.today() + timedelta(days=7)).isoformat(),
            "confirmation": True, "note": "Customer explicitly agreed to pay next week.", **overrides}


def test_finance_and_executive_access_only(client):
    assert client.get("/v1/collect/invoices").status_code == 401
    login(client, "raka@novatech.demo")
    assert client.get("/v1/collect/invoices").status_code == 403
    login(client, "dimas@novatech.demo")
    assert len(client.get("/v1/collect/invoices").json()) == 3
    login(client, "anika@novatech.demo")
    assert client.get("/v1/collect/invoices").status_code == 200


def test_promise_persists_without_collecting_money_and_is_idempotent(client):
    login(client, "dimas@novatech.demo")
    data = promise_payload()
    url = "/v1/collect/invoices/INV-8821/promises"
    first = client.post(url, json=data)
    assert first.status_code == 200
    second = client.post(url, json=data)
    assert second.status_code == 200
    assert first.json()["result"] == second.json()["result"]
    detail = client.get("/v1/collect/invoices/INV-8821").json()
    assert detail["invoice"]["status"] == "promised"
    assert detail["invoice"]["amount_cents"] == 1480000
    assert len(detail["actions"]) == 1
    records = client.app.state.container.repository.list_tool_executions("collect:nova-tech:INV-8821")
    assert len(records) == 3
    assert all(record.agent_id == "collect" for record in records)
    events = client.app.state.container.events.history("collect:nova-tech:INV-8821")
    assert any(event.type == "tool.executed" for event in events)


@pytest.mark.parametrize("change,status", [
    ({"amount_cents": 0}, 422), ({"amount_cents": -100}, 422),
    ({"amount_cents": 1.5}, 422), ({"amount_cents": 2000000}, 409),
    ({"confirmation": False}, 422), ({"promised_date": "2020-01-01"}, 409),
    ({"promised_date": "not a date"}, 422), ({"tenant_id": "other"}, 422),
])
def test_invalid_promise_rejected(client, change, status):
    login(client, "dimas@novatech.demo")
    response = client.post("/v1/collect/invoices/INV-8821/promises", json=promise_payload(**change))
    assert response.status_code == status
    detail = client.get("/v1/collect/invoices/INV-8821").json()
    assert detail["actions"] == []
    assert detail["invoice"]["status"] == "overdue"


def test_conflicting_retry_and_second_promise_rejected(client):
    login(client, "dimas@novatech.demo")
    payload = promise_payload()
    url = "/v1/collect/invoices/INV-8821/promises"
    assert client.post(url, json=payload).status_code == 200
    assert client.post(url, json={**payload, "amount_cents": 20000}).status_code == 409
    assert client.post(url, json=promise_payload()).status_code == 409


def test_dispute_preserves_invoice_and_blocks_promise(client):
    login(client, "dimas@novatech.demo")
    response = client.post("/v1/collect/invoices/INV-8821/disputes",
        json={"request_id": str(uuid4()), "reason": "The purchase order number is incorrect."})
    assert response.status_code == 200
    detail = client.get("/v1/collect/invoices/INV-8821").json()
    assert detail["invoice"]["status"] == "disputed"
    assert detail["invoice"]["po_number"] == "PO-2048"
    assert client.post("/v1/collect/invoices/INV-8821/promises", json=promise_payload()).status_code == 409


def test_tenant_scope_and_agent_tool_separation(client):
    container = client.app.state.container
    for agent, name, args in [("care", "get_invoice", {"invoice_id": "INV-8821"}),
                              ("collect", "get_order", {"customer_id": "CUS-1047"})]:
        with pytest.raises(ToolPermissionError):
            container.executor.execute(ToolCallRequest(call_id=str(uuid4()), tenant_id="nova-tech", session_id="permissions",
                agent_id=agent, name=name, arguments=args))
    with pytest.raises(LookupError):
        container.executor.execute(ToolCallRequest(call_id=str(uuid4()), tenant_id="other", session_id="tenant-test",
            agent_id="collect", name="get_invoice", arguments={"invoice_id": "INV-8821"}))
    assert "get_refund_status" not in COLLECT_AGENT.allowed_tools


def test_collect_initialization_preserves_care_and_existing_outcomes(client):
    login(client, "dimas@novatech.demo")
    assert client.post("/v1/collect/invoices/INV-8821/promises", json=promise_payload()).status_code == 200
    repository = client.app.state.container.repository
    CollectRepository(repository.database_path).initialize_collect()
    assert client.get("/v1/collect/invoices/INV-8821").json()["invoice"]["status"] == "promised"
    assert repository.get_customer("nova-tech", "CUS-1047").name == "Maya Pranoto"


def test_concurrent_retries_create_one_outcome(client):
    from concurrent.futures import ThreadPoolExecutor
    repo = CollectRepository(client.app.state.container.repository.database_path)
    request_id = str(uuid4())
    def save(_):
        return repo.record_action("nova-tech", "INV-8821", request_id, "dispute",
                                  {"reason": "Incorrect purchase order"}, "USR-FIN-01")
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(save, range(2)))
    assert results[0] == results[1]
    assert len(repo.actions("nova-tech", "INV-8821")) == 1


def test_collection_tasks_preserve_invoice_and_are_audited(client):
    login(client, "dimas@novatech.demo")
    for endpoint, fields in [
        ("followups", {"due_date": (date.today() + timedelta(days=1)).isoformat()}),
        ("corrections", {"proposed_po": "PO-CORRECTED"}),
        ("escalations", {}),
    ]:
        body = {"request_id": str(uuid4()), "reason": "Customer requested Finance review", **fields}
        assert client.post(f"/v1/collect/invoices/INV-8821/{endpoint}", json=body).status_code == 200
        assert client.post(f"/v1/collect/invoices/INV-8821/{endpoint}", json=body).status_code == 200
    result = client.get("/v1/collect/invoices/INV-8821").json()
    assert result["invoice"]["po_number"] == "PO-2048"
    assert result["invoice"]["amount_cents"] == 1480000
    assert result["invoice"]["status"] == "overdue"
    assert len(result["actions"]) == 3


def test_followup_date_cannot_be_in_past(client):
    login(client, "dimas@novatech.demo")
    result = client.post("/v1/collect/invoices/INV-8821/followups", json={
        "request_id": str(uuid4()), "reason": "Follow up with customer", "due_date": "2020-01-01"})
    assert result.status_code == 409
