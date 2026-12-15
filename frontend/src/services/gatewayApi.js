const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000'
).replace(/\/$/, '')

export function getApiBaseUrl() {
  return API_BASE_URL
}

/**
 * Checks FastAPI gateway health via GET /health and returns status + latency.
 */
export async function checkGatewayHealth(options = {}) {
  const start = performance.now()
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    signal: options.signal,
  })
  const latencyMs = Math.round(performance.now() - start)

  if (!response.ok) {
    throw new Error(`Gateway health check failed (HTTP ${response.status})`)
  }

  const data = await response.json()
  return {
    ok: data?.status === 'healthy',
    data,
    latencyMs,
  }
}

/**
 * Fetches enforced security policies from GET /policies.
 */
export async function fetchPolicies(options = {}) {
  const response = await fetch(`${API_BASE_URL}/policies`, {
    method: 'GET',
    signal: options.signal,
  })
  if (!response.ok) {
    throw new Error(`Failed to load policies (HTTP ${response.status})`)
  }
  return response.json()
}

/**
 * Fetches persisted request audit records from GET /requests.
 */
export async function fetchRequests(
  { decision = 'ALL', search = '' } = {},
  options = {}
) {
  const params = new URLSearchParams()
  if (decision && decision !== 'ALL') {
    params.set('decision', decision)
  }
  if (search && search.trim()) {
    params.set('search', search.trim())
  }
  const qs = params.toString()
  const url = `${API_BASE_URL}/requests${qs ? `?${qs}` : ''}`

  const response = await fetch(url, {
    method: 'GET',
    signal: options.signal,
  })
  if (!response.ok) {
    throw new Error(`Failed to load request log (HTTP ${response.status})`)
  }
  return response.json()
}

/**
 * Clears all persisted audit log records via DELETE /requests.
 */
export async function clearAuditLog() {
  const response = await fetch(`${API_BASE_URL}/requests`, {
    method: 'DELETE',
  })
  if (!response.ok) {
    throw new Error(`Failed to clear audit log (HTTP ${response.status})`)
  }
  return response.json()
}

/**
 * Fetches computed gateway metrics and analytics from GET /metrics.
 */
export async function fetchMetrics(options = {}) {
  const response = await fetch(`${API_BASE_URL}/metrics`, {
    method: 'GET',
    signal: options.signal,
  })
  if (!response.ok) {
    throw new Error(`Failed to load metrics (HTTP ${response.status})`)
  }
  return response.json()
}

/**
 * Submits a tool execution request to POST /tools/call and returns the
 * gateway's actual ALLOW/BLOCK decision along with measured round-trip latency.
 */
export async function submitToolCall({ tool, from, to, amount, showcase = false }) {
  const start = performance.now()
  const response = await fetch(`${API_BASE_URL}${showcase ? '/demo/call' : '/tools/call'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      tool,
      args: {
        from,
        to,
        amount,
      },
    }),
  })
  const measuredLatencyMs = Math.max(1, Math.round(performance.now() - start))

  if (!response.ok) {
    let detail = `Gateway returned HTTP ${response.status}`
    try {
      const errBody = await response.json()
      if (errBody?.detail) {
        detail =
          typeof errBody.detail === 'string'
            ? errBody.detail
            : JSON.stringify(errBody.detail)
      }
    } catch {
      // Keep default HTTP status message when response body is not JSON
    }
    throw new Error(detail)
  }

  const result = await response.json()
  return {
    id: result.id,
    decision: result.decision || 'ERROR',
    rule: result.rule,
    reason: result.reason || 'No reason provided by gateway',
    tool: result.tool || tool,
    amount: result.amount ?? amount,
    executed: result.executed ?? result.transaction?.status === 'SUCCESS',
    transaction: result.transaction ?? null,
    latencyMs: result.latencyMs ?? measuredLatencyMs,
  }
}
