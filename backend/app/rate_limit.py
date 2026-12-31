from __future__ import annotations

import ipaddress
import math
import threading
import time
from collections import deque
from collections.abc import Callable

from fastapi import Request

_MAX_TRACKED_KEYS = 10_000

_TRUSTED_PROXY_NETS = (
    ipaddress.ip_network("127.0.0.0/8"),
    ipaddress.ip_network("10.0.0.0/8"),
    ipaddress.ip_network("172.16.0.0/12"),
    ipaddress.ip_network("192.168.0.0/16"),
    ipaddress.ip_network("::1/128"),
    ipaddress.ip_network("fc00::/7"),
    ipaddress.ip_network("fe80::/10"),
)


def _is_trusted_proxy(host: str) -> bool:
    if not host:
        return False
    if host == "testclient":
        return True
    try:
        ip = ipaddress.ip_address(host)
        if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
            ip = ip.ipv4_mapped
        return any(ip in net for net in _TRUSTED_PROXY_NETS)
    except ValueError:
        return False


def _is_loopback(host: str) -> bool:
    try:
        return ipaddress.ip_address(host).is_loopback
    except ValueError:
        return False


def _last(value: str) -> str:
    parts = [p.strip() for p in value.split(",") if p.strip()]
    return parts[-1] if parts else ""


def _first(value: str) -> str:
    return value.split(",")[0].strip()


def extract_client_ip(request: Request) -> str:
    """Return the client IP used for rate limiting.

    Chain: client -> [cloudflared on the Pi] -> Caddy -> API (Docker, private peer).
    - X-Forwarded-For is honored only from a local proxy. We walk it from right to left and
      take the rightmost non-private/non-loopback IP (or the last entry if all hops are local),
      so a spoofed leading X-Forwarded-For header sent by an external client can never bypass
      the rate limiter or fake loopback, while multi-hop local proxies still resolve the client.
    - CF-Connecting-IP is honored only when the last hop is loopback, i.e. the request came
      through cloudflared running on the same machine (Cloudflare overwrites the header).
      Sent by anyone else (LAN, open ports), it is ignored: otherwise a client could pick a
      new fake IP for every attempt and never be rate-limited.
    """
    peer = request.client.host if request.client else ""
    if not _is_trusted_proxy(peer):
        return peer or "unknown"
    parts = [p.strip() for p in request.headers.get("x-forwarded-for", "").split(",") if p.strip()]
    if not parts:
        hop = peer
    else:
        last_hop = parts[-1]
        if _is_loopback(last_hop):
            cf_ip = _first(request.headers.get("cf-connecting-ip", ""))
            if cf_ip:
                return cf_ip
            return last_hop
        hop = next((p for p in reversed(parts) if not _is_trusted_proxy(p)), last_hop)
    if _is_loopback(hop):
        cf_ip = _first(request.headers.get("cf-connecting-ip", ""))
        if cf_ip:
            return cf_ip
    return hop or "unknown"


def rate_limit_key(ip: str) -> str:
    """IPv6 clients are counted per /64: one home connection owns 2**64 addresses, so counting
    single addresses would let it try passwords without limit."""
    try:
        addr = ipaddress.ip_address(ip.partition("%")[0])
    except ValueError:
        return ip[:64]
    if isinstance(addr, ipaddress.IPv6Address):
        if addr.ipv4_mapped is not None:
            return str(addr.ipv4_mapped)
        return str(ipaddress.ip_network((addr, 64), strict=False))
    return str(addr)


class SlidingWindowRateLimiter:
    """Thread-safe in-memory sliding-window rate limiter (per-minute and per-hour limits)."""

    def __init__(
        self,
        per_minute: int = 5,
        per_hour: int = 30,
        enabled: bool = True,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self.per_minute = per_minute
        self.per_hour = per_hour
        self.enabled = enabled
        self._clock = clock
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def _prune_stale_keys(self, now: float) -> None:
        hour_cutoff = now - 3600.0
        stale = [k for k, dq in self._hits.items() if not dq or dq[-1] <= hour_cutoff]
        for k in stale:
            del self._hits[k]

    def check(self, key: str) -> int | None:
        """Record an attempt for key or return Retry-After seconds if rate-limited."""
        return self._check(key, record=True)

    def blocked(self, key: str) -> int | None:
        """Retry-After seconds if key is rate-limited, without recording an attempt
        (pair with record() to count failures only)."""
        return self._check(key, record=False)

    def record(self, key: str) -> None:
        """Count one attempt for key, even past the limit."""
        if not self.enabled:
            return
        with self._lock:
            self._hits.setdefault(key, deque()).append(self._clock())

    def _check(self, key: str, *, record: bool) -> int | None:
        if not self.enabled:
            return None
        with self._lock:
            now = self._clock()
            if len(self._hits) > _MAX_TRACKED_KEYS:
                self._prune_stale_keys(now)
                while len(self._hits) > _MAX_TRACKED_KEYS:  # still full: forget the oldest
                    del self._hits[next(iter(self._hits))]

            hour_cutoff = now - 3600.0
            min_cutoff = now - 60.0
            dq = self._hits.get(key)
            if dq is not None:
                while dq and dq[0] <= hour_cutoff:
                    dq.popleft()
                if not dq:
                    del self._hits[key]
                    dq = None

            retry_after = 0
            if dq is not None:
                min_count = 0
                oldest_min: float | None = None
                for ts in dq:
                    if ts > min_cutoff:
                        if oldest_min is None:
                            oldest_min = ts
                        min_count += 1
                if min_count >= self.per_minute and oldest_min is not None:
                    retry_after = max(retry_after, max(1, math.ceil(60.0 - (now - oldest_min))))
                if len(dq) >= self.per_hour:
                    retry_after = max(retry_after, max(1, math.ceil(3600.0 - (now - dq[0]))))

            if retry_after > 0:
                return retry_after
            if not record:
                return None

            if dq is None:
                dq = deque()
                self._hits[key] = dq
            dq.append(now)
            return None
