import json
from datetime import date, timedelta
from uuid import uuid4

import pytest

from app.features.sales.repository import SalesRepository
from app.integrations.assemblyai.chat import AssemblyAIChat, ChatUnavailable
from app.tools.executor import ToolPermissionError
from app.tools.models import ToolCallRequest
from tests.conftest import login


def discovery(**overrides):
    return {"pain_point": "Manual lead follow-up is too slow", "company_size": 50,
            "monthly_volume": 200, "budget_signal": "allocated", "decision_role": "decision_maker",
            "timeline": "this_month", "buying_intent": "evaluating", "evidence_note": "Lead confirmed budget and timing", **overrides}


def review_payload(**overrides):
    return {"request_id": str(uuid4()), "expected_revision": 0, "confirmed": True, "discovery": discovery(), **overrides}


def test_sales_role_isolation(client):
    assert client.get("/v1/sales/leads").status_code == 401
    for email in ["dimas@novatech.demo", "raka@novatech.demo", "sinta@novatech.demo"]:
        login(client, email)
        assert client.get("/v1/sales/leads").status_code == 403
    login(client, "arman@novatech.demo")
    assert len(client.get("/v1/sales/leads").json()) == 3
    login(client, "anika@novatech.demo")
    assert client.get("/v1/sales/leads").status_code == 200


def test_reviewed_discovery_score_and_retry(client):
    login(client, "arman@novatech.demo")
    payload = review_payload()
    first = client.post("/v1/sales/leads/LEAD-301/discovery", json=payload)
    assert first.status_code == 200
    retry = client.post("/v1/sales/leads/LEAD-301/discovery", json=payload)
    assert retry.json()["result"] == first.json()["result"]
    detail = client.get("/v1/sales/leads/LEAD-301").json()
    assert detail["lead"]["score"] == 100
    assert detail["lead"]["recommendation"] == "Sales review recommended"
    assert detail["lead"]["revision"] == 1
    assert len(detail["actions"]) == 1
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload()).status_code == 409
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json={**payload, "discovery": discovery(company_size=99)}).status_code == 409


def test_followup_is_internal_and_preserves_lead(client):
    login(client, "arman@novatech.demo")
    payload = {"request_id": str(uuid4()), "expected_revision": 0, "confirmed": True,
               "due_date": (date.today() + timedelta(days=1)).isoformat(), "note": "Offer a product demo"}
    assert client.post("/v1/sales/leads/LEAD-301/followups", json=payload).status_code == 409
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload()).status_code == 200
    payload.update(request_id=str(uuid4()), expected_revision=1)
    assert client.post("/v1/sales/leads/LEAD-301/followups", json=payload).status_code == 200
    detail = client.get("/v1/sales/leads/LEAD-301").json()
    assert detail["lead"]["status"] == "followup_requested"
    assert len(detail["actions"]) == 2
    assert "email_sent" not in detail["actions"][-1]["payload"]
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload(expected_revision=2)).status_code == 200
    payload.update(request_id=str(uuid4()), expected_revision=3)
    assert client.post("/v1/sales/leads/LEAD-301/followups", json=payload).status_code == 409


def test_no_outreach_when_not_interested(client):
    login(client, "arman@novatech.demo")
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload(discovery=discovery(buying_intent="not_interested"))).status_code == 200
    detail = client.get("/v1/sales/leads/LEAD-301").json()
    assert detail["lead"]["score"] == 0
    result = client.post("/v1/sales/leads/LEAD-301/followups", json={
        "request_id": str(uuid4()), "expected_revision": 1, "confirmed": True,
        "due_date": date.today().isoformat(), "note": "Send another offer"})
    assert result.status_code == 409


