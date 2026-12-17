const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Validates that a string is a real calendar date in YYYY-MM-DD format.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_REGEX.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * Validates and normalizes raw usage rows without inventing or fabricating metrics.
 *
 * Rules applied:
 * 1. Rows must be objects with a valid YYYY-MM-DD date, non-empty service name,
 *    and valid non-negative finite numbers for requests and errors.
 * 2. Service names are normalized via trim().toLowerCase(); casing mismatches are logged.
 * 3. Exact duplicate rows are deduplicated (keeping the first occurrence).
 * 4. Conflicting non-identical records for the same (date, normalized service) are
 *    quarantined so neither service's metrics are corrupted or silently guessed.
 * 5. Missing/null or invalid optional numeric fields (p95_ms, cost_usd < 0) are stored
 *    as null and excluded from averages/totals for that field while keeping valid fields.
 * 6. Output is sorted chronologically by date, then alphabetically by service.
 */
export function validateAndNormalizeDataset(rawRows) {
  if (!Array.isArray(rawRows)) {
    throw new Error('Dataset root must be a JSON array.');
  }

  const issues = [];
  const exactSignatures = new Set();
  const seenDateService = new Map();
  const cleanedRecords = [];

  let duplicatesRemoved = 0;
  let conflictsQuarantined = 0;
  let invalidRowsDropped = 0;
  let missingFieldsCount = 0;
  let invalidValuesCount = 0;
  let caseMismatchesCount = 0;
  let outOfOrderCount = 0;

  let previousDate = null;

  rawRows.forEach((row, index) => {
    const rowNumber = index + 1;

    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      invalidRowsDropped += 1;
      issues.push({
        type: 'invalid_row',
        rowNumber,
        message: `Row #${rowNumber} is not a valid object and was skipped.`,
      });
      return;
    }

    const rawDate = typeof row.date === 'string' ? row.date.trim() : row.date;
    const rawService = typeof row.service === 'string' ? row.service.trim() : '';

    if (!isValidIsoDate(rawDate)) {
      invalidRowsDropped += 1;
      issues.push({
        type: 'invalid_date',
        rowNumber,
        service: rawService || 'unknown',
        rawValue: row.date,
        message: `Row #${rowNumber} has an invalid date ("${row.date}") and was skipped.`,
      });
      return;
    }

    if (!rawService) {
      invalidRowsDropped += 1;
      issues.push({
        type: 'missing_service',
        rowNumber,
        date: rawDate,
        message: `Row #${rowNumber} on ${rawDate} is missing a service identifier and was skipped.`,
      });
      return;
    }

    if (previousDate && rawDate < previousDate) {
      outOfOrderCount += 1;
      issues.push({
        type: 'out_of_order_date',
        rowNumber,
        date: rawDate,
        service: rawService.toLowerCase(),
        message: `Row #${rowNumber} (${rawDate}, ${rawService}) appeared out of chronological order after ${previousDate}; records were sorted by date.`,
      });
    }
    previousDate = rawDate;

    const exactSignature = JSON.stringify([
      rawDate,
      rawService,
      row.region ?? null,
      row.requests ?? null,
      row.errors ?? null,
      row.p95_ms ?? null,
      row.cost_usd ?? null,
    ]);

    if (exactSignatures.has(exactSignature)) {
      duplicatesRemoved += 1;
      issues.push({
        type: 'exact_duplicate',
        rowNumber,
        date: rawDate,
        service: rawService.toLowerCase(),
        message: `Row #${rowNumber} (${rawDate}, ${rawService}) is an exact duplicate and was deduplicated.`,
      });
      return;
    }
    exactSignatures.add(exactSignature);

    const normalizedService = rawService.toLowerCase();
    const hasCaseMismatch = rawService !== normalizedService;
    if (hasCaseMismatch) {
      caseMismatchesCount += 1;
    }

    if (
      typeof row.requests !== 'number' ||
      !Number.isFinite(row.requests) ||
      row.requests < 0
    ) {
      invalidRowsDropped += 1;
      invalidValuesCount += 1;
      issues.push({
        type: 'invalid_requests',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawValue: row.requests,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has invalid requests (${row.requests}) and was skipped.`,
      });
      return;
    }

    if (
      typeof row.errors !== 'number' ||
      !Number.isFinite(row.errors) ||
      row.errors < 0
    ) {
      invalidRowsDropped += 1;
      invalidValuesCount += 1;
      issues.push({
        type: 'invalid_errors',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawValue: row.errors,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has invalid errors (${row.errors}) and was skipped.`,
      });
      return;
    }

    const dateServiceKey = `${rawDate}|${normalizedService}`;
    if (seenDateService.has(dateServiceKey)) {
      conflictsQuarantined += 1;
      issues.push({
        type: 'conflicting_duplicate',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawService,
        rawRequests: row.requests,
        message: `Row #${rowNumber} (${rawDate}, raw service "${rawService}", ${row.requests.toLocaleString('en-US')} requests) collides with an existing "${normalizedService}" entry on the same date and was quarantined rather than merged or reassigned.`,
      });
      return;
    }

    if (hasCaseMismatch) {
      issues.push({
        type: 'case_mismatch',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawService,
        message: `Row #${rowNumber} (${rawDate}) normalized service name "${rawService}" to "${normalizedService}".`,
      });
    }

    let p95Ms = row.p95_ms;
    if (p95Ms === null || p95Ms === undefined) {
      missingFieldsCount += 1;
      p95Ms = null;
      issues.push({
        type: 'missing_p95_ms',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has null p95_ms; row kept and null excluded from latency averages.`,
      });
    } else if (typeof p95Ms !== 'number' || !Number.isFinite(p95Ms) || p95Ms < 0) {
      invalidValuesCount += 1;
      const rawVal = p95Ms;
      p95Ms = null;
      issues.push({
        type: 'invalid_p95_ms',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawValue: rawVal,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has invalid p95_ms (${rawVal}); excluded from latency averages.`,
      });
    }

    let costUsd = row.cost_usd;
    if (costUsd === null || costUsd === undefined) {
      missingFieldsCount += 1;
      costUsd = null;
      issues.push({
        type: 'missing_cost_usd',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has null cost_usd; row kept and null excluded from cost totals.`,
      });
    } else if (typeof costUsd !== 'number' || !Number.isFinite(costUsd) || costUsd < 0) {
      invalidValuesCount += 1;
      const rawVal = costUsd;
      costUsd = null;
      issues.push({
        type: 'invalid_cost_usd',
        rowNumber,
        date: rawDate,
        service: normalizedService,
        rawValue: rawVal,
        message: `Row #${rowNumber} (${rawDate}, ${normalizedService}) has invalid cost_usd (${rawVal}); excluded from cost totals without fabricating a replacement.`,
      });
    }

    const region =
      typeof row.region === 'string' && row.region.trim()
        ? row.region.trim().toLowerCase()
        : 'unknown';

    const record = {
      date: rawDate,
      service: normalizedService,
      region,
      requests: row.requests,
      errors: row.errors,
      p95_ms: p95Ms,
      cost_usd: costUsd,
    };

    seenDateService.set(dateServiceKey, record);
    cleanedRecords.push(record);
  });

  // Sort chronologically by date, then by service name
  cleanedRecords.sort(
    (a, b) => a.date.localeCompare(b.date) || a.service.localeCompare(b.service)
  );

  // Detect missing service-date coverage gaps without fabricating records
  const allDates = [...new Set(cleanedRecords.map((r) => r.date))].sort();
  const allServices = [...new Set(cleanedRecords.map((r) => r.service))].sort();
  const presentKeys = new Set(cleanedRecords.map((r) => `${r.date}|${r.service}`));
  const missingCoverage = [];

  for (const date of allDates) {
    for (const service of allServices) {
      if (!presentKeys.has(`${date}|${service}`)) {
        missingCoverage.push({ date, service });
      }
    }
  }

  if (missingCoverage.length > 0) {
    missingCoverage.forEach(({ date, service }) => {
      issues.push({
        type: 'missing_service_day',
        date,
        service,
        message: `No valid record exists for "${service}" on ${date}; averages divide only by reported days.`,
      });
    });
  }

  return {
    records: cleanedRecords,
    dataQuality: {
      rawCount: rawRows.length,
      validCount: cleanedRecords.length,
      duplicatesRemoved,
      conflictsQuarantined,
      invalidRowsDropped,
      missingFieldsCount,
      invalidValuesCount,
      caseMismatchesCount,
      outOfOrderCount,
      missingCoverageCount: missingCoverage.length,
      issues,
    },
  };
}
