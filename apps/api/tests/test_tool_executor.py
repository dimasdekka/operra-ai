from __future__ import annotations

import pytest

from app.events.bus import EventBus
from app.repositories.company import SQLiteCompanyRepository
from app.tools.executor import ToolExecutor, ToolExecutionError
from app.tools.models import ToolCallRequest


def test_executor_logs_success_and_reuses_duplicate_call(
    repository: SQLiteCompanyRepository,
    events: EventBus,
) -> None:
    executor = ToolExecutor(repository, events)
    request = ToolCallRequest(
        call_id="call-order-1",
        tenant_id="nova-tech",
        session_id="session-1",
        agent_id="care",
        name="get_order",
        arguments={"customer_id": "CUS-1047"},
    )

    first = executor.execute(request)
    second = executor.execute(request)
    records = repository.list_tool_executions("session-1")

    assert first.result["order_id"] == "ORD-4821"
    assert second.cached is True
    assert len(records) == 1
    assert records[0].status == "succeeded"


def test_executor_logs_failed_unknown_tool(
    repository: SQLiteCompanyRepository,
    events: EventBus,
) -> None:
    executor = ToolExecutor(repository, events)

    with pytest.raises(ToolExecutionError, match="Unknown tool"):
        executor.execute(
            ToolCallRequest(
                    call_id="call-bad-1",
                    tenant_id="nova-tech",
                    session_id="session-2",
                agent_id="care",
                name="delete_order",
                arguments={},
            )
        )

    records = repository.list_tool_executions("session-2")
    assert len(records) == 1
    assert records[0].status == "failed"
    assert records[0].error == "Unknown tool: delete_order"
