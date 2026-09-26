from __future__ import annotations

import json
import re
import sqlite3
from contextlib import contextmanager
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Iterator, Protocol
from app.storage.sqlite import SQLiteStore

from app.domain.models import (
    Conversation,
    Customer,
    Handoff,
    Order,
    Refund,
    SupportTicket,
    Tenant,
    ToolExecutionRecord,
)


class CompanyRepository(Protocol):
    def get_tenant_by_slug(self, slug: str) -> Tenant | None: ...

    def identify_customer(
        self,
        tenant_id: str,
        name: str,
        reference: str,
    ) -> Customer | None: ...

    def get_customer(self, tenant_id: str, customer_id: str) -> Customer | None: ...

    def list_customers(self, tenant_id: str) -> list[Customer]: ...

    def get_order_for_customer(self, tenant_id: str, customer_id: str) -> Order | None: ...

    def get_refund_for_order(self, tenant_id: str, order_id: str) -> Refund | None: ...

    def create_conversation(
        self,
        conversation_id: str,
        tenant_id: str,
        customer_id: str,
        channel: str,
        surface: str,
    ) -> Conversation: ...

    def add_message(
        self,
        conversation_id: str,
        tenant_id: str,
        speaker: str,
        text: str,
    ) -> None: ...

    def update_conversation(
        self,
        conversation_id: str,
        tenant_id: str,
        status: str,
        severity: str,
        summary: str,
    ) -> None: ...

    def list_conversations(self, tenant_id: str) -> list[Conversation]: ...

    def create_ticket(
        self,
        tenant_id: str,
        conversation_id: str,
        customer_id: str,
        title: str,
        status: str,
        priority: str,
    ) -> SupportTicket: ...

    def create_handoff(
        self,
        tenant_id: str,
        conversation_id: str,
        customer_id: str,
        channel: str,
        reason: str,
        priority: str,
    ) -> Handoff: ...

    def get_handoff(self, tenant_id: str, handoff_id: str) -> Handoff | None: ...

    def list_handoffs(self, tenant_id: str) -> list[Handoff]: ...

    def accept_handoff(
        self,
        tenant_id: str,
        handoff_id: str,
        user_id: str,
        user_name: str,
    ) -> Handoff | None: ...

    def resolve_handoff(self, tenant_id: str, handoff_id: str) -> Handoff | None: ...

    def save_tool_execution(self, record: ToolExecutionRecord) -> None: ...

    def get_tool_execution(self, call_id: str) -> ToolExecutionRecord | None: ...

    def list_tool_executions(self, session_id: str) -> list[ToolExecutionRecord]: ...


