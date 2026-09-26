"""Append-only SQL migrations; a pending batch commits or rolls back together."""
from dataclasses import dataclass
from datetime import datetime, timezone
import hashlib
import json
import sqlite3
from collections.abc import Callable, Mapping


class MigrationError(RuntimeError):
    pass


@dataclass(frozen=True)
class Migration:
    version: int
    name: str
    statements: tuple[str, ...]
    precondition: str | None = None

    @property
    def checksum(self) -> str:
        identity = [self.version, self.name, self.statements]
        if self.precondition is not None:
            identity.append(self.precondition)
        contents = json.dumps(identity, ensure_ascii=False)
        return hashlib.sha256(contents.encode("utf-8")).hexdigest()


def migrate(db: sqlite3.Connection, scope: str, migrations: tuple[Migration, ...], *,
            validators: Mapping[str, Callable[[sqlite3.Connection], None]] | None = None) -> list[int]:
    """Own the transaction. Call before seed/business writes on this connection.

    SQL is trusted application source, never customer input. Each entry contains
    individual statements, not executescript (which can implicitly commit).
    Keep applied migrations immutable; corrections require a new version.
    """
    if db.in_transaction:
        raise MigrationError("Migration requires a connection without an active transaction")
    if not scope or [m.version for m in migrations] != list(range(1, len(migrations) + 1)):
        raise MigrationError("Migration versions must be contiguous and start at 1")
    if any(not m.name or not m.statements for m in migrations):
        raise MigrationError("Every migration needs a name and statements")
    db.execute("PRAGMA foreign_keys = ON")
    db.execute("BEGIN IMMEDIATE")
    try:
        db.execute("""CREATE TABLE IF NOT EXISTS operra_schema_migrations (
            scope TEXT NOT NULL, version INTEGER NOT NULL CHECK(version > 0),
            name TEXT NOT NULL, checksum TEXT NOT NULL, applied_at TEXT NOT NULL,
            PRIMARY KEY(scope, version)
        )""")
        rows = db.execute("SELECT version,name,checksum FROM operra_schema_migrations "
                          "WHERE scope=? ORDER BY version", (scope,)).fetchall()
        if [row[0] for row in rows] != list(range(1, len(rows) + 1)) or len(rows) > len(migrations):
            raise MigrationError(f"Unknown or incomplete migration history for {scope}")
        for row, migration in zip(rows, migrations):
            if (row[1], row[2]) != (migration.name, migration.checksum):
                raise MigrationError(f"Applied migration changed: {scope}/{migration.version}")
        applied = []
        for migration in migrations[len(rows):]:
            if migration.precondition is not None:
                validator = (validators or {}).get(migration.precondition)
                if validator is None:
                    raise MigrationError(f"Missing migration precondition: {migration.precondition}")
                # The gate sees the same locked snapshot as the migration. It
                # must be read-only and cannot commit/rollback the outer batch.
                def read_only(action, arg1, arg2, database, trigger):
                    if action in (sqlite3.SQLITE_SELECT, sqlite3.SQLITE_READ, sqlite3.SQLITE_FUNCTION):
                        return sqlite3.SQLITE_OK if database in (None, "main") else sqlite3.SQLITE_DENY
                    return sqlite3.SQLITE_DENY
                db.set_authorizer(read_only)
                try:
                    validator(db)
                finally:
                    db.set_authorizer(None)
            # Prevent SQL from escaping the enclosing batch transaction or
            # disabling FK checks. No migration may write attached databases.
            def authorize(action, arg1, arg2, database, trigger):
                if database not in (None, "main"):
                    return sqlite3.SQLITE_DENY
                if action in (sqlite3.SQLITE_TRANSACTION, sqlite3.SQLITE_SAVEPOINT,
                              sqlite3.SQLITE_ATTACH, sqlite3.SQLITE_DETACH, sqlite3.SQLITE_PRAGMA):
                    return sqlite3.SQLITE_DENY
                return sqlite3.SQLITE_OK
            db.set_authorizer(authorize)
            try:
                for statement in migration.statements:
                    db.execute(statement)
            finally:
                db.set_authorizer(None)
            if db.execute("PRAGMA foreign_key_check").fetchone() is not None:
                raise MigrationError(f"Foreign-key violations after {scope}/{migration.version}")
            db.execute("INSERT INTO operra_schema_migrations VALUES (?,?,?,?,?)",
                       (scope, migration.version, migration.name, migration.checksum,
                        datetime.now(timezone.utc).isoformat()))
            applied.append(migration.version)
        db.commit()
        return applied
    except BaseException:
        db.rollback()
        raise
