"""Session-scoped business capabilities. No microphone or provider dependencies."""
from __future__ import annotations
from datetime import datetime, timezone

from app.container import Container
from app.domain.models import ToolExecutionRecord
from app.events.bus import ActivityEvent
from app.services.sessions import CareSession
from app.tools.models import ToolCallRequest


class CareVoiceTools:
    def __init__(self, container: Container, session: CareSession):
        self.container = container
        self.session = session
        self.order_id: str | None = None
        self.refund_checked = False
        self.handoff: dict | None = None

    def publish(self, event_type: str, data: dict) -> None:
        self.container.events.publish(ActivityEvent(
            type=event_type, tenant_id=self.session.tenant_id,
            session_id=self.session.id, data=data,
        ))

    def _execute(self, call_id: str, name: str, arguments: dict) -> dict:
        result = self.container.executor.execute(ToolCallRequest(
            call_id=f"{self.session.id}:{call_id}", tenant_id=self.session.tenant_id,
            session_id=self.session.id, agent_id="care", name=name, arguments=arguments,
        ))
        return result.model_dump(mode="json")

    def execute(self, call_id: str, name: str, arguments: dict) -> dict:
        try:
            return self._execute_scoped(call_id, name, arguments)
        except Exception as exc:
            audit_id = f"{self.session.id}:{call_id}"
            if self.container.repository.get_tool_execution(audit_id) is None:
                now = datetime.now(timezone.utc)
                self.container.repository.save_tool_execution(ToolExecutionRecord(
                    call_id=audit_id, tenant_id=self.session.tenant_id,
                    session_id=self.session.id, agent_id="care", tool_name=name,
                    arguments={"boundary": "rejected"}, result=None, status="failed",
                    error=str(exc), started_at=now, completed_at=now,
                ))
                self.publish("tool.failed", {"tool": name, "status": "failed", "error": str(exc)})
            raise

    def _execute_scoped(self, call_id: str, name: str, arguments: dict) -> dict:
        session = self.session
        if name == "verify_customer":
            if session.customer_id:
                return {"status": "already_identified", "name": session.customer_name}
            result = self._execute(call_id, name, arguments)
            customer = result["result"]
            self.container.sessions.identify(session.id, customer_id=customer["customer_id"], customer_name=customer["name"])
            self.container.repository.create_conversation(session.id, session.tenant_id, session.customer_id, session.channel, session.surface)
            self.publish("customer.identified", {"customer_id": session.customer_id, "customer_name": session.customer_name, "channel": session.channel})
            return result
        if not session.customer_id:
            raise ValueError("Ask for full name and email or order reference, then call verify_customer first.")
        if arguments and name in {"get_order", "get_refund_status"}:
            raise ValueError("This tool takes no arguments. Customer and order scope are assigned by the server.")
        if name == "get_order":
            result = self._execute(call_id, name, {"customer_id": session.customer_id})
            self.order_id = result["result"]["order_id"]
            return result
        if name == "get_refund_status":
            if not self.order_id:
                raise ValueError("Call get_order first. Do not guess an order ID.")
            result = self._execute(call_id, name, {"order_id": self.order_id})
            self.refund_checked = True
            return result
        if name == "escalate_to_human":
            if self.handoff:
                return self.handoff
            # Tenant, customer and conversation IDs are never model-controlled.
            result = self._execute(call_id, name, {
                **arguments, "customer_id": session.customer_id,
                "conversation_id": session.id, "channel": session.channel,
            })
            self.handoff = result
            self.container.repository.update_conversation(session.id, session.tenant_id, "escalated", result["result"]["priority"], "Human support requested")
            self.publish("conversation.escalated", result["result"])
            return result
        raise ValueError("Unsupported Care tool. Only customer matching, order, refund and human handoff are available.")

    def transcript(self, speaker: str, text: str) -> None:
        # Pre-identification turns can contain identifiers; do not persist them.
        if not self.session.customer_id:
            return
        self.container.repository.add_message(self.session.id, self.session.tenant_id, speaker, text)
        self.publish("transcript.final" if speaker == "customer" else "assistant.response", {"speaker": speaker, "text": text})
        if speaker == "care" and self.refund_checked and not self.handoff:
            # An answer was delivered, not just a successful database lookup.
            self._execute("refund-case", "create_ticket", {
                "conversation_id": self.session.id, "customer_id": self.session.customer_id,
                "title": "Refund status explained by Operra Care", "status": "resolved", "priority": "normal",
            })
            self.container.repository.update_conversation(self.session.id, self.session.tenant_id, "resolved", "normal", "Refund status explained by Care voice agent")
            self.publish("conversation.completed", {"outcome": "resolved"})
