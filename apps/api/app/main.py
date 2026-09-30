from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.features.care.routes import public_router as public_care_router
from app.features.care.routes import router as care_router
from app.api.routes.health import router as health_router
from app.api.routes.auth import router as auth_router
from app.features.care.voice import router as voice_router
from app.features.care.context import router as care_context_router
from app.features.collect.routes import router as collect_router
from app.features.collect.voice import router as collect_voice_router
from app.features.collect.repository import CollectRepository
from app.features.collect.portal import router as collect_portal_router, initialize_portal
from app.features.sales.routes import router as sales_router
from app.features.sales.voice import router as sales_voice_router
from app.features.sales.repository import SalesRepository
from app.features.demo.routes import router as demo_router
from app.features.demo.voice import router as demo_voice_router
from app.features.email_studio.routes import router as email_router
from app.features.email_studio.service import EmailStore
from app.config import Settings
from app.container import build_container
from app.repositories.company import SQLiteCompanyRepository


def create_app(database_path: Path | str | None = None) -> FastAPI:
    settings = Settings.from_env()
    repository = SQLiteCompanyRepository(database_path or settings.database_path)
    container = build_container(repository, settings.auth_secret, demo_mode=settings.demo_mode)

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        repository.initialize()
        container.auth.initialize()
        CollectRepository(repository.database_path).initialize_collect()
        initialize_portal(repository.database_path)
        SalesRepository(repository.database_path).initialize_sales()
        EmailStore(repository.database_path).initialize()
        yield

    app = FastAPI(
        title="Operra API",
        version="0.1.0",
        description="Operra Care vertical slice business action API",
        lifespan=lifespan,
    )
    app.state.container = container
    app.state.voice_sessions = set()
    app.state.collect_voice_sessions = {}
    app.state.sales_voice_sessions = {}
    app.state.demo_voice_sessions = {}
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[settings.web_origin],
        allow_credentials=True,
        allow_methods=["GET", "POST", "OPTIONS"],
        allow_headers=["Content-Type", "X-Care-Session-Token", "Authorization"],
    )
    app.include_router(health_router)
    app.include_router(auth_router)
    app.include_router(care_router)
    # Public demo identity flows are not production customer authentication.
    if settings.demo_mode:
        app.include_router(public_care_router)
    app.include_router(voice_router)
    app.include_router(care_context_router)
    app.include_router(collect_router)
    if settings.demo_mode:
        app.include_router(collect_portal_router)
    app.include_router(collect_voice_router)
    app.include_router(sales_router)
    app.include_router(sales_voice_router)
    if settings.demo_mode:
        app.include_router(demo_router)
        app.include_router(demo_voice_router)
    app.include_router(email_router)
    return app


app = create_app()
