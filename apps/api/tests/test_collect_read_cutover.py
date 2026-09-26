import sqlite3

import pytest

from app.features.collect.migrations import COLLECT_MIGRATIONS, COLLECT_VALIDATORS
from app.features.collect.repository import CollectRepository
from app.storage.migrations import Migration, MigrationError, migrate
from tests.test_collect_lifecycle import legacy
from tests.test_collect_portal import BASE, PUBLIC, grant, submission, submit, resolve_url, review, store


def v3_database(path):
    legacy(path)
    with sqlite3.connect(path) as db:
        migrate(db, "collect", COLLECT_MIGRATIONS[:3], validators=COLLECT_VALIDATORS)
    return path


def test_v4_preserves_response_shape_and_reopened_history_does_not_duplicate_rows(tmp_path):
    path = v3_database(tmp_path / "v3.db")
    with sqlite3.connect(path) as db:
        before = db.execute("SELECT * FROM collect_invoice_states ORDER BY tenant_id,id").fetchall()
        columns = [column[0] for column in db.execute("SELECT * FROM collect_invoice_states").description]
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == [4]
        cursor = db.execute("SELECT * FROM collect_invoice_states ORDER BY tenant_id,id")
        assert [column[0] for column in cursor.description] == columns
        assert cursor.fetchall() == before
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == []
        # Deliberately corrupt only the old cache to prove v4 reads domain rows.
        db.execute("UPDATE collect_invoices SET status='promised'")
    repo = CollectRepository(path)
    for tenant in ("a", "b"):
        assert len(repo.list_invoices(tenant)) == 1
        invoice = repo.get_invoice(tenant, "invoice")
        assert (invoice["status"], invoice["promise_status"], invoice["dispute_status"]) == ("disputed", "none", "under_review")
    assert repo.list_invoices("foreign") == []
    with pytest.raises(MigrationError):
        repo.initialize_collect()  # Drift is still a startup error, not silently repaired.


def test_v4_gate_refuses_drift_without_replacing_old_view(tmp_path):
    path = v3_database(tmp_path / "drift.db")
    with sqlite3.connect(path) as db:
        db.execute("DELETE FROM collect_disputes WHERE tenant_id='a'")
        db.commit()
        before = db.execute("SELECT sql FROM sqlite_master WHERE name='collect_invoice_states'").fetchone()
        with pytest.raises(MigrationError, match="differs from audit"):
            migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS)
        assert db.execute("SELECT sql FROM sqlite_master WHERE name='collect_invoice_states'").fetchone() == before
        assert db.execute("SELECT max(version) FROM operra_schema_migrations").fetchone()[0] == 3


def test_later_failure_restores_v3_view_and_allows_retry(tmp_path):
    path = v3_database(tmp_path / "rollback.db")
    with sqlite3.connect(path) as db:
        before = db.execute("SELECT sql FROM sqlite_master WHERE name='collect_invoice_states'").fetchone()
        failing = COLLECT_MIGRATIONS + (Migration(5, "failure", ("SELECT * FROM nonexistent",)),)
        with pytest.raises(sqlite3.OperationalError):
            migrate(db, "collect", failing, validators=COLLECT_VALIDATORS)
        assert db.execute("SELECT sql FROM sqlite_master WHERE name='collect_invoice_states'").fetchone() == before
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == [4]


@pytest.mark.parametrize("kind,status,promise,dispute", [
    ("promise", "promised", "recorded", "none"),
    ("dispute", "disputed", "none", "under_review"),
])
def test_public_staff_list_detail_and_task_read_same_domain_state(client, kind, status, promise, dispute):
    headers = grant(client)
    body = submission(kind)
    submit(client, headers, body)
    assert client.post(resolve_url(body), json=review()).status_code == 200
    repo = store(client)
    repo.record_action("nova-tech", "INV-8821", "task", "followup", {"due_date": "2099-01-01", "note": "Test follow-up"}, "staff")
    with repo._connection() as db:
        # This intentionally bypasses business code. Only the read source is tested.
        db.execute("UPDATE collect_invoices SET status='overdue' WHERE id='INV-8821'")
        # Same invoice ID in another tenant must not pick up this tenant's outcome.
        db.execute("INSERT INTO collect_invoices SELECT 'other',id,customer_name,description,amount_cents,"
                   "currency,due_date,po_number,'overdue' FROM collect_invoices WHERE id='INV-8821'")
    responses = [
        client.get(PUBLIC + "/invoice", headers=headers).json()["invoice"],
        client.get(BASE).json()["invoice"],
        next(row for row in client.get("/v1/collect/invoices").json() if row["id"] == "INV-8821"),
        client.get("/v1/collect/tasks").json()[0]["invoice"],
    ]
    for invoice in responses:
        assert (invoice["status"], invoice["promise_status"], invoice["dispute_status"]) == (status, promise, dispute)
        assert invoice["balance_status"] == "outstanding"
        assert invoice["amount_cents"] == 1480000
    other = repo.get_invoice("other", "INV-8821")
    assert (other["status"], other["promise_status"], other["dispute_status"]) == ("overdue", "none", "none")
    # The write guard now uses the same domain state despite a stale legacy cache.
    with pytest.raises(ValueError, match="already has a recorded outcome"):
        repo.record_action("nova-tech", "INV-8821", "second", "dispute", {"reason": "Test issue"}, "staff")
