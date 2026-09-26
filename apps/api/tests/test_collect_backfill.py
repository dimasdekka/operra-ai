import json
import sqlite3

import pytest

from app.features.collect.backfill import inspect_database, main, plan_invoice
from app.features.collect.repository import CollectRepository
from app.seed_demo import seed_demo_database


def invoice(status="overdue"):
    return {"tenant_id": "tenant", "id": "invoice", "status": status, "amount_cents": 10000}


def action(action_id="p", kind="promise", **changes):
    payload = ({"amount_cents": 5000, "promised_date": "2020-01-01", "note": "Historical commitment"}
               if kind == "promise" else {"reason": "Incorrect purchase order"})
    return {"tenant_id": "tenant", "invoice_id": "invoice", "id": action_id,
            "kind": kind, "actor_id": "staff", "created_at": "2020-01-01T12:00:00+00:00",
            "payload": json.dumps(payload), **changes}


def reopen(target="p", prior="promised"):
    return action("r", "outcome_review", payload=json.dumps({
        "expected_outcome_id": target, "previous_status": prior,
        "resulting_status": "overdue", "confirmation": True, "note": "Reviewed history",
    }))


def test_replay_preserves_reopened_history_without_claiming_fulfillment():
    plan, issues = plan_invoice(invoice("disputed"), [action(), reopen(), action("d", "dispute")])
    assert issues == []
    assert plan["active_outcome_id"] == "d"
    assert plan["outcomes"] == [
        {"source_action_id": "p", "kind": "promise", "state": "reopened", "reopened_by_action_id": "r",
         "amount_cents": 5000, "promised_date": "2020-01-01"},
        {"source_action_id": "d", "kind": "dispute", "state": "under_review", "reopened_by_action_id": None},
    ]


@pytest.mark.parametrize("status,actions,code", [
    ("promised", [], "status_history_mismatch"),
    ("paid", [], "unknown_invoice_status"),
    ("overdue", [action()], "status_history_mismatch"),
    ("promised", [action(), action("p2")], "overlapping_outcomes"),
    ("overdue", [reopen()], "reopen_target_mismatch"),
    ("promised", [action(), reopen("wrong")], "reopen_target_mismatch"),
    ("promised", [action(), reopen(prior="disputed")], "invalid_reopen"),
    ("promised", [action(payload="{")], "invalid_outcome_payload"),
    ("promised", [action(payload="[]")], "invalid_outcome_payload"),
    ("promised", [action(actor_id="")], "missing_audit_identity"),
    ("promised", [action(created_at="invalid")], "invalid_audit_timestamp"),
    ("promised", [action(tenant_id="other")], "action_scope_mismatch"),
    ("overdue", [action(kind="future_kind")], "unknown_action_kind"),
    ("disputed", [action(kind="dispute", payload='{"reason":" "}')], "invalid_dispute"),
])
def test_ambiguous_history_never_produces_a_plan(status, actions, code):
    plan, issues = plan_invoice(invoice(status), actions)
    assert plan is None
    assert code in {issue["code"] for issue in issues}
    assert all(set(issue) == {"tenant_id", "invoice_id", "action_id", "code"} for issue in issues)


@pytest.mark.parametrize("changes", [
    {"amount_cents": True}, {"amount_cents": 0}, {"amount_cents": "5000"},
    {"amount_cents": 1.5}, {"amount_cents": 2**63}, {"promised_date": "2020-02-30"},
    {"promised_date": "20200101"}, {"promised_date": None}, {"note": ""},
])
def test_invalid_promise_is_blocked(changes):
    row = action()
    row["payload"] = json.dumps({**json.loads(row["payload"]), **changes})
    plan, issues = plan_invoice(invoice("promised"), [row])
    assert plan is None
    assert "invalid_promise" in {issue["code"] for issue in issues}


def test_tasks_do_not_become_outcomes_and_source_rows_are_not_mutated():
    rows = [action(), action("task", "followup"), reopen()]
    before = json.dumps(rows)
    plan, issues = plan_invoice(invoice(), rows)
    assert not issues
    assert plan["active_outcome_id"] is None
    assert len(plan["outcomes"]) == 1
    assert json.dumps(rows) == before


def test_snapshot_is_repeatable_preserves_db_and_uses_rowid_for_ties(tmp_path):
    path = seed_demo_database(tmp_path / "source.db")
    with sqlite3.connect(path) as db:
        for row in [action("z-promise"), reopen("z-promise"), action("a-dispute", "dispute")]:
            db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                       ("nova-tech", row["id"], "INV-8821", row["kind"], row["payload"], row["actor_id"], row["created_at"]))
        db.execute("UPDATE collect_invoices SET status='disputed' WHERE id='INV-8821'")
    original = path.read_bytes()
    report = inspect_database(path)
    assert report == inspect_database(path)
    assert report["ready"] is True
    assert report["invoice_count"] == report["ready_invoice_count"] == 3
    target = next(plan for plan in report["plans"] if plan["invoice_id"] == "INV-8821")
    assert target["active_outcome_id"] == "a-dispute"
    assert target["outcomes"][0]["source_action_id"] == "z-promise"
    assert path.read_bytes() == original


