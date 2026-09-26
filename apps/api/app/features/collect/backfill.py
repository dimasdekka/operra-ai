"""Read-only promise/dispute backfill planning, not a migration or release gate.

Run against an explicit backup: python -m app.features.collect.backfill --source backup.db
No records are repaired and no application startup/seed is invoked. A successful
plan must be revalidated inside the eventual migration transaction before use.
"""
import argparse
from contextlib import closing
from datetime import date, datetime
import json
from pathlib import Path
import sqlite3


OUTCOMES = {"promise": "promised", "dispute": "disputed"}
NON_OUTCOMES = {"followup", "correction", "escalation", "task_resolution"}


def _text(value):
    return isinstance(value, str) and bool(value.strip())


def _promise_valid(payload):
    amount = payload.get("amount_cents")
    day = payload.get("promised_date")
    if type(amount) is not int or not 0 < amount <= 2**63 - 1 or not isinstance(day, str):
        return False
    try:
        # Historical promises can be in the past; do not validate against today.
        return date.fromisoformat(day).isoformat() == day and _text(payload.get("note"))
    except ValueError:
        return False


def plan_invoice(invoice, actions):
    """Replay actions in the caller's SQL created_at,rowid order.

    Original actions stay the audit source. Plans carry their IDs, not copied
    free-text notes or invented actors. Any ambiguity discards this invoice's plan.
    This only validates outcome history, not task or payment lifecycle semantics.
    """
    issues, history = [], []
    active = None

    def issue(code, action_id=None):
        issues.append({"tenant_id": invoice["tenant_id"], "invoice_id": invoice["id"],
                       "action_id": action_id, "code": code})

    if invoice["status"] not in {"overdue", "promised", "disputed"}:
        issue("unknown_invoice_status")
    if type(invoice["amount_cents"]) is not int or invoice["amount_cents"] <= 0:
        issue("invalid_legacy_balance")
    for action in actions:
        action_id, kind = action["id"], action["kind"]
        if (action["tenant_id"], action["invoice_id"]) != (invoice["tenant_id"], invoice["id"]):
            issue("action_scope_mismatch", action_id)
            continue
        if kind in NON_OUTCOMES:
            continue
        if kind not in {*OUTCOMES, "outcome_review"}:
            issue("unknown_action_kind", action_id)
            continue
        if not _text(action["actor_id"]) or not _text(action_id):
            issue("missing_audit_identity", action_id)
        try:
            datetime.fromisoformat(action["created_at"])
        except (TypeError, ValueError):
            issue("invalid_audit_timestamp", action_id)
        try:
            payload = json.loads(action["payload"])
        except (TypeError, ValueError):
            issue("invalid_outcome_payload", action_id)
            continue
        if not isinstance(payload, dict):
            issue("invalid_outcome_payload", action_id)
            continue
        if kind in OUTCOMES:
            if active is not None:
                issue("overlapping_outcomes", action_id)
            if kind == "promise" and not _promise_valid(payload):
                issue("invalid_promise", action_id)
            if kind == "dispute" and not _text(payload.get("reason")):
                issue("invalid_dispute", action_id)
            active = {"source_action_id": action_id, "kind": kind,
                      "state": "recorded" if kind == "promise" else "under_review",
                      "reopened_by_action_id": None}
            if kind == "promise":
                active.update(amount_cents=payload.get("amount_cents"), promised_date=payload.get("promised_date"))
            history.append(active)
        else:
            if active is None or payload.get("expected_outcome_id") != active["source_action_id"]:
                issue("reopen_target_mismatch", action_id)
                continue
            if (payload.get("previous_status") != OUTCOMES[active["kind"]]
                    or payload.get("resulting_status") != "overdue"
                    or payload.get("confirmation") is not True or not _text(payload.get("note"))):
                issue("invalid_reopen", action_id)
                continue
            # Reopened is deliberately not paid, fulfilled, resolved, or cancelled.
            active.update(state="reopened", reopened_by_action_id=action_id)
            active = None
    expected = OUTCOMES[active["kind"]] if active else "overdue"
    if invoice["status"] != expected:
        issue("status_history_mismatch")
    if issues:
        return None, issues
    return {"tenant_id": invoice["tenant_id"], "invoice_id": invoice["id"],
            "active_outcome_id": active["source_action_id"] if active else None,
            "outcomes": history}, []


def inspect_database(source: Path | str):
    """Inspect a single consistent snapshot without creating a missing database."""
    source = Path(source).resolve(strict=True)
    if not source.is_file():
        raise ValueError("Source must be an existing database file")
    with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as db:
        db.row_factory = sqlite3.Row
        db.execute("PRAGMA query_only=ON")
        db.execute("BEGIN")
        if [row[0] for row in db.execute("PRAGMA quick_check")] != ["ok"]:
            raise ValueError("Database integrity check failed")
        return inspect_connection(db)


def inspect_connection(db):
    """Use the caller's snapshot without changing its transaction or row factory."""
    def rows(sql):
        cursor = db.execute(sql)
        names = [column[0] for column in cursor.description]
        return [dict(zip(names, row)) for row in cursor]

    invoices = rows("SELECT tenant_id,id,status,amount_cents FROM collect_invoices ORDER BY tenant_id,id")
    # One ordered scan avoids a full action-table scan for each invoice.
    actions_by_invoice = {}
    for row in rows("SELECT * FROM collect_actions ORDER BY tenant_id,invoice_id,created_at,rowid"):
        actions_by_invoice.setdefault((row["tenant_id"], row["invoice_id"]), []).append(row)
    plans, issues = [], []
    for invoice in invoices:
        actions = actions_by_invoice.pop((invoice["tenant_id"], invoice["id"]), [])
        plan, problems = plan_invoice(invoice, actions)
        issues.extend(problems)
        if plan is not None:
            plans.append(plan)
    for actions in actions_by_invoice.values():
        for action in actions:
            issues.append({"tenant_id": action["tenant_id"], "invoice_id": action["invoice_id"],
                           "action_id": action["id"], "code": "orphan_action"})
    return {"ready": not issues, "invoice_count": len(invoices),
            "ready_invoice_count": len(plans), "plans": plans, "issues": issues}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", required=True, type=Path)
    args = parser.parse_args()
    try:
        report = inspect_database(args.source)
    except (OSError, ValueError, sqlite3.Error):
        # Do not echo database payloads or source paths to shared terminal logs.
        parser.exit(1, "Inspection failed: check the source path, SQLite integrity and Collect schema.\n")
    # Terminal output deliberately excludes amounts, notes and customer details.
    print(json.dumps({key: value for key, value in report.items() if key != "plans"}, indent=2))
    raise SystemExit(0 if report["ready"] else 2)


if __name__ == "__main__":
    main()
