from collections.abc import Callable

from fastapi import Cookie, Depends, HTTPException, Request

from app.container import Container
from app.services.auth import AuthUser, DepartmentId, AuthenticationError

AUTH_COOKIE = "operra_session"


def get_container(request: Request) -> Container:
    return request.app.state.container


def get_current_user(
    session_token: str | None = Cookie(default=None, alias=AUTH_COOKIE),
    container: Container = Depends(get_container),
) -> AuthUser:
    if not session_token:
        raise HTTPException(status_code=401, detail="Authentication required")
    try:
        return container.auth.verify_token(session_token)
    except AuthenticationError as exc:
        raise HTTPException(status_code=401, detail=str(exc)) from exc


def require_department(
    department_id: DepartmentId,
) -> Callable[[AuthUser], AuthUser]:
    def dependency(user: AuthUser = Depends(get_current_user)) -> AuthUser:
        if department_id not in user.departments:
            raise HTTPException(
                status_code=403,
                detail=f"Your role cannot access {department_id}",
            )
        return user

    return dependency
