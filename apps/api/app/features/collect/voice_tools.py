"""Invoice-scoped capabilities for Collect voice; independent of audio/provider code.

Voice can propose an outcome. Only the authenticated Finance application may
confirm it. These capabilities are not yet exposed as a public calling endpoint.
"""
from datetime import date, datetime, timezone
from uuid import uuid4

from app.domain.models import ToolExecutionRecord
from app.events.bus import ActivityEvent
from app.features.collect.repository import CollectRepository
from app.features.collect.permissions import CollectPermission, has_collect_permission
from app.features.collect.tools import PromiseInput
from app.tools.models import ToolCallRequest


class CollectVoiceTools:
    def __init__(self, container, user, invoice_id: str):
        if not has_collect_permission(user, CollectPermission.RECORD_OUTCOME):
            raise PermissionError("Finance access required")
        self.container = container
        self.user = user
        self.invoice = CollectRepository(container.repository.database_path).get_invoice(user.company_id, invoice_id)
        self.session_id = f"collect-voice:{uuid4()}"
        self.verified = False
        self.pending: dict | None = None
        self.confirmed: dict | None = None
        self.calls: dict[str, tuple[str, dict, dict]] = {}

    def _audit(self, call_id, name, status, result=None, error=None):
        now = datetime.now(timezone.utc)
        self.container.repository.save_tool_execution(ToolExecutionRecord(
            call_id=f"{self.session_id}:{call_id}", tenant_id=self.user.company_id,
            session_id=self.session_id, agent_id="collect", tool_name=name,
            arguments={"invoice_id": self.invoice["id"], "voice_arguments": "[REDACTED]"},
            result=result, status=status, error=error, started_at=now, completed_at=now,
        ))
        self.container.events.publish(ActivityEvent(
            type="tool.executed" if status == "succeeded" else "tool.failed",
            tenant_id=self.user.company_id, session_id=self.session_id, agent_id="collect",
            data={"tool": name, "status": status, "invoice_id": self.invoice["id"]},
        ))

    def execute(self, call_id: str, name: str, arguments: dict) -> dict:
        if call_id in self.calls:
            old_name, old_args, result = self.calls[call_id]
            if (name, arguments) != (old_name, old_args):
                raise ValueError("Tool call ID reused with different arguments")
            if name == "propose_payment_promise" and (
                not self.pending or result["proposal_id"] != self.pending["request_id"]
            ):
                raise ValueError("Proposal was withdrawn or replaced; obtain agreement and propose again")
            return result
        try:
            if name == "verify_invoice_contact":
                if set(arguments) != {"company_name", "po_number"}:
                    raise ValueError("Provide company name and PO reference")
                normalize = lambda value: " ".join(str(value).casefold().split())
                if normalize(arguments["company_name"]) != normalize(self.invoice["customer_name"]) or normalize(arguments["po_number"]) != normalize(self.invoice["po_number"]):
                    raise ValueError("Details do not match this invoice")
                self.verified = True
                result = {"status": "succeeded", "matched": True}
            elif not self.verified:
                raise ValueError("Verify the invoice contact before reading invoice details")
            elif name == "get_invoice":
                if arguments:
                    raise ValueError("Invoice scope is assigned by the server; no arguments allowed")
                result = self.container.executor.execute(ToolCallRequest(
                    call_id=f"{self.session_id}:{call_id}", tenant_id=self.user.company_id,
                    session_id=self.session_id, agent_id="collect", name=name,
                    arguments={"invoice_id": self.invoice["id"]},
                )).model_dump(mode="json")
            elif name == "discard_payment_proposal":
                if arguments or self.confirmed:
                    raise ValueError("Cannot discard this proposal")
                self.pending = None
                result = {"status": "succeeded", "outcome": "proposal_discarded"}
            elif name == "propose_payment_promise":
                if self.confirmed:
                    raise ValueError("This session already recorded an outcome")
                # A revision supersedes the previous agreement even if validation
                # fails. Never leave an old amount/date available for approval.
                self.pending = None
                if set(arguments) != {"amount_cents", "promised_date", "note"}:
                    raise ValueError("Provide only amount, date and note")
                draft = PromiseInput.model_validate({
                    **arguments, "tenant_id": self.user.company_id, "invoice_id": self.invoice["id"],
                    "actor_id": self.user.id, "request_id": uuid4(), "confirmation": True,
                })
                if draft.promised_date < date.today() or draft.amount_cents > self.invoice["amount_cents"]:
                    raise ValueError("Promise must be within the balance and dated today or later")
                self.pending = draft.model_dump(mode="json")
                result = {"status": "succeeded", "outcome": "awaiting_staff_confirmation",
                          "proposal_id": self.pending["request_id"], **arguments}
            else:
                raise ValueError("Unsupported Collect voice tool; voice cannot confirm or move money")
            if name != "get_invoice":
                self._audit(call_id, name, "succeeded", result)
            self.calls[call_id] = (name, dict(arguments), result)
            return result
        except (ValueError, LookupError) as exc:
            if self.container.repository.get_tool_execution(f"{self.session_id}:{call_id}") is None:
                self._audit(call_id, name, "failed", error=str(exc))
            raise

    def confirm(self, user, proposal_id: str) -> dict:
        """Application-only approval, never registered as an AI tool."""
        if user.id != self.user.id or user.company_id != self.user.company_id or not has_collect_permission(user, CollectPermission.RECORD_OUTCOME):
            raise PermissionError("Only the originating Finance employee can confirm")
        if not self.pending or proposal_id != self.pending["request_id"]:
            raise ValueError("Proposal is missing or has been replaced; review the current proposal")
        if self.confirmed:
            return self.confirmed
        self.confirmed = self.container.executor.execute(ToolCallRequest(
            call_id=f"{self.session_id}:confirm:{proposal_id}", tenant_id=user.company_id,
            session_id=self.session_id, agent_id="collect", name="record_payment_promise",
            arguments={key: value for key, value in self.pending.items() if key != "tenant_id"},
        )).model_dump(mode="json")
        return self.confirmed
