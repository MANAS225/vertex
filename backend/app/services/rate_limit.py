import time
from collections import defaultdict
from fastapi import HTTPException, Request


class RateLimiter:
    """Simple in-memory sliding-window rate limiter per client IP."""

    def __init__(self) -> None:
        self._hits: dict[str, list[float]] = defaultdict(list)

    def check(self, key: str, limit_per_min: int) -> None:
        now = time.monotonic()
        cutoff = now - 60.0
        bucket = [t for t in self._hits[key] if t > cutoff]
        if len(bucket) >= limit_per_min:
            self._hits[key] = bucket
            raise HTTPException(
                status_code=429,
                detail="Rate limit exceeded. Please try again in a minute.",
            )
        bucket.append(now)
        self._hits[key] = bucket


rate_limiter = RateLimiter()


def client_key(request: Request, prefix: str) -> str:
    ip = request.client.host if request.client else "unknown"
    return f"{prefix}:{ip}"
