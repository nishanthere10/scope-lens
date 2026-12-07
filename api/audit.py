"""Append-only audit log with an HMAC-SHA256 hash chain.

Each entry stores only the input hash, the request type, the deterministic
payload (points, verdicts, completeness, brief) and the chain hashes - never
the readable request text (spec §6). ``verify_chain`` recomputes every link and
is covered by tests.

The chain hash is ``HMAC(prev_hash | payload_json | created_at)`` over the
stored strings, so the storage format must not change: ``payload_json`` is
TEXT and not a JSON column, because Postgres JSONB would reorder keys and
change the bytes the hash covers.
"""

import hashlib
import hmac
import json
import logging
import os
import secrets
import uuid
from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import select, text
from sqlalchemy.orm import Session

from api.db import read_session, session_scope
from api.db_models import AuditLog
from api.models import AnalyzeRequest, AnalyzeResponse

logger = logging.getLogger(__name__)

GENESIS = "0" * 64

# Dev/test fallback: an ephemeral per-process secret, never a hardcoded one.
# A restart invalidates verification of entries written before it (acceptable
# locally; production must set SCOPELENS_HMAC_SECRET - see _secret).
_EPHEMERAL_SECRET: Optional[bytes] = None


def _secret() -> bytes:
    global _EPHEMERAL_SECRET
    secret = os.getenv("SCOPELENS_HMAC_SECRET")
    if secret:
        return secret.encode()
    if os.getenv("SCOPELENS_ENV", "development").lower() == "production":
        raise RuntimeError("SCOPELENS_HMAC_SECRET must be set in production")
    if _EPHEMERAL_SECRET is None:
        _EPHEMERAL_SECRET = secrets.token_bytes(32)
        logger.warning(
            "SCOPELENS_HMAC_SECRET unset: using an ephemeral per-process audit "
            "secret (chain verification will not survive a restart)"
        )
    return _EPHEMERAL_SECRET


def init_db() -> None:
    """Ensure the schema exists.

    Kept as the audit module's entry point so callers that only care about the
    audit log do not need to know about the wider schema; it delegates to the
    application-wide Alembic bootstrap.
    """
    from api.db import init_db as _init_app_db

    _init_app_db()


def compute_input_hash(request: AnalyzeRequest) -> str:
    data = f"{request.request_text}|{request.request_type.value}".encode()
    return hashlib.sha256(data).hexdigest()


def _payload(input_hash: str, request_type: str, response: AnalyzeResponse) -> str:
    payload = {
        "input_hash": input_hash,
        "request_type": request_type,
        "points": [point.model_dump(mode="json") for point in response.points],
        "slots": [slot.model_dump(mode="json") for slot in response.slots],
        "completeness": response.completeness.model_dump(mode="json"),
        "brief": [section.model_dump(mode="json") for section in response.brief],
    }
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def compute_chain_hash(prev_hash: str, payload_json: str, created_at: str) -> str:
    message = f"{prev_hash}|{payload_json}|{created_at}".encode()
    return hmac.new(_secret(), message, hashlib.sha256).hexdigest()


def get_last_chain_hash(session: Session) -> str:
    row = session.execute(
        select(AuditLog.chain_hash).order_by(AuditLog.seq.desc()).limit(1)
    ).first()
    return row[0] if row else GENESIS


def create_audit_entry(request: AnalyzeRequest, response: AnalyzeResponse) -> str:
    """Persist one chained entry and return its id.

    The previous hash is read and the new row inserted inside one transaction
    under a write lock, so two concurrent analyses cannot both chain from the
    same predecessor and fork the log.
    """
    input_hash = compute_input_hash(request)
    created_at = datetime.now(timezone.utc).isoformat()
    payload_json = _payload(input_hash, request.request_type.value, response)
    entry_id = uuid.uuid4().hex

    with session_scope() as session:
        _lock_chain(session)
        prev_hash = get_last_chain_hash(session)
        chain_hash = compute_chain_hash(prev_hash, payload_json, created_at)
        session.add(
            AuditLog(
                id=entry_id,
                input_hash=input_hash,
                request_type=request.request_type.value,
                payload_json=payload_json,
                prev_hash=prev_hash,
                chain_hash=chain_hash,
                created_at=created_at,
            )
        )

    return entry_id


def _lock_chain(session: Session) -> None:
    """Serialise chain writers.

    Postgres takes a transaction-level advisory lock; SQLite serialises writes
    itself, so the lock is a no-op there.
    """
    if session.bind is not None and session.bind.dialect.name == "postgresql":
        session.execute(text("SELECT pg_advisory_xact_lock(:key)"), {"key": 90210})


def verify_chain() -> bool:
    with read_session() as session:
        rows = session.execute(
            select(
                AuditLog.prev_hash,
                AuditLog.chain_hash,
                AuditLog.payload_json,
                AuditLog.created_at,
            ).order_by(AuditLog.seq)
        ).all()

    previous = GENESIS
    for prev_hash, chain_hash, payload_json, created_at in rows:
        if prev_hash != previous:
            return False
        expected = compute_chain_hash(previous, payload_json, created_at)
        if not hmac.compare_digest(expected, chain_hash):
            return False
        previous = chain_hash
    return True
