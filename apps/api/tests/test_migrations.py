from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
import sqlite3

import pytest

from app.features.collect.migrations import COLLECT_MIGRATIONS
from app.features.collect.repository import CollectRepository
from app.seed_demo import seed_demo_database
from app.storage.maintenance import copy_database
from app.storage.migrations import Migration, MigrationError, migrate


BASE = Migration(1, "items", ("CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL)",))
NEXT = Migration(2, "label", ("ALTER TABLE items ADD COLUMN label TEXT", "UPDATE items SET label=name"))


def run(path, migrations=(BASE,)):
    with closing(sqlite3.connect(path)) as db:
        return migrate(db, "test", migrations)


def test_fresh_rerun_and_upgrade_preserve_data(tmp_path):
    path = tmp_path / "versioned.db"
    assert run(path) == [1]
    with sqlite3.connect(path) as db:
        db.execute("INSERT INTO items VALUES (1, 'keep me')")
    assert run(path) == []
    assert run(path, (BASE, NEXT)) == [2]
    assert run(path, (BASE, NEXT)) == []
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT * FROM items").fetchall() == [(1, "keep me", "keep me")]
        assert db.execute("SELECT version,name FROM operra_schema_migrations ORDER BY version").fetchall() == [(1, "items"), (2, "label")]


def test_pending_batch_is_atomic_and_can_retry_after_failure(tmp_path):
    path = tmp_path / "atomic.db"
    run(path)
    with sqlite3.connect(path) as db:
        db.execute("INSERT INTO items VALUES (1, 'original')")
    bad = Migration(3, "bad", ("UPDATE items SET name='changed'", "INSERT INTO missing VALUES (1)"))
    with pytest.raises(sqlite3.OperationalError):
        run(path, (BASE, NEXT, bad))
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT * FROM items").fetchall() == [(1, "original")]
        assert db.execute("SELECT version FROM operra_schema_migrations").fetchall() == [(1,)]
    assert run(path, (BASE, NEXT)) == [2]


@pytest.mark.parametrize("sql", ["COMMIT", "ROLLBACK", "SAVEPOINT escape",
                                "PRAGMA foreign_keys = OFF", "ATTACH ':memory:' AS other"])
def test_sql_cannot_escape_batch_transaction(tmp_path, sql):
    path = tmp_path / "escape.db"
    bad = Migration(2, "escape", ("INSERT INTO items VALUES (1, 'must roll back')", sql))
    with pytest.raises(sqlite3.DatabaseError):
        run(path, (BASE, bad))
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall() == []


@pytest.mark.parametrize("migrations", [
    (Migration(2, "gap", ("SELECT 1",)),),
    (BASE, BASE),
    (Migration(1, "", ("SELECT 1",)),),
    (Migration(1, "empty", ()),),
])
def test_invalid_catalog_refused_before_writes(tmp_path, migrations):
    path = tmp_path / "invalid.db"
    with pytest.raises(MigrationError):
        run(path, migrations)
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT name FROM sqlite_master").fetchall() == []


@pytest.mark.parametrize("change", ["checksum", "name", "future", "gap"])
def test_drift_and_unknown_history_fail_closed(tmp_path, change):
    path = tmp_path / "drift.db"
    run(path, (BASE, NEXT))
    with sqlite3.connect(path) as db:
        if change in ("checksum", "name"):
            db.execute(f"UPDATE operra_schema_migrations SET {change}='edited' WHERE version=1")
        elif change == "gap":
            db.execute("DELETE FROM operra_schema_migrations WHERE version=1")
    before = path.read_bytes()
    with pytest.raises(MigrationError):
        run(path, (BASE,) if change == "future" else (BASE, NEXT))
    assert path.read_bytes() == before


def test_caller_transaction_is_not_committed_or_rolled_back(tmp_path):
    path = tmp_path / "caller.db"
    run(path)
    with closing(sqlite3.connect(path)) as db:
        db.execute("INSERT INTO items VALUES (1, 'uncommitted')")
        with pytest.raises(MigrationError, match="active transaction"):
            migrate(db, "test", (BASE, NEXT))
        assert db.in_transaction
        db.rollback()
        assert db.execute("SELECT * FROM items").fetchall() == []


