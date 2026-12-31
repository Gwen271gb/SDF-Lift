from __future__ import annotations

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.orm import sessionmaker

from .activity import ActivityCache
from .config import Settings
from .db import make_engine
from .admin import router as admin_router
from .deps import ADMIN_TOKEN_HEADER, SERVER_KEY_HEADER
from .limits import BodySizeLimitMiddleware, SecurityHeadersMiddleware
from .rate_limit import SlidingWindowRateLimiter
from .routes import router
from .serverkey import load_server_key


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
    app.state.engine = engine
    app.state.session_factory = sessionmaker(engine, expire_on_commit=False)
    app.state.activity = ActivityCache()
    # SERVER_KEY, or the key set from the admin panel (stored in the database).
    load_server_key(app)
    app.state.rate_limiter = SlidingWindowRateLimiter(
        per_minute=settings.rate_limit_per_minute,
        per_hour=settings.rate_limit_per_hour,
        enabled=settings.rate_limit_enabled,
    )
    # Admin password (unlock, server key change): 2 wrong tries a minute per admin account,
    # whatever the IP, on top of the per-IP limit above. Always on: RATE_LIMIT_ENABLED=false
    # (dev sandbox, tests) does not lift it.
    app.state.admin_password_limiter = SlidingWindowRateLimiter(per_minute=2, per_hour=10)
    # Wrong passwords per account, whatever the IP: many addresses cannot share the guessing.
    app.state.account_limiter = SlidingWindowRateLimiter(
        per_minute=10, per_hour=30, enabled=settings.rate_limit_enabled
    )
    if settings.cors_origins:
        app.add_middleware(
            CORSMiddleware,
            allow_origins=settings.cors_origins,
            allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allow_headers=["Authorization", "Content-Type", SERVER_KEY_HEADER, ADMIN_TOKEN_HEADER],
            expose_headers=["Retry-After"],  # the app shows how long to wait after a 429
        )
    app.add_middleware(
        BodySizeLimitMiddleware,
        max_bytes=settings.max_body_bytes,
        small_bytes=settings.max_small_body_bytes,
        jwt_secret=settings.jwt_secret,
    )
    app.add_middleware(SecurityHeadersMiddleware)
    app.add_exception_handler(RequestValidationError, _validation_error)
    app.include_router(router)
    app.include_router(admin_router)
    return app


async def _validation_error(_request: Request, exc: Exception) -> JSONResponse:
    """422 without echoing the request data back (FastAPI's default includes it: a NaN in it
    made the error response itself crash, and a large body was sent back whole)."""
    errors = exc.errors() if isinstance(exc, RequestValidationError) else []
    return JSONResponse(
        {"detail": [{"loc": list(e.get("loc", ())), "msg": e.get("msg", ""), "type": e.get("type", "")} for e in errors]},
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
    )
