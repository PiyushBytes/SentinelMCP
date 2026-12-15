export function formatCurrencyINR(amount) {
  if (!Number.isFinite(Number(amount))) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount))
}

export function formatLatency(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) {
    return '—'
  }
  return `${Math.round(Number(ms))} ms`
}

export function formatTimestampNow() {
  const now = new Date()
  const date = now.toISOString().slice(0, 10)
  const time = now.toLocaleTimeString('en-GB', { hour12: false })
  return {
    timestamp: `${date} ${time}`,
    bucket: time.slice(0, 5),
  }
}

export function getDecisionVariant(decision) {
  if (decision === 'ALLOW') return 'allow'
  if (decision === 'BLOCK') return 'block'
  if (decision === 'PENDING') return 'pending'
  return 'error'
}

export function derivePolicyRule(decision, reason = '', tool = '') {
  if (decision === 'PENDING') return 'EVALUATING'
  if (decision === 'ERROR') return 'GATEWAY_ERROR'

  const normalizedReason = reason.toLowerCase()
  if (normalizedReason.includes('unsupported tool') || (tool && tool !== 'transfer_money')) {
    return 'TOOL_ALLOWLIST'
  }
  if (
    normalizedReason.includes('limit') ||
    normalizedReason.includes('amount')
  ) {
    return 'TX_AMOUNT_LIMIT'
  }
  return decision === 'ALLOW' ? 'DEFAULT_ALLOW' : 'POLICY_DENY'
}

export function computeGatewayMetrics(requests) {
  const total = requests.length
  const allowed = requests.filter((r) => r.decision === 'ALLOW').length
  const blocked = requests.filter((r) => r.decision === 'BLOCK').length
  const errors = requests.filter((r) => r.decision === 'ERROR').length

  const blockRate = total > 0 ? ((blocked / total) * 100).toFixed(1) : '0.0'

  const latencies = requests
    .map((r) => r.latencyMs)
    .filter((ms) => typeof ms === 'number' && Number.isFinite(ms))

  const avgLatencyMs =
    latencies.length > 0
      ? Math.round(latencies.reduce((sum, ms) => sum + ms, 0) / latencies.length)
      : null

  const minLatencyMs = latencies.length > 0 ? Math.min(...latencies) : null
  const maxLatencyMs = latencies.length > 0 ? Math.max(...latencies) : null

  const violationMap = new Map()
  for (const req of requests) {
    if (req.decision === 'BLOCK') {
      const key = req.rule || 'POLICY_DENY'
      violationMap.set(key, (violationMap.get(key) || 0) + 1)
    }
  }

  const violationCounts = Array.from(violationMap.entries())
    .map(([rule, count]) => ({ rule, count }))
    .sort((a, b) => b.count - a.count)

  // Group requests by time bucket for trend view
  const bucketMap = new Map()
  // Iterate chronologically (oldest -> newest)
  const chronological = [...requests].reverse()
  for (const req of chronological) {
    const bucket = req.bucket || req.timestamp?.slice(11, 16) || 'Session'
    if (!bucketMap.has(bucket)) {
      bucketMap.set(bucket, { bucket, allow: 0, block: 0, error: 0, total: 0 })
    }
    const entry = bucketMap.get(bucket)
    entry.total += 1
    if (req.decision === 'ALLOW') entry.allow += 1
    else if (req.decision === 'BLOCK') entry.block += 1
    else if (req.decision === 'ERROR') entry.error += 1
  }

  const timeSeries = Array.from(bucketMap.values())

  return {
    total,
    allowed,
    blocked,
    errors,
    blockRate,
    avgLatencyMs,
    minLatencyMs,
    maxLatencyMs,
    violationCounts,
    timeSeries,
  }
}
