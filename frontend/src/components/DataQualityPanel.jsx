import { ShieldAlert, X } from 'lucide-react';

export function DataQualityPanel({ dataQuality, onClose }) {
  if (!dataQuality) return null;

  return (
    <section
      className="card quality-panel"
      aria-label="Data quality validation report"
    >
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
              <ShieldAlert size={17} color="#b45309" />
              Dataset Validation &amp; Hygiene Report
            </span>
          </h2>
          <p className="card-subtitle">
            Original <code>service-usage.json</code> is preserved unmodified.
            Anomalies are cleaned transparently at load time without fabricating
            missing metrics.
          </p>
        </div>

        <button
          type="button"
          className="btn"
          onClick={onClose}
          aria-label="Close data quality report"
        >
          <X size={15} />
          <span>Close</span>
        </button>
      </div>

      <div className="quality-stats">
        <div className="quality-stat-chip">
          Raw rows: <strong>{dataQuality.rawCount}</strong>
        </div>
        <div className="quality-stat-chip">
          Valid rows used: <strong>{dataQuality.validCount}</strong>
        </div>
        <div className="quality-stat-chip">
          Exact duplicates removed:{' '}
          <strong>{dataQuality.duplicatesRemoved}</strong>
        </div>
        <div className="quality-stat-chip">
          Conflicting rows quarantined:{' '}
          <strong>{dataQuality.conflictsQuarantined}</strong>
        </div>
        <div className="quality-stat-chip">
          Missing fields excluded:{' '}
          <strong>{dataQuality.missingFieldsCount}</strong>
        </div>
        <div className="quality-stat-chip">
          Invalid values excluded:{' '}
          <strong>{dataQuality.invalidValuesCount}</strong>
        </div>
        <div className="quality-stat-chip">
          Out-of-order sorted: <strong>{dataQuality.outOfOrderCount}</strong>
        </div>
      </div>

      {dataQuality.issues?.length > 0 && (
        <ul className="quality-list">
          {dataQuality.issues.map((issue, idx) => (
            <li key={`${issue.type}-${idx}`}>{issue.message}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