class SQLiteCompanyRepository(SQLiteStore):
    @staticmethod
    def _ensure_column(
        connection: sqlite3.Connection,
        table: str,
        column: str,
        definition: str,
    ) -> None:
        columns = {
            row["name"] for row in connection.execute(f"PRAGMA table_info({table})")
        }
        if column not in columns:
            connection.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")

    def initialize(self) -> None:
        with self._connection() as connection:
            connection.execute("""CREATE TABLE IF NOT EXISTS care_context_versions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                tenant_id TEXT NOT NULL,
                payload TEXT NOT NULL,
                published INTEGER NOT NULL,
                actor_id TEXT NOT NULL,
                created_at TEXT NOT NULL
            )""")
            connection.executescript(
                """
                CREATE TABLE IF NOT EXISTS tenants (
                    id TEXT PRIMARY KEY,
                    slug TEXT NOT NULL UNIQUE,
                    name TEXT NOT NULL,
                    support_name TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS customers (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL DEFAULT 'nova-tech',
                    name TEXT NOT NULL,
                    email TEXT NOT NULL,
                    phone TEXT NOT NULL DEFAULT '',
                    segment TEXT NOT NULL DEFAULT 'Standard',
                    verification_code TEXT NOT NULL DEFAULT ''
                );

                CREATE TABLE IF NOT EXISTS orders (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL DEFAULT 'nova-tech',
                    customer_id TEXT NOT NULL REFERENCES customers(id),
                    status TEXT NOT NULL,
                    item_summary TEXT NOT NULL,
                    total_cents INTEGER NOT NULL,
                    currency TEXT NOT NULL,
                    ordered_at TEXT NOT NULL,
                    returned_at TEXT
                );

                CREATE TABLE IF NOT EXISTS refunds (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL DEFAULT 'nova-tech',
                    order_id TEXT NOT NULL UNIQUE REFERENCES orders(id),
                    status TEXT NOT NULL,
                    amount_cents INTEGER NOT NULL,
                    currency TEXT NOT NULL,
                    initiated_at TEXT NOT NULL,
                    expected_by TEXT NOT NULL,
                    destination TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS conversations (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL,
                    customer_id TEXT NOT NULL REFERENCES customers(id),
                    channel TEXT NOT NULL,
                    surface TEXT NOT NULL,
                    status TEXT NOT NULL,
                    severity TEXT NOT NULL,
                    summary TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS messages (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    conversation_id TEXT NOT NULL REFERENCES conversations(id),
                    tenant_id TEXT NOT NULL,
                    speaker TEXT NOT NULL,
                    text TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS tickets (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL,
                    conversation_id TEXT NOT NULL REFERENCES conversations(id),
                    customer_id TEXT NOT NULL REFERENCES customers(id),
                    title TEXT NOT NULL,
                    status TEXT NOT NULL,
                    priority TEXT NOT NULL,
                    created_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS handoffs (
                    id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL,
                    conversation_id TEXT NOT NULL UNIQUE REFERENCES conversations(id),
                    customer_id TEXT NOT NULL REFERENCES customers(id),
                    channel TEXT NOT NULL,
                    status TEXT NOT NULL,
                    priority TEXT NOT NULL,
                    reason TEXT NOT NULL,
                    assigned_user_id TEXT,
                    assigned_user_name TEXT,
                    created_at TEXT NOT NULL,
                    accepted_at TEXT
                );

                CREATE TABLE IF NOT EXISTS tool_executions (
                    call_id TEXT PRIMARY KEY,
                    tenant_id TEXT NOT NULL DEFAULT 'nova-tech',
                    session_id TEXT NOT NULL,
                    agent_id TEXT NOT NULL,
                    tool_name TEXT NOT NULL,
                    arguments_json TEXT NOT NULL,
                    result_json TEXT,
                    status TEXT NOT NULL,
                    error TEXT,
                    started_at TEXT NOT NULL,
                    completed_at TEXT NOT NULL
                );
                """
            )

            # Small, explicit migration path for the existing deterministic database.
            self._ensure_column(connection, "customers", "tenant_id", "TEXT NOT NULL DEFAULT 'nova-tech'")
            self._ensure_column(connection, "customers", "phone", "TEXT NOT NULL DEFAULT ''")
            self._ensure_column(connection, "customers", "segment", "TEXT NOT NULL DEFAULT 'Standard'")
            self._ensure_column(connection, "customers", "verification_code", "TEXT NOT NULL DEFAULT ''")
            self._ensure_column(connection, "orders", "tenant_id", "TEXT NOT NULL DEFAULT 'nova-tech'")
            self._ensure_column(connection, "refunds", "tenant_id", "TEXT NOT NULL DEFAULT 'nova-tech'")
            self._ensure_column(connection, "tool_executions", "tenant_id", "TEXT NOT NULL DEFAULT 'nova-tech'")

            connection.execute(
                """
                INSERT OR IGNORE INTO tenants (id, slug, name, support_name)
                VALUES ('nova-tech', 'novatech', 'NovaTech', 'NovaTech Customer Care')
                """
            )
            connection.executescript(
                """
                CREATE INDEX IF NOT EXISTS idx_customers_tenant ON customers(tenant_id);
                CREATE INDEX IF NOT EXISTS idx_conversations_tenant ON conversations(tenant_id, updated_at);
                CREATE INDEX IF NOT EXISTS idx_handoffs_tenant ON handoffs(tenant_id, status, created_at);
                CREATE INDEX IF NOT EXISTS idx_tool_executions_session ON tool_executions(session_id, started_at);
                """
            )

    def reset_and_seed(self) -> None:
        from app.config import require_demo_mode
        require_demo_mode()
        self.initialize()
        with self._connection() as connection:
            for table in (
                "handoffs",
                "tickets",
                "messages",
                "conversations",
                "tool_executions",
                "refunds",
                "orders",
                "customers",
            ):
                connection.execute(f"DELETE FROM {table}")

            connection.execute(
                """
                INSERT OR REPLACE INTO tenants (id, slug, name, support_name)
                VALUES (?, ?, ?, ?)
                """,
                ("nova-tech", "novatech", "NovaTech", "NovaTech Customer Care"),
            )
            connection.executemany(
                """
                INSERT INTO customers (
                    id, tenant_id, name, email, phone, segment, verification_code
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("CUS-1047", "nova-tech", "Maya Pranoto", "maya.pranoto@example.com", "+62 812 4400 1047", "NovaPlus", "4821"),
                    ("CUS-2091", "nova-tech", "Rina Setiawan", "rina.setiawan@example.com", "+62 812 4400 2091", "Business", "7712"),
                    ("CUS-3308", "nova-tech", "Budi Santoso", "budi.santoso@example.com", "+62 812 4400 3308", "Standard", "3308"),
                ],
            )
            connection.executemany(
                """
                INSERT INTO orders (
                    id, tenant_id, customer_id, status, item_summary, total_cents,
                    currency, ordered_at, returned_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    ("ORD-4821", "nova-tech", "CUS-1047", "returned", "NovaBook Air 13-inch", 129900, "USD", "2026-08-05T09:15:00+00:00", "2026-08-19T14:30:00+00:00"),
                    ("ORD-7712", "nova-tech", "CUS-2091", "delivered", "NovaPhone Pro", 89900, "USD", "2026-08-17T11:20:00+00:00", None),
                ],
            )
            connection.execute(
                """
                INSERT INTO refunds (
                    id, tenant_id, order_id, status, amount_cents, currency,
                    initiated_at, expected_by, destination
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                ("REF-8821", "nova-tech", "ORD-4821", "processed", 129900, "USD", "2026-08-22T08:45:00+00:00", "2026-08-28", "Visa ending in 4242"),
            )

    def get_tenant_by_slug(self, slug: str) -> Tenant | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM tenants WHERE slug = ?",
                (slug.strip().lower(),),
            ).fetchone()
        return self._tenant_from_row(row) if row else None

    def identify_customer(
        self,
        tenant_id: str,
        name: str,
        reference: str,
    ) -> Customer | None:
        normalized_name = " ".join(name.strip().lower().split())
        normalized = reference.strip().lower()
        # Normalize formatting only, never fuzzy-match names, email, or digits.
        order_match = re.fullmatch(r"o\s*r\s*d[\s\-–—]*(\d(?:\s*\d)*)", normalized)
        order_reference = (
            "ord-" + re.sub(r"\s+", "", order_match.group(1))
            if order_match else normalized
        )
        with self._connection() as connection:
            row = connection.execute(
                """
                SELECT customers.* FROM customers
                WHERE customers.tenant_id = ?
                  AND lower(trim(customers.name)) = ?
                  AND (
                    lower(customers.email) = ?
                    OR lower(customers.phone) = ?
                    OR lower(customers.id) = ?
                    OR EXISTS (
                        SELECT 1 FROM orders
                        WHERE orders.tenant_id = customers.tenant_id
                          AND orders.customer_id = customers.id
                          AND lower(orders.id) = ?
                    )
                  )
                LIMIT 1
                """,
                (
                    tenant_id,
                    normalized_name,
                    normalized,
                    normalized,
                    normalized,
                    order_reference,
                ),
            ).fetchone()
        return self._customer_from_row(row) if row else None

    def save_care_context(self, tenant_id: str, payload: dict, published: bool, actor_id: str, merge: bool = False) -> int:
        with self._connection() as connection:
            connection.execute("BEGIN IMMEDIATE")
            if merge:
                row = connection.execute(
                    "SELECT payload FROM care_context_versions WHERE tenant_id=? ORDER BY id DESC LIMIT 1",
                    (tenant_id,),
                ).fetchone()
                payload = {**(json.loads(row["payload"]) if row else {}), **payload}
            cursor = connection.execute(
                "INSERT INTO care_context_versions (tenant_id,payload,published,actor_id,created_at) VALUES (?,?,?,?,?)",
                (tenant_id, json.dumps(payload), int(published), actor_id, datetime.now(timezone.utc).isoformat()),
            )
            return cursor.lastrowid

    def get_care_context(self, tenant_id: str, published_only: bool = False) -> dict | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM care_context_versions WHERE tenant_id=? AND (?=0 OR published=1) ORDER BY id DESC LIMIT 1",
                (tenant_id, int(published_only)),
            ).fetchone()
        return {**dict(row), "payload": json.loads(row["payload"])} if row else None

    def get_customer(self, tenant_id: str, customer_id: str) -> Customer | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM customers WHERE tenant_id = ? AND id = ?",
                (tenant_id, customer_id),
            ).fetchone()
        return self._customer_from_row(row) if row else None

    def list_customers(self, tenant_id: str) -> list[Customer]:
        with self._connection() as connection:
            rows = connection.execute(
                "SELECT * FROM customers WHERE tenant_id = ? ORDER BY name ASC",
                (tenant_id,),
            ).fetchall()
        return [self._customer_from_row(row) for row in rows]

    def get_order_for_customer(self, tenant_id: str, customer_id: str) -> Order | None:
        with self._connection() as connection:
            row = connection.execute(
                """
                SELECT * FROM orders
                WHERE tenant_id = ? AND customer_id = ?
                ORDER BY ordered_at DESC
                LIMIT 1
                """,
                (tenant_id, customer_id),
            ).fetchone()
        return self._order_from_row(row) if row else None

    def get_refund_for_order(self, tenant_id: str, order_id: str) -> Refund | None:
        with self._connection() as connection:
            row = connection.execute(
                "SELECT * FROM refunds WHERE tenant_id = ? AND order_id = ?",
                (tenant_id, order_id),
            ).fetchone()
        return self._refund_from_row(row) if row else None

    def create_conversation(self, conversation_id: str, tenant_id: str, customer_id: str, channel: str, surface: str) -> Conversation:
        now = utc_now().isoformat()
        with self._connection() as connection:
            connection.execute(
                """
                INSERT INTO conversations (
                    id, tenant_id, customer_id, channel, surface, status,
                    severity, summary, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'open', 'normal', 'Conversation started', ?, ?)
                """,
                (conversation_id, tenant_id, customer_id, channel, surface, now, now),
            )
        conversation = self.get_conversation(tenant_id, conversation_id)
        if conversation is None:
            raise RuntimeError("Conversation could not be created")
        return conversation

    def get_conversation(self, tenant_id: str, conversation_id: str) -> Conversation | None:
        with self._connection() as connection:
            row = connection.execute(
                """
                SELECT conversations.*, customers.name AS customer_name
                FROM conversations
                JOIN customers ON customers.id = conversations.customer_id
                WHERE conversations.tenant_id = ? AND conversations.id = ?
                """,
                (tenant_id, conversation_id),
            ).fetchone()
        return self._conversation_from_row(row) if row else None

    def list_messages(self, tenant_id: str, conversation_id: str) -> list[dict]:
        with self._connection() as connection:
            rows = connection.execute(
                "SELECT speaker, text, created_at FROM messages WHERE tenant_id = ? AND conversation_id = ? ORDER BY id",
                (tenant_id, conversation_id),
            ).fetchall()
        return [dict(row) for row in rows]

    def add_message(self, conversation_id: str, tenant_id: str, speaker: str, text: str) -> None:
        now = utc_now().isoformat()
        with self._connection() as connection:
            connection.execute(
                """
                INSERT INTO messages (conversation_id, tenant_id, speaker, text, created_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (conversation_id, tenant_id, speaker, text, now),
            )
            connection.execute(
                "UPDATE conversations SET updated_at = ? WHERE id = ? AND tenant_id = ?",
                (now, conversation_id, tenant_id),
            )

    def update_conversation(self, conversation_id: str, tenant_id: str, status: str, severity: str, summary: str) -> None:
        with self._connection() as connection:
            connection.execute(
                """
                UPDATE conversations
                SET status = ?, severity = ?, summary = ?, updated_at = ?
                WHERE id = ? AND tenant_id = ?
                """,
                (status, severity, summary, utc_now().isoformat(), conversation_id, tenant_id),
            )

    def list_conversations(self, tenant_id: str) -> list[Conversation]:
        with self._connection() as connection:
            rows = connection.execute(
                """
                SELECT conversations.*, customers.name AS customer_name
                FROM conversations
                JOIN customers ON customers.id = conversations.customer_id
                WHERE conversations.tenant_id = ?
                ORDER BY conversations.updated_at DESC
                LIMIT 30
                """,
                (tenant_id,),
            ).fetchall()
        return [self._conversation_from_row(row) for row in rows]

    def create_ticket(self, tenant_id: str, conversation_id: str, customer_id: str, title: str, status: str, priority: str) -> SupportTicket:
        with self._connection() as connection:
            count = connection.execute(
                "SELECT COUNT(*) AS count FROM tickets WHERE tenant_id = ?",
                (tenant_id,),
            ).fetchone()["count"]
            ticket_id = f"TKT-{count + 1:04d}"
            now = utc_now().isoformat()
            connection.execute(
                """
                INSERT INTO tickets (
                    id, tenant_id, conversation_id, customer_id, title,
                    status, priority, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (ticket_id, tenant_id, conversation_id, customer_id, title, status, priority, now),
            )
        return SupportTicket(ticket_id, tenant_id, conversation_id, customer_id, title, status, priority, datetime.fromisoformat(now))

    def create_handoff(self, tenant_id: str, conversation_id: str, customer_id: str, channel: str, reason: str, priority: str) -> Handoff:
        with self._connection() as connection:
            existing = connection.execute(
                "SELECT id FROM handoffs WHERE tenant_id = ? AND conversation_id = ?",
                (tenant_id, conversation_id),
            ).fetchone()
            if existing:
                handoff_id = existing["id"]
            else:
                count = connection.execute(
                    "SELECT COUNT(*) AS count FROM handoffs WHERE tenant_id = ?",
                    (tenant_id,),
                ).fetchone()["count"]
                handoff_id = f"HND-{count + 1:04d}"
                now = utc_now().isoformat()
                connection.execute(
                    """
                    INSERT INTO handoffs (
                        id, tenant_id, conversation_id, customer_id, channel,
                        status, priority, reason, created_at
                    ) VALUES (?, ?, ?, ?, ?, 'waiting', ?, ?, ?)
                    """,
                    (handoff_id, tenant_id, conversation_id, customer_id, channel, priority, reason, now),
                )
        handoff = self.get_handoff(tenant_id, handoff_id)
        if handoff is None:
            raise RuntimeError("Handoff could not be created")
        return handoff

    def get_handoff(self, tenant_id: str, handoff_id: str) -> Handoff | None:
        with self._connection() as connection:
            row = connection.execute(
                """
                SELECT handoffs.*, customers.name AS customer_name
                FROM handoffs
                JOIN customers ON customers.id = handoffs.customer_id
                WHERE handoffs.tenant_id = ? AND handoffs.id = ?
                """,
                (tenant_id, handoff_id),
            ).fetchone()
        return self._handoff_from_row(row) if row else None

    def list_handoffs(self, tenant_id: str) -> list[Handoff]:
        with self._connection() as connection:
            rows = connection.execute(
                """
                SELECT handoffs.*, customers.name AS customer_name
                FROM handoffs
                JOIN customers ON customers.id = handoffs.customer_id
                WHERE handoffs.tenant_id = ?
                ORDER BY CASE handoffs.status WHEN 'waiting' THEN 0 WHEN 'assigned' THEN 1 ELSE 2 END,
                         handoffs.created_at DESC
                LIMIT 30
                """,
                (tenant_id,),
            ).fetchall()
        return [self._handoff_from_row(row) for row in rows]

    def accept_handoff(self, tenant_id: str, handoff_id: str, user_id: str, user_name: str) -> Handoff | None:
        with self._connection() as connection:
            connection.execute(
                """
                UPDATE handoffs
                SET status = 'assigned', assigned_user_id = ?, assigned_user_name = ?, accepted_at = ?
                WHERE id = ? AND tenant_id = ? AND status = 'waiting'
                """,
                (user_id, user_name, utc_now().isoformat(), handoff_id, tenant_id),
            )
        return self.get_handoff(tenant_id, handoff_id)

    def resolve_handoff(self, tenant_id: str, handoff_id: str) -> Handoff | None:
        with self._connection() as connection:
            connection.execute(
                "UPDATE handoffs SET status = 'resolved' WHERE id = ? AND tenant_id = ? AND status = 'assigned'",
                (handoff_id, tenant_id),
            )
        return self.get_handoff(tenant_id, handoff_id)

    def save_tool_execution(self, record: ToolExecutionRecord) -> None:
        with self._connection() as connection:
            connection.execute(
                """
                INSERT INTO tool_executions (
                    call_id, tenant_id, session_id, agent_id, tool_name,
                    arguments_json, result_json, status, error, started_at, completed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    record.call_id,
                    record.tenant_id,
                    record.session_id,
                    record.agent_id,
                    record.tool_name,
                    json.dumps(record.arguments, sort_keys=True),
                    json.dumps(record.result, sort_keys=True) if record.result else None,
                    record.status,
                    record.error,
                    record.started_at.isoformat(),
                    record.completed_at.isoformat(),
                ),
            )

    def get_tool_execution(self, call_id: str) -> ToolExecutionRecord | None:
        with self._connection() as connection:
            row = connection.execute("SELECT * FROM tool_executions WHERE call_id = ?", (call_id,)).fetchone()
        return self._execution_from_row(row) if row else None

    def list_tool_executions(self, session_id: str) -> list[ToolExecutionRecord]:
        with self._connection() as connection:
            rows = connection.execute(
                "SELECT * FROM tool_executions WHERE session_id = ? ORDER BY started_at ASC",
                (session_id,),
            ).fetchall()
        return [self._execution_from_row(row) for row in rows]

    @staticmethod
    def _tenant_from_row(row: sqlite3.Row) -> Tenant:
        return Tenant(row["id"], row["slug"], row["name"], row["support_name"])

    @staticmethod
    def _customer_from_row(row: sqlite3.Row) -> Customer:
        return Customer(row["id"], row["tenant_id"], row["name"], row["email"], row["phone"], row["segment"])

    @staticmethod
    def _order_from_row(row: sqlite3.Row) -> Order:
        return Order(
            id=row["id"], tenant_id=row["tenant_id"], customer_id=row["customer_id"], status=row["status"],
            item_summary=row["item_summary"], total_cents=row["total_cents"], currency=row["currency"],
            ordered_at=datetime.fromisoformat(row["ordered_at"]),
            returned_at=datetime.fromisoformat(row["returned_at"]) if row["returned_at"] else None,
        )

    @staticmethod
    def _refund_from_row(row: sqlite3.Row) -> Refund:
        return Refund(
            id=row["id"], tenant_id=row["tenant_id"], order_id=row["order_id"], status=row["status"],
            amount_cents=row["amount_cents"], currency=row["currency"],
            initiated_at=datetime.fromisoformat(row["initiated_at"]), expected_by=date.fromisoformat(row["expected_by"]),
            destination=row["destination"],
        )

    @staticmethod
    def _conversation_from_row(row: sqlite3.Row) -> Conversation:
        return Conversation(
            id=row["id"], tenant_id=row["tenant_id"], customer_id=row["customer_id"], customer_name=row["customer_name"],
            channel=row["channel"], surface=row["surface"], status=row["status"], severity=row["severity"],
            summary=row["summary"], created_at=datetime.fromisoformat(row["created_at"]),
            updated_at=datetime.fromisoformat(row["updated_at"]),
        )

    @staticmethod
    def _handoff_from_row(row: sqlite3.Row) -> Handoff:
        return Handoff(
            id=row["id"], tenant_id=row["tenant_id"], conversation_id=row["conversation_id"], customer_id=row["customer_id"],
            customer_name=row["customer_name"], channel=row["channel"], status=row["status"], priority=row["priority"],
            reason=row["reason"], assigned_user_id=row["assigned_user_id"], assigned_user_name=row["assigned_user_name"],
            created_at=datetime.fromisoformat(row["created_at"]),
            accepted_at=datetime.fromisoformat(row["accepted_at"]) if row["accepted_at"] else None,
        )

    @staticmethod
    def _execution_from_row(row: sqlite3.Row) -> ToolExecutionRecord:
        return ToolExecutionRecord(
            call_id=row["call_id"], tenant_id=row["tenant_id"], session_id=row["session_id"], agent_id=row["agent_id"],
            tool_name=row["tool_name"], arguments=json.loads(row["arguments_json"]),
            result=json.loads(row["result_json"]) if row["result_json"] else None,
            status=row["status"], error=row["error"], started_at=datetime.fromisoformat(row["started_at"]),
            completed_at=datetime.fromisoformat(row["completed_at"]),
        )


def utc_now() -> datetime:
    return datetime.now(timezone.utc)
