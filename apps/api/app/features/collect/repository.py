"""Collect-owned tables in the existing SQLite database; never resets Care data."""
import json
from datetime import date, datetime, timezone

from app.storage.sqlite import SQLiteStore
from app.storage.migrations import migrate
from app.features.collect.migrations import COLLECT_MIGRATIONS, COLLECT_VALIDATORS
from app.features.collect.lifecycle import record_outcome, verify_lifecycle


class CollectRepository(SQLiteStore):
    def initialize_collect(self, *, seed_demo=False):
        if seed_demo:
            from app.config import require_demo_mode
            require_demo_mode()
        with self._connection() as db:
            migrate(db, "collect", COLLECT_MIGRATIONS, validators=COLLECT_VALIDATORS)
            db.execute("BEGIN IMMEDIATE")
            verify_lifecycle(db)
            if not seed_demo:
                return
            db.executemany("""INSERT OR IGNORE INTO collect_invoices
                (tenant_id,id,customer_name,description,amount_cents,currency,due_date,po_number)
                VALUES ('nova-tech',?,?,?,?,?,?,?)""", [
                ("INV-8821", "Atlas Studio", "Annual workspace equipment contract", 1480000, "USD", "2026-08-23", "PO-2048"),
                ("INV-8822", "Luma Retail", "Store equipment delivery", 325000, "USD", "2026-08-28", "PO-2076"),
                ("INV-8823", "Northstar Labs", "Quarterly support subscription", 86000, "USD", "2026-09-01", "PO-2081"),
            ])

    def list_invoices(self, tenant_id):
        with self._connection() as db:
            return [dict(row) for row in db.execute(
                "SELECT * FROM collect_invoice_states WHERE tenant_id=? ORDER BY due_date,id", (tenant_id,))]

    def get_invoice(self, tenant_id, invoice_id):
        with self._connection() as db:
            row = db.execute("SELECT * FROM collect_invoice_states WHERE tenant_id=? AND id=?", (tenant_id, invoice_id)).fetchone()
            if row is None:
                raise LookupError("Invoice not found")
            return dict(row)

    def actions(self, tenant_id, invoice_id):
        with self._connection() as db:
            rows = db.execute("SELECT * FROM collect_actions WHERE tenant_id=? AND invoice_id=? ORDER BY created_at,rowid",
                              (tenant_id, invoice_id)).fetchall()
            return [{**dict(row), "payload": json.loads(row["payload"])} for row in rows]

    def open_tasks(self, tenant_id):
        """Return unresolved staff tasks with their current invoice snapshot.

        Task state is derived from the append-only action log. The browser never
        decides whether a task is open, which keeps the queue consistent after
        refreshes, retries, and work performed by another Finance employee.
        """
        with self._connection() as db:
            rows = db.execute(
                """
                SELECT task.*, invoice.customer_name, invoice.description,
                       invoice.amount_cents, invoice.currency, invoice.due_date,
                       invoice.po_number, invoice.status AS invoice_status,
                       invoice.balance_status, invoice.promise_status, invoice.dispute_status
                FROM collect_actions AS task
                JOIN collect_invoice_states AS invoice
                  ON invoice.tenant_id = task.tenant_id
                 AND invoice.id = task.invoice_id
                WHERE task.tenant_id = ?
                  AND task.kind IN ('followup', 'correction', 'escalation')
                  AND NOT EXISTS (
                      SELECT 1
                      FROM collect_actions AS resolution
                      WHERE resolution.tenant_id = task.tenant_id
                        AND resolution.invoice_id = task.invoice_id
                        AND resolution.kind = 'task_resolution'
                        AND json_extract(resolution.payload, '$.task_id') = task.id
                  )
                ORDER BY CASE WHEN task.kind = 'followup' THEN 0 ELSE 1 END,
                         json_extract(task.payload, '$.due_date'), task.created_at, task.id
                """,
                (tenant_id,),
            ).fetchall()
            return [
                {
                    "task": {
                        **{key: dict(row)[key] for key in ("id", "invoice_id", "kind", "actor_id", "created_at")},
                        "payload": json.loads(row["payload"]),
                    },
                    "invoice": {
                        "id": row["invoice_id"],
                        "status": row["invoice_status"],
                        **{key: row[key] for key in (
                            "customer_name", "description", "amount_cents",
                            "currency", "due_date", "po_number",
                            "balance_status", "promise_status", "dispute_status",
                        )},
                    },
                }
                for row in rows
            ]

    def record_action(self, tenant_id, invoice_id, action_id, kind, payload, actor_id):
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            previous = db.execute("SELECT * FROM collect_actions WHERE tenant_id=? AND id=?", (tenant_id, action_id)).fetchone()
            if previous:
                if (previous["invoice_id"], previous["kind"], json.loads(previous["payload"]), previous["actor_id"]) != (invoice_id, kind, payload, actor_id):
                    raise ValueError("This request ID was already used for a different action")
                return {**dict(previous), "payload": json.loads(previous["payload"])}
            invoice = db.execute("SELECT * FROM collect_invoice_states WHERE tenant_id=? AND id=?", (tenant_id, invoice_id)).fetchone()
            if invoice is None:
                raise LookupError("Invoice not found")
            if kind in {"promise", "dispute"} and invoice["status"] != "overdue":
                raise ValueError("This invoice already has a recorded outcome. Finance review is required before another outcome.")
            if kind == "promise":
                if payload["amount_cents"] > invoice["amount_cents"]:
                    raise ValueError("Promise cannot exceed the outstanding invoice amount")
                if date.fromisoformat(payload["promised_date"]) < date.today():
                    raise ValueError("Promise date cannot be in the past")
                status = "promised"
            elif kind == "dispute":
                status = "disputed"
            elif kind == "followup":
                if date.fromisoformat(payload["due_date"]) < date.today():
                    raise ValueError("Follow-up date cannot be in the past")
                status = invoice["status"]
            elif kind in {"correction", "escalation"}:
                status = invoice["status"]
            elif kind == "task_resolution":
                task = db.execute("SELECT kind FROM collect_actions WHERE tenant_id=? AND invoice_id=? AND id=?",
                                  (tenant_id, invoice_id, payload["task_id"])).fetchone()
                if task is None:
                    raise LookupError("Collection task not found")
                if task["kind"] not in {"followup", "correction", "escalation"}:
                    raise ValueError("Only internal collection tasks can be closed")
                if payload["status"] not in {"completed", "cancelled"}:
                    raise ValueError("Invalid task resolution")
                resolutions = db.execute("SELECT payload FROM collect_actions WHERE tenant_id=? AND invoice_id=? AND kind='task_resolution'",
                                         (tenant_id, invoice_id)).fetchall()
                if any(json.loads(row["payload"])["task_id"] == payload["task_id"] for row in resolutions):
                    raise ValueError("This task is already closed. Refresh its history.")
                # Closing a staff task is not payment or an invoice correction.
                status = invoice["status"]
            else:
                raise ValueError("Unknown collection action")
            now = datetime.now(timezone.utc).isoformat()
            db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                       (tenant_id, action_id, invoice_id, kind, json.dumps(payload), actor_id, now))
            if kind in {"promise", "dispute"}:
                record_outcome(db, tenant_id, invoice_id, action_id, kind, payload)
            db.execute("UPDATE collect_invoices SET status=? WHERE tenant_id=? AND id=?", (status, tenant_id, invoice_id))
            return {"tenant_id": tenant_id, "id": action_id, "invoice_id": invoice_id,
                    "kind": kind, "payload": payload, "actor_id": actor_id, "created_at": now}
