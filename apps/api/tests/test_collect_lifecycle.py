import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor

import pytest

from app.features.collect.backfill import inspect_connection
from app.features.collect.lifecycle import record_outcome, verify_lifecycle
from app.features.collect.migrations import COLLECT_MIGRATIONS, COLLECT_VALIDATORS
from app.features.collect.repository import CollectRepository
from app.seed_demo import seed_demo_database
from app.storage.migrations import Migration, MigrationError, migrate


def legacy(path, *, broken=False):
    with sqlite3.connect(path) as db:
        migrate(db, "collect", COLLECT_MIGRATIONS[:2])
        for tenant in ("a", "b"):
            db.execute("INSERT INTO collect_invoices VALUES (?,?,?,?,?,?,?,?,?)",
                       (tenant, "invoice", "Customer", "Service", 10000, "USD", "2020-01-01", "PO", "disputed"))
            for action_id, kind, payload in (
                ("z", "promise", {"amount_cents": 5000, "promised_date": "2020-01-02", "note": "Keep promise evidence"}),
                ("r", "outcome_review", {"expected_outcome_id": "z", "previous_status": "promised", "resulting_status": "overdue", "confirmation": True, "note": "Review evidence"}),
                ("a", "dispute", {"reason": "Keep dispute evidence"}),
            ):
                db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                           (tenant, action_id, "invoice", kind, json.dumps(payload), "staff", "2020-01-01T00:00:00+00:00"))
        if broken:
            db.execute("UPDATE collect_invoices SET status='overdue' WHERE tenant_id='a'")
    return path


def snapshot(db):
    return {table: db.execute(f"SELECT rowid,* FROM {table} ORDER BY rowid").fetchall()
            for table in ("collect_invoices", "collect_actions", "operra_schema_migrations")}


def test_v3_backfill_preserves_audit_balances_order_and_tenant_identity(tmp_path):
    path = legacy(tmp_path / "v2.db")
    with sqlite3.connect(path) as db:
        before = snapshot(db)
        assert inspect_connection(db)["ready"]
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == [3, 4]
        verify_lifecycle(db)
        assert db.execute("SELECT * FROM collect_promises ORDER BY tenant_id").fetchall() == [
            (tenant, "invoice", "z", 5000, "2020-01-02", "reopened", "r") for tenant in ("a", "b")]
        assert db.execute("SELECT * FROM collect_disputes ORDER BY tenant_id").fetchall() == [
            (tenant, "invoice", "a", "under_review", None) for tenant in ("a", "b")]
        for table in ("collect_invoices", "collect_actions"):
            assert snapshot(db)[table] == before[table]
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == []
    CollectRepository(path).initialize_collect()


def test_ambiguous_history_blocks_upgrade_without_partial_schema_or_ledger(tmp_path):
    path = legacy(tmp_path / "broken.db", broken=True)
    with sqlite3.connect(path) as db:
        before = snapshot(db)
        with pytest.raises(MigrationError, match="ambiguous"):
            migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS)
        assert snapshot(db) == before
        assert not db.execute("SELECT name FROM sqlite_master WHERE name='collect_promises'").fetchall()


def test_failure_after_backfill_rolls_back_entire_pending_batch_and_can_retry(tmp_path):
    path = legacy(tmp_path / "rollback.db")
    with sqlite3.connect(path) as db:
        before = snapshot(db)
        bad = COLLECT_MIGRATIONS + (Migration(5, "fail_test", ("INSERT INTO missing VALUES (1)",)),)
        with pytest.raises(sqlite3.OperationalError):
            migrate(db, "collect", bad, validators=COLLECT_VALIDATORS)
        assert snapshot(db) == before
        assert not db.execute("SELECT name FROM sqlite_master WHERE name='collect_disputes'").fetchall()
        assert migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS) == [3, 4]
        verify_lifecycle(db)


def test_migration_cannot_silently_skip_required_gate(tmp_path):
    path = legacy(tmp_path / "gate.db")
    with sqlite3.connect(path) as db:
        before = snapshot(db)
        with pytest.raises(MigrationError, match="Missing migration precondition"):
            migrate(db, "collect", COLLECT_MIGRATIONS)
        assert snapshot(db) == before


@pytest.mark.parametrize("sql", ["COMMIT", "DELETE FROM collect_actions", "PRAGMA foreign_keys=OFF"])
def test_validator_cannot_write_or_escape_transaction(tmp_path, sql):
    path = legacy(tmp_path / "readonly.db")
    with sqlite3.connect(path) as db:
        before = snapshot(db)
        with pytest.raises(sqlite3.DatabaseError):
            migrate(db, "collect", COLLECT_MIGRATIONS,
                    validators={"collect_outcome_history_v1": lambda connection: connection.execute(sql)})
        assert snapshot(db) == before


