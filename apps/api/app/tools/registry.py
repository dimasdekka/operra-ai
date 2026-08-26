from __future__ import annotations

from app.tools.care import (
    create_ticket,
    escalate_to_human,
    get_customer,
    get_order,
    verify_customer,
)
from app.tools.finance import get_refund_status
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
