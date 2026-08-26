from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.care import public_router as public_care_router
from app.api.routes.care import router as care_router
from app.api.routes.health import router as health_router
from app.api.routes.auth import router as auth_router
from app.config import Settings
from app.container import build_container
from app.repositories.company import SQLiteCompanyRepository


def create_app(database_path: Path | str | None = None) -> FastAPI:
    settings = Settings.from_env()
    repository = SQLiteCompanyRepository(database_path or settings.database_path)
    container = build_container(repository, settings.auth_secret)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        repository.initialize()
        if repository.get_customer("nova-tech", "CUS-1047") is None:
            repository.reset_and_seed()
        yield

    app = FastAPI(
        title="Operra API",
        version="0.1.0",
        description="Operra Care vertical slice business action API",
        lifespan=lifespan,
    )
    app.state.container = container
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Care-Session-Token"],
    )
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(care_router)
    app.include_router(public_care_router)
    return app


app = create_app()
