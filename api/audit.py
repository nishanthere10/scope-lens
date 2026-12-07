"""Append-only SQLite (WAL) audit log with an HMAC-SHA256 hash chain.

Each entry stores only the input hash, the request type, the deterministic
payload (points, verdicts, completeness, brief) and the chain hashes - never
the readable request text (spec §6). ``verify_chain`` recomputes every link and
is covered by tests.
"""

import hashlib
import hmac
import json
import logging
import os
import secrets
import sqlite3
import uuid
from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Iterator, List, Optional

from api.models import AnalyzeRequest, AnalyzeResponse

logger = logging.getLogger(__name__)

DEFAULT_DB_PATH = "audit.db"
GENESIS = "0" * 64

# Dev/test fallback: an ephemeral per-process secret, never a hardcoded one.
# A restart invalidates verification of entries written before it (acceptable
# locally; production must set SCOPELENS_HMAC_SECRET - see _secret).
_EPHEMERAL_SECRET: Optional[bytes] = None


def _db_path() -> str:
    return os.getenv("SCOPELENS_AUDIT_DB", DEFAULT_DB_PATH)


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


@contextmanager
def get_conn() -> Iterator[sqlite3.Connection]:
    conn = sqlite3.connect(_db_path())
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def init_db() -> None:
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        columns = {row["name"] for row in conn.execute("PRAGMA table_info(audit_log)")}
        if columns and "request_text" in columns:
            # Legacy schema stored readable request text (spec: never retained);
            # drop it outright rather than renaming it aside.
            conn.execute("DROP TABLE audit_log")
            logger.warning("Dropped legacy audit table that stored request text")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS audit_log (
                seq INTEGER PRIMARY KEY AUTOINCREMENT,
                id TEXT NOT NULL UNIQUE,
                input_hash TEXT NOT NULL,
                request_type TEXT NOT NULL,
                payload_json TEXT NOT NULL,
                prev_hash TEXT NOT NULL,
                chain_hash TEXT NOT NULL,
                created_at TEXT NOT NULL
            );
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_audit_created_at ON audit_log(created_at);")
        conn.commit()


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


def get_last_chain_hash() -> str:
    with get_conn() as conn:
        row = conn.execute(
            "SELECT chain_hash FROM audit_log ORDER BY seq DESC LIMIT 1"
        ).fetchone()
        return row["chain_hash"] if row else GENESIS


def create_audit_entry(request: AnalyzeRequest, response: AnalyzeResponse) -> str:
    """Persist one chained entry and return its id."""
    input_hash = compute_input_hash(request)
    prev_hash = get_last_chain_hash()
    created_at = datetime.now(timezone.utc).isoformat()
    payload_json = _payload(input_hash, request.request_type.value, response)
    chain_hash = compute_chain_hash(prev_hash, payload_json, created_at)
    entry_id = uuid.uuid4().hex

    with get_conn() as conn:
        conn.execute("""
            INSERT INTO audit_log
                (id, input_hash, request_type, payload_json, prev_hash, chain_hash, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (entry_id, input_hash, request.request_type.value,
              payload_json, prev_hash, chain_hash, created_at))
        conn.commit()
    return entry_id


def verify_chain() -> bool:
    with get_conn() as conn:
        rows: List[sqlite3.Row] = conn.execute(
            "SELECT prev_hash, chain_hash, payload_json, created_at "
            "FROM audit_log ORDER BY seq"
        ).fetchall()

    previous = GENESIS
    for row in rows:
        if row["prev_hash"] != previous:
            return False
        expected = compute_chain_hash(previous, row["payload_json"], row["created_at"])
        if not hmac.compare_digest(expected, row["chain_hash"]):
            return False
        previous = row["chain_hash"]
    return True
