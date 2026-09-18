from __future__ import annotations

import pytest

from app.repositories.company import SQLiteCompanyRepository
from app.features.care.tools import (
    CustomerNotFoundError,
    OrderNotFoundError,
    create_ticket,
    escalate_to_human,
    get_customer,
    get_order,
    verify_customer,
)
from app.tools.finance import RefundNotFoundError, get_refund_status
from app.tools.models import (
    CreateTicketInput,
    EscalateToHumanInput,
    GetCustomerInput,
    GetOrderInput,
    GetRefundStatusInput,
    VerifyCustomerInput,
)


def test_get_order_returns_seeded_customer_order(
    repository: SQLiteCompanyRepository,
) -> None:
    result = get_order(
        repository,
        GetOrderInput(tenant_id="nova-tech", customer_id="CUS-1047"),
    )

    assert result.order_id == "ORD-4821"
    assert result.status == "returned"
    assert result.item_summary == "NovaBook Air 13-inch"
    assert result.total_cents == 129900


def test_get_order_rejects_unknown_customer(
    repository: SQLiteCompanyRepository,
) -> None:
    with pytest.raises(OrderNotFoundError, match="CUS-9999"):
        get_order(
            repository,
            GetOrderInput(tenant_id="nova-tech", customer_id="CUS-9999"),
        )


def test_get_refund_status_returns_finance_owned_status(
    repository: SQLiteCompanyRepository,
) -> None:
    result = get_refund_status(
        repository,
        GetRefundStatusInput(tenant_id="nova-tech", order_id="ORD-4821"),
    )

    assert result.refund_id == "REF-8821"
    assert result.status == "processed"
    assert result.expected_by.isoformat() == "2026-08-28"
    assert result.destination == "Visa ending in 4242"


def test_get_refund_status_rejects_unknown_order(
    repository: SQLiteCompanyRepository,
) -> None:
    with pytest.raises(RefundNotFoundError, match="ORD-9999"):
        get_refund_status(
            repository,
            GetRefundStatusInput(tenant_id="nova-tech", order_id="ORD-9999"),
        )


def test_verify_and_get_customer_are_tenant_scoped(
    repository: SQLiteCompanyRepository,
) -> None:
    verified = verify_customer(
        repository,
        VerifyCustomerInput(
            tenant_id="nova-tech",
            name="Maya Pranoto",
            reference="maya.pranoto@example.com",
        ),
    )
    profile = get_customer(
        repository,
        GetCustomerInput(tenant_id="nova-tech", customer_id=verified.customer_id),
    )

    assert verified.verified is True
    assert verified.customer_id == "CUS-1047"
    assert profile.email_masked == "ma***@example.com"
    with pytest.raises(CustomerNotFoundError):
        verify_customer(
            repository,
            VerifyCustomerInput(
                tenant_id="another-tenant",
                name="Maya Pranoto",
                reference="maya.pranoto@example.com",
            ),
        )


def test_verify_customer_accepts_seeded_order_number_as_simple_reference(
    repository: SQLiteCompanyRepository,
) -> None:
    verified = verify_customer(
        repository,
        VerifyCustomerInput(
            tenant_id="nova-tech",
            name="  Maya   Pranoto ",
            reference="ord-4821",
        ),
    )

    assert verified.customer_id == "CUS-1047"


@pytest.mark.parametrize("reference", ["ORD 4821", "ord4821", "O R D 4 8 2 1", "ORD–4821"])
def test_customer_matching_accepts_order_formatting(repository, reference):
    result = verify_customer(repository, VerifyCustomerInput(
        tenant_id="nova-tech", name="Maya Pranoto", reference=reference,
    ))
    assert result.customer_id == "CUS-1047"


@pytest.mark.parametrize("name,reference,tenant", [
    ("Maya Pranoto", "ORD 4822", "nova-tech"),
    ("Maya", "ORD 4821", "nova-tech"),
    ("Maya Pranoto", "ORD 4821", "other-company"),
    ("Maya Pranoto", "anything 4821", "nova-tech"),
])
def test_customer_matching_does_not_guess_identity(repository, name, reference, tenant):
    with pytest.raises(CustomerNotFoundError):
        verify_customer(repository, VerifyCustomerInput(
            tenant_id=tenant, name=name, reference=reference,
        ))


def test_ticket_and_handoff_create_structured_customer_service_actions(
    repository: SQLiteCompanyRepository,
) -> None:
    repository.create_conversation(
        "conversation-serious",
        "nova-tech",
        "CUS-2091",
        "voice",
        "standalone",
    )
    ticket = create_ticket(
        repository,
        CreateTicketInput(
            tenant_id="nova-tech",
            conversation_id="conversation-serious",
            customer_id="CUS-2091",
            title="Account security issue",
            status="open",
            priority="urgent",
        ),
    )
    handoff = escalate_to_human(
        repository,
        EscalateToHumanInput(
            tenant_id="nova-tech",
            conversation_id="conversation-serious",
            customer_id="CUS-2091",
            channel="voice",
            reason="Customer reports an account takeover",
            priority="urgent",
        ),
    )

    assert ticket.ticket_id == "TKT-0001"
    assert handoff.handoff_id == "HND-0001"
    assert handoff.status == "waiting"
