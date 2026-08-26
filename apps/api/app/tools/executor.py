from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from app.agents.registry import get_agent
from app.domain.models import ToolExecutionRecord
from app.events.bus import ActivityEvent, EventBus
from app.repositories.company import CompanyRepository
from app.tools.models import ToolCallRequest, ToolCallResult
from app.tools.registry import TOOLS


class ToolExecutionError(RuntimeError):
    pass


class ToolPermissionError(ToolExecutionError):
    pass


class ToolExecutor:
    def __init__(self, repository: CompanyRepository, events: EventBus):
        self.repository = repository
        self.events = events

    def execute(self, request: ToolCallRequest) -> ToolCallResult:
        cached = self.repository.get_tool_execution(request.call_id)
        if cached is not None:
            if cached.status != "succeeded" or cached.result is None:
                raise ToolExecutionError(cached.error or "Previous tool call failed")
            return ToolCallResult(
                call_id=cached.call_id,
                name=cached.tool_name,
                status=cached.status,
                result=cached.result,
                cached=True,
            )

        started_at = datetime.now(timezone.utc)
        self.events.publish(
            ActivityEvent(
                type="tool.started",
                tenant_id=request.tenant_id,
                session_id=request.session_id,
                agent_id=request.agent_id,
                data={"call_id": request.call_id, "tool": request.name},
            )
        )

        result: dict[str, Any] | None = None
        error: str | None = None
        try:
            agent = get_agent(request.agent_id)
            tool = TOOLS.get(request.name)
            if tool is None:
                raise ToolExecutionError(f"Unknown tool: {request.name}")
            if tool.name not in agent.allowed_tools:
                raise ToolPermissionError(
                    f"Agent {agent.id} is not allowed to call {tool.name}"
                )
            if tool.permission not in agent.permissions:
                raise ToolPermissionError(
                    f"Agent {agent.id} lacks permission {tool.permission}"
                )
            validated_input = tool.input_model.model_validate(
                {**request.arguments, "tenant_id": request.tenant_id}
            )
            output = tool.handler(self.repository, validated_input)
            result = output.model_dump(mode="json")
        except Exception as exc:
            error = str(exc)
            raise
        finally:
            completed_at = datetime.now(timezone.utc)
            status = "succeeded" if error is None else "failed"
            audit_arguments = {
                key: "[REDACTED]" if key in tool.sensitive_fields else value
                for key, value in request.arguments.items()
            } if 'tool' in locals() and tool is not None else request.arguments
            self.repository.save_tool_execution(
                ToolExecutionRecord(
                    call_id=request.call_id,
                    tenant_id=request.tenant_id,
                    session_id=request.session_id,
                    agent_id=request.agent_id,
                    tool_name=request.name,
                    arguments=audit_arguments,
                    result=result,
                    status=status,
                    error=error,
                    started_at=started_at,
                    completed_at=completed_at,
                )
            )
            self.events.publish(
                ActivityEvent(
                    type="tool.executed" if error is None else "tool.failed",
                    tenant_id=request.tenant_id,
                    session_id=request.session_id,
                    agent_id=request.agent_id,
                    data={
                        "call_id": request.call_id,
                        "tool": request.name,
                        "status": status,
                        "result": result,
                        "error": error,
                        "duration_ms": round(
                            (completed_at - started_at).total_seconds() * 1000,
                            2,
                        ),
                    },
                )
            )

        return ToolCallResult(
            call_id=request.call_id,
            name=request.name,
            status="succeeded",
            result=result or {},
        )
