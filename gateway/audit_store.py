import json
from contextlib import closing
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent / "sentinel_audit.db"


def _get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Initialize the SQLite audit log table if it does not exist."""
    with closing(_get_connection()) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS audit_requests (
                id TEXT PRIMARY KEY,
                timestamp TEXT NOT NULL,
                bucket TEXT NOT NULL,
                tool TEXT NOT NULL,
                from_account TEXT NOT NULL,
                to_account TEXT NOT NULL,
                amount REAL NOT NULL,
                decision TEXT NOT NULL,
                rule TEXT NOT NULL,
                reason TEXT NOT NULL,
                executed INTEGER NOT NULL,
                latency_ms INTEGER NOT NULL,
                transaction_json TEXT
            )
            """
        )
        conn.commit()


def record_request(
    *,
    request_id: str,
    tool: str,
    from_account: str,
    to_account: str,
    amount: float,
    decision: str,
    rule: str,
    reason: str,
    executed: bool,
    latency_ms: int,
    transaction: dict[str, Any] | None,
) -> dict[str, Any]:
    """Persist a single gateway evaluation record and return its API dict."""
    now = datetime.now(timezone.utc).astimezone()
    timestamp = now.strftime("%Y-%m-%d %H:%M:%S")
    bucket = now.strftime("%H:%M")

    with closing(_get_connection()) as conn:
        conn.execute(
            """
            INSERT INTO audit_requests (
                id, timestamp, bucket, tool, from_account, to_account,
                amount, decision, rule, reason, executed, latency_ms, transaction_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                request_id,
                timestamp,
                bucket,
                tool,
                from_account,
                to_account,
                amount,
                decision,
                rule,
                reason,
                1 if executed else 0,
                latency_ms,
                json.dumps(transaction) if transaction is not None else None,
            ),
        )
        conn.commit()

    return {
        "id": request_id,
        "timestamp": timestamp,
        "bucket": bucket,
        "tool": tool,
        "from": from_account,
        "to": to_account,
        "amount": amount,
        "decision": decision,
        "rule": rule,
        "reason": reason,
        "executed": executed,
        "latencyMs": latency_ms,
        "transaction": transaction,
    }


def _row_to_dict(row: sqlite3.Row) -> dict[str, Any]:
    tx_raw = row["transaction_json"]
    return {
        "id": row["id"],
        "timestamp": row["timestamp"],
        "bucket": row["bucket"],
        "tool": row["tool"],
        "from": row["from_account"],
        "to": row["to_account"],
        "amount": row["amount"],
        "decision": row["decision"],
        "rule": row["rule"],
        "reason": row["reason"],
        "executed": bool(row["executed"]),
        "latencyMs": row["latency_ms"],
        "transaction": json.loads(tx_raw) if tx_raw else None,
    }


def list_requests(
    *,
    decision: str | None = None,
    search: str | None = None,
    limit: int = 200,
) -> list[dict[str, Any]]:
    """Return recorded requests ordered newest-first, with optional filters."""
    query = "SELECT * FROM audit_requests"
    clauses: list[str] = []
    params: list[Any] = []

    if decision and decision != "ALL":
        clauses.append("decision = ?")
        params.append(decision)

    if search and search.strip():
        like = f"%{search.strip().lower()}%"
        clauses.append(
            "("
            "LOWER(id) LIKE ? OR "
            "LOWER(tool) LIKE ? OR "
            "LOWER(from_account) LIKE ? OR "
            "LOWER(to_account) LIKE ? OR "
            "LOWER(rule) LIKE ? OR "
            "LOWER(reason) LIKE ? OR "
            "CAST(amount AS TEXT) LIKE ?"
            ")"
        )
        params.extend([like] * 7)

    if clauses:
        query += " WHERE " + " AND ".join(clauses)

    query += " ORDER BY rowid DESC LIMIT ?"
    params.append(limit)

    with closing(_get_connection()) as conn:
        rows = conn.execute(query, params).fetchall()

    return [_row_to_dict(row) for row in rows]


def clear_requests() -> int:
    """Delete all audit log records and return the number of rows removed."""
    with closing(_get_connection()) as conn:
        cursor = conn.execute("DELETE FROM audit_requests")
        conn.commit()
        return cursor.rowcount


def compute_metrics() -> dict[str, Any]:
    """Compute real-time gateway metrics and analytics from persisted records."""
    with closing(_get_connection()) as conn:
        rows = conn.execute(
            "SELECT * FROM audit_requests ORDER BY rowid ASC"
        ).fetchall()

    total = len(rows)
    allowed = sum(1 for r in rows if r["decision"] == "ALLOW")
    blocked = sum(1 for r in rows if r["decision"] == "BLOCK")
    errors = sum(1 for r in rows if r["decision"] == "ERROR")
    block_rate = f"{(blocked / total * 100):.1f}" if total > 0 else "0.0"

    latencies = [r["latency_ms"] for r in rows if r["latency_ms"] is not None]
    avg_latency = round(sum(latencies) / len(latencies)) if latencies else None
    min_latency = min(latencies) if latencies else None
    max_latency = max(latencies) if latencies else None

    violations: dict[str, int] = {}
    buckets: dict[str, dict[str, Any]] = {}

    for r in rows:
        if r["decision"] == "BLOCK":
            rule = r["rule"] or "POLICY_DENY"
            violations[rule] = violations.get(rule, 0) + 1

        b = r["bucket"]
        if b not in buckets:
            buckets[b] = {"bucket": b, "allow": 0, "block": 0, "error": 0, "total": 0}
        buckets[b]["total"] += 1
        if r["decision"] == "ALLOW":
            buckets[b]["allow"] += 1
        elif r["decision"] == "BLOCK":
            buckets[b]["block"] += 1
        elif r["decision"] == "ERROR":
            buckets[b]["error"] += 1

    violation_counts = [
        {"rule": rule, "count": count}
        for rule, count in sorted(violations.items(), key=lambda x: x[1], reverse=True)
    ]

    return {
        "total": total,
        "allowed": allowed,
        "blocked": blocked,
        "errors": errors,
        "blockRate": block_rate,
        "avgLatencyMs": avg_latency,
        "minLatencyMs": min_latency,
        "maxLatencyMs": max_latency,
        "violationCounts": violation_counts,
        "timeSeries": list(buckets.values()),
    }
