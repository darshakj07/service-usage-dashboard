import {
  Activity,
  Clock,
  Database,
  RefreshCw,
} from 'lucide-react';
import { formatTimestamp } from '../utils/formatters.js';

export function Header({
  lastUpdated,
  refreshing,
  onRefresh,
  issueCount,
  showQuality,
  onToggleQuality,
}) {
  return (
    <header className="top-header">
      <div className="header-inner">
        <div className="header-brand">
          <div className="brand-icon" aria-hidden="true">
            <Activity size={20} />
          </div>
          <div>
            <h1 className="header-title">Service Operations Dashboard</h1>
            <p className="header-subtitle">
              30-day usage, reliability, latency, and cost overview across core
              platform services
            </p>
          </div>
        </div>

        <div className="header-meta">
          <span className="timestamp-pill" title="Dataset last updated">
            <Clock size={14} />
            <span>Updated: {formatTimestamp(lastUpdated)}</span>
          </span>

          {issueCount > 0 && (
            <button
              type="button"
              className="btn btn-quality"
              onClick={onToggleQuality}
              aria-expanded={showQuality}
            >
              <Database size={15} />
              <span>Data Quality ({issueCount} notes)</span>
            </button>
          )}

          <button
            type="button"
            className="btn"
            onClick={onRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={15} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
