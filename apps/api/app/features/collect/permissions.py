"""Staff Collect capabilities. Public grants remain a separate authority.

This is the current manager policy, not production membership provisioning.
Every record query must still be scoped to the authenticated company_id.
"""

from enum import StrEnum

from fastapi import Depends, HTTPException

from app.api.dependencies import get_current_user
from app.services.auth import AuthUser


class CollectPermission(StrEnum):
    READ = "collect.read"
    RECORD_OUTCOME = "collect.outcome.record"
    REOPEN_OUTCOME = "collect.outcome.reopen"
    MANAGE_TASKS = "collect.tasks.manage"
    MANAGE_ACCESS = "collect.access.manage"
    REVIEW_CUSTOMER = "collect.customer.review"


# New capabilities must be granted deliberately, never by enum expansion alone.
_MANAGER_PERMISSIONS = frozenset({
    CollectPermission.READ,
    CollectPermission.RECORD_OUTCOME,
    CollectPermission.REOPEN_OUTCOME,
    CollectPermission.MANAGE_TASKS,
    CollectPermission.MANAGE_ACCESS,
    CollectPermission.REVIEW_CUSTOMER,
})
_ROLE_PERMISSIONS = {
    "executive": _MANAGER_PERMISSIONS,
    "finance_manager": _MANAGER_PERMISSIONS,
}


def has_collect_permission(user: AuthUser, permission: CollectPermission) -> bool:
    # A department alone cannot grant a capability; inconsistent identities deny.
    return bool(
        isinstance(permission, CollectPermission)
        and user.id.strip()
        and user.company_id.strip()
        and "finance" in user.departments
        and permission in _ROLE_PERMISSIONS.get(user.role, frozenset())
    )


def require_collect_permission(permission: CollectPermission):
    if not isinstance(permission, CollectPermission):
        raise ValueError("Unknown Collect permission")

    def dependency(user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if not has_collect_permission(user, permission):
            raise HTTPException(status_code=403, detail="Your role cannot access finance")
        return user

    # Explicit inventory supports tests that prevent an unguarded staff route.
    dependency.collect_permission = permission
    return dependency
