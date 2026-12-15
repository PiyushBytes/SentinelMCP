import { MetricCard } from '../components/MetricCard'
import { RequestInspector } from '../components/RequestInspector'
import { RequestTable } from '../components/RequestTable'
import { formatLatency } from '../utils/formatters'

export function OverviewSection({
  metrics,
  policies,
  requests,
  selectedRequest,
  onSelectRequest,
  backendStatus,
  healthLatencyMs,
  flowRunning,
  onRunShowcaseFlow,
  onNavigate,
}) {
  const recentRequests = requests.slice(0, 5)

  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <div className="eyebrow">SECURITY OPERATIONS</div>
          <h1 className="page-title">Gateway Overview</h1>
          <p className="page-description">
            Live runtime policy enforcement backed by FastAPI and SQLite audit
            logging.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={flowRunning || backendStatus !== 'ONLINE'}
            onClick={onRunShowcaseFlow}
          >
            {flowRunning ? 'Running Agent Flow...' : 'Run Showcase Flow'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onNavigate('simulator')}
          >
            Open Request Simulator
          </button>
        </div>
      </div>

      <div className="notice-bar">
        <strong>
          {backendStatus === 'ONLINE'
            ? 'Live FastAPI Gateway Connected'
            : backendStatus === 'CHECKING'
              ? 'Checking gateway connection'
              : 'Gateway offline'}
        </strong>
        <span>
          {backendStatus === 'ONLINE'
            ? `All metrics and audit records come directly from GET /metrics and GET /requests (${metrics.total} persisted evaluations).`
            : 'Start the FastAPI server on port 8000 to run live evaluations and view persisted audit records.'}
        </span>
      </div>

      <div className="metrics-grid metrics-five">
        <MetricCard
          label="Total Requests"
          value={metrics.total}
          tone="blue"
          footnote="Persisted in SQLite audit log"
        />
        <MetricCard
          label="Allowed"
          value={metrics.allowed}
          tone="green"
          footnote="Passed policy checks"
        />
        <MetricCard
          label="Blocked"
          value={metrics.blocked}
          tone="red"
          footnote="Denied before execution"
        />
        <MetricCard
          label="Block Rate"
          value={`${metrics.blockRate}%`}
          tone="amber"
          footnote="Blocked / total requests"
        />
        <MetricCard
          label="Avg Latency"
          value={formatLatency(metrics.avgLatencyMs)}
          tone="blue"
          footnote={
            healthLatencyMs !== null
              ? `/health ping: ${healthLatencyMs} ms`
              : 'Gateway evaluation time'
          }
        />
      </div>

      <div className="overview-split">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Active Policy Controls</h2>
              <p className="panel-subtitle">
                Loaded from GET /policies (enforced in gateway/main.py)
              </p>
            </div>
            <span className="status-pill enforced">ENFORCING</span>
          </div>

          <div className="policy-list">
            {policies.length === 0 ? (
              <div className="empty-state compact">
                <strong>Policies unavailable</strong>
                <p>Connect to the FastAPI backend to load active policies.</p>
              </div>
            ) : (
              policies.map((policy) => (
                <div className="policy-row" key={policy.id}>
                  <div className="policy-row-main">
                    <div className="policy-row-title">
                      <strong>{policy.name}</strong>
                      <code className="policy-code">{policy.id}</code>
                    </div>
                    <p>{policy.description}</p>
                  </div>
                  <div className="policy-row-meta">
                    <span className="policy-threshold">{policy.threshold}</span>
                    <span className="policy-state">{policy.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Gateway APIs &amp; Scope</h2>
              <p className="panel-subtitle">
                Live endpoints powering this dashboard
              </p>
            </div>
            <span
              className={`status-pill ${
                backendStatus === 'ONLINE' ? 'enforced' : 'offline'
              }`}
            >
              {backendStatus}
            </span>
          </div>

          <div className="status-detail-list">
            <div className="status-detail-item">
              <span>Health &amp; Policies</span>
              <code>GET /health · GET /policies</code>
            </div>
            <div className="status-detail-item">
              <span>Tool Evaluation</span>
              <code>POST /tools/call</code>
            </div>
            <div className="status-detail-item">
              <span>Audit Log &amp; Analytics</span>
              <code>GET /requests · GET /metrics</code>
            </div>
            <div className="status-detail-item">
              <span>Execution Target</span>
              <code>gateway/mock_bank.py (No real funds)</code>
            </div>
          </div>
        </section>
      </div>

      <RequestTable
        requests={recentRequests}
        selectedId={selectedRequest?.id}
        onSelect={onSelectRequest}
        title="Recent Request Activity"
        subtitle="Latest 5 persisted gateway evaluations"
        headerActions={
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onNavigate('monitor')}
          >
            View All ({requests.length})
          </button>
        }
      />

      <RequestInspector request={selectedRequest} />
    </div>
  )
}
