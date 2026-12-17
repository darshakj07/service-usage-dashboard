import { loadDataset } from '../data/datasetLoader.js';

export const HEALTH_THRESHOLDS = {
  criticalErrorRatePct: 1.5,
  warningErrorRatePct: 0.75,
  criticalLatencyMultiplier: 2.0,
  warningAvgLatencyMs: 500,
  usageTrendThresholdPct: 3.0,
  usageSurgeWarningPct: 15.0,
};

function round(value, decimals = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return null;
  }
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

function average(values) {
  if (!values.length) return null;
  const total = values.reduce((sum, v) => sum + v, 0);
  return total / values.length;
}

/**
 * Splits a chronologically sorted array of service records into baseline and recent windows.
 * For windows >= 14 days, uses first 7 days vs last 7 days (weekday/weekend balanced).
 * For shorter windows (2-13 days), splits into first half vs second half.
 */
function splitComparisonWindows(sortedRecords) {
  const count = sortedRecords.length;
  if (count < 2) {
    return {
      baseline: sortedRecords,
      recent: sortedRecords,
      windowLabel: 'single day',
    };
  }
  if (count >= 14) {
    return {
      baseline: sortedRecords.slice(0, 7),
      recent: sortedRecords.slice(-7),
      windowLabel: 'last 7 days vs first 7 days',
    };
  }
  const midpoint = Math.floor(count / 2);
  return {
    baseline: sortedRecords.slice(0, midpoint),
    recent: sortedRecords.slice(count - midpoint),
    windowLabel: `last ${midpoint} days vs first ${midpoint} days`,
  };
}