def test_migration_cannot_write_database_already_attached_by_caller(tmp_path):
    path, other = tmp_path / "main.db", tmp_path / "other.db"
    with closing(sqlite3.connect(path)) as db:
        db.execute("ATTACH DATABASE ? AS other", (str(other),))
        with pytest.raises(sqlite3.DatabaseError):
            migrate(db, "test", (BASE, Migration(2, "external", ("CREATE TABLE other.leak (id INTEGER)",))))
        assert db.execute("SELECT name FROM main.sqlite_master WHERE type='table'").fetchall() == []
        assert db.execute("SELECT name FROM other.sqlite_master WHERE type='table'").fetchall() == []


def test_concurrent_initialization_runs_once(tmp_path):
    path = tmp_path / "concurrent.db"
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(lambda _: run(path, (BASE, NEXT)), range(4)))
    assert results.count([1, 2]) == 1
    assert results.count([]) == 3


def test_legacy_collect_adoption_preserves_all_rows_and_action_order(tmp_path):
    path = seed_demo_database(tmp_path / "legacy.db")
    with sqlite3.connect(path) as db:
        db.execute("DROP TABLE operra_schema_migrations")  # Synthetic pre-versioning fixture.
        db.execute("DROP VIEW collect_invoice_states")
        db.execute("DROP TABLE collect_promises")
        db.execute("DROP TABLE collect_disputes")
        db.execute("DROP INDEX collect_action_identity")
        db.execute("UPDATE collect_invoices SET status='disputed' WHERE id='INV-8821'")
        for action_id, kind in (("z-first", "dispute"), ("a-second", "escalation")):
            db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                       ("nova-tech", action_id, "INV-8821", kind, '{"reason":"keep original evidence"}', "reviewer", "2026-09-01"))
        tables = [row[0] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")]
        before = {table: db.execute(f'SELECT rowid,* FROM "{table}" ORDER BY rowid').fetchall() for table in tables}
    repo = CollectRepository(path)
    repo.initialize_collect()
    repo.initialize_collect()
    with sqlite3.connect(path) as db:
        after = {table: db.execute(f'SELECT rowid,* FROM "{table}" ORDER BY rowid').fetchall() for table in tables}
        assert after == before
        assert db.execute("SELECT scope,version FROM operra_schema_migrations ORDER BY version").fetchall() == [("collect", 1), ("collect", 2), ("collect", 3), ("collect", 4)]
    assert [action["id"] for action in repo.actions("nova-tech", "INV-8821")] == ["z-first", "a-second"]


@pytest.mark.parametrize("status,promise,dispute", [
    ("overdue", "none", "none"), ("promised", "recorded", "none"),
    ("disputed", "none", "under_review"), ("unexpected", "unknown", "unknown"),
])
def test_state_projection_upgrade_preserves_legacy_rows(tmp_path, status, promise, dispute):
    path = tmp_path / "v1.db"
    with sqlite3.connect(path) as db:
        assert migrate(db, "collect", COLLECT_MIGRATIONS[:1]) == [1]
        db.execute("INSERT INTO collect_invoices VALUES (?,?,?,?,?,?,?,?,?)",
                   ("tenant", "invoice", "Customer", "Services", 12345, "USD", "2099-01-01", "PO", status))
        db.commit()
        before = db.execute("SELECT rowid,* FROM collect_invoices").fetchall()
        # v2 remains immutable and tolerates legacy unknown states. v3 has a
        # separate stricter history gate tested in test_collect_lifecycle.py.
        assert migrate(db, "collect", COLLECT_MIGRATIONS[:2]) == [2]
        assert migrate(db, "collect", COLLECT_MIGRATIONS[:2]) == []
        assert db.execute("SELECT rowid,* FROM collect_invoices").fetchall() == before
    repo = CollectRepository(path)
    invoice = repo.get_invoice("tenant", "invoice")
    assert invoice["balance_status"] == "outstanding"
    assert invoice["promise_status"] == promise
    assert invoice["dispute_status"] == dispute
    assert repo.list_invoices("tenant") == [invoice]
    assert repo.list_invoices("another-tenant") == []
    with pytest.raises(LookupError):
        repo.get_invoice("another-tenant", "invoice")


@pytest.mark.parametrize("kind,field,expected", [
    ("promise", "promise_status", "recorded"), ("dispute", "dispute_status", "under_review"),
])
def test_direct_staff_writes_update_detail_list_and_task_projection(tmp_path, kind, field, expected):
    repo = CollectRepository(seed_demo_database(tmp_path / "staff.db"))
    repo.record_action("nova-tech", "INV-8821", "task", "followup",
                       {"due_date": "2099-01-01", "note": "Follow up"}, "staff")
    payload = {"note": "Recorded", "amount_cents": 10000, "promised_date": "2099-01-01"} if kind == "promise" else {"reason": "Check invoice"}
    repo.record_action("nova-tech", "INV-8821", "outcome", kind, payload, "staff")
    # Retry must not duplicate the action or drift from the current state.
    repo.record_action("nova-tech", "INV-8821", "outcome", kind, payload, "staff")
    for invoice in (repo.get_invoice("nova-tech", "INV-8821"),
                    repo.list_invoices("nova-tech")[0], repo.open_tasks("nova-tech")[0]["invoice"]):
        assert invoice[field] == expected
        assert invoice["balance_status"] == "outstanding"
        assert invoice["amount_cents"] == 1480000
    assert len(repo.actions("nova-tech", "INV-8821")) == 2
    assert repo.open_tasks("another-tenant") == []


def test_invalid_legacy_schema_not_marked_as_migrated(tmp_path):
    path = tmp_path / "wrong.db"
    with sqlite3.connect(path) as db:
        db.execute("CREATE TABLE collect_invoices (id TEXT)")
        db.execute("INSERT INTO collect_invoices VALUES ('preserve')")
    with pytest.raises(sqlite3.OperationalError):
        CollectRepository(path).initialize_collect()
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall() == [("collect_invoices",)]
        assert db.execute("SELECT * FROM collect_invoices").fetchall() == [("preserve",)]


def test_foreign_key_violation_prevents_baseline_adoption(tmp_path):
    path = tmp_path / "orphan.db"
    with sqlite3.connect(path) as db:
        for statement in COLLECT_MIGRATIONS[0].statements:
            db.execute(statement)
        db.execute("INSERT INTO collect_actions VALUES ('tenant','action','missing','dispute','{}','actor','now')")
    with pytest.raises(MigrationError, match="Foreign-key"):
        CollectRepository(path).initialize_collect()
    with sqlite3.connect(path) as db:
        assert db.execute("SELECT count(*) FROM collect_actions").fetchone()[0] == 1
        assert not db.execute("SELECT name FROM sqlite_master WHERE name='operra_schema_migrations'").fetchall()


def test_backup_and_restore_include_wal_and_support_migration(tmp_path):
    source, backup, restored = (tmp_path / name for name in ("live.db", "backup.db", "restored.db"))
    run(source)
    with closing(sqlite3.connect(source)) as db:
        db.execute("PRAGMA journal_mode=WAL")
        db.execute("INSERT INTO items VALUES (1, 'committed in WAL')")
        db.commit()
        assert copy_database(source, backup) == backup
    assert run(source, (BASE, NEXT)) == [2]
    copy_database(backup, restored)
    with sqlite3.connect(restored) as db:
        assert db.execute("SELECT * FROM items").fetchall() == [(1, "committed in WAL")]
        assert db.execute("PRAGMA integrity_check").fetchall() == [("ok",)]
    assert run(restored, (BASE, NEXT)) == [2]


def test_copy_never_overwrites_existing_paths_or_creates_missing_source(tmp_path):
    source, destination = tmp_path / "source.db", tmp_path / "destination.db"
    run(source)
    copy_database(source, destination)
    before = destination.read_bytes()
    with pytest.raises(FileExistsError):
        copy_database(source, destination)
    assert destination.read_bytes() == before
    with pytest.raises(ValueError, match="differ"):
        copy_database(source, source)
    with pytest.raises(FileNotFoundError):
        copy_database(tmp_path / "missing.db", tmp_path / "new.db")
    assert not (tmp_path / "missing.db").exists()
    assert not (tmp_path / "new.db").exists()


def test_copy_refuses_corrupt_source_and_existing_destination_sidecar(tmp_path):
    corrupt = tmp_path / "corrupt.db"
    corrupt.write_bytes(b"not a database")
    with pytest.raises(sqlite3.DatabaseError):
        copy_database(corrupt, tmp_path / "no-copy.db")
    assert not (tmp_path / "no-copy.db").exists()
    source = tmp_path / "source.db"
    run(source)
    (tmp_path / "stale.db-wal").write_bytes(b"preserve")
    with pytest.raises(FileExistsError):
        copy_database(source, tmp_path / "stale.db")
    assert not (tmp_path / "stale.db").exists()