def test_same_invoice_and_action_ids_are_isolated_by_tenant_and_orphans_block(tmp_path):
    path = seed_demo_database(tmp_path / "tenant.db")
    with sqlite3.connect(path) as db:
        db.execute("INSERT INTO collect_invoices SELECT 'another',id,customer_name,description,amount_cents,"
                   "currency,due_date,po_number,'promised' FROM collect_invoices WHERE id='INV-8821'")
        row = action()
        db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                   ("another", row["id"], "INV-8821", row["kind"], row["payload"], row["actor_id"], row["created_at"]))
        db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                   ("orphan-tenant", row["id"], "INV-8821", row["kind"], row["payload"], row["actor_id"], row["created_at"]))
    report = inspect_database(path)
    assert not report["ready"]
    assert report["ready_invoice_count"] == 4
    assert report["issues"] == [{"tenant_id": "orphan-tenant", "invoice_id": "INV-8821",
                                 "action_id": "p", "code": "orphan_action"}]
    target = {plan["tenant_id"]: plan for plan in report["plans"] if plan["invoice_id"] == "INV-8821"}
    assert target["nova-tech"]["active_outcome_id"] is None
    assert target["another"]["active_outcome_id"] == "p"


def test_missing_database_not_created_and_wrong_schema_rejected(tmp_path):
    path = tmp_path / "missing.db"
    with pytest.raises(FileNotFoundError):
        inspect_database(path)
    assert not path.exists()
    with sqlite3.connect(path):
        pass
    with pytest.raises(sqlite3.OperationalError):
        inspect_database(path)


@pytest.mark.parametrize("status,exit_code", [("overdue", 0), ("promised", 2)])
def test_cli_exit_and_output_do_not_include_business_payload(tmp_path, monkeypatch, capsys, status, exit_code):
    path = seed_demo_database(tmp_path / "cli.db")
    with sqlite3.connect(path) as db:
        db.execute("UPDATE collect_invoices SET status=? WHERE id='INV-8821'", (status,))
    monkeypatch.setattr("sys.argv", ["backfill", "--source", str(path)])
    with pytest.raises(SystemExit) as result:
        main()
    assert result.value.code == exit_code
    output = capsys.readouterr().out
    report = json.loads(output)
    assert "plans" not in report
    assert "Atlas" not in output and "1480000" not in output


def test_real_staff_action_plans_without_rewriting_it(tmp_path):
    path = seed_demo_database(tmp_path / "staff.db")
    repo = CollectRepository(path)
    repo.record_action("nova-tech", "INV-8821", "promise", "promise",
                       {"amount_cents": 10000, "promised_date": "2099-01-01", "note": "Test promise"}, "staff")
    assert inspect_database(path)["ready"]
    assert repo.get_invoice("nova-tech", "INV-8821")["amount_cents"] == 1480000


def test_reads_committed_wal_without_checkpointing_or_missing_data(tmp_path):
    path = seed_demo_database(tmp_path / "wal.db")
    with sqlite3.connect(path) as writer:
        assert writer.execute("PRAGMA journal_mode=WAL").fetchone()[0] == "wal"
        writer.execute("PRAGMA wal_autocheckpoint=0")
        writer.execute("UPDATE collect_invoices SET status='promised' WHERE id='INV-8821'")
        writer.commit()
        assert not inspect_database(path)["ready"]
        # An uncommitted repair must not make the read-only snapshot ready.
        writer.execute("UPDATE collect_invoices SET status='overdue' WHERE id='INV-8821'")
        assert not inspect_database(path)["ready"]
        writer.rollback()


@pytest.mark.parametrize("balance", [0, -1, 1.5, True])
def test_invalid_balance_cannot_produce_ready_plan(balance):
    plan, issues = plan_invoice({**invoice(), "amount_cents": balance}, [])
    assert plan is None
    assert issues[0]["code"] == "invalid_legacy_balance"


def test_cli_missing_source_has_distinct_failure_exit(tmp_path, monkeypatch, capsys):
    path = tmp_path / "missing.db"
    monkeypatch.setattr("sys.argv", ["backfill", "--source", str(path)])
    with pytest.raises(SystemExit) as result:
        main()
    assert result.value.code == 1
    assert capsys.readouterr().err.startswith("Inspection failed:")
    assert not path.exists()