@pytest.mark.parametrize("outcome", ["completed", "cancelled"])
def test_followup_resolution_lifecycle(client, outcome):
    login(client, "arman@novatech.demo")
    base = "/v1/sales/leads/LEAD-301"
    client.post(f"{base}/discovery", json=review_payload())
    followup_id = str(uuid4())
    followup = {"request_id": followup_id, "expected_revision": 1, "confirmed": True,
                "due_date": date.today().isoformat(), "note": "Discuss product fit"}
    assert client.post(f"{base}/followups", json=followup).status_code == 200
    resolution = {"request_id": str(uuid4()), "expected_revision": 2, "confirmed": True,
                  "followup_id": followup_id, "outcome": outcome, "note": "Staff confirmed the outcome"}
    assert client.post(f"{base}/followups/resolve", json={**resolution, "confirmed": False}).status_code == 422
    assert client.post(f"{base}/followups/resolve", json={**resolution, "followup_id": str(uuid4())}).status_code == 404
    assert client.post(f"{base}/followups/resolve", json={**resolution, "expected_revision": 0}).status_code == 409
    saved = client.post(f"{base}/followups/resolve", json=resolution)
    assert saved.status_code == 200
    assert client.post(f"{base}/followups/resolve", json=resolution).json()["result"] == saved.json()["result"]
    detail = client.get(base).json()
    assert detail["lead"]["status"] == "reviewed"
    assert detail["lead"]["revision"] == 3
    assert detail["actions"][-1]["payload"]["outcome"] == outcome
    assert len(detail["actions"]) == 3
    assert client.post(f"{base}/followups", json={**followup, "request_id": str(uuid4()), "expected_revision": 3}).status_code == 200
    assert client.post(f"{base}/followups/resolve", json={**resolution, "request_id": str(uuid4()), "expected_revision": 4}).status_code == 409
    login(client, "dimas@novatech.demo")
    assert client.post(f"{base}/followups/resolve", json=resolution).status_code == 403


@pytest.mark.parametrize("overrides", [
    {"tenant_id": "other"}, {"actor_id": "admin"}, {"confirmed": False},
    {"discovery": discovery(company_size=-1)}, {"discovery": discovery(score=100)},
])
def test_rejects_invalid_or_unconfirmed_review(client, overrides):
    login(client, "arman@novatech.demo")
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload(**overrides)).status_code == 422


def test_ai_draft_requires_review_and_does_not_mutate_lead(client, monkeypatch):
    login(client, "arman@novatech.demo")
    seen = []
    def complete(self, messages, tools, *, model):
        seen.append(messages)
        assert not tools
        assert model == "qwen3.5-4b-32k-fast"
        return {"content": json.dumps(discovery())}
    monkeypatch.setattr(AssemblyAIChat, "complete", complete)
    response = client.post("/v1/sales/leads/LEAD-301/draft", json={"notes": "We have 50 employees and allocated budget for this month."})
    assert response.status_code == 200
    assert response.json()["requires_review"] is True
    assert seen[0][-1]["content"].startswith("We have 50 employees")
    assert "Nadia" not in json.dumps(seen)
    detail = client.get("/v1/sales/leads/LEAD-301").json()
    assert detail["lead"]["revision"] == 0
    assert detail["actions"] == []


@pytest.mark.parametrize("content", ["not JSON", '{"score": 100}', '{"company_size": -50}'])
def test_invalid_ai_draft_is_rejected(client, monkeypatch, content):
    login(client, "arman@novatech.demo")
    monkeypatch.setattr(AssemblyAIChat, "complete", lambda *args, **kwargs: {"content": content})
    result = client.post("/v1/sales/leads/LEAD-301/draft", json={"notes": "We need a better process for qualifying inbound leads."})
    assert result.status_code == 503
    assert client.get("/v1/sales/leads/LEAD-301").json()["lead"]["revision"] == 0


def test_sales_tools_do_not_cross_tenant_or_agent(client):
    executor = client.app.state.container.executor
    for agent in ["care", "collect"]:
        with pytest.raises(ToolPermissionError):
            executor.execute(ToolCallRequest(call_id=str(uuid4()), tenant_id="nova-tech", session_id="scope", agent_id=agent,
                                            name="get_lead", arguments={"lead_id": "LEAD-301"}))
    with pytest.raises(LookupError):
        executor.execute(ToolCallRequest(call_id=str(uuid4()), tenant_id="other", session_id="scope", agent_id="sales",
                                        name="get_lead", arguments={"lead_id": "LEAD-301"}))


def test_reseed_keeps_review_and_other_features(client):
    login(client, "arman@novatech.demo")
    assert client.post("/v1/sales/leads/LEAD-301/discovery", json=review_payload()).status_code == 200
    repo = SalesRepository(client.app.state.container.repository.database_path)
    repo.initialize_sales()
    assert repo.get_lead("nova-tech", "LEAD-301")["revision"] == 1
    assert client.app.state.container.repository.get_customer("nova-tech", "CUS-1047") is not None
