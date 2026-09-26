"""Invoice-scoped customer portal; mount ``router`` and initialize after Collect.

Integration: call initialize_portal(database_path) after initialize_collect(),
include_router(router), and allow Authorization in CORS for the public browser.
All routes return 200; missing resources are 404, invalid grants 401, conflicts
409, invalid bodies 422. Staff routes require explicit Collect capabilities.

Submission request_id identifies a submission within a grant. Resolution body
request_id is a separate, tenant-wide review idempotency key; the path UUID is
the submission ID. Exact retries return the current submission, conflicting
retries return 409. Notes on resolutions are customer-visible, never internal.
Public history is grant-local (a replacement grant cannot read earlier grants).

Accepted promise/dispute creates an ordinary collect_actions outcome atomically
with its review. Only overdue invoices can receive outcomes. Staff must explicitly
POST /review-outcome to reopen promised/disputed -> overdue before a new outcome.
Its required expected_outcome_id must match the latest promise/dispute/outcome_review
action ordered by created_at then rowid. Exact retries precede this precondition.
Declining a request never undoes an invoice outcome. Grants are confidential,
staff-delivered bearer access, not verified customer identities or email delivery.
Help/payment_claim acceptance records review only; nothing here marks paid,
changes the balance, or sends messages. Reviews are append-only application audit
records, independent of the tool executor (which cannot share this transaction).
"""

import hashlib
import json
import secrets
from datetime import date, datetime, timedelta, timezone
from typing import Literal
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field, StrictBool, model_validator

from app.api.dependencies import get_container
from app.features.collect.permissions import CollectPermission, require_collect_permission
from app.container import Container
from app.services.auth import AuthUser
from app.storage.sqlite import SQLiteStore
from app.features.collect.lifecycle import record_outcome, reopen_outcome


router = APIRouter(tags=["collect-portal"])
finance_user = require_collect_permission(CollectPermission.READ)
INVOICE_FIELDS = ("id", "customer_name", "description", "amount_cents", "currency",
                  "due_date", "po_number", "status", "balance_status", "promise_status", "dispute_status")


