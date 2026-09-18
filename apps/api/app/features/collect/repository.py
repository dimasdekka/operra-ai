"""Collect-owned tables in the existing SQLite database; never resets Care data."""
import json
from datetime import date, datetime, timezone

from app.storage.sqlite import SQLiteStore


class CollectRepository(SQLiteStore):
    def initialize_collect(self):
        with self._connection() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS collect_invoices (
                    tenant_id TEXT NOT NULL, id TEXT NOT NULL, customer_name TEXT NOT NULL,
                    description TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
                    currency TEXT NOT NULL, due_date TEXT NOT NULL, po_number TEXT NOT NULL,
                    status TEXT NOT NULL DEFAULT 'overdue', PRIMARY KEY(tenant_id, id)
                );
                CREATE TABLE IF NOT EXISTS collect_actions (
                    tenant_id TEXT NOT NULL, id TEXT NOT NULL, invoice_id TEXT NOT NULL,
                    kind TEXT NOT NULL, payload TEXT NOT NULL, actor_id TEXT NOT NULL,
                    created_at TEXT NOT NULL, PRIMARY KEY(tenant_id, id),
                    FOREIGN KEY(tenant_id, invoice_id) REFERENCES collect_invoices(tenant_id, id)
                );
                CREATE INDEX IF NOT EXISTS collect_actions_invoice ON collect_actions(tenant_id, invoice_id);
            """)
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
                "SELECT * FROM collect_invoices WHERE tenant_id=? ORDER BY due_date,id", (tenant_id,))]

    def get_invoice(self, tenant_id, invoice_id):
        with self._connection() as db:
            row = db.execute("SELECT * FROM collect_invoices WHERE tenant_id=? AND id=?", (tenant_id, invoice_id)).fetchone()
            if row is None:
                raise LookupError("Invoice not found")
            return dict(row)

    def actions(self, tenant_id, invoice_id):
        with self._connection() as db:
            rows = db.execute("SELECT * FROM collect_actions WHERE tenant_id=? AND invoice_id=? ORDER BY created_at,id",
                              (tenant_id, invoice_id)).fetchall()
            return [{**dict(row), "payload": json.loads(row["payload"])} for row in rows]

    def record_action(self, tenant_id, invoice_id, action_id, kind, payload, actor_id):
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            previous = db.execute("SELECT * FROM collect_actions WHERE tenant_id=? AND id=?", (tenant_id, action_id)).fetchone()
            if previous:
                if (previous["invoice_id"], previous["kind"], json.loads(previous["payload"]), previous["actor_id"]) != (invoice_id, kind, payload, actor_id):
                    raise ValueError("This request ID was already used for a different action")
                return {**dict(previous), "payload": json.loads(previous["payload"])}
            invoice = db.execute("SELECT * FROM collect_invoices WHERE tenant_id=? AND id=?", (tenant_id, invoice_id)).fetchone()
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
            db.execute("UPDATE collect_invoices SET status=? WHERE tenant_id=? AND id=?", (status, tenant_id, invoice_id))
            return {"tenant_id": tenant_id, "id": action_id, "invoice_id": invoice_id,
                    "kind": kind, "payload": payload, "actor_id": actor_id, "created_at": now}
