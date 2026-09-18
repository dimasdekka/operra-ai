from uuid import uuid4

import pytest

from .conftest import login


@pytest.mark.parametrize("kind,extra", [("followups", {"due_date": "2099-01-01"}), ("corrections", {"proposed_po": "PO-NEW"}), ("escalations", {})])
@pytest.mark.parametrize("status", ["completed", "cancelled"])
def test_close_internal_task_preserves_invoice_and_retry(client, kind, extra, status):
    login(client, "dimas@novatech.demo")
    path = "/v1/collect/invoices/INV-8821"
    before = client.get(path).json()["invoice"]
    task_id = str(uuid4())
    assert client.post(path + "/" + kind, json={"request_id": task_id, "reason": "Please review this invoice", **extra}).status_code == 200
    body = {"request_id": str(uuid4()), "task_id": task_id, "status": status, "note": "Reviewed by Finance staff", "confirmation": True}
    for _ in range(2):
        assert client.post(path + "/tasks/resolve", json=body).status_code == 200
    detail = client.get(path).json()
    assert detail["invoice"] == before
    assert len(detail["actions"]) == 2
    assert detail["actions"][-1]["payload"]["status"] == status
    assert client.post(path + "/tasks/resolve", json={**body, "request_id": str(uuid4())}).status_code == 409
    assert client.post(path + "/tasks/resolve", json={**body, "note": "Changed request content"}).status_code == 409
    records = client.app.state.container.repository.list_tool_executions("collect:nova-tech:INV-8821")
    assert any(row.tool_name == "resolve_collection_task" and row.status == "succeeded" for row in records)


def test_resolution_permissions_validation_and_invoice_scope(client):
    path = "/v1/collect/invoices/INV-8821"
    body = {"request_id": str(uuid4()), "task_id": str(uuid4()), "status": "completed", "note": "Handled by Finance", "confirmation": True}
    assert client.post(path + "/tasks/resolve", json=body).status_code == 401
    login(client, "raka@novatech.demo")
    assert client.post(path + "/tasks/resolve", json=body).status_code == 403
    login(client, "dimas@novatech.demo")
    for change in [{"confirmation": False}, {"tenant_id": "other"}, {"actor_id": "other"}, {"status": "paid"}, {"note": " "}]:
        assert client.post(path + "/tasks/resolve", json={**body, **change}).status_code == 422
    assert client.post(path + "/tasks/resolve", json=body).status_code == 404
    assert client.post("/v1/collect/invoices/INV-8822/escalations", json={"request_id": body["task_id"], "reason": "Other invoice issue"}).status_code == 200
    assert client.post(path + "/tasks/resolve", json=body).status_code == 404
    dispute_id = str(uuid4())
    assert client.post(path + "/disputes", json={"request_id": dispute_id, "reason": "Invoice amount disputed"}).status_code == 200
    assert client.post(path + "/tasks/resolve", json={**body, "task_id": dispute_id}).status_code == 409
