import hashlib
import json
import threading
from collections.abc import Callable
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.exceptions import IdempotencyConflictError
from app.models.idempotency import IdempotencyRecordORM

_locks_guard = threading.Lock()
_locks: dict[str, threading.Lock] = {}


def _lock_for(scope: str) -> threading.Lock:
    with _locks_guard:
        return _locks.setdefault(scope, threading.Lock())


def _fingerprint(payload: dict[str, Any]) -> str:
    canonical = json.dumps(payload, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def execute_idempotent(session: Session, *, operation: str, key: str,
                       payload: dict[str, Any], status_code: int,
                       action: Callable[[], dict[str, Any]]) -> tuple[dict[str, Any], bool]:
    normalized_key = key.strip()
    request_hash = _fingerprint(payload)
    scope = f"{settings.LOCAL_USER_ID}:{operation}:{normalized_key}"
    with _lock_for(scope):
        existing = session.execute(select(IdempotencyRecordORM).where(
            IdempotencyRecordORM.user_id == settings.LOCAL_USER_ID,
            IdempotencyRecordORM.operation == operation,
            IdempotencyRecordORM.key == normalized_key,
        )).scalar_one_or_none()
        if existing:
            if existing.request_fingerprint != request_hash:
                raise IdempotencyConflictError("Idempotency key reused with different payload")
            return json.loads(existing.response_json), True
        try:
            response = action()
            session.add(IdempotencyRecordORM(
                user_id=settings.LOCAL_USER_ID, operation=operation, key=normalized_key,
                request_fingerprint=request_hash, response_status=status_code,
                response_json=json.dumps(response, ensure_ascii=False, separators=(",", ":")),
            ))
            session.commit()
            return response, False
        except Exception:
            session.rollback()
            raise
