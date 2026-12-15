import { MetricCard } from '../components/MetricCard'
import { formatLatency } from '../utils/formatters'

export function SecurityAnalyticsSection({
  metrics,
  backendStatus,
  flowRunning,
  onRunShowcaseFlow,
  onNavigate,
}) {
  const isEmpty = metrics.total === 0
  const maxBucketTotal = Math.max(
    1,
    ...(metrics.timeSeries || []).map((item) => item.total)
  )
  const maxViolationCount = Math.max(
    1,
    ...(metrics.violationCounts || []).map((item) => item.count)
  )

  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <div className="eyebrow">SECURITY TELEMETRY</div>
          <h1 className="page-title">Security Analytics</h1>
          <p className="page-description">
            Real-time allow/block trends, policy violation counts, and latency
            summaries from GET /metrics.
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
        </div>
      </div>

      {isEmpty ? (
        <section className="panel">
          <div className="empty-state">
            <strong>No analytics data recorded yet</strong>
            <p>
              The backend audit log is currently empty. Run the 4-step Showcase
              Flow or submit a tool call in the Request Simulator to populate
              live telemetry.
            </p>
            <div className="empty-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={flowRunning || backendStatus !== 'ONLINE'}
                onClick={onRunShowcaseFlow}
              >
                {flowRunning ? 'Running Agent Flow...' : 'Run Showcase Flow'}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => onNavigate('simulator')}
              >
                Open Request Simulator
              </button>
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="metrics-grid metrics-four">
            <MetricCard
              label="Total Volume"
              value={metrics.total}
              tone="blue"
              footnote="Persisted evaluations"
            />
            <MetricCard
              label="Avg Latency"
              value={formatLatency(metrics.avgLatencyMs)}
              tone="blue"
              footnote="Mean gateway response"
            />
            <MetricCard
              label="Min Latency"
              value={formatLatency(metrics.minLatencyMs)}
              tone="green"
              footnote="Fastest recorded call"
            />
            <MetricCard
              label="Max Latency"
              value={formatLatency(metrics.maxLatencyMs)}
              tone="amber"
              footnote="Slowest recorded call"
            />
          </div>

          <div className="analytics-grid">
            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Allow / Block Trend Over Time</h2>
                  <p className="panel-subtitle">
                    Grouped by minute bucket from persisted backend records
                  </p>
                </div>
                <div className="legend-inline">
                  <span className="legend-chip allow">ALLOW</span>
                  <span className="legend-chip block">BLOCK</span>
                </div>
              </div>

              <div className="trend-list">
                {metrics.timeSeries.map((bucket) => {
                  const allowPct = (bucket.allow / maxBucketTotal) * 100
                  const blockPct = (bucket.block / maxBucketTotal) * 100
                  const errorPct = (bucket.error / maxBucketTotal) * 100

                  return (
                    <div className="trend-row" key={bucket.bucket}>
                      <span className="trend-time mono-cell">
                        {bucket.bucket}
                      </span>
                      <div className="trend-bar-track">
                        {bucket.allow > 0 && (
                          <div
                            className="trend-bar-segment allow"
                            style={{ width: `${allowPct}%` }}
                            title={`Allowed: ${bucket.allow}`}
                          />
                        )}
                        {bucket.block > 0 && (
                          <div
                            className="trend-bar-segment block"
                            style={{ width: `${blockPct}%` }}
                            title={`Blocked: ${bucket.block}`}
                          />
                        )}
                        {bucket.error > 0 && (
                          <div
                            className="trend-bar-segment error"
                            style={{ width: `${errorPct}%` }}
                            title={`Errors: ${bucket.error}`}
                          />
                        )}
                      </div>
                      <span className="trend-counts mono-cell">
                        {bucket.allow}A / {bucket.block}B
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="panel">
              <div className="panel-header">
                <div>
                  <h2 className="panel-title">Policy Violation Counts</h2>
                  <p className="panel-subtitle">
                    Blocked requests grouped by enforced rule
                  </p>
                </div>
              </div>

              {metrics.violationCounts.length === 0 ? (
                <div className="empty-state compact">
                  <strong>No policy violations recorded</strong>
                  <p>
                    All persisted requests were allowed. Test an unsafe request
                    (&gt; ₹10,000) or run the Showcase Flow to observe blocks.
                  </p>
                </div>
              ) : (
                <div className="violation-list">
                  {metrics.violationCounts.map((item) => (
                    <div className="violation-row" key={item.rule}>
                      <div className="violation-header">
                        <code className="policy-code">{item.rule}</code>
                        <strong className="mono-cell">
                          {item.count}{' '}
                          {item.count === 1 ? 'violation' : 'violations'}
                        </strong>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill block"
                          style={{
                            width: `${(item.count / maxViolationCount) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
