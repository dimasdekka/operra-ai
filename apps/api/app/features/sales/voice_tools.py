"""Lead-scoped Sales voice proposals. The model cannot save or contact a lead."""
from datetime import datetime, timezone
from uuid import uuid4

from app.domain.models import ToolExecutionRecord
from app.events.bus import ActivityEvent
from app.tools.models import ToolCallRequest
from .repository import SalesRepository
from .schemas import Discovery


class SalesVoiceTools:
    def __init__(self, container, user, lead_id):
        if "sales" not in user.departments:
            raise PermissionError("Sales access required")
        self.container, self.user = container, user
        self.lead = SalesRepository(container.repository.database_path).get_lead(user.company_id, lead_id)
        self.session_id = f"sales-voice:{uuid4()}"
        self.pending = self.confirmed = None
        self.verified = False
        self.calls = {}

    def execute(self, call_id, name, arguments):
        if call_id in self.calls:
            previous_name, previous_args, result = self.calls[call_id]
            if (name, arguments) != (previous_name, previous_args):
                raise ValueError("Tool call ID reused")
            if name == "propose_discovery" and (not self.pending or result["proposal_id"] != self.pending["request_id"]):
                raise ValueError("Draft withdrawn; propose again after agreement")
            return result
        now = datetime.now(timezone.utc)
        result, error = None, None
        try:
            if name == "verify_lead_contact":
                if set(arguments) != {"company_name", "contact_name"}:
                    raise ValueError("Provide company and contact name")
                normalize = lambda value: " ".join(str(value).casefold().split())
                if any(normalize(arguments[key]) != normalize(self.lead[key]) for key in arguments):
                    raise ValueError("Contact does not match this lead")
                self.verified = True
                result = {"status": "succeeded", "matched": True}
            elif not self.verified:
                raise ValueError("Verify the contact first")
            elif name == "discard_discovery":
                if arguments or self.confirmed:
                    raise ValueError("Cannot discard this draft")
                self.pending = None
                result = {"status": "succeeded", "outcome": "discarded"}
            elif name == "propose_discovery":
                if self.confirmed:
                    raise ValueError("An outcome is already saved")
                self.pending = None
                discovery = Discovery.model_validate(arguments)
                if len(discovery.evidence_note) < 20:
                    raise ValueError("Include supporting conversation evidence, at least 20 characters")
                self.pending = {"request_id": str(uuid4()), "expected_revision": self.lead["revision"],
                                "discovery": discovery.model_dump(mode="json")}
                result = {"status": "succeeded", "outcome": "awaiting_staff_review", "proposal_id": self.pending["request_id"]}
            else:
                raise ValueError("Unsupported voice tool; saving requires staff approval")
            self.calls[call_id] = (name, dict(arguments), result)
            return result
        except (ValueError, LookupError) as exc:
            error = str(exc)
            raise
        finally:
            status = "failed" if error else "succeeded"
            self.container.repository.save_tool_execution(ToolExecutionRecord(
                call_id=f"{self.session_id}:{call_id}", tenant_id=self.user.company_id,
                session_id=self.session_id, agent_id="sales", tool_name=name,
                arguments={"lead_id": self.lead["id"], "voice_arguments": "[REDACTED]"},
                result=result, error=error, status=status, started_at=now, completed_at=datetime.now(timezone.utc)))
            self.container.events.publish(ActivityEvent(type="tool.failed" if error else "tool.executed",
                tenant_id=self.user.company_id, session_id=self.session_id, agent_id="sales",
                data={"tool": name, "status": status, "lead_id": self.lead["id"]}))

    def confirm(self, user, proposal_id):
        if user.id != self.user.id or user.company_id != self.user.company_id or "sales" not in user.departments:
            raise PermissionError("Only the session owner can approve")
        if not self.pending or proposal_id != self.pending["request_id"]:
            raise ValueError("Draft was withdrawn or replaced")
        if self.confirmed:
            return self.confirmed
        self.confirmed = self.container.executor.execute(ToolCallRequest(
            call_id=f"{self.session_id}:confirm:{proposal_id}", tenant_id=user.company_id,
            session_id=self.session_id, agent_id="sales", name="record_discovery",
            arguments={**self.pending, "lead_id": self.lead["id"], "actor_id": user.id, "confirmed": True},
        )).model_dump(mode="json")
        return self.confirmed
