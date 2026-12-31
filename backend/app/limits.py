from __future__ import annotations

from fastapi import HTTPException, status
from starlette.datastructures import MutableHeaders
from starlette.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from .security import decode_token

SYNC_PATH = "/api/sync"


class BodySizeLimitMiddleware:
    """Refuses request bodies over max_bytes with 413, whether announced or streamed.

    Bodies are parsed before the server key, the rate limit or the session are checked, so only
    a POST sync batch sent with a validly signed session token may be large (max_bytes); any
    other request is held to small_bytes. Otherwise a stranger could exhaust the memory of the Pi.
    """

    def __init__(self, app: ASGIApp, max_bytes: int, small_bytes: int, jwt_secret: str) -> None:
        self.app = app
        self.max_bytes = max_bytes
        self.small_bytes = min(small_bytes, max_bytes)
        self.jwt_secret = jwt_secret

    def _limit(self, scope: Scope, headers: dict[bytes, bytes]) -> int:
        if scope.get("method") != "POST" or scope["path"] != SYNC_PATH:
            return self.small_bytes
        scheme, _, token = headers.get(b"authorization", b"").decode("latin-1").partition(" ")
        if scheme.lower() != "bearer" or decode_token(token.strip(), self.jwt_secret) is None:
            return self.small_bytes
        return self.max_bytes

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return
        headers = dict(scope["headers"])
        limit = self._limit(scope, headers)
        length = headers.get(b"content-length")
        if length is not None and length.isdigit() and int(length) > limit:
            await JSONResponse({"detail": "Request body too large"}, status_code=status.HTTP_413_CONTENT_TOO_LARGE)(
                scope, receive, send
            )
            return
        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            if message["type"] == "http.request":
                received += len(message.get("body", b""))
                if received > limit:
                    raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "Request body too large")
            return message

        await self.app(scope, limited_receive, send)


class SecurityHeadersMiddleware:
    """API answers are private JSON: never cached by a proxy, sniffed or framed. Set here as well
    as in Caddy, whose installed config is not updated by motion-update."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["Cache-Control"] = "no-store"
                headers["X-Content-Type-Options"] = "nosniff"
                headers["X-Frame-Options"] = "DENY"
                headers["Referrer-Policy"] = "no-referrer"
                headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"
            await send(message)

        await self.app(scope, receive, send_with_headers)
