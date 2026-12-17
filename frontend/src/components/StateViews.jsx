import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';

export function LoadingState() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div className="skeleton-grid">
        <div className="skeleton-box" />
        <div className="skeleton-box" />
        <div className="skeleton-box" />
      </div>
      <div className="skeleton-chart" />
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <section className="card state-card" role="alert">
      <div className="state-icon error" aria-hidden="true">
        <AlertCircle size={24} />
      </div>
      <h2 className="state-title">Unable to load operational metrics</h2>
      <p className="state-desc">
        {message || 'An unexpected error occurred while contacting the API.'}
      </p>
      <button type="button" className="btn btn-primary" onClick={onRetry}>
        <RefreshCw size={15} />
        <span>Try Again</span>
      </button>
    </section>
  );
}

export function EmptyState({ onReset }) {
  return (
    <section className="card state-card">
      <div className="state-icon" aria-hidden="true">
        <Inbox size={24} />
      </div>
      <h2 className="state-title">No usage records match your filters</h2>
      <p className="state-desc">
        Try clearing the search query, selecting a different service, or
        widening the date range.
      </p>
      <button type="button" className="btn btn-primary" onClick={onReset}>
        Reset Filters
      </button>
    </section>
  );
}
