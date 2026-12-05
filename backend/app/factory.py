from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import sessionmaker

from .config import Settings
from .db import make_engine
from .deps import SERVER_KEY_HEADER
from .rate_limit import SlidingWindowRateLimiter
from .routes import router
from .security import server_key_fingerprint


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings.from_env()
    app = FastAPI(
        title="SDF Lift API",
        docs_url="/api/docs" if settings.enable_docs else None,
        redoc_url="/api/redoc" if settings.enable_docs else None,
        openapi_url="/api/openapi.json" if settings.enable_docs else None,
    )
    engine = make_engine(settings.database_url)
    app.state.settings = settings
    app.state.key_fingerprint = server_key_fingerprint(settings.server_key, settings.jwt_secret)
    app.state.engine = engine
    app.state.session_factory = sessionmaker(engine, expire_on_commit=False)
    app.state.rate_limiter = SlidingWindowRateLimiter(
        per_minute=settings.rate_limit_per_minute,
        per_hour=settings.rate_limit_per_hour,
        enabled=settings.rate_limit_enabled,
    )
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", SERVER_KEY_HEADER],
        )
    app.include_router(router)
    return app