def test_concurrent_upgrade_and_restart_do_not_duplicate_lifecycles(tmp_path):
    path = legacy(tmp_path / "concurrent.db")
    with ThreadPoolExecutor(max_workers=2) as pool:
        list(pool.map(lambda _: CollectRepository(path).initialize_collect(), range(2)))
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM collect_promises").fetchone()[0] == 2
        assert db.execute("SELECT count(*) FROM collect_disputes").fetchone()[0] == 2
        verify_lifecycle(db)


def test_staff_retry_and_rollback_keep_all_stores_consistent(tmp_path):
    path = seed_demo_database(tmp_path / "staff.db")
    repo = CollectRepository(path)
    payload = {"amount_cents": 10000, "promised_date": "2099-01-01", "note": "Confirmed sample"}
    first = repo.record_action("nova-tech", "INV-8821", "promise", "promise", payload, "staff")
    assert repo.record_action("nova-tech", "INV-8821", "promise", "promise", payload, "staff") == first
    with sqlite3.connect(path) as db:
        verify_lifecycle(db)
        assert db.execute("SELECT count(*) FROM collect_promises").fetchone()[0] == 1
        db.execute("CREATE TRIGGER fail_lifecycle BEFORE INSERT ON collect_disputes BEGIN SELECT RAISE(ABORT,'injected'); END")
    with pytest.raises(sqlite3.IntegrityError, match="injected"):
        repo.record_action("nova-tech", "INV-8822", "dispute", "dispute", {"reason": "Test issue"}, "staff")
    assert repo.actions("nova-tech", "INV-8822") == []
    assert repo.get_invoice("nova-tech", "INV-8822")["status"] == "overdue"
    repo.initialize_collect()


def test_restart_detects_old_writer_drift_without_repairing(tmp_path):
    path = seed_demo_database(tmp_path / "drift.db")
    repo = CollectRepository(path)
    repo.record_action("nova-tech", "INV-8821", "dispute", "dispute", {"reason": "Test issue"}, "staff")
    with sqlite3.connect(path) as db:
        db.execute("DELETE FROM collect_disputes")  # Simulated damaged/missing derived record.
    with pytest.raises(MigrationError, match="differs from audit"):
        repo.initialize_collect()
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM collect_disputes").fetchone()[0] == 0
        assert db.execute("SELECT count(*) FROM collect_actions").fetchone()[0] == 1


def test_helper_requires_transaction_and_composite_fk_blocks_foreign_invoice(tmp_path):
    path = seed_demo_database(tmp_path / "fk.db")
    repo = CollectRepository(path)
    with repo._connection() as db:
        with pytest.raises(RuntimeError):
            record_outcome(db, "nova-tech", "INV-8821", "x", "dispute", {})
    repo.record_action("nova-tech", "INV-8821", "dispute", "dispute", {"reason": "Test issue"}, "staff")
    with repo._connection() as db:
        with pytest.raises(sqlite3.IntegrityError, match="FOREIGN KEY"):
            db.execute("UPDATE collect_disputes SET invoice_id='INV-8822' WHERE source_action_id='dispute'")


def test_active_domain_record_blocks_legacy_status_drift_from_creating_second_outcome(tmp_path):
    path = seed_demo_database(tmp_path / "active.db")
    repo = CollectRepository(path)
    repo.record_action("nova-tech", "INV-8821", "promise", "promise",
                       {"amount_cents": 10000, "promised_date": "2099-01-01", "note": "Test promise"}, "staff")
    with sqlite3.connect(path) as db:
        db.execute("UPDATE collect_invoices SET status='overdue' WHERE id='INV-8821'")
    with pytest.raises(ValueError, match="already has a recorded outcome"):
        repo.record_action("nova-tech", "INV-8821", "dispute", "dispute", {"reason": "Test issue"}, "staff")
    assert [row["id"] for row in repo.actions("nova-tech", "INV-8821")] == ["promise"]
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM collect_disputes").fetchone()[0] == 0


def test_precondition_identity_participates_in_checksum_without_changing_v1_v2():
    import hashlib
    for migration in COLLECT_MIGRATIONS[:2]:
        original = json.dumps([migration.version, migration.name, migration.statements], ensure_ascii=False)
        assert migration.checksum == hashlib.sha256(original.encode("utf-8")).hexdigest()
    migration = COLLECT_MIGRATIONS[2]
    different_gate = Migration(migration.version, migration.name, migration.statements, "another_gate")
    assert different_gate.checksum != migration.checksum
