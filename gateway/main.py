import json
import time
import uuid
from pathlib import Path

from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from mcp.server.fastmcp import FastMCP
from mcp.shared.memory import create_connected_server_and_client_session
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from gateway.audit_store import (
    clear_requests,
    compute_metrics,
    init_db,
    list_requests,
    record_request,
)
from gateway.mock_bank import transfer_money

MAX_TRANSACTION_AMOUNT = 10000

ACTIVE_POLICIES = [
    {
        "id": "TX_AMOUNT_LIMIT",
        "name": "Transaction Amount Limit",
        "description": "Blocks any tool call with amount strictly above ₹10,000.",
        "threshold": "≤ ₹10,000",
        "status": "ENFORCED",
    },
    {
        "id": "TOOL_ALLOWLIST",
        "name": "Tool Allowlist",
        "description": "Permits only the approved mock banking tool (transfer_money).",
        "threshold": "transfer_money",
        "status": "ENFORCED",
    },
]

app = FastAPI(
    title="SentinelMCP Gateway",
    description="Runtime Security Gateway for Tool-Using AI Agents",
    version="0.2.0",
)

# Allow the React frontend to communicate with this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

init_db()


class TransactionArgs(BaseModel):
    from_account: str = Field(alias="from")
    to: str
    amount: float = Field(gt=0, allow_inf_nan=False)


class ToolRequest(BaseModel):
    tool: str
    args: TransactionArgs


@app.get("/")
def home():
    return {
        "message": "SentinelMCP Gateway is running!"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "SentinelMCP Gateway",
    }


@app.get("/policies")
def get_policies():
    return {
        "policies": ACTIVE_POLICIES,
        "max_amount": MAX_TRANSACTION_AMOUNT,
    }


@app.get("/requests")
def get_requests(
    decision: str | None = Query(default=None),
    search: str | None = Query(default=None),
    limit: int = Query(default=200, ge=1, le=1000),
):
    items = list_requests(decision=decision, search=search, limit=limit)
    return {
        "requests": items,
        "count": len(items),
    }


@app.delete("/requests")
def reset_requests():
    deleted = clear_requests()
    return {
        "deleted": deleted,
        "message": "Audit log cleared",
    }


@app.get("/metrics")
def get_metrics():
    return compute_metrics()


@app.post("/tools/call")
def call_tool(request: ToolRequest):
    start = time.perf_counter()
    amount = request.args.amount
    request_id = f"REQ-{uuid.uuid4().hex[:8].upper()}"

    # Step 1: Check the security rule
    if amount > MAX_TRANSACTION_AMOUNT:
        latency_ms = max(1, round((time.perf_counter() - start) * 1000))
        reason = "Transaction amount exceeds the limit"
        record_request(
            request_id=request_id,
            tool=request.tool,
            from_account=request.args.from_account,
            to_account=request.args.to,
            amount=amount,
            decision="BLOCK",
            rule="TX_AMOUNT_LIMIT",
            reason=reason,
            executed=False,
            latency_ms=latency_ms,
            transaction=None,
        )
        return {
            "id": request_id,
            "decision": "BLOCK",
            "rule": "TX_AMOUNT_LIMIT",
            "reason": reason,
            "tool": request.tool,
            "amount": amount,
            "executed": False,
            "latencyMs": latency_ms,
            "transaction": None,
        }

    # Step 2: Execute the mock tool only if allowed
    if request.tool != "transfer_money":
        latency_ms = max(1, round((time.perf_counter() - start) * 1000))
        reason = "Unsupported tool"
        record_request(
            request_id=request_id,
            tool=request.tool,
            from_account=request.args.from_account,
            to_account=request.args.to,
            amount=amount,
            decision="BLOCK",
            rule="TOOL_ALLOWLIST",
            reason=reason,
            executed=False,
            latency_ms=latency_ms,
            transaction=None,
        )
        return {
            "id": request_id,
            "decision": "BLOCK",
            "rule": "TOOL_ALLOWLIST",
            "reason": reason,
            "tool": request.tool,
            "amount": amount,
            "executed": False,
            "latencyMs": latency_ms,
            "transaction": None,
        }

    result = transfer_money(
        request.args.from_account,
        request.args.to,
        amount,
    )
    latency_ms = max(1, round((time.perf_counter() - start) * 1000))
    reason = "Transaction amount is within the limit"

    record_request(
        request_id=request_id,
        tool=request.tool,
        from_account=request.args.from_account,
        to_account=request.args.to,
        amount=amount,
        decision="ALLOW",
        rule="TX_AMOUNT_LIMIT",
        reason=reason,
        executed=True,
        latency_ms=latency_ms,
        transaction=result,
    )

    # Step 3: Return the gateway decision and result
    return {
        "id": request_id,
        "decision": "ALLOW",
        "rule": "TX_AMOUNT_LIMIT",
        "reason": reason,
        "tool": request.tool,
        "amount": amount,
        "executed": True,
        "latencyMs": latency_ms,
        "transaction": result,
    }


mcp = FastMCP("SentinelMCP")


@mcp.tool(structured_output=False)
def guarded_call(tool: str, source: str, destination: str, amount: float) -> dict:
    """Evaluate a proposed payment tool call and execute permitted mock transfers."""
    return call_tool(ToolRequest(tool=tool, args={"from": source, "to": destination, "amount": amount}))


@app.post("/demo/call")
async def demo_call(request: ToolRequest):
    async with create_connected_server_and_client_session(mcp) as client:
        result = await client.call_tool("guarded_call", {
            "tool": request.tool,
            "source": request.args.from_account,
            "destination": request.args.to,
            "amount": request.args.amount,
        })
    if result.isError or not result.content:
        raise HTTPException(502, "MCP did not return a gateway decision")
    return json.loads(result.content[0].text)


dist = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if (dist / "index.html").exists():
    app.mount("/dashboard", StaticFiles(directory=dist, html=True), name="dashboard")

if __name__ == "__main__":
    mcp.run(transport="stdio")
