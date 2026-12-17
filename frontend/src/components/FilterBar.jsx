import { RotateCcw, Search } from 'lucide-react';

export function FilterBar({
  services,
  filters,
  dateBounds,
  hasActiveFilters,
  onChangeFilter,
  onReset,
}) {
  return (
    <section className="card filter-card" aria-label="Dashboard filters">
      <div className="filter-grid">
        <div className="filter-field">
          <label className="filter-label" htmlFor="service-select">
            Service
          </label>
          <select
            id="service-select"
            className="filter-select"
            value={filters.service}
            onChange={(e) => onChangeFilter('service', e.target.value)}
          >
            <option value="all">All services ({services.length})</option>
            {services.map((svc) => (
              <option key={svc.name} value={svc.name}>
                {svc.name} ({svc.region})
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label className="filter-label" htmlFor="service-search">
            Search Service
          </label>
          <div className="search-input-wrap">
            <Search size={15} aria-hidden="true" />
            <input
              id="service-search"
              type="text"
              className="filter-input"
              placeholder="e.g. search, payments, gateway..."
              value={filters.search}
              onChange={(e) => onChangeFilter('search', e.target.value)}
            />
          </div>
        </div>

        <div className="filter-field">
          <label className="filter-label" htmlFor="start-date">
            Start Date
          </label>
          <input
            id="start-date"
            type="date"
            className="filter-input"
            min={dateBounds.min}
            max={filters.endDate || dateBounds.max}
            value={filters.startDate}
            onChange={(e) => onChangeFilter('startDate', e.target.value)}
          />
        </div>

        <div className="filter-field">
          <label className="filter-label" htmlFor="end-date">
            End Date
          </label>
          <input
            id="end-date"
            type="date"
            className="filter-input"
            min={filters.startDate || dateBounds.min}
            max={dateBounds.max}
            value={filters.endDate}
            onChange={(e) => onChangeFilter('endDate', e.target.value)}
          />
        </div>

        <button
          type="button"
          className="btn"
          onClick={onReset}
          disabled={!hasActiveFilters}
          title="Reset all filters"
        >
          <RotateCcw size={15} />
          <span>Reset</span>
        </button>
      </div>
    </section>
  );
}
