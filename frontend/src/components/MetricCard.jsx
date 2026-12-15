export function MetricCard({ label, value, footnote, tone = 'neutral' }) {
  return (
    <div className="metric-card">
      <div className="metric-header">
        <span className="metric-label">{label}</span>
        <span className={`metric-indicator ${tone}`} aria-hidden="true" />
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-footnote">{footnote}</div>
    </div>
  )
}