function computeServiceMetrics(serviceName, serviceRecords) {
  const sorted = [...serviceRecords].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const daysReported = sorted.length;
  const totalRequests = sorted.reduce((sum, r) => sum + r.requests, 0);
  const totalErrors = sorted.reduce((sum, r) => sum + r.errors, 0);
  const errorRatePct =
    totalRequests > 0 ? (totalErrors / totalRequests) * 100 : 0;

  const validP95Values = sorted
    .map((r) => r.p95_ms)
    .filter((v) => v !== null && v !== undefined);
  const avgP95Ms = average(validP95Values);
  const maxP95Ms = validP95Values.length ? Math.max(...validP95Values) : null;

  const validCostValues = sorted
    .map((r) => r.cost_usd)
    .filter((v) => v !== null && v !== undefined);
  const totalCostUsd = validCostValues.reduce((sum, v) => sum + v, 0);
  const avgDailyCostUsd = average(validCostValues);

  const avgDailyRequests = daysReported > 0 ? totalRequests / daysReported : 0;
  const costPer1kRequests =
    totalRequests > 0 && validCostValues.length > 0
      ? (totalCostUsd / totalRequests) * 1000
      : null;

  const { baseline, recent, windowLabel } = splitComparisonWindows(sorted);

  const baselineAvgReq = average(baseline.map((r) => r.requests));
  const recentAvgReq = average(recent.map((r) => r.requests));
  const usageTrendPct =
    baselineAvgReq && baselineAvgReq > 0 && sorted.length >= 2
      ? ((recentAvgReq - baselineAvgReq) / baselineAvgReq) * 100
      : 0;

  let usageTrendDirection = 'stable';
  if (usageTrendPct > HEALTH_THRESHOLDS.usageTrendThresholdPct) {
    usageTrendDirection = 'increasing';
  } else if (usageTrendPct < -HEALTH_THRESHOLDS.usageTrendThresholdPct) {
    usageTrendDirection = 'declining';
  }

  const baselineReqSum = baseline.reduce((s, r) => s + r.requests, 0);
  const baselineErrSum = baseline.reduce((s, r) => s + r.errors, 0);
  const recentReqSum = recent.reduce((s, r) => s + r.requests, 0);
  const recentErrSum = recent.reduce((s, r) => s + r.errors, 0);

  const baselineErrorRatePct =
    baselineReqSum > 0 ? (baselineErrSum / baselineReqSum) * 100 : 0;
  const recentErrorRatePct =
    recentReqSum > 0 ? (recentErrSum / recentReqSum) * 100 : 0;

  const baselineAvgP95 = average(
    baseline.map((r) => r.p95_ms).filter((v) => v !== null)
  );
  const recentAvgP95 = average(
    recent.map((r) => r.p95_ms).filter((v) => v !== null)
  );

  const latencyMultiplier =
    baselineAvgP95 && recentAvgP95 && baselineAvgP95 > 0
      ? recentAvgP95 / baselineAvgP95
      : 1;
  const latencyTrendPct =
    baselineAvgP95 && recentAvgP95 && baselineAvgP95 > 0 && sorted.length >= 2
      ? ((recentAvgP95 - baselineAvgP95) / baselineAvgP95) * 100
      : 0;

  // Determine attention status transparently using data-backed thresholds.
  // High request volume or total spend alone never triggers poor health.
  const statusReasons = [];
  let status = 'healthy';

  if (recentErrorRatePct >= HEALTH_THRESHOLDS.criticalErrorRatePct) {
    status = 'critical';
    statusReasons.push(
      `Recent error rate is ${round(recentErrorRatePct, 2)}% (threshold >= ${HEALTH_THRESHOLDS.criticalErrorRatePct}%).`
    );
  }

  if (
    sorted.length >= 2 &&
    latencyMultiplier >= HEALTH_THRESHOLDS.criticalLatencyMultiplier &&
    recentAvgP95 >= HEALTH_THRESHOLDS.warningAvgLatencyMs
  ) {
    status = 'critical';
    statusReasons.push(
      `P95 latency surged ${round(latencyMultiplier, 1)}x (${Math.round(baselineAvgP95)} ms -> ${Math.round(recentAvgP95)} ms).`
    );
  }

  if (status !== 'critical') {
    if (
      errorRatePct >= HEALTH_THRESHOLDS.warningErrorRatePct ||
      recentErrorRatePct >= HEALTH_THRESHOLDS.warningErrorRatePct
    ) {
      status = 'warning';
      statusReasons.push(
        `Elevated error rate (${round(errorRatePct, 2)}% overall, threshold >= ${HEALTH_THRESHOLDS.warningErrorRatePct}%).`
      );
    }

    if (
      avgP95Ms !== null &&
      avgP95Ms >= HEALTH_THRESHOLDS.warningAvgLatencyMs
    ) {
      status = 'warning';
      statusReasons.push(
        `Sustained high P95 latency (${Math.round(avgP95Ms)} ms avg, threshold >= ${HEALTH_THRESHOLDS.warningAvgLatencyMs} ms).`
      );
    }

    if (usageTrendPct >= HEALTH_THRESHOLDS.usageSurgeWarningPct) {
      status = 'warning';
      statusReasons.push(
        `Rapid usage growth of +${round(usageTrendPct, 1)}% (${windowLabel}).`
      );
    }
  }

  if (status === 'healthy') {
    statusReasons.push(
      `Within normal operating thresholds (${round(errorRatePct, 2)}% error rate, ${avgP95Ms !== null ? `${Math.round(avgP95Ms)} ms` : 'N/A'} avg P95).`
    );
  }

  return {
    service: serviceName,
    region: sorted[0]?.region || 'unknown',
    daysReported,
    missingP95Days: daysReported - validP95Values.length,
    missingCostDays: daysReported - validCostValues.length,
    totalRequests,
    avgDailyRequests: Math.round(avgDailyRequests),
    totalErrors,
    errorRatePct: round(errorRatePct, 2),
    baselineErrorRatePct: round(baselineErrorRatePct, 2),
    recentErrorRatePct: round(recentErrorRatePct, 2),
    avgP95Ms: avgP95Ms !== null ? Math.round(avgP95Ms) : null,
    baselineP95Ms: baselineAvgP95 !== null ? Math.round(baselineAvgP95) : null,
    recentP95Ms: recentAvgP95 !== null ? Math.round(recentAvgP95) : null,
    maxP95Ms: maxP95Ms !== null ? Math.round(maxP95Ms) : null,
    latencyTrendPct: round(latencyTrendPct, 1),
    totalCostUsd: round(totalCostUsd, 2),
    avgDailyCostUsd: round(avgDailyCostUsd, 2),
    costPer1kRequests: round(costPer1kRequests, 2),
    usageTrendPct: round(usageTrendPct, 1),
    usageTrendDirection,
    trendWindowLabel: windowLabel,
    status,
    statusReasons,
  };
}

