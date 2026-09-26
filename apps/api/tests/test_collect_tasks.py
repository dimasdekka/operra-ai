from uuid import uuid4

import pytest

from .conftest import login
from app.features.collect.repository import CollectRepository
from app.features.collect.routes import router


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


def test_task_queue_is_tenant_scoped_and_removes_resolved_work(client):
    login(client, "dimas@novatech.demo")
    task_id = str(uuid4())
    path = "/v1/collect/invoices/INV-8821/followups"
    payload = {"request_id": task_id, "reason": "Finance should call the customer", "due_date": "2099-01-01"}
    assert client.post(path, json=payload).status_code == 200

    queue = client.get("/v1/collect/tasks")
    assert queue.status_code == 200
    item = next(row for row in queue.json() if row["task"]["id"] == task_id)
    assert item["invoice"]["id"] == "INV-8821"
    expected_invoice = client.get("/v1/collect/invoices/INV-8821").json()["invoice"]
    assert item["invoice"] == expected_invoice
    assert item["task"]["payload"]["due_date"] == "2099-01-01"

    resolution = {
        "request_id": str(uuid4()), "task_id": task_id, "status": "completed",
        "note": "Customer contacted and next step recorded", "confirmation": True,
    }
    assert client.post("/v1/collect/invoices/INV-8821/tasks/resolve", json=resolution).status_code == 200
    assert all(row["task"]["id"] != task_id for row in client.get("/v1/collect/tasks").json())

    login(client, "raka@novatech.demo")
    assert client.get("/v1/collect/tasks").status_code == 403


def test_queue_scope_persistence_and_route_registration(client):
    assert client.get("/v1/collect/tasks").status_code == 401
    routes = [route for route in router.routes
              if getattr(route, "path", None) == "/v1/collect/tasks"
              and "GET" in getattr(route, "methods", set())]
    assert len(routes) == 1
    repository = CollectRepository(client.app.state.container.repository.database_path)
    with repository._connection() as db:
        db.execute("""INSERT INTO collect_invoices
            SELECT 'other-company', id, customer_name, description, amount_cents,
                   currency, due_date, po_number, status
            FROM collect_invoices WHERE tenant_id='nova-tech' AND id='INV-8821'""")
    shared_id = str(uuid4())
    payload = {"reason": "Review the customer invoice", "proposed_po": "PO-REVISED"}
    for tenant in ("nova-tech", "other-company"):
        repository.record_action(tenant, "INV-8821", shared_id, "correction", payload, "staff")
    repository.record_action("other-company", "INV-8821", str(uuid4()), "task_resolution",
                            {"task_id": shared_id, "status": "completed", "note": "Handled in other company"}, "staff")
    # A closure with identical task/invoice IDs in another tenant must not hide ours.
    reopened = CollectRepository(repository.database_path)
    assert len(reopened.open_tasks("nova-tech")) == 1
    assert reopened.open_tasks("other-company") == []
    assert reopened.open_tasks("unknown") == []
    login(client, "dimas@novatech.demo")
    rows = client.get("/v1/collect/tasks").json()
    assert len(rows) == 1
    assert rows[0]["task"]["id"] == shared_id


def test_queue_orders_followups_by_deadline_and_excludes_outcomes(client):
    login(client, "dimas@novatech.demo")
    path = "/v1/collect/invoices/INV-8821"
    for due in ("2099-12-01", "2099-01-01"):
        assert client.post(path + "/followups", json={
            "request_id": str(uuid4()), "reason": "Contact the billing team", "due_date": due,
        }).status_code == 200
    assert client.post(path + "/disputes", json={
        "request_id": str(uuid4()), "reason": "Customer disputes the amount",
    }).status_code == 200
    rows = client.get("/v1/collect/tasks").json()
    assert [row["task"]["payload"]["due_date"] for row in rows] == ["2099-01-01", "2099-12-01"]
    assert all(row["invoice"]["status"] == "disputed" for row in rows)
