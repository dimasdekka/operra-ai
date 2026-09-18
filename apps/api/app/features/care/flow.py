from __future__ import annotations

from datetime import date
from typing import Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field

from app.events.bus import ActivityEvent, EventBus
from app.repositories.company import CompanyRepository
from app.services.sessions import CareSession
from app.tools.executor import ToolExecutor
from app.tools.models import ToolCallRequest, ToolCallResult


class CareFlowRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    transcript: str = Field(min_length=1, max_length=500)


class HandoffSummary(BaseModel):
    handoff_id: str
    status: str
    priority: str
    queue: str


class CareFlowResponse(BaseModel):
    session_id: str
    transcript: str
    tool_results: list[ToolCallResult]
    response_text: str
    outcome: Literal["resolved", "escalated", "active"]
    handoff: HandoffSummary | None = None


SERIOUS_TERMS = {
    "account hacked",
    "hacked",
    "fraud",
    "stolen",
    "charged twice",
    "lawsuit",
    "legal action",
    "real agent",
    "human agent",
    "supervisor",
    "emergency",
}
URGENT_TERMS = {"account hacked", "hacked", "fraud", "stolen", "emergency"}


class CareFlowService:
    def __init__(
        self,
        executor: ToolExecutor,
        events: EventBus,
        repository: CompanyRepository,
    ):
        self.executor = executor
        self.events = events
        self.repository = repository

    def _execute(
        self,
        session: CareSession,
        name: str,
        arguments: dict[str, object],
    ) -> ToolCallResult:
        return self.executor.execute(
            ToolCallRequest(
                call_id=str(uuid4()),
                tenant_id=session.tenant_id,
                session_id=session.id,
                agent_id="care",
                name=name,
                arguments=arguments,
            )
        )

    def handle(self, session: CareSession, request: CareFlowRequest) -> CareFlowResponse:
        if session.customer_id is None or session.customer_name is None:
            raise LookupError("Care must identify the customer before using business tools")
        transcript = request.transcript.strip()
        self.repository.add_message(
            session.id,
            session.tenant_id,
            "customer",
            transcript,
        )
        self.events.publish(
            ActivityEvent(
                type="transcript.final",
                tenant_id=session.tenant_id,
                session_id=session.id,
                data={
                    "speaker": "customer",
                    "text": transcript,
                    "customer_id": session.customer_id,
                    "customer_name": session.customer_name,
                    "channel": session.channel,
                },
            )
        )

        normalized = transcript.lower()
        if any(term in normalized for term in SERIOUS_TERMS):
            return self._handle_escalation(session, transcript, normalized)
        return self._handle_refund(session, transcript)

    def _handle_refund(
        self,
        session: CareSession,
        transcript: str,
    ) -> CareFlowResponse:
        customer_result = self._execute(
            session,
            "get_customer",
            {"customer_id": session.customer_id},
        )
        order_result = self._execute(
            session,
            "get_order",
            {"customer_id": session.customer_id},
        )
        refund_result = self._execute(
            session,
            "get_refund_status",
            {"order_id": order_result.result["order_id"]},
        )
        ticket_result = self._execute(
            session,
            "create_ticket",
            {
                "conversation_id": session.id,
                "customer_id": session.customer_id,
                "title": "Refund status explained by Operra Care",
                "status": "resolved",
                "priority": "normal",
            },
        )

        response_text = self._build_refund_response(order_result, refund_result)
        self.repository.add_message(
            session.id,
            session.tenant_id,
            "care",
            response_text,
        )
        self.repository.update_conversation(
            session.id,
            session.tenant_id,
            "resolved",
            "normal",
            "Refund status confirmed and resolved by Operra Care",
        )
        self.events.publish(
            ActivityEvent(
                type="assistant.response",
                tenant_id=session.tenant_id,
                session_id=session.id,
                data={"speaker": "care", "text": response_text},
            )
        )
        self.events.publish(
            ActivityEvent(
                type="conversation.completed",
                tenant_id=session.tenant_id,
                session_id=session.id,
                data={
                    "tools_executed": 4,
                    "customer_id": session.customer_id,
                    "ticket_id": ticket_result.result["ticket_id"],
                    "outcome": "resolved",
                },
            )
        )
        return CareFlowResponse(
            session_id=session.id,
            transcript=transcript,
            tool_results=[
                customer_result,
                order_result,
                refund_result,
                ticket_result,
            ],
            response_text=response_text,
            outcome="resolved",
        )

    def _handle_escalation(
        self,
        session: CareSession,
        transcript: str,
        normalized: str,
    ) -> CareFlowResponse:
        priority = "urgent" if any(term in normalized for term in URGENT_TERMS) else "high"
        reason = transcript[:240]
        customer_result = self._execute(
            session,
            "get_customer",
            {"customer_id": session.customer_id},
        )
        ticket_result = self._execute(
            session,
            "create_ticket",
            {
                "conversation_id": session.id,
                "customer_id": session.customer_id,
                "title": "Serious customer issue requires human review",
                "status": "open",
                "priority": priority,
            },
        )
        handoff_result = self._execute(
            session,
            "escalate_to_human",
            {
                "conversation_id": session.id,
                "customer_id": session.customer_id,
                "channel": session.channel,
                "reason": reason,
                "priority": priority,
            },
        )

        response_text = (
            "I’m connecting you to a NovaTech support specialist now. "
            "I matched your customer record and shared the issue and conversation context "
            "so you will not need to repeat everything."
        )
        self.repository.add_message(session.id, session.tenant_id, "care", response_text)
        self.repository.update_conversation(
            session.id,
            session.tenant_id,
            "escalated",
            priority,
            "Serious issue routed to a real NovaTech support agent",
        )
        self.events.publish(
            ActivityEvent(
                type="assistant.response",
                tenant_id=session.tenant_id,
                session_id=session.id,
                data={"speaker": "care", "text": response_text},
            )
        )
        self.events.publish(
            ActivityEvent(
                type="conversation.escalated",
                tenant_id=session.tenant_id,
                session_id=session.id,
                data={
                    "customer_id": session.customer_id,
                    "customer_name": session.customer_name,
                    "channel": session.channel,
                    "ticket_id": ticket_result.result["ticket_id"],
                    "handoff_id": handoff_result.result["handoff_id"],
                    "priority": priority,
                    "reason": reason,
                },
            )
        )
        return CareFlowResponse(
            session_id=session.id,
            transcript=transcript,
            tool_results=[customer_result, ticket_result, handoff_result],
            response_text=response_text,
            outcome="escalated",
            handoff=HandoffSummary(
                handoff_id=str(handoff_result.result["handoff_id"]),
                status=str(handoff_result.result["status"]),
                priority=str(handoff_result.result["priority"]),
                queue=str(handoff_result.result["queue"]),
            ),
        )

    @staticmethod
    def _build_refund_response(
        order_result: ToolCallResult,
        refund_result: ToolCallResult,
    ) -> str:
        refund = refund_result.result
        amount = refund["amount_cents"] / 100
        expected_by = date.fromisoformat(refund["expected_by"])
        expected_label = expected_by.strftime("%B %d").replace(" 0", " ")
        return (
            f"I found order {order_result.result['order_id']}. "
            f"Your {refund['currency']} {amount:,.2f} refund was processed to "
            f"{refund['destination']} and should arrive by {expected_label}. "
            "I’ve also saved this conversation as a resolved support case."
        )
