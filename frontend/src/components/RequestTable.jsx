import {
  formatCurrencyINR,
  formatLatency,
  getDecisionVariant,
} from '../utils/formatters'

export function RequestTable({
  requests,
  selectedId,
  onSelect,
  title,
  subtitle,
  showControls = false,
  search = '',
  onSearchChange,
  decisionFilter = 'ALL',
  onDecisionFilterChange,
  onResetFilters,
  headerActions = null,
}) {
  const hasActiveFilters = search.trim() !== '' || decisionFilter !== 'ALL'

  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">{title}</h2>
          {subtitle && <p className="panel-subtitle">{subtitle}</p>}
        </div>
        {headerActions && <div className="panel-actions">{headerActions}</div>}
      </div>

      {showControls && (
        <div className="table-controls">
          <input
            type="search"
            className="input-control search-control"
            value={search}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder="Search by ID, tool, account, rule, or reason..."
            aria-label="Search requests"
          />

          <select
            className="input-control select-control"
            value={decisionFilter}
            onChange={(e) => onDecisionFilterChange?.(e.target.value)}
            aria-label="Filter by decision"
          >
            <option value="ALL">All Decisions</option>
            <option value="ALLOW">ALLOW</option>
            <option value="BLOCK">BLOCK</option>
            <option value="ERROR">ERROR</option>
          </select>

          {hasActiveFilters && onResetFilters && (
            <button
              type="button"
              className="btn btn-ghost"
              onClick={onResetFilters}
            >
              Clear Filters
            </button>
          )}
        </div>
      )}

      <div className="table-wrap">
        <table className="data-table">
          <thead>
            <tr>
              <th>Request ID</th>
              <th>Timestamp</th>
              <th>Tool</th>
              <th className="num-col">Amount</th>
              <th>Decision</th>
              <th>Rule</th>
              <th>Reason</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((req) => {
              const isSelected = req.id === selectedId
              return (
                <tr
                  key={req.id}
                  className={isSelected ? 'selected' : ''}
                  onClick={() => onSelect(req)}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(req)
                    }
                  }}
                >
                  <td className="mono-cell">{req.id}</td>
                  <td className="mono-cell muted-cell">{req.timestamp}</td>
                  <td className="mono-cell">{req.tool}</td>
                  <td className="num-col mono-cell">
                    {formatCurrencyINR(req.amount)}
                  </td>
                  <td>
                    <span
                      className={`decision-badge ${getDecisionVariant(
                        req.decision
                      )}`}
                    >
                      {req.decision}
                    </span>
                  </td>
                  <td className="mono-cell rule-cell">{req.rule}</td>
                  <td className="reason-cell">{req.reason}</td>
                </tr>
              )
            })}

            {requests.length === 0 && (
              <tr>
                <td colSpan={7} className="empty-table-cell">
                  <div className="empty-state">
                    <strong>No requests recorded yet</strong>
                    <p>
                      {hasActiveFilters
                        ? 'Try clearing your search or decision filters.'
                        : 'Run the Showcase Flow or submit a request in Request Simulator to record live gateway evaluations.'}
                    </p>
                    {hasActiveFilters && onResetFilters && (
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={onResetFilters}
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="table-footer">
        <span>
          Showing {requests.length}{' '}
          {requests.length === 1 ? 'record' : 'records'}
        </span>
        <span>
          {requests.some((r) => r.latencyMs != null)
            ? `Latest latency: ${formatLatency(requests[0]?.latencyMs)}`
            : 'Select any row to inspect execution details'}
        </span>
      </div>
    </section>
  )
}
