from __future__ import annotations

from app.repositories.company import CompanyRepository
from app.tools.models import GetRefundStatusInput, GetRefundStatusResult


class RefundNotFoundError(LookupError):
    pass


def get_refund_status(
    repository: CompanyRepository,
    request: GetRefundStatusInput,
) -> GetRefundStatusResult:
    refund = repository.get_refund_for_order(request.tenant_id, request.order_id)
    if refund is None:
        raise RefundNotFoundError(f"No refund found for order {request.order_id}")
    return GetRefundStatusResult(
        refund_id=refund.id,
        order_id=refund.order_id,
        status=refund.status,
        amount_cents=refund.amount_cents,
        currency=refund.currency,
        initiated_at=refund.initiated_at,
        expected_by=refund.expected_by,
        destination=refund.destination,
    )
