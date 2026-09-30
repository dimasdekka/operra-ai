"""Persistent staff sessions, separate from customer grants and voice sessions."""

import json

from app.storage.migrations import Migration, migrate
from app.storage.sqlite import SQLiteStore


AUTH_MIGRATIONS = (Migration(1, "persistent_staff_sessions", (
    """CREATE TABLE auth_sessions (
        token_hash TEXT PRIMARY KEY CHECK(length(token_hash) = 64),
        user_id TEXT NOT NULL CHECK(length(trim(user_id)) > 0),
        company_id TEXT NOT NULL CHECK(length(trim(company_id)) > 0),
        issued_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL CHECK(expires_at > issued_at),
        revoked_at INTEGER
    )""",
    "CREATE INDEX auth_sessions_owner ON auth_sessions(company_id, user_id)",
)), Migration(2, "persistent_staff_memberships", (
    """CREATE TABLE auth_memberships (
        company_id TEXT NOT NULL CHECK(length(trim(company_id)) > 0),
        user_id TEXT NOT NULL CHECK(length(trim(user_id)) > 0),
        profile TEXT NOT NULL,
        status TEXT NOT NULL CHECK(status IN ('active','disabled')),
        revision INTEGER NOT NULL CHECK(revision > 0),
        PRIMARY KEY(company_id,user_id)
    )""",
    """CREATE TABLE auth_membership_changes (
        company_id TEXT NOT NULL, request_id TEXT NOT NULL,
        actor_id TEXT NOT NULL, user_id TEXT NOT NULL,
        status TEXT NOT NULL, expected_revision INTEGER NOT NULL,
        resulting_revision INTEGER NOT NULL, note TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        PRIMARY KEY(company_id,request_id),
        FOREIGN KEY(company_id,user_id) REFERENCES auth_memberships(company_id,user_id),
        FOREIGN KEY(company_id,actor_id) REFERENCES auth_memberships(company_id,user_id)
    )""",
    # No legacy session may become valid again when its owner next registers.
    "UPDATE auth_sessions SET revoked_at=CAST(strftime('%s','now') AS INTEGER) WHERE revoked_at IS NULL",
)), Migration(3, "membership_history_index", (
    "CREATE INDEX auth_membership_history ON auth_membership_changes(company_id,user_id,resulting_revision DESC)",
)))


