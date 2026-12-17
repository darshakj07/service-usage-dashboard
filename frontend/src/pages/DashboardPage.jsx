import { useState } from 'react';
import { DataQualityPanel } from '../components/DataQualityPanel.jsx';
import { FilterBar } from '../components/FilterBar.jsx';
import { Header } from '../components/Header.jsx';
import { InsightsPanel } from '../components/InsightsPanel.jsx';
import { KpiCards } from '../components/KpiCards.jsx';
import { ServiceTable } from '../components/ServiceTable.jsx';
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/StateViews.jsx';
import { UsageTrendChart } from '../components/UsageTrendChart.jsx';
import { useUsageDashboard } from '../hooks/useUsageDashboard.js';

export function DashboardPage() {
  const {
    services,
    dateBounds,
    filters,
    usageData,
    loading,
    refreshing,
    error,
    hasActiveFilters,
    updateFilter,
    resetFilters,
    refresh,
  } = useUsageDashboard();

  const [showQuality, setShowQuality] = useState(false);

  const issueCount = usageData?.dataQuality?.issues?.length || 0;
  const isEmpty =
    !loading && !error && usageData && usageData.meta.matchedRecords === 0;

  return (
    <div className="dashboard-shell">
      <Header
        lastUpdated={usageData?.meta?.lastUpdated}
        refreshing={refreshing}
        onRefresh={refresh}
        issueCount={issueCount}
        showQuality={showQuality}
        onToggleQuality={() => setShowQuality((prev) => !prev)}
      />

      <main className="dashboard-container">
        <FilterBar
          services={services}
          filters={filters}
          dateBounds={dateBounds}
          hasActiveFilters={hasActiveFilters}
          onChangeFilter={updateFilter}
          onReset={resetFilters}
        />

        {showQuality && usageData?.dataQuality && (
          <DataQualityPanel
            dataQuality={usageData.dataQuality}
            onClose={() => setShowQuality(false)}
          />
        )}

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={refresh} />
        ) : isEmpty ? (
          <EmptyState onReset={resetFilters} />
        ) : (
          usageData && (
            <>
              <KpiCards kpis={usageData.kpis} meta={usageData.meta} />

              <InsightsPanel
                insights={usageData.insights}
                thresholds={usageData.thresholds}
                onSelectService={(svc) => updateFilter('service', svc)}
              />

              <UsageTrendChart
                dailyTrend={usageData.dailyTrend}
                servicesSummary={usageData.servicesSummary}
                selectedService={filters.service}
              />

              <ServiceTable
                servicesSummary={usageData.servicesSummary}
                selectedService={filters.service}
                onSelectService={(svc) => updateFilter('service', svc)}
              />
            </>
          )
        )}
      </main>
    </div>
  );
}