function buildDailyTrend(records) {
  const byDate = new Map();

  for (const record of records) {
    if (!byDate.has(record.date)) {
      byDate.set(record.date, {
        date: record.date,
        requests: 0,
        errors: 0,
        costUsd: 0,
        validCostCount: 0,
        p95Sum: 0,
        p95Count: 0,
        serviceRequests: {},
      });
    }
    const bucket = byDate.get(record.date);
    bucket.requests += record.requests;
    bucket.errors += record.errors;
    if (record.cost_usd !== null) {
      bucket.costUsd += record.cost_usd;
      bucket.validCostCount += 1;
    }
    if (record.p95_ms !== null) {
      bucket.p95Sum += record.p95_ms;
      bucket.p95Count += 1;
    }
    bucket.serviceRequests[record.service] =
      (bucket.serviceRequests[record.service] || 0) + record.requests;
  }

  return [...byDate.values()]
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((day) => ({
      date: day.date,
      requests: day.requests,
      errors: day.errors,
      errorRatePct:
        day.requests > 0 ? round((day.errors / day.requests) * 100, 2) : 0,
      avgP95Ms: day.p95Count > 0 ? Math.round(day.p95Sum / day.p95Count) : null,
      costUsd: day.validCostCount > 0 ? round(day.costUsd, 2) : null,
      serviceRequests: day.serviceRequests,
    }));
}

