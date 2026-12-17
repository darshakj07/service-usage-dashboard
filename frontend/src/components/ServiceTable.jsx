import { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpDown,
  CheckCircle2,
  Minus,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  formatCompactNumber,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
  formatTrendPercent,
} from '../utils/formatters.js';

const STATUS_RANK = { critical: 3, warning: 2, healthy: 1 };

function StatusBadge({ status }) {
  if (status === 'critical') {
    return (
      <span className="badge badge-critical">
        <AlertCircle size={12} />
        Critical
      </span>
    );
  }
  if (status === 'warning') {
    return (
      <span className="badge badge-warning">
        <AlertTriangle size={12} />
        Watch
      </span>
    );
  }
  return (
    <span className="badge badge-healthy">
      <CheckCircle2 size={12} />
      Healthy
    </span>
  );
}

function TrendIndicator({ direction, pct }) {
  if (direction === 'increasing') {
    return (
      <span className="trend-pill trend-increasing">
        <TrendingUp size={14} />
        {formatTrendPercent(pct)}
      </span>
    );
  }
  if (direction === 'declining') {
    return (
      <span className="trend-pill trend-declining">
        <TrendingDown size={14} />
        {formatTrendPercent(pct)}
      </span>
    );
  }
  return (
    <span className="trend-pill trend-stable">
      <Minus size={14} />
      {formatTrendPercent(pct)}
    </span>
  );
}

export function ServiceTable({
  servicesSummary,
  selectedService,
  onSelectService,
}) {
  const [sortConfig, setSortConfig] = useState({
    key: 'totalRequests',
    direction: 'desc',
  });

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc',
    }));
  };

  const sortedRows = useMemo(() => {
    const copy = [...servicesSummary];
    copy.sort((a, b) => {
      let aVal = a[sortConfig.key];
      let bVal = b[sortConfig.key];

      if (sortConfig.key === 'status') {
        aVal = STATUS_RANK[a.status] || 0;
        bVal = STATUS_RANK[b.status] || 0;
      }

      if (aVal === null || aVal === undefined) aVal = -Infinity;
      if (bVal === null || bVal === undefined) bVal = -Infinity;

      if (typeof aVal === 'string') {
        return sortConfig.direction === 'asc'
          ? aVal.localeCompare(bVal)
          : bVal.localeCompare(aVal);
      }

      return sortConfig.direction === 'asc' ? aVal - bVal : bVal - aVal;
    });
    return copy;
  }, [servicesSummary, sortConfig]);

  return (
    <section className="card" aria-label="Service performance table">
      <div className="card-header">
        <div>
          <h2 className="card-title">Service Performance Breakdown</h2>
          <p className="card-subtitle">
            Click any service to drill into its daily trends. Averages divide
            only by valid reported days.
          </p>
        </div>
        {selectedService !== 'all' && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => onSelectService('all')}
          >
            Show all services
          </button>
        )}
      </div>

      <div className="table-scroll">
        <table className="perf-table">
          <thead>
            <tr>
              <th>
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('service')}
                >
                  Service <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('totalRequests')}
                >
                  Total Usage <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('avgDailyRequests')}
                >
                  Avg / Day <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('errorRatePct')}
                >
                  Error Rate <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('avgP95Ms')}
                >
                  Avg P95 <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('totalCostUsd')}
                >
                  Total Cost <ArrowUpDown size={12} />
                </button>
              </th>
              <th className="num">
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('usageTrendPct')}
                >
                  Usage Trend <ArrowUpDown size={12} />
                </button>
              </th>
              <th>
                <button
                  type="button"
                  className="sort-btn"
                  onClick={() => handleSort('status')}
                >
                  Attention Status <ArrowUpDown size={12} />
                </button>
              </th>
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row) => (
              <tr key={row.service}>
                <td>
                  <button
                    type="button"
                    className="service-cell-btn"
                    onClick={() =>
                      onSelectService(
                        selectedService === row.service ? 'all' : row.service
                      )
                    }
                  >
                    <span className="service-name">{row.service}</span>
                    <span className="service-region">
                      {row.region} • {row.daysReported}d reported
                    </span>
                  </button>
                </td>
                <td className="num">
                  <strong>{formatCompactNumber(row.totalRequests)}</strong>
                  <span className="metric-sub">
                    {formatNumber(row.totalRequests)} reqs
                  </span>
                </td>
                <td className="num">
                  {formatNumber(row.avgDailyRequests)}
                </td>
                <td className="num">
                  <strong>{formatPercent(row.errorRatePct)}</strong>
                  <span className="metric-sub">
                    Recent: {formatPercent(row.recentErrorRatePct)}
                  </span>
                </td>
                <td className="num">
                  <strong>{formatLatency(row.avgP95Ms)}</strong>
                  <span className="metric-sub">
                    Recent: {formatLatency(row.recentP95Ms)}
                  </span>
                </td>
                <td className="num">
                  <strong>{formatCurrency(row.totalCostUsd)}</strong>
                  <span className="metric-sub">
                    {row.costPer1kRequests !== null
                      ? `${formatCurrency(row.costPer1kRequests)}/1k`
                      : 'N/A'}
                  </span>
                </td>
                <td className="num">
                  <TrendIndicator
                    direction={row.usageTrendDirection}
                    pct={row.usageTrendPct}
                  />
                  <span className="metric-sub">{row.trendWindowLabel}</span>
                </td>
                <td>
                  <div className="status-cell">
                    <StatusBadge status={row.status} />
                    <span className="status-reason">
                      {row.statusReasons[0]}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
