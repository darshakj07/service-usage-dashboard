import { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Info,
  Sparkles,
  TrendingUp,
} from 'lucide-react';

function getInsightIcon(severity) {
  switch (severity) {
    case 'critical':
      return <AlertOctagon size={16} color="#dc2626" />;
    case 'warning':
      return <AlertTriangle size={16} color="#d97706" />;
    case 'positive':
      return <TrendingUp size={16} color="#059669" />;
    default:
      return <Info size={16} color="#2563eb" />;
  }
}

export function InsightsPanel({ insights, thresholds, onSelectService }) {
  const [showRules, setShowRules] = useState(false);

  if (!insights || !insights.length) return null;

  return (
    <section className="card" aria-label="Automatic operational insights">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <Sparkles size={17} color="#2563eb" />
              Automatic Operational Insights
            </span>
          </h2>
          <p className="card-subtitle">
            Rule-based observations derived directly from cleaned dataset
            metrics. High usage is never treated as poor health without error or
            latency evidence.
          </p>
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          onClick={() => setShowRules((prev) => !prev)}
        >
          {showRules ? 'Hide Calculation Rules' : 'Show Calculation Rules'}
        </button>
      </div>

      {showRules && thresholds && (
        <div
          style={{
            marginBottom: '14px',
            padding: '12px 14px',
            borderRadius: '8px',
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            fontSize: '0.8125rem',
            color: '#475569',
          }}
        >
          <strong>Threshold Rules:</strong> Critical if recent error rate &gt;=
          {thresholds.criticalErrorRatePct}% or recent P95 latency &gt;=
          {thresholds.criticalLatencyMultiplier}x baseline (&gt;=
          {thresholds.warningAvgLatencyMs} ms). Watch if error rate &gt;=
          {thresholds.warningErrorRatePct}% or average P95 latency &gt;=
          {thresholds.warningAvgLatencyMs} ms. Usage trend marks Increasing (&gt;
          +{thresholds.usageTrendThresholdPct}%) or Declining (&lt; -
          {thresholds.usageTrendThresholdPct}%) comparing last 7 days vs first 7
          days (or second half vs first half for shorter date ranges).
        </div>
      )}

      <div className="insights-grid">
        {insights.map((item) => (
          <article
            key={item.id}
            className={`insight-item severity-${item.severity}`}
          >
            <div className="insight-header">
              <h3 className="insight-title">
                {getInsightIcon(item.severity)}
                <span>{item.title}</span>
              </h3>
              {item.service && (
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => onSelectService(item.service)}
                  style={{ fontSize: '0.75rem', padding: '4px 8px' }}
                >
                  Inspect
                </button>
              )}
            </div>
            <p className="insight-summary">{item.summary}</p>
            <p className="insight-rule">Rule: {item.rule}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
