from __future__ import annotations

from app.features.care.tools import (
    create_ticket,
    escalate_to_human,
    get_customer,
    get_order,
    verify_customer,
)
from app.tools.finance import get_refund_status
from app.features.collect.tools import ResolveTaskInput, resolve_collection_task
from app.features.collect.tools import (InvoiceInput, PromiseInput, DisputeInput, get_invoice,
                               record_payment_promise, create_invoice_dispute)
from app.features.collect.tools import (FollowupInput, CorrectionInput, schedule_followup,
                                       request_invoice_correction, escalate_to_finance)
from app.features.sales.schemas import LeadInput, ReviewInput, FollowupInput as SalesFollowupInput
from app.features.sales.tools import get_lead, record_discovery, schedule_sales_call
from app.features.sales.tools import resolve_sales_followup
from app.features.sales.schemas import ResolveFollowupInput
from app.tools.models import (
    GetOrderInput,
    GetRefundStatusInput,
    CreateTicketInput,
    EscalateToHumanInput,
    GetCustomerInput,
    RegisteredTool,
    VerifyCustomerInput,
)


TOOLS = {
    "resolve_collection_task": RegisteredTool(name="resolve_collection_task", permission="collections:write", description="Record staff-confirmed completion or cancellation of an internal Finance task; does not change invoice values.", input_model=ResolveTaskInput, handler=resolve_collection_task),
    "resolve_sales_followup": RegisteredTool(name="resolve_sales_followup", permission="leads:write", description="Record a human-confirmed completion or cancellation of an internal Sales follow-up.", input_model=ResolveFollowupInput, handler=resolve_sales_followup),
    "get_lead": RegisteredTool(name="get_lead", permission="leads:read", description="Read a Sales lead within the authenticated company.", input_model=LeadInput, handler=get_lead),
    "record_discovery": RegisteredTool(name="record_discovery", permission="leads:write", description="Save human-reviewed discovery and compute transparent qualification signals.", input_model=ReviewInput, handler=record_discovery),
    "schedule_sales_call": RegisteredTool(name="schedule_sales_call", permission="leads:write", description="Request a human Sales follow-up; does not book a calendar or contact the lead.", input_model=SalesFollowupInput, handler=schedule_sales_call),
    "schedule_followup": RegisteredTool(name="schedule_followup", permission="collections:write", description="Save an internal follow-up task; does not send a reminder.", input_model=FollowupInput, handler=schedule_followup),
    "request_invoice_correction": RegisteredTool(name="request_invoice_correction", permission="collections:write", description="Request Finance review of a PO correction; never change invoice values automatically.", input_model=CorrectionInput, handler=request_invoice_correction),
    "escalate_to_finance": RegisteredTool(name="escalate_to_finance", permission="collections:write", description="Queue a collection issue for Finance review.", input_model=DisputeInput, handler=escalate_to_finance),
    "get_invoice": RegisteredTool(name="get_invoice", permission="invoices:read", description="Read a tenant-owned invoice.", input_model=InvoiceInput, handler=get_invoice),
    "record_payment_promise": RegisteredTool(name="record_payment_promise", permission="collections:write", description="Record an explicitly confirmed payment promise; does not collect money.", input_model=PromiseInput, handler=record_payment_promise),
    "create_invoice_dispute": RegisteredTool(name="create_invoice_dispute", permission="collections:write", description="Record a payment blocker for Finance review without changing the invoice amount or PO.", input_model=DisputeInput, handler=create_invoice_dispute),
    "verify_customer": RegisteredTool(
        name="verify_customer",
        permission="customers:verify",
        description="Identify an end customer conversationally without an Operra account.",
        input_model=VerifyCustomerInput,
        handler=verify_customer,
        sensitive_fields=frozenset({"reference"}),
    ),
    "get_customer": RegisteredTool(
        name="get_customer",
        permission="customers:read",
        description="Read the matched customer profile for this tenant.",
        input_model=GetCustomerInput,
        handler=get_customer,
    ),
    "get_order": RegisteredTool(
        name="get_order",
        permission="orders:read",
        description="Find the caller's most recent order.",
        input_model=GetOrderInput,
        handler=get_order,
    ),
    "get_refund_status": RegisteredTool(
        name="get_refund_status",
        permission="refunds:read",
        description="Read the finance-owned refund status for an order.",
        input_model=GetRefundStatusInput,
        handler=get_refund_status,
    ),
    "create_ticket": RegisteredTool(
        name="create_ticket",
        permission="tickets:write",
        description="Create a traceable NovaTech support case.",
        input_model=CreateTicketInput,
        handler=create_ticket,
    ),
    "escalate_to_human": RegisteredTool(
        name="escalate_to_human",
        permission="handoffs:write",
        description="Place a serious conversation in the real-agent queue.",
        input_model=EscalateToHumanInput,
        handler=escalate_to_human,
    ),
}
