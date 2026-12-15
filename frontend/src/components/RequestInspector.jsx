import {
  formatCurrencyINR,
  formatLatency,
  getDecisionVariant,
} from '../utils/formatters'

export function RequestInspector({ request }) {
  if (!request) {
    return (
      <section className="panel inspector-panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Request Inspector</h2>
            <p className="panel-subtitle">
              Select a request from the table to inspect policy evaluation and
              tool execution.
            </p>
          </div>
        </div>
        <div className="empty-state compact">
          <strong>No request selected</strong>
          <p>Click any row in the request table to view its full payload.</p>
        </div>
      </section>
    )
  }

  return (
    <section className="panel inspector-panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Request Inspector</h2>
          <p className="panel-subtitle">
            Persisted evaluation record from FastAPI /tools/call
          </p>
        </div>

        <div className="inspector-badges">
          <span
            className={`decision-badge ${getDecisionVariant(request.decision)}`}
          >
            {request.decision}
          </span>
        </div>
      </div>

      <div className="inspector-grid">
        <InspectorField label="Request ID" value={request.id} mono />
        <InspectorField label="Timestamp" value={request.timestamp} mono />
        <InspectorField label="Tool" value={request.tool} mono />
        <InspectorField label="Policy Rule" value={request.rule} mono />
        <InspectorField label="Source Account" value={request.from} mono />
        <InspectorField label="Destination Account" value={request.to} mono />
        <InspectorField
          label="Amount"
          value={formatCurrencyINR(request.amount)}
          mono
        />
        <InspectorField
          label="Latency"
          value={formatLatency(request.latencyMs)}
          mono
        />
      </div>

      <div className="inspector-reason">
        <span className="field-label">Gateway Reason</span>
        <p>{request.reason}</p>
      </div>

      <div
        className={`execution-box ${
          request.executed ? 'executed' : 'not-executed'
        }`}
      >
        <div className="execution-status-title">
          {request.executed
            ? 'Mock Tool Executed (mock_bank.transfer_money)'
            : request.decision === 'PENDING'
              ? 'Awaiting Gateway Decision'
              : 'Mock Tool NOT Executed'}
        </div>
        <p>
          {request.executed
            ? 'Gateway allowed the request and invoked the local mock banking function.'
            : 'Gateway blocked or failed the request before invoking mock_bank.py. No mock transaction occurred.'}
        </p>
      </div>

      <details className="payload-details" open>
        <summary>Gateway Payload &amp; Transaction Output</summary>
        <pre>
          {JSON.stringify(
            {
              request: {
                tool: request.tool,
                args: {
                  from: request.from,
                  to: request.to,
                  amount: request.amount,
                },
              },
              response: {
                id: request.id,
                decision: request.decision,
                rule: request.rule,
                reason: request.reason,
                executed: request.executed,
                latencyMs: request.latencyMs,
                transaction: request.transaction ?? null,
              },
            },
            null,
            2
          )}
        </pre>
      </details>
    </section>
  )
}

function InspectorField({ label, value, mono = false }) {
  return (
    <div className="inspector-field">
      <span className="field-label">{label}</span>
      <strong className={mono ? 'mono-cell' : ''}>{value ?? '—'}</strong>
    </div>
  )
}
