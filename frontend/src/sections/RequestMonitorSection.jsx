import { RequestInspector } from '../components/RequestInspector'
import { RequestTable } from '../components/RequestTable'

export function RequestMonitorSection({
  requests,
  allRequestsCount,
  selectedRequest,
  onSelectRequest,
  search,
  onSearchChange,
  decisionFilter,
  onDecisionFilterChange,
  onResetFilters,
  onClearAuditLog,
  onRefresh,
  backendStatus,
}) {
  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <div className="eyebrow">AUDIT &amp; INSPECTION</div>
          <h1 className="page-title">Request Monitor</h1>
          <p className="page-description">
            Search, filter, and inspect every tool call persisted by the
            SentinelMCP gateway.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onRefresh}
            disabled={backendStatus !== 'ONLINE'}
          >
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={onClearAuditLog}
            disabled={backendStatus !== 'ONLINE' || allRequestsCount === 0}
          >
            Clear Audit Log
          </button>
        </div>
      </div>

      <RequestTable
        requests={requests}
        selectedId={selectedRequest?.id}
        onSelect={onSelectRequest}
        title="Persisted Gateway Audit Log"
        subtitle={`${requests.length} of ${allRequestsCount} records shown`}
        showControls
        search={search}
        onSearchChange={onSearchChange}
        decisionFilter={decisionFilter}
        onDecisionFilterChange={onDecisionFilterChange}
        onResetFilters={onResetFilters}
      />

      <RequestInspector request={selectedRequest} />
    </div>
  )
}
