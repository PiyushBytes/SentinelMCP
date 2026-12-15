import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'
import { Sidebar } from './components/Sidebar'
import { AGENT_FLOW_STEPS } from './data/demoRequests'
import { OverviewSection } from './sections/OverviewSection'
import { RequestMonitorSection } from './sections/RequestMonitorSection'
import { RequestSimulatorSection } from './sections/RequestSimulatorSection'
import { SecurityAnalyticsSection } from './sections/SecurityAnalyticsSection'
import {
  checkGatewayHealth,
  clearAuditLog,
  fetchMetrics,
  fetchPolicies,
  fetchRequests,
  submitToolCall,
} from './services/gatewayApi'

const SECTION_LABELS = {
  overview: 'Overview',
  monitor: 'Request Monitor',
  analytics: 'Security Analytics',
  simulator: 'Request Simulator',
}

const EMPTY_METRICS = {
  total: 0,
  allowed: 0,
  blocked: 0,
  errors: 0,
  blockRate: '0.0',
  avgLatencyMs: null,
  minLatencyMs: null,
  maxLatencyMs: null,
  violationCounts: [],
  timeSeries: [],
}

function App() {
  const [activeSection, setActiveSection] = useState('overview')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const [requests, setRequests] = useState([])
  const [metrics, setMetrics] = useState(EMPTY_METRICS)
  const [policies, setPolicies] = useState([])
  const [selectedRequestId, setSelectedRequestId] = useState(null)
  const [lastSimResult, setLastSimResult] = useState(null)

  const [search, setSearch] = useState('')
  const [decisionFilter, setDecisionFilter] = useState('ALL')

  const [backendStatus, setBackendStatus] = useState('CHECKING')
  const [healthLatencyMs, setHealthLatencyMs] = useState(null)
  const [loading, setLoading] = useState(false)
  const [flowRunning, setFlowRunning] = useState(false)
  const [flowResults, setFlowResults] = useState({})
  const [notice, setNotice] = useState(null)

  const syncDashboardData = useCallback(async (signal) => {
    try {
      const [reqData, metricsData, policiesData] = await Promise.all([
        fetchRequests({}, { signal }),
        fetchMetrics({ signal }),
        fetchPolicies({ signal }),
      ])
      setRequests(reqData.requests || [])
      setMetrics(metricsData || EMPTY_METRICS)
      setPolicies(policiesData.policies || [])
      return reqData.requests
    } catch (error) {
      if (error.name !== 'AbortError') {
        setNotice({ tone: 'error', message: 'Could not refresh the audit data.' })
      }
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let active = true

    async function runCheck() {
      try {
        const result = await checkGatewayHealth({ signal: controller.signal })
        if (!active) return
        setBackendStatus(result.ok ? 'ONLINE' : 'OFFLINE')
        setHealthLatencyMs(result.latencyMs)
        if (result.ok) {
          await syncDashboardData(controller.signal)
        }
      } catch (error) {
        if (!active || error.name === 'AbortError') return
        setBackendStatus('OFFLINE')
        setHealthLatencyMs(null)
      }
    }

    runCheck()
    const interval = setInterval(runCheck, 10000)

    return () => {
      active = false
      controller.abort()
      clearInterval(interval)
    }
  }, [syncDashboardData])

  const selectedRequest = useMemo(() => {
    if (!requests.length) return null
    return requests.find((r) => r.id === selectedRequestId) ?? requests[0]
  }, [requests, selectedRequestId])

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase()
    return requests.filter((req) => {
      const matchesDecision =
        decisionFilter === 'ALL' || req.decision === decisionFilter
      if (!matchesDecision) return false
      if (!q) return true

      return [
        req.id,
        req.tool,
        req.from,
        req.to,
        req.rule,
        req.decision,
        req.reason,
        String(req.amount),
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [requests, search, decisionFilter])

  function handleResetFilters() {
    setSearch('')
    setDecisionFilter('ALL')
  }

  async function handleClearAuditLog() {
    if (flowRunning || loading || !window.confirm('Permanently delete all local audit records?')) return
    try {
      await clearAuditLog()
      setRequests([])
      setMetrics(EMPTY_METRICS)
      setSelectedRequestId(null)
      setLastSimResult(null)
      setFlowResults({})
      setNotice({
        tone: 'info',
        message: 'Backend audit log cleared. Ready for a fresh showcase flow.',
      })
    } catch (error) {
      setNotice({
        tone: 'error',
        message: `Failed to clear audit log: ${error.message}`,
      })
    }
  }

  async function handleSimulateRequest({ tool, from, to, amount }) {
    setLoading(true)
    setNotice(null)

    try {
      const result = await submitToolCall({ tool, from, to, amount })
      setLastSimResult(result)
      setSelectedRequestId(result.id)
      setBackendStatus('ONLINE')
      await syncDashboardData()

      setNotice({
        tone: result.decision === 'ALLOW' ? 'success' : 'warning',
        message:
          result.decision === 'ALLOW'
            ? `ALLOW — Gateway approved ${result.id} and executed mock_bank.py.`
            : `BLOCK — Gateway denied ${result.id}: ${result.reason}`,
      })
      return result
    } catch (error) {
      setBackendStatus('OFFLINE')
      setNotice({
        tone: 'error',
        message: `Gateway error: ${error.message || 'Could not reach FastAPI gateway'}`,
      })
      return null
    } finally {
      setLoading(false)
    }
  }

  async function handleRunShowcaseFlow() {
    if (flowRunning || loading || backendStatus !== 'ONLINE') return

    setActiveSection('simulator')
    setFlowRunning(true)
    setLastSimResult(null)
    let current
    let allowed = 0
    let blocked = 0
    setFlowResults({})
    setNotice({
      tone: 'info',
      message: 'Running the scripted finance agent through MCP…',
    })

    try {
      for (const step of AGENT_FLOW_STEPS) {
        current = step.step
        setFlowResults((prev) => ({
          ...prev,
          [step.step]: { status: 'RUNNING', record: null },
        }))

        const result = await submitToolCall({
          showcase: true,
          tool: step.tool,
          from: step.from,
          to: step.to,
          amount: step.amount,
        })

        setFlowResults((prev) => ({
          ...prev,
          [step.step]: { status: result.decision, record: result },
        }))
        setLastSimResult(result)
        setSelectedRequestId(result.id)
        const records = await syncDashboardData()
        const saved = records?.find((row) => row.id === result.id)
        if (!saved || saved.decision !== result.decision || saved.executed !== result.executed ||
            saved.rule !== result.rule || saved.amount !== step.amount || saved.tool !== step.tool) {
          throw new Error('Could not verify the saved audit record.')
        }
        if (result.decision !== step.expected || result.executed !== (step.expected === 'ALLOW') ||
            (result.executed ? result.transaction?.status !== 'SUCCESS' : result.transaction != null)) {
          throw new Error('Unexpected decision or mock execution.')
        }
        if (result.executed) allowed++
        else blocked++
        await new Promise((resolve) => setTimeout(resolve, 400))
      }

      setNotice({
        tone: 'success',
        message:
          `Run verified · ${allowed} mock transfers executed · ${blocked} blocked · ${allowed + blocked} audit records saved`,
      })
    } catch (error) {
      setFlowResults(prev => ({ ...prev, [current]: { ...prev[current], status: 'ERROR' } }))
      setNotice({
        tone: 'error',
        message: `Showcase Flow interrupted: ${error.message}`,
      })
    } finally {
      setFlowRunning(false)
    }
  }

  return (
    <div className="app-shell">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        backendStatus={backendStatus}
        healthLatencyMs={healthLatencyMs}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
            >
              Menu
            </button>

            <div className="breadcrumbs">
              <span>SentinelMCP</span>
              <span className="sep">/</span>
              <strong>{SECTION_LABELS[activeSection]}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <span
              className={`connection-pill ${
                backendStatus === 'ONLINE'
                  ? 'online'
                  : backendStatus === 'CHECKING'
                    ? 'checking'
                    : 'offline'
              }`}
            >
              <span className="status-dot" />
              {backendStatus === 'ONLINE'
                ? 'FASTAPI ONLINE'
                : backendStatus === 'CHECKING'
                  ? 'CONNECTING'
                  : 'FASTAPI OFFLINE'}
            </span>
          </div>
        </header>

        <main className="main-content">
          {notice && (
            <div className={`alert-banner ${notice.tone}`} role="status">
              <span>{notice.message}</span>
              <button
                type="button"
                className="alert-dismiss"
                onClick={() => setNotice(null)}
                aria-label="Dismiss notification"
              >
                ×
              </button>
            </div>
          )}

          {activeSection === 'overview' && (
            <OverviewSection
              metrics={metrics}
              policies={policies}
              requests={requests}
              selectedRequest={selectedRequest}
              onSelectRequest={(req) => setSelectedRequestId(req.id)}
              backendStatus={backendStatus}
              healthLatencyMs={healthLatencyMs}
              flowRunning={flowRunning}
              onRunShowcaseFlow={handleRunShowcaseFlow}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'monitor' && (
            <RequestMonitorSection
              requests={filteredRequests}
              allRequestsCount={requests.length}
              selectedRequest={selectedRequest}
              onSelectRequest={(req) => setSelectedRequestId(req.id)}
              search={search}
              onSearchChange={setSearch}
              decisionFilter={decisionFilter}
              onDecisionFilterChange={setDecisionFilter}
              onResetFilters={handleResetFilters}
              onClearAuditLog={handleClearAuditLog}
              onRefresh={() => syncDashboardData()}
              backendStatus={backendStatus}
            />
          )}

          {activeSection === 'analytics' && (
            <SecurityAnalyticsSection
              metrics={metrics}
              backendStatus={backendStatus}
              flowRunning={flowRunning}
              onRunShowcaseFlow={handleRunShowcaseFlow}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'simulator' && (
            <RequestSimulatorSection
              backendStatus={backendStatus}
              loading={loading}
              onSubmitRequest={handleSimulateRequest}
              onInspect={(id) => {
                handleResetFilters()
                setSelectedRequestId(id)
                setActiveSection('monitor')
              }}
              lastResult={lastSimResult}
              flowRunning={flowRunning}
              flowResults={flowResults}
              onRunShowcaseFlow={handleRunShowcaseFlow}
              onClearAuditLog={handleClearAuditLog}
              totalRequests={requests.length}
            />
          )}
        </main>

        <footer className="app-footer">
          <span>SentinelMCP · Runtime Security Gateway Prototype</span>
          <span>Live FastAPI + SQLite Audit Log · mock_bank.py</span>
        </footer>
      </div>
    </div>
  )
}

export default App
