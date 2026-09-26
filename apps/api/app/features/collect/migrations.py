"""Collect schema history. Never edit an applied entry; append a new version."""
from app.storage.migrations import Migration, MigrationError
from app.features.collect.backfill import inspect_connection
from app.features.collect.lifecycle import verify_lifecycle


def validate_outcome_history_v1(db):
    if not inspect_connection(db)["ready"]:
        raise MigrationError("Collect lifecycle migration blocked by ambiguous legacy history; "
                             "run app.features.collect.backfill against a backup for issue references")


COLLECT_VALIDATORS = {"collect_outcome_history_v1": validate_outcome_history_v1,
                      "collect_lifecycle_parity_v1": verify_lifecycle}


COLLECT_MIGRATIONS = (
    Migration(1, "collect_legacy_baseline", (
        """CREATE TABLE IF NOT EXISTS collect_invoices (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, customer_name TEXT NOT NULL,
            description TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
            currency TEXT NOT NULL, due_date TEXT NOT NULL, po_number TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'overdue', PRIMARY KEY(tenant_id, id)
        )""",
        """CREATE TABLE IF NOT EXISTS collect_actions (
            tenant_id TEXT NOT NULL, id TEXT NOT NULL, invoice_id TEXT NOT NULL,
            kind TEXT NOT NULL, payload TEXT NOT NULL, actor_id TEXT NOT NULL,
            created_at TEXT NOT NULL, PRIMARY KEY(tenant_id, id),
            FOREIGN KEY(tenant_id, invoice_id) REFERENCES collect_invoices(tenant_id, id)
        )""",
        "CREATE INDEX IF NOT EXISTS collect_actions_invoice ON collect_actions(tenant_id, invoice_id)",
        # Adopt the legacy schema only when its required columns are present.
        "SELECT tenant_id,id,customer_name,description,amount_cents,currency,due_date,po_number,status FROM collect_invoices LIMIT 0",
        "SELECT tenant_id,id,invoice_id,kind,payload,actor_id,created_at FROM collect_actions LIMIT 0",
    )),
    Migration(2, "collect_state_read_projection", (
        # Compatibility projection, not independent lifecycles or a payment ledger.
        # Existing writes remain atomic and cannot leave duplicated state stale.
        """CREATE VIEW collect_invoice_states AS
            SELECT invoice.*,
                CASE WHEN amount_cents > 0 THEN 'outstanding' ELSE 'unknown' END AS balance_status,
                CASE status WHEN 'promised' THEN 'recorded'
                    WHEN 'overdue' THEN 'none' WHEN 'disputed' THEN 'none'
                    ELSE 'unknown' END AS promise_status,
                CASE status WHEN 'disputed' THEN 'under_review'
                    WHEN 'overdue' THEN 'none' WHEN 'promised' THEN 'none'
                    ELSE 'unknown' END AS dispute_status
            FROM collect_invoices AS invoice""",
    )),
    Migration(3, "collect_outcome_lifecycle_storage", (
        "CREATE UNIQUE INDEX collect_action_identity ON collect_actions(tenant_id,invoice_id,id)",
        """CREATE TABLE collect_promises (
            tenant_id TEXT NOT NULL, invoice_id TEXT NOT NULL, source_action_id TEXT NOT NULL,
            amount_cents INTEGER NOT NULL CHECK(typeof(amount_cents)='integer' AND amount_cents>0),
            promised_date TEXT NOT NULL,
            state TEXT NOT NULL CHECK(state IN ('recorded','reopened')),
            reopened_by_action_id TEXT,
            PRIMARY KEY(tenant_id,source_action_id),
            FOREIGN KEY(tenant_id,invoice_id,source_action_id) REFERENCES collect_actions(tenant_id,invoice_id,id),
            FOREIGN KEY(tenant_id,invoice_id,reopened_by_action_id) REFERENCES collect_actions(tenant_id,invoice_id,id),
            CHECK((state='recorded' AND reopened_by_action_id IS NULL) OR
                  (state='reopened' AND reopened_by_action_id IS NOT NULL))
        )""",
        """CREATE TABLE collect_disputes (
            tenant_id TEXT NOT NULL, invoice_id TEXT NOT NULL, source_action_id TEXT NOT NULL,
            state TEXT NOT NULL CHECK(state IN ('under_review','reopened')),
            reopened_by_action_id TEXT,
            PRIMARY KEY(tenant_id,source_action_id),
            FOREIGN KEY(tenant_id,invoice_id,source_action_id) REFERENCES collect_actions(tenant_id,invoice_id,id),
            FOREIGN KEY(tenant_id,invoice_id,reopened_by_action_id) REFERENCES collect_actions(tenant_id,invoice_id,id),
            CHECK((state='under_review' AND reopened_by_action_id IS NULL) OR
                  (state='reopened' AND reopened_by_action_id IS NOT NULL))
        )""",
        "CREATE UNIQUE INDEX collect_active_promise ON collect_promises(tenant_id,invoice_id) WHERE state='recorded'",
        "CREATE UNIQUE INDEX collect_active_dispute ON collect_disputes(tenant_id,invoice_id) WHERE state='under_review'",
        """INSERT INTO collect_promises
            SELECT a.tenant_id,a.invoice_id,a.id,json_extract(a.payload,'$.amount_cents'),
                   json_extract(a.payload,'$.promised_date'),
                   CASE WHEN r.id IS NULL THEN 'recorded' ELSE 'reopened' END,r.id
            FROM collect_actions a LEFT JOIN collect_actions r
              ON r.tenant_id=a.tenant_id AND r.invoice_id=a.invoice_id AND r.kind='outcome_review'
              AND json_extract(r.payload,'$.expected_outcome_id')=a.id
            WHERE a.kind='promise'""",
        """INSERT INTO collect_disputes
            SELECT a.tenant_id,a.invoice_id,a.id,
                   CASE WHEN r.id IS NULL THEN 'under_review' ELSE 'reopened' END,r.id
            FROM collect_actions a LEFT JOIN collect_actions r
              ON r.tenant_id=a.tenant_id AND r.invoice_id=a.invoice_id AND r.kind='outcome_review'
              AND json_extract(r.payload,'$.expected_outcome_id')=a.id
            WHERE a.kind='dispute'""",
    ), precondition="collect_outcome_history_v1"),
    Migration(4, "collect_lifecycle_read_cutover", (
        "DROP VIEW collect_invoice_states",
        """CREATE VIEW collect_invoice_states AS
            SELECT invoice.tenant_id,invoice.id,invoice.customer_name,invoice.description,
                   invoice.amount_cents,invoice.currency,invoice.due_date,invoice.po_number,
                   CASE WHEN promise.source_action_id IS NOT NULL THEN 'promised'
                        WHEN dispute.source_action_id IS NOT NULL THEN 'disputed'
                        ELSE 'overdue' END AS status,
                   CASE WHEN invoice.amount_cents > 0 THEN 'outstanding' ELSE 'unknown' END AS balance_status,
                   CASE WHEN promise.source_action_id IS NOT NULL THEN 'recorded' ELSE 'none' END AS promise_status,
                   CASE WHEN dispute.source_action_id IS NOT NULL THEN 'under_review' ELSE 'none' END AS dispute_status
            FROM collect_invoices invoice
            LEFT JOIN collect_promises promise ON promise.tenant_id=invoice.tenant_id
                AND promise.invoice_id=invoice.id AND promise.state='recorded'
            LEFT JOIN collect_disputes dispute ON dispute.tenant_id=invoice.tenant_id
                AND dispute.invoice_id=invoice.id AND dispute.state='under_review'""",
    ), precondition="collect_lifecycle_parity_v1"),
)
