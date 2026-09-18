from tests.conftest import login


def test_context_requires_manager(client):
    assert client.get("/v1/care/context").status_code == 401
    login(client, "sinta@novatech.demo")
    assert client.get("/v1/care/context").status_code == 403


def test_draft_publish_and_persistence(client):
    login(client, "raka@novatech.demo")
    body = {"company_description": "Demo shop", "knowledge": "Support closes at 5pm."}
    assert client.post("/v1/care/context/draft", json=body).status_code == 200
    assert client.get("/v1/care/context").json()["published"] is None
    assert client.post("/v1/care/context/publish", json=body).status_code == 200
    body["knowledge"] = "Unpublished change"
    client.post("/v1/care/context/draft", json=body)
    data = client.get("/v1/care/context").json()
    assert data["published"]["payload"]["knowledge"] == "Support closes at 5pm."
    assert data["draft"]["payload"]["knowledge"] == "Unpublished change"
    assert client.app.state.container.repository.get_care_context("other-company") is None


def test_empty_publish_rejected(client):
    login(client, "raka@novatech.demo")
    assert client.post("/v1/care/context/publish", json={}).status_code == 422


def test_separate_editors_preserve_other_section(client):
    login(client, "raka@novatech.demo")
    settings = {"company_description": "Company A", "tone": "Brief", "support_hours": "9 to 5"}
    assert client.post("/v1/care/context/settings/draft", json=settings).status_code == 200
    assert client.post("/v1/care/context/knowledge/draft", json={"knowledge": "Policy A"}).status_code == 200
    settings["tone"] = "Friendly"
    client.post("/v1/care/context/settings/draft", json=settings)
    result = client.get("/v1/care/context").json()
    assert result["draft"]["payload"] == {**settings, "knowledge": "Policy A"}
    assert result["published"] is None
    assert client.post("/v1/care/context/knowledge/draft", json={"knowledge": "X", "company_id": "other"}).status_code == 422
