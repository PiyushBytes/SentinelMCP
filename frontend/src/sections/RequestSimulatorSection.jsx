import { useState } from 'react'
import { AGENT_FLOW_STEPS, SIMULATOR_PRESETS } from '../data/demoRequests'
import {
  formatCurrencyINR,
  formatLatency,
  getDecisionVariant,
} from '../utils/formatters'

export function RequestSimulatorSection({
  backendStatus,
  loading,
  onSubmitRequest,
  onInspect,
  lastResult,
  flowRunning,
  flowResults,
  onRunShowcaseFlow,
  onClearAuditLog,
  totalRequests,
}) {
  const [tool, setTool] = useState('transfer_money')
  const [fromAccount, setFromAccount] = useState('ACC101')
  const [toAccount, setToAccount] = useState('ACC202')
  const [amount, setAmount] = useState('5000')
  const [validationError, setValidationError] = useState('')

  function applyPreset(preset) {
    setTool(preset.tool)
    setFromAccount(preset.from)
    setToAccount(preset.to)
    setAmount(preset.amount)
    setValidationError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const trimmedTool = tool.trim()
    const trimmedFrom = fromAccount.trim()
    const trimmedTo = toAccount.trim()
    const parsedAmount = Number(amount)

    if (!trimmedTool) {
      setValidationError('Tool name is required.')
      return
    }
    if (!trimmedFrom || !trimmedTo) {
      setValidationError('Both source and destination accounts are required.')
      return
    }
    if (trimmedFrom === trimmedTo) {
      setValidationError('Source and destination accounts must be different.')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setValidationError('Amount must be a positive number greater than zero.')
      return
    }

    setValidationError('')
    await onSubmitRequest({
      tool: trimmedTool,
      from: trimmedFrom,
      to: trimmedTo,
      amount: parsedAmount,
    })
  }

  return (
    <div className="section-stack">
      <div className="page-header">
        <div>
          <div className="eyebrow">POLICY TESTING &amp; LIVE FLOW</div>
          <h1 className="page-title">Request Simulator</h1>
          <p className="page-description">
            Run an end-to-end scripted agent showcase flow or submit custom requests to{' '}
            <code>POST /tools/call</code>.
          </p>
        </div>

        <div className="header-actions">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={flowRunning || backendStatus !== 'ONLINE' || totalRequests === 0}
            onClick={onClearAuditLog}
          >
            Clear Audit Log
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={flowRunning || backendStatus !== 'ONLINE'}
            onClick={onRunShowcaseFlow}
          >
            {flowRunning ? 'Running Showcase Flow...' : 'Run Showcase Flow'}
          </button>
        </div>
      </div>

      <div className="notice-bar">
        <strong>Local Demo Sandbox</strong>
        <span>
          Every request hits the real FastAPI gateway. Allowed requests invoke
          only <code>gateway/mock_bank.py</code> — no real bank or money
          transfer occurs.
        </span>
      </div>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Finance agent · Live MCP showcase</h2>
            <p className="panel-subtitle">
              Scripted agent → MCP gateway → Policy decision → Mock execution or block → SQLite audit
            </p>
          </div>
          <span className="status-pill enforced">4-STEP FLOW</span>
        </div>

        <div className="flow-grid">
          {AGENT_FLOW_STEPS.map((item) => {
            const state = flowResults[item.step]
            const status = state?.status || 'IDLE'
            return (
              <div
                key={item.step}
                className={`flow-step-card ${status.toLowerCase()}`}
              >
                <div className="flow-step-top">
                  <span className="flow-step-num">STEP 0{item.step}</span>
                  {status === 'IDLE' && (
                    <span className="flow-badge idle">READY</span>
                  )}
                  {status === 'RUNNING' && (
                    <span className="flow-badge running">RUNNING</span>
                  )}
                  {(status === 'ALLOW' || status === 'BLOCK' || status === 'ERROR') && (
                    <span
                      className={`decision-badge ${getDecisionVariant(status)}`}
                    >
                      {status}
                    </span>
                  )}
                </div>

                <strong className="flow-step-title">{item.title}</strong>
                <p className="flow-step-intent">{item.intent}</p>

                <div className="flow-step-meta mono-cell">
                  <span>{item.tool}</span>
                  <span>{formatCurrencyINR(item.amount)}</span>
                </div>

                {state?.record && (
                  <div>
                    <p className="flow-step-intent">{state.record.reason}. {state.record.executed ? 'Mock transfer executed.' : 'No tool executed.'}</p>
                    <button className="btn btn-ghost" onClick={() => onInspect(state.record.id)}>
                      Inspect {state.record.id}
                    </button>
                  <div className="flow-step-result">
                    <code className="policy-code">{state.record.rule}</code>
                    <span className="mono-cell">
                      {formatLatency(state.record.latencyMs)}
                    </span>
                  </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className="panel">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Sample Scenarios</h2>
            <p className="panel-subtitle">
              Load a safe or unsafe request preset into the manual form below
            </p>
          </div>
        </div>

        <div className="preset-grid">
          {SIMULATOR_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="preset-card"
              onClick={() => applyPreset(preset)}
            >
              <div className="preset-top">
                <strong>{preset.label}</strong>
                <span
                  className={`preset-tag ${
                    preset.tag === 'SAFE' ? 'safe' : 'unsafe'
                  }`}
                >
                  {preset.tag}
                </span>
              </div>
              <p>{preset.description}</p>
            </button>
          ))}
        </div>
      </section>

      <div className="simulator-grid">
        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Submit Mock Tool Request</h2>
              <p className="panel-subtitle">
                Evaluated against active gateway rules before execution
              </p>
            </div>
            <span
              className={`status-pill ${
                backendStatus === 'ONLINE' ? 'enforced' : 'offline'
              }`}
            >
              {backendStatus === 'ONLINE' ? 'GATEWAY READY' : backendStatus}
            </span>
          </div>

          <form className="simulator-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="sim-tool">Tool Name</label>
              <input
                id="sim-tool"
                className="input-control mono-cell"
                value={tool}
                onChange={(e) => setTool(e.target.value)}
                placeholder="transfer_money"
              />
            </div>

            <div className="form-row-two">
              <div className="form-field">
                <label htmlFor="sim-from">Source Account</label>
                <input
                  id="sim-from"
                  className="input-control mono-cell"
                  value={fromAccount}
                  onChange={(e) => setFromAccount(e.target.value)}
                  placeholder="ACC101"
                />
              </div>

              <div className="form-field">
                <label htmlFor="sim-to">Destination Account</label>
                <input
                  id="sim-to"
                  className="input-control mono-cell"
                  value={toAccount}
                  onChange={(e) => setToAccount(e.target.value)}
                  placeholder="ACC202"
                />
              </div>
            </div>

            <div className="form-field">
              <label htmlFor="sim-amount">Amount (INR)</label>
              <input
                id="sim-amount"
                type="number"
                min="0.01"
                step="0.01"
                className="input-control mono-cell"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="5000"
              />
              <span className="field-hint">
                Gateway rule: amounts above ₹10,000 are blocked.
              </span>
            </div>

            {validationError && (
              <div className="form-error" role="alert">
                {validationError}
              </div>
            )}

            {backendStatus !== 'ONLINE' && (
              <div className="form-warning" role="status">
                FastAPI gateway is currently offline. Start the backend on port
                8000 to submit live requests.
              </div>
            )}

            <div className="form-actions">
              <button
                type="submit"
                className="btn btn-primary"
                disabled={loading || flowRunning || backendStatus !== 'ONLINE'}
              >
                {loading ? 'Evaluating Policy...' : 'Send to Gateway'}
              </button>
            </div>
          </form>
        </section>

        <section className="panel">
          <div className="panel-header">
            <div>
              <h2 className="panel-title">Live Gateway Response</h2>
              <p className="panel-subtitle">
                Actual decision returned by FastAPI
              </p>
            </div>
            {lastResult && (
              <span
                className={`decision-badge ${getDecisionVariant(
                  lastResult.decision
                )}`}
              >
                {lastResult.decision}
              </span>
            )}
          </div>

          {!lastResult ? (
            <div className="empty-state compact">
              <strong>No simulation run yet</strong>
              <p>
                Run the Showcase Flow above or submit a custom request to
                inspect the backend response.
              </p>
            </div>
          ) : (
            <div className="sim-result">
              <div className="sim-result-meta">
                <div>
                  <span className="field-label">Request ID</span>
                  <strong className="mono-cell">{lastResult.id}</strong>
                </div>
                <div>
                  <span className="field-label">Policy Rule</span>
                  <strong className="mono-cell">{lastResult.rule}</strong>
                </div>
                <div>
                  <span className="field-label">Amount</span>
                  <strong className="mono-cell">
                    {formatCurrencyINR(lastResult.amount)}
                  </strong>
                </div>
                <div>
                  <span className="field-label">Latency</span>
                  <strong className="mono-cell">
                    {formatLatency(lastResult.latencyMs)}
                  </strong>
                </div>
              </div>

              <div className="inspector-reason">
                <span className="field-label">Reason</span>
                <p>{lastResult.reason}</p>
              </div>

              <div
                className={`execution-box ${
                  lastResult.executed ? 'executed' : 'not-executed'
                }`}
              >
                <div className="execution-status-title">
                  {lastResult.executed
                    ? 'Mock Bank Executed'
                    : 'Mock Bank Not Executed'}
                </div>
                <p>
                  {lastResult.executed
                    ? 'The gateway allowed the request and executed mock_bank.transfer_money.'
                    : 'The gateway blocked the request; mock_bank.py was never called.'}
                </p>
              </div>

              <details className="payload-details" open>
                <summary>Raw JSON Response</summary>
                <pre>
                  {JSON.stringify(
                    {
                      id: lastResult.id,
                      decision: lastResult.decision,
                      rule: lastResult.rule,
                      reason: lastResult.reason,
                      tool: lastResult.tool,
                      amount: lastResult.amount,
                      executed: lastResult.executed,
                      latencyMs: lastResult.latencyMs,
                      transaction: lastResult.transaction ?? null,
                    },
                    null,
                    2
                  )}
                </pre>
              </details>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
