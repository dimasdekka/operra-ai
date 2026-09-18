from .repository import SalesRepository
from .schemas import LeadInput, LeadResult, ReviewInput, FollowupInput, ActionResult
from .schemas import ResolveFollowupInput


def resolve_sales_followup(repository, data: ResolveFollowupInput) -> ActionResult:
    return ActionResult.model_validate(SalesRepository(repository.database_path).record(
        data.tenant_id, data.lead_id, str(data.request_id), "followup_resolution",
        {"followup_id": str(data.followup_id), "outcome": data.outcome, "note": data.note},
        data.actor_id, data.expected_revision))


def get_lead(repository, data: LeadInput) -> LeadResult:
    return LeadResult.model_validate(SalesRepository(repository.database_path).get_lead(data.tenant_id, data.lead_id))


def record_discovery(repository, data: ReviewInput) -> ActionResult:
    return ActionResult.model_validate(SalesRepository(repository.database_path).record(
        data.tenant_id, data.lead_id, str(data.request_id), "discovery", data.discovery.model_dump(mode="json"), data.actor_id, data.expected_revision))


def schedule_sales_call(repository, data: FollowupInput) -> ActionResult:
    return ActionResult.model_validate(SalesRepository(repository.database_path).record(
        data.tenant_id, data.lead_id, str(data.request_id), "followup",
        {"due_date": data.due_date.isoformat(), "note": data.note}, data.actor_id, data.expected_revision))
