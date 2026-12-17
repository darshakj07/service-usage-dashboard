import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Server,
} from 'lucide-react';
import {
  formatCompactNumber,
  formatCurrency,
  formatLatency,
  formatPercent,
} from '../utils/formatters.js';

export function KpiCards({ kpis, meta }) {
  if (!kpis) return null;

  const hasAlerts = kpis.criticalCount > 0 || kpis.warningCount > 0;
  const topSvc = kpis.highestUsageService;

  return (
    <section className="kpi-grid" aria-label="Key performance indicators">
      {/* KPI 1: Total Usage & Daily Average */}
      <article className="card kpi-card">
        <div className="kpi-top">
          <span className="kpi-label">Total Request Volume</span>
          <span className="kpi-icon" aria-hidden="true">
            <BarChart3 size={18} />
          </span>
        </div>
        <div className="kpi-value">
          {formatCompactNumber(kpis.totalRequests)}
        </div>
        <div className="kpi-subtext">
          <span>
            Avg <strong>{formatCompactNumber(kpis.avgDailyRequests)}</strong>/day
          </span>
          <span>•</span>
          <span>
            Spend <strong>{formatCurrency(kpis.totalCostUsd)}</strong> (
            {meta?.activeDays || 0}d)
          </span>
        </div>
      </article>

      {/* KPI 2: Highest-Usage Service */}
      <article className="card kpi-card">
        <div className="kpi-top">
          <span className="kpi-label">Highest-Usage Service</span>
          <span className="kpi-icon" aria-hidden="true">
            <Server size={18} />
          </span>
        </div>
        <div className="kpi-value">{topSvc ? topSvc.service : 'None'}</div>
        <div className="kpi-subtext">
          {topSvc ? (
            <>
              <span>
                <strong>{formatCompactNumber(topSvc.totalRequests)}</strong>{' '}
                reqs ({topSvc.sharePct}%)
              </span>
              <span className={`badge badge-${topSvc.status}`}>
                {topSvc.status}
              </span>
            </>
          ) : (
            <span>No matching services</span>
          )}
        </div>
      </article>

      {/* KPI 3: Operational Health & Attention */}
      <article className="card kpi-card">
        <div className="kpi-top">
          <span className="kpi-label">Reliability &amp; Attention</span>
          <span
            className={`kpi-icon ${
              kpis.criticalCount > 0
                ? 'kpi-icon-alert'
                : !hasAlerts
                  ? 'kpi-icon-healthy'
                  : ''
            }`}
            aria-hidden="true"
          >
            {hasAlerts ? (
              <AlertTriangle size={18} />
            ) : (
              <CheckCircle2 size={18} />
            )}
          </span>
        </div>
        <div className="kpi-value">
          {kpis.attentionCount === 0
            ? 'All Healthy'
            : `${kpis.attentionCount} Need Attention`}
        </div>
        <div className="kpi-subtext">
          <span>
            Error rate <strong>{formatPercent(kpis.overallErrorRatePct)}</strong>
          </span>
          <span>•</span>
          <span>
            Avg P95 <strong>{formatLatency(kpis.avgP95Ms)}</strong>
          </span>
          {kpis.criticalCount > 0 && (
            <span className="badge badge-critical">
              {kpis.criticalCount} critical
            </span>
          )}
        </div>
      </article>
    </section>
  );
}