class AuthSessionStore(SQLiteStore):
    def initialize(self):
        with self._connection() as db:
            migrate(db, "auth", AUTH_MIGRATIONS)

    def create(self, token_hash, user_id, company_id, issued_at, expires_at, profile, initial_profile):
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            # Explicit successful demo login may register a known demo identity.
            # Never overwrite an existing membership or undo an admin decision.
            db.execute("INSERT INTO auth_memberships VALUES (?,?,?,'active',1) "
                       "ON CONFLICT(company_id,user_id) DO NOTHING",
                       (company_id, user_id, json.dumps(initial_profile)))
            member = db.execute("SELECT status,profile FROM auth_memberships WHERE company_id=? AND user_id=?",
                                (company_id, user_id)).fetchone()
            if member["status"] != "active" or json.loads(member["profile"]) != profile:
                raise ValueError("Membership is disabled or changed")
            db.execute("INSERT INTO auth_sessions VALUES (?,?,?,?,?,NULL)",
                       (token_hash, user_id, company_id, issued_at, expires_at))

    def member(self, company_id, user_id):
        with self._connection() as db:
            row = db.execute("SELECT * FROM auth_memberships WHERE company_id=? AND user_id=?",
                             (company_id, user_id)).fetchone()
            return dict(row) if row else None

    def active(self, token_hash, now):
        with self._connection() as db:
            row = db.execute("SELECT m.user_id,m.company_id,m.profile FROM auth_sessions s "
                             "JOIN auth_memberships m ON m.company_id=s.company_id AND m.user_id=s.user_id "
                             "WHERE s.token_hash=? AND s.revoked_at IS NULL AND s.expires_at>? AND m.status='active'",
                             (token_hash, now)).fetchone()
            return dict(row) if row else None

    def revoke(self, token_hash, now):
        with self._connection() as db:
            db.execute("UPDATE auth_sessions SET revoked_at=? "
                       "WHERE token_hash=? AND revoked_at IS NULL", (now, token_hash))

    @staticmethod
    def _admin(db, company_id, actor_id):
        actor = db.execute("SELECT profile FROM auth_memberships WHERE company_id=? AND user_id=? AND status='active'",
                           (company_id, actor_id)).fetchone()
        if actor is None or json.loads(actor["profile"]).get("role") != "executive":
            raise PermissionError("Executive membership required")

    def members(self, company_id, actor_id):
        with self._connection() as db:
            db.execute("BEGIN")
            self._admin(db, company_id, actor_id)
            return [{"user": json.loads(row["profile"]), "status": row["status"], "revision": row["revision"]}
                    for row in db.execute("SELECT * FROM auth_memberships WHERE company_id=? ORDER BY user_id",
                                          (company_id,))]

    def set_member_status(self, company_id, actor_id, user_id, status, expected_revision, request_id, note, now):
        if status not in {"active", "disabled"}:
            raise ValueError("Invalid membership status")
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            self._admin(db, company_id, actor_id)
            if actor_id == user_id:
                raise PermissionError("Use another Executive to change your own membership")
            prior = db.execute("SELECT * FROM auth_membership_changes WHERE company_id=? AND request_id=?",
                               (company_id, request_id)).fetchone()
            if prior:
                if (prior["actor_id"], prior["user_id"], prior["status"], prior["expected_revision"], prior["note"]) != (
                        actor_id, user_id, status, expected_revision, note):
                    raise ValueError("Request ID already used for a different membership change")
                return {"user_id": user_id, "status": status, "revision": prior["resulting_revision"]}
            member = db.execute("SELECT * FROM auth_memberships WHERE company_id=? AND user_id=?",
                                (company_id, user_id)).fetchone()
            if member is None:
                raise LookupError("Member not found")
            if member["revision"] != expected_revision:
                raise ValueError("Membership changed; refresh before reviewing")
            if member["status"] == status:
                raise ValueError("Membership already has this status")
            # The active actor is a different Executive, checked under this lock,
            # so disabling another Executive leaves at least this one active.
            revision = expected_revision + 1
            db.execute("UPDATE auth_memberships SET status=?,revision=? WHERE company_id=? AND user_id=?",
                       (status, revision, company_id, user_id))
            if status == "disabled":
                db.execute("UPDATE auth_sessions SET revoked_at=? WHERE company_id=? AND user_id=? AND revoked_at IS NULL",
                           (now, company_id, user_id))
            db.execute("INSERT INTO auth_membership_changes VALUES (?,?,?,?,?,?,?,?,?)",
                       (company_id, request_id, actor_id, user_id, status, expected_revision, revision, note, now))
            return {"user_id": user_id, "status": status, "revision": revision}

    def member_history(self, company_id, actor_id, user_id, limit=20, before_revision=None):
        """Newest first; revision cursor stays stable when newer changes arrive."""
        with self._connection() as db:
            db.execute("BEGIN")
            self._admin(db, company_id, actor_id)
            if db.execute("SELECT 1 FROM auth_memberships WHERE company_id=? AND user_id=?",
                          (company_id, user_id)).fetchone() is None:
                raise LookupError("Member not found")
            rows = db.execute(
                "SELECT request_id,actor_id,user_id,status,expected_revision,resulting_revision,note,created_at "
                "FROM auth_membership_changes WHERE company_id=? AND user_id=? "
                "AND (? IS NULL OR resulting_revision<?) ORDER BY resulting_revision DESC LIMIT ?",
                (company_id, user_id, before_revision, before_revision, limit + 1)).fetchall()
            return {"items": [dict(row) for row in rows[:limit]],
                    "next_before_revision": rows[limit - 1]["resulting_revision"] if len(rows) > limit else None}
