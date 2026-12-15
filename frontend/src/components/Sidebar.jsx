import { getApiBaseUrl } from '../services/gatewayApi'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', code: '01' },
  { id: 'monitor', label: 'Request Monitor', code: '02' },
  { id: 'analytics', label: 'Security Analytics', code: '03' },
  { id: 'simulator', label: 'Request Simulator', code: '04' },
]

export function Sidebar({
  activeSection,
  onSelectSection,
  backendStatus,
  healthLatencyMs,
  mobileOpen,
  onCloseMobile,
}) {
  const isOnline = backendStatus === 'ONLINE'
  const isChecking = backendStatus === 'CHECKING'

  return (
    <>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2.5L4.5 5.8V11.5C4.5 16.4 7.7 20.8 12 22C16.3 20.8 19.5 16.4 19.5 11.5V5.8L12 2.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M9 12L11.2 14.2L15.5 9.8"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <div>
            <div className="brand-title">
              Sentinel<span>MCP</span>
            </div>
            <div className="brand-subtitle">RUNTIME SECURITY GATEWAY</div>
          </div>
        </div>

        <div className="sidebar-section-label">OPERATIONS</div>

        <nav className="nav-list" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${
                activeSection === item.id ? 'active' : ''
              }`}
              onClick={() => {
                onSelectSection(item.id)
                onCloseMobile()
              }}
            >
              <span className="nav-code">{item.code}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="gateway-card">
            <div className="gateway-card-header">
              <span
                className={`status-dot ${
                  isOnline ? 'online' : isChecking ? 'checking' : 'offline'
                }`}
              />
              <span>Gateway Status</span>
            </div>

            <div
              className={`gateway-card-state ${
                isOnline ? 'online' : isChecking ? 'checking' : 'offline'
              }`}
            >
              {isOnline
                ? 'Operational'
                : isChecking
                  ? 'Checking...'
                  : 'Offline'}
            </div>

            <div className="gateway-card-meta">
              <div className="meta-row">
                <span>Endpoint</span>
                <code title={getApiBaseUrl()}>{getApiBaseUrl()}</code>
              </div>
              <div className="meta-row">
                <span>Health Ping</span>
                <strong>
                  {healthLatencyMs !== null ? `${healthLatencyMs} ms` : '—'}
                </strong>
              </div>
              <div className="meta-row">
                <span>Mock Tool</span>
                <strong>mock_bank.py</strong>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  )
}