def initialize_portal(database_path):
    """Create durable portal tables without seeding or changing existing data."""
    with SQLiteStore(database_path)._connection() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS collect_portal_grants (
                id TEXT PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE,
                tenant_id TEXT NOT NULL, invoice_id TEXT NOT NULL,
                created_at TEXT NOT NULL, expires_at TEXT NOT NULL,
                revoked_at TEXT, actor_id TEXT NOT NULL,
                FOREIGN KEY(tenant_id, invoice_id) REFERENCES collect_invoices(tenant_id,id)
            );
            CREATE INDEX IF NOT EXISTS collect_portal_grants_invoice
                ON collect_portal_grants(tenant_id,invoice_id);
            CREATE TABLE IF NOT EXISTS collect_portal_requests (
                grant_id TEXT NOT NULL REFERENCES collect_portal_grants(id),
                request_id TEXT NOT NULL, kind TEXT NOT NULL,
                note TEXT NOT NULL, amount_cents INTEGER, promised_date TEXT,
                created_at TEXT NOT NULL,
                PRIMARY KEY(grant_id,request_id)
            );
            CREATE TABLE IF NOT EXISTS collect_portal_reviews (
                tenant_id TEXT NOT NULL, request_id TEXT NOT NULL,
                grant_id TEXT NOT NULL, submission_id TEXT NOT NULL,
                decision TEXT NOT NULL, note TEXT NOT NULL, actor_id TEXT NOT NULL,
                created_at TEXT NOT NULL,
                previous_status TEXT NOT NULL, resulting_status TEXT NOT NULL,
                action_id TEXT,
                PRIMARY KEY(tenant_id,request_id), UNIQUE(grant_id,submission_id),
                FOREIGN KEY(grant_id,submission_id)
                    REFERENCES collect_portal_requests(grant_id,request_id)
            );
        """)


class Submission(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    kind: Literal["promise", "dispute", "payment_claim", "help"]
    note: str = Field(min_length=5, max_length=2000)
    amount_cents: int | None = Field(default=None, strict=True, gt=0, le=2**63 - 1)
    promised_date: date | None = None

    @model_validator(mode="after")
    def promise_fields(self):
        if self.kind == "promise" and (self.amount_cents is None or self.promised_date is None):
            raise ValueError("A promise requires amount_cents and promised_date")
        return self


class ConfirmedReview(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    request_id: UUID
    note: str = Field(min_length=5, max_length=2000)
    confirmation: StrictBool

    @model_validator(mode="after")
    def confirmed(self):
        if not self.confirmation:
            raise ValueError("Explicit confirmation is required")
        return self


class OutcomeReview(ConfirmedReview):
    expected_outcome_id: UUID


class Resolution(ConfirmedReview):
    decision: Literal["accepted", "declined"]


def _now():
    return datetime.now(timezone.utc)


def _invoice(db, tenant_id, invoice_id):
    row = db.execute("SELECT * FROM collect_invoice_states WHERE tenant_id=? AND id=?",
                     (tenant_id, invoice_id)).fetchone()
    if row is None:
        raise HTTPException(404, "Invoice not found")
    return row


def _grant(db, authorization):
    parts = (authorization or "").split()
    row = None
    if len(parts) == 2 and parts[0].lower() == "bearer" and len(parts[1]) <= 256:
        digest = hashlib.sha256(parts[1].encode()).hexdigest()
        row = db.execute("SELECT * FROM collect_portal_grants WHERE token_hash=?", (digest,)).fetchone()
    if row is None or row["revoked_at"] or datetime.fromisoformat(row["expires_at"]) <= _now():
        raise HTTPException(401, "Invalid or expired portal access", headers={"WWW-Authenticate": "Bearer"})
    return row


def _public_request(db, row):
    # Explicit allowlists: never expose grant/hash, tenant, actor, audit or tool data.
    result = {key: row[key] for key in (
        "kind", "note", "amount_cents", "promised_date", "created_at")}
    result["id"] = row["request_id"]
    result = {key: value for key, value in result.items() if value is not None}
    review = db.execute("SELECT decision,note,created_at FROM collect_portal_reviews "
                        "WHERE grant_id=? AND submission_id=?",
                        (row["grant_id"], row["request_id"])).fetchone()
    result["status"] = review["decision"] if review else "pending"
    if review:
        result["resolution_note"] = review["note"]
    return result


def _store(container):
    return SQLiteStore(container.repository.database_path)


@router.post("/v1/collect/invoices/{invoice_id}/portal-access")
def create_access(invoice_id: str, response: Response,
                  container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_ACCESS))):
    with _store(container)._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        _invoice(db, user.company_id, invoice_id)
        token = secrets.token_urlsafe(32)
        now = _now()
        expires = (now + timedelta(days=7)).isoformat()
        db.execute("INSERT INTO collect_portal_grants VALUES (?,?,?,?,?,?,NULL,?)",
                   (str(uuid4()), hashlib.sha256(token.encode()).hexdigest(), user.company_id,
                    invoice_id, now.isoformat(), expires, user.id))
    response.headers["Cache-Control"] = "no-store"
    return {"access_token": token, "expires_at": expires}


@router.post("/v1/collect/invoices/{invoice_id}/portal-access/revoke")
def revoke_access(invoice_id: str, container: Container = Depends(get_container),
                  user: AuthUser = Depends(require_collect_permission(CollectPermission.MANAGE_ACCESS))):
    with _store(container)._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        _invoice(db, user.company_id, invoice_id)
        db.execute("UPDATE collect_portal_grants SET revoked_at=? "
                   "WHERE tenant_id=? AND invoice_id=? AND revoked_at IS NULL",
                   (_now().isoformat(), user.company_id, invoice_id))
    return {"revoked": True}


@router.get("/v1/public/collect/invoice")
def public_invoice(response: Response, authorization: str | None = Header(default=None),
                   container: Container = Depends(get_container)):
    with _store(container)._connection() as db:
        db.execute("BEGIN")
        grant = _grant(db, authorization)
        invoice = _invoice(db, grant["tenant_id"], grant["invoice_id"])
        rows = db.execute("SELECT * FROM collect_portal_requests WHERE grant_id=? ORDER BY created_at,request_id",
                          (grant["id"],)).fetchall()
        result = {"invoice": {key: invoice[key] for key in INVOICE_FIELDS},
                  "requests": [_public_request(db, row) for row in rows]}
    response.headers["Cache-Control"] = "no-store"
    return result


@router.post("/v1/public/collect/requests")
def submit_request(request: Submission, response: Response,
                   authorization: str | None = Header(default=None), container: Container = Depends(get_container)):
    with _store(container)._connection() as db:
        # Validate the grant inside the write lock, serializing with revocation.
        db.execute("BEGIN IMMEDIATE")
        grant = _grant(db, authorization)
        invoice = _invoice(db, grant["tenant_id"], grant["invoice_id"])
        data = request.model_dump(mode="json")
        previous = db.execute("SELECT * FROM collect_portal_requests WHERE grant_id=? AND request_id=?",
                              (grant["id"], data["request_id"])).fetchone()
        if previous:
            if any(previous[key] != value for key, value in data.items()):
                raise HTTPException(409, "Request ID already used for different submission")
        else:
            if request.kind == "promise":
                _validate_promise(data, invoice)
            # Invoice-wide UUID uniqueness keeps the staff URL unambiguous across grants.
            if db.execute("SELECT 1 FROM collect_portal_requests r JOIN collect_portal_grants g ON g.id=r.grant_id "
                          "WHERE g.tenant_id=? AND g.invoice_id=? AND r.request_id=?",
                          (grant["tenant_id"], grant["invoice_id"], data["request_id"])).fetchone():
                raise HTTPException(409, "Request ID unavailable")
            db.execute("INSERT INTO collect_portal_requests VALUES (?,?,?,?,?,?,?)",
                       (grant["id"], data["request_id"], request.kind, request.note,
                        request.amount_cents, data["promised_date"], _now().isoformat()))
        row = db.execute("SELECT * FROM collect_portal_requests WHERE grant_id=? AND request_id=?",
                         (grant["id"], data["request_id"])).fetchone()
        result = _public_request(db, row)
    response.headers["Cache-Control"] = "no-store"
    return result


def _validate_promise(data, invoice):
    if data["amount_cents"] > invoice["amount_cents"]:
        raise HTTPException(409, "Promise cannot exceed the outstanding invoice amount")
    if date.fromisoformat(data["promised_date"]) < date.today():
        raise HTTPException(409, "Promise date cannot be in the past")


@router.get("/v1/collect/invoices/{invoice_id}/customer-requests")
def customer_requests(invoice_id: str, container: Container = Depends(get_container),
                      user: AuthUser = Depends(finance_user)):
    with _store(container)._connection() as db:
        db.execute("BEGIN")
        _invoice(db, user.company_id, invoice_id)
        rows = db.execute("SELECT r.* FROM collect_portal_requests r JOIN collect_portal_grants g ON g.id=r.grant_id "
                          "WHERE g.tenant_id=? AND g.invoice_id=? ORDER BY r.created_at,r.request_id",
                          (user.company_id, invoice_id)).fetchall()
        return [_public_request(db, row) for row in rows]


@router.get("/v1/collect/customer-requests")
def pending_requests(response: Response, container: Container = Depends(get_container),
                     user: AuthUser = Depends(finance_user)):
    """Pending queue across the staff tenant, including expired/revoked grants."""
    with _store(container)._connection() as db:
        db.execute("BEGIN")
        rows = db.execute("""
            SELECT r.*, g.invoice_id, i.customer_name
            FROM collect_portal_requests r
            JOIN collect_portal_grants g ON g.id=r.grant_id
            JOIN collect_invoices i ON i.tenant_id=g.tenant_id AND i.id=g.invoice_id
            WHERE g.tenant_id=? AND NOT EXISTS (
                SELECT 1 FROM collect_portal_reviews v
                WHERE v.grant_id=r.grant_id AND v.submission_id=r.request_id
            )
            ORDER BY r.created_at,g.invoice_id,r.request_id
        """, (user.company_id,)).fetchall()
        result = [{**_public_request(db, row), "invoice_id": row["invoice_id"],
                   "customer_name": row["customer_name"]} for row in rows]
    response.headers["Cache-Control"] = "no-store"
    return result


@router.post("/v1/collect/invoices/{invoice_id}/customer-requests/{request_id}/resolve")
def resolve_request(invoice_id: str, request_id: UUID, request: Resolution,
                    container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.REVIEW_CUSTOMER))):
    with _store(container)._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        invoice = _invoice(db, user.company_id, invoice_id)
        row = db.execute("SELECT r.* FROM collect_portal_requests r JOIN collect_portal_grants g ON g.id=r.grant_id "
                         "WHERE g.tenant_id=? AND g.invoice_id=? AND r.request_id=?",
                         (user.company_id, invoice_id, str(request_id))).fetchone()
        if row is None:
            raise HTTPException(404, "Customer request not found")
        previous = db.execute("SELECT * FROM collect_portal_reviews WHERE tenant_id=? AND request_id=?",
                              (user.company_id, str(request.request_id))).fetchone()
        if previous:
            if (previous["grant_id"], previous["submission_id"], previous["decision"], previous["note"],
                previous["actor_id"]) != (
                    row["grant_id"], str(request_id), request.decision, request.note, user.id):
                raise HTTPException(409, "Request ID already used for different review")
            return _public_request(db, row)
        if db.execute("SELECT 1 FROM collect_portal_reviews WHERE grant_id=? AND submission_id=?",
                      (row["grant_id"], str(request_id))).fetchone():
            raise HTTPException(409, "Customer request already resolved")
        status = invoice["status"]
        action_id = None
        now = _now().isoformat()
        if request.decision == "accepted" and row["kind"] in {"promise", "dispute"}:
            if status != "overdue":
                raise HTTPException(409, "Invoice already has an outcome; Finance must review-outcome before another outcome")
            if row["kind"] == "promise":
                _validate_promise(row, invoice)
                payload = {"amount_cents": row["amount_cents"], "promised_date": row["promised_date"],
                           "note": row["note"], "confirmation": True}
                status = "promised"
            else:
                payload = {"reason": row["note"]}
                status = "disputed"
            action_id = str(uuid4())
            db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                       (user.company_id, action_id, invoice_id, row["kind"], json.dumps(payload), user.id, now))
            try:
                record_outcome(db, user.company_id, invoice_id, action_id, row["kind"], payload)
            except ValueError as error:
                raise HTTPException(409, str(error)) from error
            db.execute("UPDATE collect_invoices SET status=? WHERE tenant_id=? AND id=?",
                       (status, user.company_id, invoice_id))
        db.execute("INSERT INTO collect_portal_reviews VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                   (user.company_id, str(request.request_id), row["grant_id"], str(request_id), request.decision,
                    request.note, user.id, now, invoice["status"], status, action_id))
        return _public_request(db, row)


@router.post("/v1/collect/invoices/{invoice_id}/review-outcome")
def review_outcome(invoice_id: str, request: OutcomeReview,
                   container: Container = Depends(get_container), user: AuthUser = Depends(require_collect_permission(CollectPermission.REOPEN_OUTCOME))):
    """Explicit Finance reopening; exact retries never reopen a subsequent outcome."""
    with _store(container)._connection() as db:
        db.execute("BEGIN IMMEDIATE")
        invoice = _invoice(db, user.company_id, invoice_id)
        action_id = str(request.request_id)
        previous = db.execute("SELECT * FROM collect_actions WHERE tenant_id=? AND id=?",
                              (user.company_id, action_id)).fetchone()
        if previous:
            payload = json.loads(previous["payload"])
            if (previous["invoice_id"], previous["kind"], previous["actor_id"], payload.get("note"),
                payload.get("expected_outcome_id")) != (
                    invoice_id, "outcome_review", user.id, request.note, str(request.expected_outcome_id)):
                raise HTTPException(409, "Request ID already used for different action")
            return {**dict(previous), "payload": payload}
        latest = db.execute(
            "SELECT id FROM collect_actions WHERE tenant_id=? AND invoice_id=? "
            "AND kind IN ('promise','dispute','outcome_review') "
            "ORDER BY created_at DESC,rowid DESC LIMIT 1",
            (user.company_id, invoice_id),
        ).fetchone()
        if latest is None or latest["id"] != str(request.expected_outcome_id):
            raise HTTPException(409, "Invoice outcome changed; refresh before reviewing")
        if invoice["status"] not in {"promised", "disputed"}:
            raise HTTPException(409, "Only promised or disputed invoices can be reopened")
        payload = {"note": request.note, "confirmation": True,
                   "expected_outcome_id": str(request.expected_outcome_id),
                   "previous_status": invoice["status"], "resulting_status": "overdue"}
        now = _now().isoformat()
        db.execute("INSERT INTO collect_actions VALUES (?,?,?,?,?,?,?)",
                   (user.company_id, action_id, invoice_id, "outcome_review", json.dumps(payload), user.id, now))
        try:
            reopen_outcome(db, user.company_id, invoice_id, str(request.expected_outcome_id), action_id, invoice["status"])
        except ValueError as error:
            raise HTTPException(409, str(error)) from error
        db.execute("UPDATE collect_invoices SET status='overdue' WHERE tenant_id=? AND id=?",
                   (user.company_id, invoice_id))
        return {"tenant_id": user.company_id, "id": action_id, "invoice_id": invoice_id,
                "kind": "outcome_review", "payload": payload, "actor_id": user.id, "created_at": now}
