"""Tenant-scoped email drafts. No automatic sends or implicit retries."""
import json
import os
import re
import smtplib
import ssl
from email.message import EmailMessage

from app.storage.sqlite import SQLiteStore

DEFAULTS = {
    "care": {"subject": "Your support update — {{reference}}", "body": "Hi {{name}},\n\n{{summary}}\n\nReply to this email if you need more help.\n{{company}}"},
    "collect": {"subject": "Invoice {{reference}} — follow-up", "body": "Hi {{name}},\n\nWe are following up on invoice {{reference}}.\n{{summary}}\n\nPlease reply if there is a discrepancy.\n{{company}}"},
    "sales": {"subject": "Following up on our conversation — {{company}}", "body": "Hi {{name}},\n\nThank you for your time.\n{{summary}}\n\nPlease let us know whether you would like to continue.\n{{company}}"},
}
VARIABLES = {"name", "reference", "summary", "company"}


def render(subject, body, values):
    def replace(match):
        key = match.group(1).strip()
        if key not in VARIABLES or not values.get(key, "").strip():
            raise ValueError(f"Missing or unsupported variable: {key}")
        return values[key].strip()
    result = [re.sub(r"\{\{([^{}]+)\}\}", replace, text) for text in (subject, body)]
    if any("{{" in text or "}}" in text for text in result):
        raise ValueError("Invalid template syntax")
    if "\r" in result[0] or "\n" in result[0] or len(result[0]) > 300:
        raise ValueError("Subject must be a single line, at most 300 characters")
    return {"subject": result[0], "body": result[1]}


def transport(tenant):
    try:
        configs = json.loads(os.getenv("OPERRA_EMAIL_TRANSPORTS", "{}"))
        config = configs.get(tenant) if isinstance(configs, dict) else None
    except ValueError:
        config = None
    if not isinstance(config, dict) or not all(isinstance(config.get(k), str) and config[k].strip() for k in ("host", "username", "password", "from")):
        raise ValueError("Email sending is not configured for this company. Ask your administrator to connect SMTP.")
    port = config.get("port", 587)
    if isinstance(port, bool) or not isinstance(port, int) or not 1 <= port <= 65535:
        raise ValueError("SMTP port must be an integer between 1 and 65535.")
    if not re.fullmatch(r"[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+", config["from"]):
        raise ValueError("SMTP sender must be a single email address without a display name.")
    return config


def verify_connection(tenant):
    """Admin diagnostic: TLS + authentication only, never MAIL/RCPT/DATA."""
    config = transport(tenant)
    with smtplib.SMTP(config["host"], config.get("port", 587), timeout=15) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(config["username"], config["password"])
        code, _ = smtp.noop()
        if code != 250:
            raise RuntimeError("SMTP health check failed")


def check_recipient(config, recipient):
    # Current workspace accounts are public demo accounts: never expose an open relay.
    allowed = config.get("allowed_recipients", [])
    if not isinstance(allowed, list) or recipient.lower() not in [value.lower() for value in allowed if isinstance(value, str)]:
        raise ValueError("This recipient is not enabled for pilot sending. Ask your administrator to add the exact address to the server allowlist.")


def deliver(tenant, draft):
    config = transport(tenant)
    check_recipient(config, draft["recipient"])
    message = EmailMessage()
    message["From"] = config["from"]
    message["To"] = draft["recipient"]
    message["Subject"] = draft["subject"]
    message["Message-ID"] = f"<operra-{draft['id']}@{config['from'].split('@')[-1]}>"
    message.set_content(draft["body"])
    with smtplib.SMTP(config["host"], int(config.get("port", 587)), timeout=15) as smtp:
        smtp.starttls(context=ssl.create_default_context())
        smtp.login(config["username"], config["password"])
        refused = smtp.send_message(message)
        if refused:
            raise RuntimeError("Recipient rejected")


