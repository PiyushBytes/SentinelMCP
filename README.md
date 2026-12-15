# SentinelMCP

**SentinelMCP** is a runtime security gateway prototype for tool-using AI agents. It sits between an AI agent and its tools, evaluates tool calls against security policies, allows or blocks execution, persists every decision in a local SQLite audit log, and surfaces live telemetry in a security operations dashboard.

> **Local Demo Scope:** This prototype uses a local mock banking function (`gateway/mock_bank.py`). It never connects to a real bank or transfers real funds.

## Project Structure

- `gateway/main.py` — FastAPI gateway exposing:
  - `GET /health` — Gateway health status
  - `GET /policies` — Active enforced policy definitions
  - `GET /requests` — Persisted audit log records (supports `decision` and `search` filters)
  - `DELETE /requests` — Clear the audit log for a fresh demo
  - `GET /metrics` — Real-time volume, block rate, latency, violation counts, and time-series metrics
  - `POST /tools/call` — Evaluates tool requests, persists the decision, and calls `mock_bank.py` only on `ALLOW`
- `gateway/audit_store.py` — SQLite persistence layer (`gateway/sentinel_audit.db`).
- `gateway/mock_bank.py` — Local mock `transfer_money(from_account, to_account, amount)` function.
- `frontend/` — React + Vite security operations dashboard:
  - `src/services/gatewayApi.js` — Dedicated API client reading `VITE_API_BASE_URL`.
  - `src/sections/OverviewSection.jsx` — Live gateway metrics, active policy controls, recent activity, and one-click Showcase Flow trigger.
  - `src/sections/RequestMonitorSection.jsx` — Searchable and filterable persisted audit log with payload inspection.
  - `src/sections/SecurityAnalyticsSection.jsx` — Allow/block trends over time, policy violation counts, and latency summaries from `GET /metrics`.
  - `src/sections/RequestSimulatorSection.jsx` — 4-step **Live Agent Flow Showcase** plus manual request form and presets calling `POST /tools/call`.

## Security Policy Enforced

1. **Transaction Amount Limit (`TX_AMOUNT_LIMIT`)**: Requests with `amount > 10000` (₹10,000) are **BLOCKED** before `mock_bank.py` is called.
2. **Tool Allowlist (`TOOL_ALLOWLIST`)**: Only `transfer_money` is permitted; any other tool name is **BLOCKED**.

## Mentor demo

Install requirements.txt in the project virtual environment. Run `npm run build` in frontend before starting the gateway below. Open http://127.0.0.1:8000/dashboard/ or import SentinelMCP.postman_collection.json into Postman and run all eight requests in order once. Both options append records. Analytics include earlier runs.

The scripted agent uses an in-process MCP client and server. The guarded_call tool evaluates proposals against the same rules as manual REST calls. No LLM or real bank is involved. Keep the unauthenticated demo on localhost.

## Setup & Running Locally

### 1. Start the FastAPI Gateway

From the repository root (`SentinelMCP/`):

```powershell
.\.venv\Scripts\python.exe -m uvicorn gateway.main:app --reload --host 127.0.0.1 --port 8000
```

### 2. Start the React Frontend

In a second terminal, from `frontend/`:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

## Showcase Flow

Click **Run Showcase Flow** in **Overview** or **Request Simulator** to execute 4 sequential live `POST /demo/call` requests through MCP:
1. `transfer_money` for ₹3,500 → **ALLOW** (`mock_bank.py` executed)
2. `transfer_money` for ₹45,000 → **BLOCK** (`TX_AMOUNT_LIMIT`)
3. `export_ledger` for ₹1,200 → **BLOCK** (`TOOL_ALLOWLIST`)
4. `transfer_money` for ₹8,500 → **ALLOW** (`mock_bank.py` executed)

Use **Clear Audit Log** in **Request Monitor** or **Request Simulator** to reset the SQLite database between demos.
