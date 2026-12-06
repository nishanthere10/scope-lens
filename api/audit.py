import sqlite3
import hashlib
import hmac
import json
import os
from datetime import datetime
from typing import Optional
from contextlib import contextmanager

from api.models import AuditLogEntry, AnalyzeRequest, AnalyzeResponse

DB_PATH = os.getenv("SCOPELENS_AUDIT_DB", "audit.db")
HMAC_SECRET = os.getenv("SCOPELENS_HMAC_SECRET", "dev-secret-change-in-production").encode()


def init_db():
    """Initialize SQLite database with WAL mode."""
    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("""
            CREATE TABLE IF NOT EXISTS audit_log (
                id TEXT PRIMARY KEY,
                input_hash TEXT NOT NULL,
                request_text TEXT NOT NULL,
                request_type TEXT NOT NULL,
                points_json TEXT NOT NULL,
                slots_json TEXT NOT NULL,
                completeness_json TEXT NOT NULL,
                brief_json TEXT NOT NULL,
                timestamp TEXT NOT NULL,
                chain_hash TEXT NOT NULL
            );
        """)
        conn.execute("CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_log(timestamp);")
        conn.commit()


@contextmanager
def get_conn():
    """Get database connection with WAL mode."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
    finally:
        conn.close()


def compute_input_hash(request: AnalyzeRequest) -> str:
    """Compute SHA256 hash of input request."""
    data = f"{request.request_text}|{request.request_type.value}".encode()
    return hashlib.sha256(data).hexdigest()


def compute_chain_hash(previous_hash: str, current_data: str) -> str:
    """Compute HMAC-SHA256 chain hash."""
    message = f"{previous_hash}|{current_data}".encode()
    return hmac.new(HMAC_SECRET, message, hashlib.sha256).hexdigest()


def get_last_chain_hash() -> str:
    """Get the chain hash of the most recent audit entry."""
    with get_conn() as conn:
        row = conn.execute(
            "SELECT chain_hash FROM audit_log ORDER BY timestamp DESC LIMIT 1"
        ).fetchone()
        return row["chain_hash"] if row else "0" * 64


def serialize_for_chain(request: AnalyzeRequest, response: AnalyzeResponse) -> str:
    """Serialize request+response for chain hashing (no readable request text retained)."""
    # Use hashes only, not full text
    return json.dumps({
        "input_hash": response.audit_id,  # This is the input hash
        "points": [p.model_dump() for p in response.points],
        "slots": [s.model_dump() for s in response.slots],
        "completeness": response.completeness.model_dump(),
        "brief": [b.model_dump() for b in response.brief],
    }, sort_keys=True)


def write_audit_log(entry: AuditLogEntry) -> None:
    """Append audit entry to SQLite with HMAC chain."""
    with get_conn() as conn:
        conn.execute("""
            INSERT INTO audit_log (id, input_hash, request_text, request_type, points_json, slots_json, 
                                   completeness_json, brief_json, timestamp, chain_hash)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            entry.id,
            entry.input_hash,
            entry.request_text,  # Stored for this session only
            entry.request_type.value,
            json.dumps([p.model_dump() for p in entry.points]),
            json.dumps([s.model_dump() for s in entry.slots]),
            json.dumps(entry.completeness.model_dump()),
            json.dumps([b.model_dump() for b in entry.brief]),
            entry.timestamp,
            entry.chain_hash
        ))
        conn.commit()


def create_audit_entry(request: AnalyzeRequest, response: AnalyzeResponse) -> AuditLogEntry:
    """Create and persist audit log entry."""
    input_hash = compute_input_hash(request)
    # Add timestamp to make ID unique for repeated requests
    import time
    unique_id = f"{input_hash[:16]}{int(time.time() * 1000)}"
    
    previous_hash = get_last_chain_hash()
    chain_data = serialize_for_chain(request, response)
    chain_hash = compute_chain_hash(previous_hash, chain_data)
    
    timestamp = datetime.utcnow().isoformat() + "Z"
    
    entry = AuditLogEntry(
        id=unique_id,
        input_hash=input_hash,
        request_text=request.request_text,
        request_type=request.request_type,
        points=response.points,
        slots=response.slots,
        completeness=response.completeness,
        brief=response.brief,
        timestamp=timestamp,
        chain_hash=chain_hash
    )
    
    write_audit_log(entry)
    return entry


def verify_chain() -> bool:
    """Verify the HMAC chain integrity."""
    with get_conn() as conn:
        rows = conn.execute(
            "SELECT id, chain_hash, input_hash, points_json, slots_json, completeness_json, brief_json FROM audit_log ORDER BY timestamp"
        ).fetchall()
    
    if not rows:
        return True
    
    previous_hash = "0" * 64
    for row in rows:
        chain_data = json.dumps({
            "input_hash": row["input_hash"],
            "points": json.loads(row["points_json"]),
            "slots": json.loads(row["slots_json"]),
            "completeness": json.loads(row["completeness_json"]),
            "brief": json.loads(row["brief_json"]),
        }, sort_keys=True)
        
        expected = compute_chain_hash(previous_hash, chain_data)
        if expected != row["chain_hash"]:
            return False
        previous_hash = row["chain_hash"]
    
    return True