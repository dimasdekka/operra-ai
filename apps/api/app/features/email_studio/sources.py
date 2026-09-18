"""Read-only, tenant-scoped source snapshots for reviewed operational emails."""
import hashlib
import json
from dataclasses import asdict

from app.features.collect.repository import CollectRepository
from app.features.sales.repository import SalesRepository


def sources(container, user, feature):
    repo = container.repository
    result = []
    if feature == "collect":
        for row in CollectRepository(repo.database_path).list_invoices(user.company_id):
            result.append(make(row["id"], row["customer_name"], user.company_name,
                f"Invoice {row['id']}: {row['currency']} {row['amount_cents'] / 100:,.2f}. Due date: {row['due_date']}. Recorded status: {row['status']}.",
                row, blocked="Finance review is required before emailing this invoice." if row["status"] != "overdue" else None))
    elif feature == "sales":
        for row in SalesRepository(repo.database_path).list_leads(user.company_id):
            discovery = row.get("discovery") or {}
            result.append(make(row["id"], row["contact_name"], user.company_name,
                discovery.get("pain_point", ""), row,
                blocked="No outreach: this lead is not interested." if discovery.get("buying_intent") == "not_interested" else "Review and save discovery in Sales first." if not discovery else None))
    elif feature == "care":
        for customer in repo.list_customers(user.company_id):
            order = repo.get_order_for_customer(user.company_id, customer.id)
            if order:
                result.append(make(customer.id, customer.name, user.company_name,
                    f"Order {order.id}: {order.item_summary}. Recorded status: {order.status}.",
                    {"customer": asdict(customer), "order": asdict(order)}, recipient=customer.email, reference=order.id))
    return result


def make(id, name, company, summary, snapshot, blocked=None, recipient="", reference=None):
    version = hashlib.sha256(json.dumps(snapshot, sort_keys=True, default=str).encode()).hexdigest()
    return {"id": id, "label": f"{reference or id} · {name}", "version": version,
            "values": {"name": name, "reference": reference or id, "company": company, "summary": summary},
            "recipient": recipient, "blocked": blocked}


def resolve(container, user, feature, id, version):
    source = next((row for row in sources(container, user, feature) if row["id"] == id), None)
    if not source:
        raise ValueError("Source record is no longer available.")
    if source["blocked"]:
        raise ValueError(source["blocked"])
    if source["version"] != version:
        raise ValueError("Source record changed. Load it again and create a new preview/draft.")
    return source
