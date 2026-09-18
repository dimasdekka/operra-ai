from __future__ import annotations

from app.repositories.company import CompanyRepository
from app.tools.models import (
    CreateTicketInput,
    CreateTicketResult,
    CustomerResult,
    EscalateToHumanInput,
    EscalateToHumanResult,
    GetCustomerInput,
    GetOrderInput,
    GetOrderResult,
    VerifyCustomerInput,
)


class OrderNotFoundError(LookupError):
    pass


class CustomerNotFoundError(LookupError):
    pass


def _mask_email(email: str) -> str:
    local, domain = email.split("@", maxsplit=1)
    return f"{local[:2]}***@{domain}"


def _mask_phone(phone: str) -> str:
    return f"***{phone[-4:]}"


def _customer_result(customer) -> CustomerResult:
    return CustomerResult(
        customer_id=customer.id,
        name=customer.name,
        email_masked=_mask_email(customer.email),
        phone_masked=_mask_phone(customer.phone),
        segment=customer.segment,
    )


def verify_customer(
    repository: CompanyRepository,
    request: VerifyCustomerInput,
) -> CustomerResult:
    customer = repository.identify_customer(
        request.tenant_id,
        request.name,
        request.reference,
    )
    if customer is None:
        raise CustomerNotFoundError("We could not match those customer details for this company")
    return _customer_result(customer)


def get_customer(
    repository: CompanyRepository,
    request: GetCustomerInput,
) -> CustomerResult:
    customer = repository.get_customer(request.tenant_id, request.customer_id)
    if customer is None:
        raise CustomerNotFoundError(f"Customer {request.customer_id} was not found")
    return _customer_result(customer)


def get_order(
    repository: CompanyRepository,
    request: GetOrderInput,
) -> GetOrderResult:
    order = repository.get_order_for_customer(request.tenant_id, request.customer_id)
    if order is None:
        raise OrderNotFoundError(
            f"No order found for customer {request.customer_id}"
        )
    return GetOrderResult(
        order_id=order.id,
        customer_id=order.customer_id,
        status=order.status,
        item_summary=order.item_summary,
        total_cents=order.total_cents,
        currency=order.currency,
        ordered_at=order.ordered_at,
        returned_at=order.returned_at,
    )


def create_ticket(
    repository: CompanyRepository,
    request: CreateTicketInput,
) -> CreateTicketResult:
    ticket = repository.create_ticket(
        tenant_id=request.tenant_id,
        conversation_id=request.conversation_id,
        customer_id=request.customer_id,
        title=request.title,
        status=request.status,
        priority=request.priority,
    )
    return CreateTicketResult(
        ticket_id=ticket.id,
        conversation_id=ticket.conversation_id,
        status=ticket.status,
        priority=ticket.priority,
    )


def escalate_to_human(
    repository: CompanyRepository,
    request: EscalateToHumanInput,
) -> EscalateToHumanResult:
    handoff = repository.create_handoff(
        tenant_id=request.tenant_id,
        conversation_id=request.conversation_id,
        customer_id=request.customer_id,
        channel=request.channel,
        reason=request.reason,
        priority=request.priority,
    )
    return EscalateToHumanResult(
        handoff_id=handoff.id,
        conversation_id=handoff.conversation_id,
        status=handoff.status,
        priority=handoff.priority,
    )
