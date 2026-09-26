import json
from datetime import date, datetime, timezone

from app.storage.sqlite import SQLiteStore
from .schemas import Discovery, qualification


class SalesRepository(SQLiteStore):
    def initialize_sales(self, *, seed_demo=False) -> None:
        if seed_demo:
            from app.config import require_demo_mode
            require_demo_mode()
        with self._connection() as db:
            db.executescript("""
                CREATE TABLE IF NOT EXISTS sales_leads (
                    tenant_id TEXT NOT NULL, id TEXT NOT NULL, company_name TEXT NOT NULL,
                    contact_name TEXT NOT NULL, source TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'new',
                    revision INTEGER NOT NULL DEFAULT 0, score INTEGER NOT NULL DEFAULT 0,
                    recommendation TEXT NOT NULL DEFAULT 'Not assessed', discovery TEXT,
                    PRIMARY KEY(tenant_id,id)
                );
                CREATE TABLE IF NOT EXISTS sales_actions (
                    tenant_id TEXT NOT NULL, id TEXT NOT NULL, lead_id TEXT NOT NULL,
                    kind TEXT NOT NULL, payload TEXT NOT NULL, actor_id TEXT NOT NULL,
                    created_at TEXT NOT NULL, PRIMARY KEY(tenant_id,id),
                    FOREIGN KEY(tenant_id,lead_id) REFERENCES sales_leads(tenant_id,id)
                );
                CREATE INDEX IF NOT EXISTS sales_actions_lead ON sales_actions(tenant_id,lead_id);
            """)
            if not seed_demo:
                return
            db.executemany("""INSERT OR IGNORE INTO sales_leads
                (tenant_id,id,company_name,contact_name,source) VALUES ('nova-tech',?,?,?,?)""", [
                ("LEAD-301", "Pine & Paper", "Nadia Putri", "Website inquiry"),
                ("LEAD-302", "Beacon Logistics", "Evan Hartono", "Demo request"),
                ("LEAD-303", "Orbit Commerce", "Tara Wijaya", "Event inquiry"),
            ])

    @staticmethod
    def _lead(row) -> dict:
        return {**dict(row), "discovery": json.loads(row["discovery"]) if row["discovery"] else None}

    def list_leads(self, tenant_id: str) -> list[dict]:
        with self._connection() as db:
            return [self._lead(row) for row in db.execute("SELECT * FROM sales_leads WHERE tenant_id=? ORDER BY id", (tenant_id,))]

    def get_lead(self, tenant_id: str, lead_id: str) -> dict:
        with self._connection() as db:
            row = db.execute("SELECT * FROM sales_leads WHERE tenant_id=? AND id=?", (tenant_id, lead_id)).fetchone()
            if row is None:
                raise LookupError("Lead not found")
            return self._lead(row)

    def actions(self, tenant_id: str, lead_id: str) -> list[dict]:
        with self._connection() as db:
            return [{**dict(row), "payload": json.loads(row["payload"])} for row in db.execute(
                "SELECT * FROM sales_actions WHERE tenant_id=? AND lead_id=? ORDER BY created_at,id", (tenant_id, lead_id))]

    def record(self, tenant_id: str, lead_id: str, request_id: str, kind: str,
               payload: dict, actor_id: str, expected_revision: int) -> dict:
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            previous = db.execute("SELECT * FROM sales_actions WHERE tenant_id=? AND id=?", (tenant_id, request_id)).fetchone()
            if previous:
                if (previous["lead_id"], previous["kind"], json.loads(previous["payload"]), previous["actor_id"]) != (lead_id, kind, payload, actor_id):
                    raise ValueError("Request ID already used with different details")
                return {**dict(previous), "payload": json.loads(previous["payload"])}
            lead = db.execute("SELECT * FROM sales_leads WHERE tenant_id=? AND id=?", (tenant_id, lead_id)).fetchone()
            if lead is None:
                raise LookupError("Lead not found")
            if lead["revision"] != expected_revision:
                raise ValueError("This lead changed. Refresh and review the latest version before saving.")
            if kind == "discovery":
                discovery = Discovery.model_validate(payload)
                score, recommendation = qualification(discovery)
                db.execute("""UPDATE sales_leads SET discovery=?,score=?,recommendation=?,
                              status=CASE WHEN status='followup_requested' THEN status ELSE 'reviewed' END,revision=revision+1
                              WHERE tenant_id=? AND id=?""", (json.dumps(payload), score, recommendation, tenant_id, lead_id))
            elif kind == "followup":
                if not lead["discovery"]:
                    raise ValueError("Review discovery before requesting a follow-up")
                if json.loads(lead["discovery"])["buying_intent"] == "not_interested":
                    raise ValueError("This lead is not interested. Do not request outreach.")
                if date.fromisoformat(payload["due_date"]) < date.today():
                    raise ValueError("Follow-up date cannot be in the past")
                if lead["status"] == "followup_requested":
                    raise ValueError("A follow-up is already requested")
                db.execute("UPDATE sales_leads SET status='followup_requested',revision=revision+1 WHERE tenant_id=? AND id=?", (tenant_id, lead_id))
            elif kind == "followup_resolution":
                if lead["status"] != "followup_requested":
                    raise ValueError("There is no pending follow-up for this lead")
                target = db.execute(
                    "SELECT * FROM sales_actions WHERE tenant_id=? AND lead_id=? AND id=? AND kind='followup'",
                    (tenant_id, lead_id, payload["followup_id"]),
                ).fetchone()
                if target is None:
                    raise LookupError("Follow-up not found")
                resolutions = db.execute(
                    "SELECT payload FROM sales_actions WHERE tenant_id=? AND lead_id=? AND kind='followup_resolution'",
                    (tenant_id, lead_id),
                ).fetchall()
                if any(json.loads(row["payload"])["followup_id"] == payload["followup_id"] for row in resolutions):
                    raise ValueError("This follow-up has already been resolved")
                db.execute(
                    "UPDATE sales_leads SET status='reviewed',revision=revision+1 WHERE tenant_id=? AND id=?",
                    (tenant_id, lead_id),
                )
            else:
                raise ValueError("Unknown Sales action")
            now = datetime.now(timezone.utc).isoformat()
            db.execute("INSERT INTO sales_actions VALUES (?,?,?,?,?,?,?)", (tenant_id, request_id, lead_id, kind, json.dumps(payload), actor_id, now))
            return {"id": request_id, "lead_id": lead_id, "kind": kind, "payload": payload, "actor_id": actor_id, "created_at": now}
