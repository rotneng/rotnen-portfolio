import time
from copy import deepcopy
from typing import Any


class TTLCache:
    """Lightweight in-memory TTL cache returning deep copies on hits."""

    def __init__(self, ttl_seconds: float = 30.0) -> None:
        self._ttl_seconds = ttl_seconds
        self._store: dict[str, tuple[float, Any]] = {}

    def get(self, key: str) -> Any | None:
        entry = self._store.get(key)
        if entry is None:
            return None
        expires_at, value = entry
        if time.monotonic() >= expires_at:
            self._store.pop(key, None)
            return None
        return deepcopy(value)

    def set(self, key: str, value: Any) -> None:
        self._store[key] = (time.monotonic() + self._ttl_seconds, deepcopy(value))

    def clear(self) -> None:
        self._store.clear()
