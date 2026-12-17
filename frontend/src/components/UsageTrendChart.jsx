import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCompactNumber,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
  formatShortDate,
} from '../utils/formatters.js';

const METRIC_OPTIONS = [
  { id: 'requests', label: 'Requests', color: '#2563eb' },
  { id: 'errorRatePct', label: 'Error Rate (%)', color: '#dc2626' },
  { id: 'avgP95Ms', label: 'Avg P95 (ms)', color: '#d97706' },
  { id: 'costUsd', label: 'Cost (USD)', color: '#059669' },
];

const SERVICE_COLORS = [
  '#2563eb',
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
];

function formatMetricValue(metricId, value) {
  if (value === null || value === undefined) return 'N/A';
  switch (metricId) {
    case 'requests':
      return formatNumber(value);
    case 'errorRatePct':
      return formatPercent(value);
    case 'avgP95Ms':
      return formatLatency(value);
    case 'costUsd':
      return formatCurrency(value);
    default:
      return String(value);
  }
}

function CustomTooltip({ active, payload, label, metricId, isComparison }) {
  if (!active || !payload || !payload.length) return null;

  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-date">{label}</div>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="chart-tooltip-row">
          <span className="chart-tooltip-name">
            <span
              className="chart-dot"
              style={{ backgroundColor: entry.color }}
            />
            {entry.name}
          </span>
          <strong>
            {isComparison
              ? formatNumber(entry.value)
              : formatMetricValue(metricId, entry.value)}
          </strong>
        </div>
      ))}
    </div>
  );
}

export function UsageTrendChart({
  dailyTrend,
  servicesSummary,
  selectedService,
}) {
  const [metricId, setMetricId] = useState('requests');
  const [viewMode, setViewMode] = useState('aggregate');

  const canCompare =
    selectedService === 'all' &&
    servicesSummary.length > 1 &&
    metricId === 'requests';

  const activeView = canCompare ? viewMode : 'aggregate';

  const topServices = useMemo(
    () => servicesSummary.slice(0, 5).map((s) => s.service),
    [servicesSummary]
  );

  const chartData = useMemo(() => {
    return dailyTrend.map((day) => {
      const point = {
        date: day.date,
        label: formatShortDate(day.date),
        requests: day.requests,
        errorRatePct: day.errorRatePct,
        avgP95Ms: day.avgP95Ms,
        costUsd: day.costUsd,
      };
      topServices.forEach((svc) => {
        point[svc] = day.serviceRequests?.[svc] ?? null;
      });
      return point;
    });
  }, [dailyTrend, topServices]);

  const activeMetric =
    METRIC_OPTIONS.find((m) => m.id === metricId) || METRIC_OPTIONS[0];

  const yAxisTickFormatter = (val) => {
    if (metricId === 'requests') return formatCompactNumber(val);
    if (metricId === 'errorRatePct') return `${val}%`;
    if (metricId === 'avgP95Ms') return `${val}ms`;
    if (metricId === 'costUsd') return `$${val}`;
    return val;
  };

  return (
    <section className="card" aria-label="Daily usage trends">
      <div className="card-header">
        <div>
          <h2 className="card-title">
            Daily{' '}
            {activeView === 'compare'
              ? 'Service Request Comparison (Top 5)'
              : activeMetric.label}{' '}
            Trend
          </h2>
          <p className="card-subtitle">
            {selectedService === 'all'
              ? 'Aggregated across matched services by calendar date (weekend dips are expected).'
              : `Daily operational trend for ${selectedService}.`}
          </p>
        </div>

        <div className="chart-controls">
          <div className="segmented-control" role="tablist" aria-label="Chart metric">
            {METRIC_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                role="tab"
                aria-selected={metricId === option.id}
                className={`segment-btn ${metricId === option.id ? 'active' : ''}`}
                onClick={() => setMetricId(option.id)}
              >
                {option.label}
              </button>
            ))}
          </div>

          {canCompare && (
            <div className="segmented-control" role="tablist" aria-label="Chart view mode">
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'aggregate'}
                className={`segment-btn ${activeView === 'aggregate' ? 'active' : ''}`}
                onClick={() => setViewMode('aggregate')}
              >
                Fleet Total
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeView === 'compare'}
                className={`segment-btn ${activeView === 'compare' ? 'active' : ''}`}
                onClick={() => setViewMode('compare')}
              >
                Compare Services
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="chart-wrapper">
        <ResponsiveContainer width="100%" height="100%">
          {activeView === 'compare' ? (
            <LineChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                tickFormatter={formatCompactNumber}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              <Tooltip
                content={
                  <CustomTooltip metricId="requests" isComparison={true} />
                }
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              {topServices.map((svc, idx) => (
                <Line
                  key={svc}
                  type="monotone"
                  dataKey={svc}
                  name={svc}
                  stroke={SERVICE_COLORS[idx % SERVICE_COLORS.length]}
                  strokeWidth={2}
                  dot={false}
                  connectNulls={false}
                />
              ))}
            </LineChart>
          ) : (
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 16, left: 4, bottom: 0 }}
            >
              <defs>
                <linearGradient id="metricFill" x1="0" y1="0" x2="0" y2="1">
                  <stop
                    offset="5%"
                    stopColor={activeMetric.color}
                    stopOpacity={0.22}
                  />
                  <stop
                    offset="95%"
                    stopColor={activeMetric.color}
                    stopOpacity={0.02}
                  />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={{ stroke: '#e2e8f0' }}
              />
              <YAxis
                tickFormatter={yAxisTickFormatter}
                tick={{ fontSize: 12, fill: '#64748b' }}
                tickLine={false}
                axisLine={false}
                width={64}
              />
              <Tooltip
                content={
                  <CustomTooltip metricId={metricId} isComparison={false} />
                }
              />
              <Area
                type="monotone"
                dataKey={metricId}
                name={activeMetric.label}
                stroke={activeMetric.color}
                strokeWidth={2.2}
                fill="url(#metricFill)"
                connectNulls={false}
              />
            </AreaChart>
          )}
        </ResponsiveContainer>
      </div>
    </section>
  );
}