function buildInsights(servicesSummary, records) {
  const insights = [];

  if (!servicesSummary.length) {
    return insights;
  }

  // 1. Critical performance degradations
  const criticalServices = servicesSummary.filter(
    (s) => s.status === 'critical'
  );
  criticalServices.forEach((svc) => {
    insights.push({
      id: `critical-${svc.service}`,
      category: 'attention',
      severity: 'critical',
      service: svc.service,
      title: `${svc.service} requires immediate attention`,
      summary: `Recent error rate reached ${svc.recentErrorRatePct}% (up from ${svc.baselineErrorRatePct}%) and P95 latency rose from ${svc.baselineP95Ms} ms to ${svc.recentP95Ms} ms (peak ${svc.maxP95Ms} ms).`,
      rule: `Triggered when recent error rate >= ${HEALTH_THRESHOLDS.criticalErrorRatePct}% or P95 latency >= ${HEALTH_THRESHOLDS.criticalLatencyMultiplier}x baseline (${svc.trendWindowLabel}).`,
    });
  });

  // 2. Highest resource consumer (explicitly distinguishing volume from poor health)
  const topByRequests = [...servicesSummary].sort(
    (a, b) => b.totalRequests - a.totalRequests
  )[0];
  const topByCost = [...servicesSummary].sort(
    (a, b) => b.totalCostUsd - a.totalCostUsd
  )[0];

  if (topByRequests) {
    const totalFleetRequests = servicesSummary.reduce(
      (sum, s) => sum + s.totalRequests,
      0
    );
    const sharePct =
      totalFleetRequests > 0
        ? round((topByRequests.totalRequests / totalFleetRequests) * 100, 1)
        : 0;
    const healthNote =
      topByRequests.status === 'healthy'
        ? `Despite carrying the highest load, it remains healthy (${topByRequests.errorRatePct}% error rate, ${topByRequests.avgP95Ms} ms avg P95).`
        : `It also shows ${topByRequests.status} operational signals (${topByRequests.errorRatePct}% error rate).`;

    insights.push({
      id: `top-usage-${topByRequests.service}`,
      category: 'top_consumer',
      severity: 'info',
      service: topByRequests.service,
      title: `${topByRequests.service} is the highest-usage service`,
      summary: `Processed ${topByRequests.totalRequests.toLocaleString('en-US')} requests (${sharePct}% of selected traffic) and $${topByRequests.totalCostUsd.toLocaleString('en-US')} in spend. ${healthNote}`,
      rule: 'Ranked by total valid requests in the selected window. High volume is evaluated independently from service health.',
    });
  }

  if (topByCost && topByCost.service !== topByRequests?.service) {
    insights.push({
      id: `top-cost-${topByCost.service}`,
      category: 'top_consumer',
      severity: 'info',
      service: topByCost.service,
      title: `${topByCost.service} drives the highest spend`,
      summary: `Generated $${topByCost.totalCostUsd.toLocaleString('en-US')} total cost ($${topByCost.costPer1kRequests}/1k requests).`,
      rule: 'Ranked by sum of valid non-negative daily cost_usd values.',
    });
  }

  // 3. Increasing usage services
  const growingServices = servicesSummary
    .filter((s) => s.usageTrendDirection === 'increasing')
    .sort((a, b) => b.usageTrendPct - a.usageTrendPct);

  if (growingServices.length > 0) {
    const names = growingServices
      .map((s) => `${s.service} (+${s.usageTrendPct}%)`)
      .join(', ');
    insights.push({
      id: 'usage-increasing',
      category: 'increasing',
      severity: 'positive',
      service: growingServices[0].service,
      title: `Increasing request volume across ${growingServices.length} ${growingServices.length === 1 ? 'service' : 'services'}`,
      summary: `Upward demand detected in ${names}.`,
      rule: `Average daily requests grew by > +${HEALTH_THRESHOLDS.usageTrendThresholdPct}% (${growingServices[0].trendWindowLabel}).`,
    });
  }

  // 4. Declining usage services
  const decliningServices = servicesSummary
    .filter((s) => s.usageTrendDirection === 'declining')
    .sort((a, b) => a.usageTrendPct - b.usageTrendPct);

  if (decliningServices.length > 0) {
    const names = decliningServices
      .map((s) => `${s.service} (${s.usageTrendPct}%)`)
      .join(', ');
    insights.push({
      id: 'usage-declining',
      category: 'declining',
      severity: 'warning',
      service: decliningServices[0].service,
      title: `Declining usage in ${decliningServices.length} ${decliningServices.length === 1 ? 'service' : 'services'}`,
      summary: `Request volume dropped in ${names}. Check whether reduced traffic correlates with client retries or latency degradation.`,
      rule: `Average daily requests decreased by > ${HEALTH_THRESHOLDS.usageTrendThresholdPct}% (${decliningServices[0].trendWindowLabel}).`,
    });
  }

  // 5. Elevated steady-state latency / warning services (non-critical)
  const warningServices = servicesSummary.filter((s) => s.status === 'warning');
  if (warningServices.length > 0) {
    const detail = warningServices
      .map(
        (s) =>
          `${s.service} (${s.avgP95Ms ?? 'N/A'} ms avg P95, ${s.errorRatePct}% errors)`
      )
      .join('; ');
    insights.push({
      id: 'services-warning',
      category: 'watch',
      severity: 'warning',
      service: warningServices[0].service,
      title: `${warningServices.length} ${warningServices.length === 1 ? 'service' : 'services'} on watch for latency or error rate`,
      summary: `Monitor ${detail}.`,
      rule: `Flagged when error rate >= ${HEALTH_THRESHOLDS.warningErrorRatePct}% or average P95 latency >= ${HEALTH_THRESHOLDS.warningAvgLatencyMs} ms without a 2x degradation spike.`,
    });
  }

  // 6. Unusual single-day anomaly detection (daily error rate > 2.5x service average)
  const anomalies = [];
  for (const svc of servicesSummary) {
    if (!svc.errorRatePct || svc.errorRatePct <= 0) continue;
    const svcRecords = records.filter((r) => r.service === svc.service);
    let worstDay = null;
    for (const row of svcRecords) {
      const dayErrRate =
        row.requests > 0 ? (row.errors / row.requests) * 100 : 0;
      if (dayErrRate >= svc.errorRatePct * 2.5 && dayErrRate >= 1.0) {
        if (!worstDay || dayErrRate > worstDay.dayErrRate) {
          worstDay = {
            date: row.date,
            service: svc.service,
            dayErrRate: round(dayErrRate, 2),
            p95Ms: row.p95_ms,
            baselineAvg: svc.errorRatePct,
          };
        }
      }
    }
    if (worstDay) {
      anomalies.push(worstDay);
    }
  }

  if (anomalies.length > 0) {
    const top = anomalies.sort((a, b) => b.dayErrRate - a.dayErrRate)[0];
    insights.push({
      id: `anomaly-${top.service}-${top.date}`,
      category: 'anomaly',
      severity: 'critical',
      service: top.service,
      title: `Unusual error spike on ${top.date} (${top.service})`,
      summary: `${top.service} peaked at ${top.dayErrRate}% error rate${top.p95Ms ? ` and ${top.p95Ms} ms P95 latency` : ''} on ${top.date}, compared to its ${top.baselineAvg}% period average.`,
      rule: 'Flagged when a single day error rate exceeds 2.5x the service period average and is at least 1.0%.',
    });
  }

  return insights;
}