class EmailStore(SQLiteStore):
    def initialize(self):
        with self._connection() as db:
            db.executescript("""
            CREATE TABLE IF NOT EXISTS email_templates (
                tenant TEXT NOT NULL, feature TEXT NOT NULL, subject TEXT NOT NULL,
                body TEXT NOT NULL, revision INTEGER NOT NULL, actor TEXT NOT NULL,
                PRIMARY KEY(tenant, feature));
            CREATE TABLE IF NOT EXISTS email_drafts (
                tenant TEXT NOT NULL, id TEXT NOT NULL, feature TEXT NOT NULL,
                recipient TEXT NOT NULL, subject TEXT NOT NULL, body TEXT NOT NULL,
                status TEXT NOT NULL, actor TEXT NOT NULL, approved_by TEXT,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(tenant, id));
            CREATE TABLE IF NOT EXISTS email_source_bindings (
                tenant TEXT NOT NULL, draft_id TEXT NOT NULL, source_id TEXT NOT NULL,
                version TEXT NOT NULL, PRIMARY KEY(tenant,draft_id),
                FOREIGN KEY(tenant,draft_id) REFERENCES email_drafts(tenant,id));
            CREATE TABLE IF NOT EXISTS email_send_attempts (
                tenant TEXT NOT NULL, draft_id TEXT NOT NULL,
                started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(tenant,draft_id));
            CREATE TABLE IF NOT EXISTS email_template_history (
                tenant TEXT NOT NULL, feature TEXT NOT NULL, revision INTEGER NOT NULL,
                subject TEXT NOT NULL, body TEXT NOT NULL, actor TEXT NOT NULL,
                saved_at TEXT, PRIMARY KEY(tenant,feature,revision));
            INSERT OR IGNORE INTO email_template_history
                (tenant,feature,revision,subject,body,actor,saved_at)
                SELECT tenant,feature,revision,subject,body,actor,NULL FROM email_templates;
            """)

    def templates(self, tenant, features):
        with self._connection() as db:
            saved = {row["feature"]: dict(row) for row in db.execute("SELECT * FROM email_templates WHERE tenant=?", (tenant,))}
        merged = [{"feature": feature, "revision": 0, **DEFAULTS[feature], **saved.get(feature, {})} for feature in features]
        return [{key: item[key] for key in ("feature", "revision", "subject", "body")} for item in merged]

    def save(self, tenant, feature, subject, body, revision, actor):
        render(subject, body, {key: "Preview" for key in VARIABLES})
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT revision FROM email_templates WHERE tenant=? AND feature=?", (tenant, feature)).fetchone()
            if (row[0] if row else 0) != revision:
                raise ValueError("Template changed. Reload before saving.")
            db.execute("INSERT OR REPLACE INTO email_templates VALUES (?,?,?,?,?,?)", (tenant, feature, subject, body, revision + 1, actor))
            db.execute("INSERT INTO email_template_history VALUES (?,?,?,?,?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
                       (tenant, feature, revision + 1, subject, body, actor))

    def history(self, tenant, feature, before=None):
        with self._connection() as db:
            return [dict(row) for row in db.execute(
                "SELECT revision,subject,body,actor,saved_at FROM email_template_history WHERE tenant=? AND feature=? AND (? IS NULL OR revision < ?) ORDER BY revision DESC LIMIT 50",
                (tenant, feature, before, before))]

    def drafts(self, tenant, features):
        with self._connection() as db:
            return [dict(row) for row in db.execute("SELECT * FROM email_drafts WHERE tenant=? ORDER BY created_at DESC, id DESC LIMIT 100", (tenant,)) if row["feature"] in features]

    def enqueue(self, tenant, id, feature, recipient, subject, body, actor, source_id=None, source_version=None):
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM email_drafts WHERE tenant=? AND id=?", (tenant, id)).fetchone()
            if row:
                binding = db.execute("SELECT source_id,version FROM email_source_bindings WHERE tenant=? AND draft_id=?", (tenant, id)).fetchone()
                if (tuple(binding) if binding else (None, None)) != (source_id, source_version):
                    raise ValueError("Request ID already used with another source")
                if tuple(row[k] for k in ("feature", "recipient", "subject", "body", "actor")) != (feature, recipient, subject, body, actor):
                    raise ValueError("Request ID already used for a different draft")
                return
            db.execute("INSERT INTO email_drafts (tenant,id,feature,recipient,subject,body,status,actor) VALUES (?,?,?,?,?,?,'pending_approval',?)", (tenant,id,feature,recipient,subject,body,actor))
            if source_id:
                db.execute("INSERT INTO email_source_bindings VALUES (?,?,?,?)", (tenant,id,source_id,source_version))

    def binding(self, tenant, id):
        with self._connection() as db:
            row = db.execute("SELECT b.*,d.feature FROM email_source_bindings b JOIN email_drafts d ON d.tenant=b.tenant AND d.id=b.draft_id WHERE b.tenant=? AND b.draft_id=?", (tenant,id)).fetchone()
            return dict(row) if row else None

    def get_draft(self, tenant, id, features):
        with self._connection() as db:
            row = db.execute("SELECT * FROM email_drafts WHERE tenant=? AND id=?", (tenant,id)).fetchone()
            if not row or row["feature"] not in features:
                raise LookupError("Draft not found")
            return dict(row)

    def claim(self, tenant, id, features, actor, cancel=False):
        with self._connection() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT * FROM email_drafts WHERE tenant=? AND id=?", (tenant, id)).fetchone()
            if not row or row["feature"] not in features:
                raise LookupError("Draft not found")
            if row["status"] != "pending_approval":
                raise ValueError("Draft already processed. Refresh its status; do not resend.")
            if not cancel:
                count = db.execute("SELECT COUNT(*) FROM email_send_attempts WHERE tenant=? AND started_at >= datetime('now','-1 day')", (tenant,)).fetchone()[0]
                if count >= 20:
                    raise ValueError("Pilot email limit reached. Wait before sending more messages.")
                db.execute("INSERT INTO email_send_attempts (tenant,draft_id) VALUES (?,?)", (tenant,id))
            db.execute("UPDATE email_drafts SET status=?,approved_by=? WHERE tenant=? AND id=?", ("cancelled" if cancel else "sending", actor, tenant, id))
            return dict(row)

    def finish(self, tenant, id, status):
        with self._connection() as db:
            db.execute("UPDATE email_drafts SET status=? WHERE tenant=? AND id=? AND status='sending'", (status, tenant, id))
