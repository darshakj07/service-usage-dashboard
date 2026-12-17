import { useCallback, useEffect, useState } from 'react';
import { fetchServices, fetchUsage } from '../services/api.js';

export function useUsageDashboard() {
  const [services, setServices] = useState([]);
  const [dateBounds, setDateBounds] = useState({ min: '', max: '' });

  const [filters, setFilters] = useState({
    service: 'all',
    startDate: '',
    endDate: '',
    search: '',
  });

  const [usageData, setUsageData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [reloadTick, setReloadTick] = useState(0);

  // Load services catalog once on mount
  useEffect(() => {
    const controller = new AbortController();
    fetchServices(controller.signal)
      .then((catalog) => {
        setServices(catalog.services || []);
        const min = catalog.dateRange?.min || '';
        const max = catalog.dateRange?.max || '';
        setDateBounds({ min, max });
        setFilters((prev) => ({
          ...prev,
          startDate: prev.startDate || min,
          endDate: prev.endDate || max,
        }));
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
        }
      });

    return () => controller.abort();
  }, []);

  // Fetch usage metrics whenever filters change or user clicks refresh
  useEffect(() => {
    const controller = new AbortController();
    const isInitial = !usageData;

    if (isInitial) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError(null);

    fetchUsage(filters, controller.signal)
      .then((data) => {
        setUsageData(data);
        setLoading(false);
        setRefreshing(false);
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          setError(err.message);
          setLoading(false);
          setRefreshing(false);
        }
      });

    return () => controller.abort();
  }, [
    filters.service,
    filters.startDate,
    filters.endDate,
    filters.search,
    reloadTick,
  ]);

  const updateFilter = useCallback((key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => {
    setFilters({
      service: 'all',
      startDate: dateBounds.min,
      endDate: dateBounds.max,
      search: '',
    });
  }, [dateBounds.max, dateBounds.min]);

  const refresh = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  const hasActiveFilters =
    filters.service !== 'all' ||
    Boolean(filters.search.trim()) ||
    (dateBounds.min && filters.startDate !== dateBounds.min) ||
    (dateBounds.max && filters.endDate !== dateBounds.max);

  return {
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
  };
}