export function getServicesCatalog(datasetPath) {
  const { records, dataQuality, sourceFile, lastModified } =
    loadDataset(datasetPath);

  const grouped = new Map();
  for (const record of records) {
    if (!grouped.has(record.service)) {
      grouped.set(record.service, {
        name: record.service,
        region: record.region,
        daysReported: 0,
        totalRequests: 0,
      });
    }
    const entry = grouped.get(record.service);
    entry.daysReported += 1;
    entry.totalRequests += record.requests;
  }

  const dates = [...new Set(records.map((r) => r.date))].sort();
  const services = [...grouped.values()].sort((a, b) =>
    a.name.localeCompare(b.name)
  );

  return {
    services,
    dateRange: {
      min: dates[0] || null,
      max: dates[dates.length - 1] || null,
      totalDays: dates.length,
    },
    meta: {
      sourceFile,
      lastModified,
      totalServices: services.length,
      validRecords: dataQuality.validCount,
      rawRecords: dataQuality.rawCount,
    },
  };
}

export function getUsageAnalytics(filters = {}, datasetPath) {
  const { records, dataQuality, sourceFile, lastModified } =
    loadDataset(datasetPath);

  const allServices = [...new Set(records.map((r) => r.service))].sort();
  const allDates = [...new Set(records.map((r) => r.date))].sort();

  const normalizedServiceFilter =
    typeof filters.service === 'string' && filters.service.trim()
      ? filters.service.trim().toLowerCase()
      : null;

  if (
    normalizedServiceFilter &&
    normalizedServiceFilter !== 'all' &&
    !allServices.includes(normalizedServiceFilter)
  ) {
    const error = new Error(
      `Service "${filters.service}" was not found in the dataset.`
    );
    error.statusCode = 404;
    error.details = { availableServices: allServices };
    throw error;
  }

  const startDate = filters.startDate || null;
  const endDate = filters.endDate || null;
  const searchQuery =
    typeof filters.search === 'string' && filters.search.trim()
      ? filters.search.trim().toLowerCase()
      : null;

  const filteredRecords = records.filter((record) => {
    if (
      normalizedServiceFilter &&
      normalizedServiceFilter !== 'all' &&
      record.service !== normalizedServiceFilter
    ) {
      return false;
    }
    if (startDate && record.date < startDate) {
      return false;
    }
    if (endDate && record.date > endDate) {
      return false;
    }
    if (searchQuery && !record.service.includes(searchQuery)) {
      return false;
    }
    return true;
  });

  // Group filtered records by service
  const byService = new Map();
  for (const record of filteredRecords) {
    if (!byService.has(record.service)) {
      byService.set(record.service, []);
    }
    byService.get(record.service).push(record);
  }

  const servicesSummary = [...byService.entries()]
    .map(([name, svcRecords]) => computeServiceMetrics(name, svcRecords))
    .sort((a, b) => b.totalRequests - a.totalRequests);

  const dailyTrend = buildDailyTrend(filteredRecords);
  const insights = buildInsights(servicesSummary, filteredRecords);

  // Fleet-level KPIs calculated directly from filtered valid records
  const totalRequests = filteredRecords.reduce((s, r) => s + r.requests, 0);
  const totalErrors = filteredRecords.reduce((s, r) => s + r.errors, 0);
  const validCostRecords = filteredRecords.filter((r) => r.cost_usd !== null);
  const totalCostUsd = round(
    validCostRecords.reduce((s, r) => s + r.cost_usd, 0),
    2
  );
  const validP95Records = filteredRecords.filter((r) => r.p95_ms !== null);
  const avgP95Ms =
    validP95Records.length > 0
      ? Math.round(
          validP95Records.reduce((s, r) => s + r.p95_ms, 0) /
            validP95Records.length
        )
      : null;

  const activeDays = dailyTrend.length;
  const avgDailyRequests =
    activeDays > 0 ? Math.round(totalRequests / activeDays) : 0;
  const avgDailyCostUsd =
    activeDays > 0 && validCostRecords.length > 0
      ? round(totalCostUsd / activeDays, 2)
      : null;
  const overallErrorRatePct =
    totalRequests > 0 ? round((totalErrors / totalRequests) * 100, 2) : 0;

  const highestUsageService = servicesSummary[0]
    ? {
        service: servicesSummary[0].service,
        totalRequests: servicesSummary[0].totalRequests,
        sharePct:
          totalRequests > 0
            ? round((servicesSummary[0].totalRequests / totalRequests) * 100, 1)
            : 0,
        status: servicesSummary[0].status,
      }
    : null;

  const criticalCount = servicesSummary.filter(
    (s) => s.status === 'critical'
  ).length;
  const warningCount = servicesSummary.filter(
    (s) => s.status === 'warning'
  ).length;

  return {
    filters: {
      service:
        normalizedServiceFilter && normalizedServiceFilter !== 'all'
          ? normalizedServiceFilter
          : 'all',
      startDate: startDate || allDates[0] || null,
      endDate: endDate || allDates[allDates.length - 1] || null,
      search: searchQuery || '',
    },
    meta: {
      sourceFile,
      lastUpdated: lastModified,
      generatedAt: new Date().toISOString(),
      datasetDateRange: {
        min: allDates[0] || null,
        max: allDates[allDates.length - 1] || null,
      },
      matchedRecords: filteredRecords.length,
      activeDays,
      servicesIncluded: servicesSummary.length,
    },
    kpis: {
      totalRequests,
      avgDailyRequests,
      totalCostUsd,
      avgDailyCostUsd,
      totalErrors,
      overallErrorRatePct,
      avgP95Ms,
      highestUsageService,
      attentionCount: criticalCount + warningCount,
      criticalCount,
      warningCount,
    },
    dailyTrend,
    servicesSummary,
    insights,
    thresholds: HEALTH_THRESHOLDS,
    dataQuality,
  };
}
