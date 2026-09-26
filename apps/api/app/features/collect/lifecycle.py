"""Transactional lifecycle writes; legacy status remains a compatibility contract.

Caller owns BEGIN IMMEDIATE, action insertion, status update and audit. Never
commit here. IDs reference the immutable action log, including reopen evidence.
"""
from app.features.collect.backfill import inspect_connection
from app.storage.migrations import MigrationError


def verify_lifecycle(db):
    """Fail closed on drift (including writes from a pre-v3 application).

    Caller supplies a consistent snapshot. Never repair drift automatically.
    """
    report = inspect_connection(db)
    if not report["ready"]:
        raise MigrationError("Collect outcome history is inconsistent; inspect a backup before recovery")
    expected_promises, expected_disputes = set(), set()
    for plan in report["plans"]:
        for outcome in plan["outcomes"]:
            identity = (plan["tenant_id"], plan["invoice_id"], outcome["source_action_id"])
            end = (outcome["state"], outcome["reopened_by_action_id"])
            if outcome["kind"] == "promise":
                expected_promises.add(identity + (outcome["amount_cents"], outcome["promised_date"]) + end)
            else:
                expected_disputes.add(identity + end)
    actual_promises = {tuple(row) for row in db.execute("SELECT tenant_id,invoice_id,source_action_id,amount_cents,promised_date,state,reopened_by_action_id FROM collect_promises")}
    actual_disputes = {tuple(row) for row in db.execute("SELECT tenant_id,invoice_id,source_action_id,state,reopened_by_action_id FROM collect_disputes")}
    if (actual_promises, actual_disputes) != (expected_promises, expected_disputes):
        raise MigrationError("Collect lifecycle storage differs from audit history; automatic repair refused")


def _require_transaction(db):
    if not db.in_transaction:
        raise RuntimeError("Lifecycle writes require the caller's transaction")


def record_outcome(db, tenant_id, invoice_id, action_id, kind, payload):
    _require_transaction(db)
    if kind not in {"promise", "dispute"}:
        raise ValueError("Only promises and disputes create lifecycle records")
    active = db.execute("""SELECT source_action_id FROM collect_promises
        WHERE tenant_id=? AND invoice_id=? AND state='recorded'
        UNION ALL SELECT source_action_id FROM collect_disputes
        WHERE tenant_id=? AND invoice_id=? AND state='under_review'""",
        (tenant_id, invoice_id, tenant_id, invoice_id)).fetchone()
    if active:
        raise ValueError("Invoice has an active lifecycle outcome; refresh before recording another")
    if kind == "promise":
        db.execute("INSERT INTO collect_promises VALUES (?,?,?,?,?,'recorded',NULL)",
                   (tenant_id, invoice_id, action_id, payload["amount_cents"], payload["promised_date"]))
    else:
        db.execute("INSERT INTO collect_disputes VALUES (?,?,?,'under_review',NULL)",
                   (tenant_id, invoice_id, action_id))


def reopen_outcome(db, tenant_id, invoice_id, expected_id, review_id, previous_status):
    _require_transaction(db)
    if previous_status == "promised":
        sql = "UPDATE collect_promises SET state='reopened',reopened_by_action_id=? WHERE tenant_id=? AND invoice_id=? AND source_action_id=? AND state='recorded'"
    elif previous_status == "disputed":
        sql = "UPDATE collect_disputes SET state='reopened',reopened_by_action_id=? WHERE tenant_id=? AND invoice_id=? AND source_action_id=? AND state='under_review'"
    else:
        raise ValueError("Only active outcomes can be reopened")
    if db.execute(sql, (review_id, tenant_id, invoice_id, expected_id)).rowcount != 1:
        raise ValueError("Invoice lifecycle changed or is inconsistent; refresh before reviewing")
