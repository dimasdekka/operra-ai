"""Regression gates for OP-02: initialization is never a data reset or seed."""
import sqlite3

import pytest
from fastapi.testclient import TestClient

from app.api.dependencies import get_current_user
from app.config import Settings, DEMO_AUTH_SECRET
from app.features.collect.repository import CollectRepository
from app.features.sales.repository import SalesRepository
from app.main import create_app
from app.repositories.company import SQLiteCompanyRepository
from app.seed_demo import seed_demo_database
from app.services.auth import AuthService, AuthenticationError, DEMO_USERS


@pytest.fixture(autouse=True)
def isolated_configuration(monkeypatch):
    monkeypatch.setenv("OPERRA_MODE", "demo")
    monkeypatch.delenv("OPERRA_AUTH_SECRET", raising=False)
    monkeypatch.delenv("OPERRA_WEB_ORIGIN", raising=False)


def counts(path):
    with sqlite3.connect(path) as db:
        return {table: db.execute(f"SELECT count(*) FROM {table}").fetchone()[0]
                for table in ("customers", "orders", "refunds", "collect_invoices", "sales_leads")}


def test_empty_startup_creates_schema_without_demo_records(tmp_path):
    path = tmp_path / "empty.db"
    for _ in range(2):
        with TestClient(create_app(path)):
            assert counts(path) == dict.fromkeys(counts(path), 0)


def test_missing_demo_sentinel_never_resets_other_data_on_restart(tmp_path):
    path = seed_demo_database(tmp_path / "preserved.db")
    with sqlite3.connect(path) as db:
        # Synthetic database: remove only the sentinel and its dependent sample rows.
        db.execute("DELETE FROM refunds WHERE order_id='ORD-4821'")
        db.execute("DELETE FROM orders WHERE customer_id='CUS-1047'")
        db.execute("DELETE FROM customers WHERE id='CUS-1047'")
        db.execute("UPDATE customers SET name='Preserve my edited name' WHERE id='CUS-2091'")
        db.execute("DELETE FROM collect_invoices WHERE id='INV-8823'")
        db.execute("DELETE FROM sales_leads WHERE id='LEAD-303'")
    CollectRepository(path).record_action("nova-tech", "INV-8821", "preserved-dispute", "dispute",
                                          {"reason": "Preserve recorded issue"}, "staff")
    before = counts(path)
    for _ in range(2):
        with TestClient(create_app(path)) as client:
            repo = client.app.state.container.repository
            assert repo.get_customer("nova-tech", "CUS-1047") is None
            assert repo.get_customer("nova-tech", "CUS-2091").name == "Preserve my edited name"
            assert CollectRepository(path).get_invoice("nova-tech", "INV-8821")["status"] == "disputed"
            assert counts(path) == before


def test_demo_provisioning_requires_new_path_and_never_changes_existing_file(tmp_path):
    path = seed_demo_database(tmp_path / "demo.db")
    before = path.read_bytes()
    with pytest.raises(FileExistsError):
        seed_demo_database(path)
    assert path.read_bytes() == before
    assert counts(path) == {"customers": 3, "orders": 2, "refunds": 1, "collect_invoices": 3, "sales_leads": 3}


@pytest.mark.parametrize("mode", ["production", "staging", "DEMO", ""])
def test_demo_mutations_refused_outside_explicit_demo_mode(tmp_path, monkeypatch, mode):
    monkeypatch.setenv("OPERRA_MODE", mode)
    path = tmp_path / "must-not-exist.db"
    operations = [lambda: seed_demo_database(path), lambda: SQLiteCompanyRepository(path).reset_and_seed(),
                  lambda: CollectRepository(path).initialize_collect(seed_demo=True),
                  lambda: SalesRepository(path).initialize_sales(seed_demo=True)]
    for operation in operations:
        with pytest.raises(RuntimeError, match="disabled"):
            operation()
        assert not path.exists()


@pytest.mark.parametrize("secret", ["", "short", DEMO_AUTH_SECRET, "replace-with-a-long-random-secret"])
def test_production_refuses_missing_or_example_secrets_before_database_open(tmp_path, monkeypatch, secret):
    monkeypatch.setenv("OPERRA_MODE", "production")
    monkeypatch.setenv("OPERRA_AUTH_SECRET", secret)
    path = tmp_path / "blocked.db"
    with pytest.raises(ValueError, match="AUTH_SECRET"):
        create_app(path)
    assert not path.exists()


@pytest.mark.parametrize("origin", ["http://localhost:3000", "https://", "https://app.example/path", "https://user:pass@app.example", "https://app.example?token=x"])
def test_production_requires_https_origin(monkeypatch, origin):
    monkeypatch.setenv("OPERRA_MODE", "production")
    monkeypatch.setenv("OPERRA_AUTH_SECRET", "synthetic-test-secret-for-production-only")
    monkeypatch.setenv("OPERRA_WEB_ORIGIN", origin)
    with pytest.raises(ValueError, match="WEB_ORIGIN"):
        Settings.from_env()


def test_unknown_runtime_mode_fails_closed(monkeypatch):
    monkeypatch.setenv("OPERRA_MODE", "prodution")
    with pytest.raises(ValueError, match="OPERRA_MODE"):
        Settings.from_env()


def test_production_disables_demo_identity_and_public_demo_routes(tmp_path, monkeypatch):
    secret = "synthetic-test-secret-for-production-only"
    demo_auth = AuthService(secret, database_path=tmp_path / "demo-session.db")
    demo_auth.initialize()
    old_demo_cookie = demo_auth.issue_token(DEMO_USERS[0])
    monkeypatch.setenv("OPERRA_MODE", "production")
    monkeypatch.setenv("OPERRA_AUTH_SECRET", secret)
    monkeypatch.setenv("OPERRA_WEB_ORIGIN", "https://app.example")
    app = create_app(tmp_path / "locked.db")
    with TestClient(app, base_url="https://app.example") as client:
        assert client.get("/v1/auth/demo-accounts").status_code == 404
        response = client.post("/v1/auth/login", json={"email": "dimas@novatech.demo", "password": "operra-demo"})
        assert response.status_code == 503
        assert "set-cookie" not in response.headers
        client.cookies.set("operra_session", old_demo_cookie)
        assert client.get("/v1/auth/me").status_code == 401
        assert client.get("/v1/collect/invoices").status_code == 401
        assert client.get("/v1/public/care/novatech").status_code == 404
        assert client.get("/v1/public/collect/invoice").status_code == 404
        with pytest.raises(AuthenticationError):
            app.state.container.auth.issue_token(DEMO_USERS[0])
        # Even a future authenticated staff identity must not reopen demo reset.
        app.dependency_overrides[get_current_user] = lambda: DEMO_USERS[0]
        assert client.post("/v1/care/demo/reset").status_code == 404
