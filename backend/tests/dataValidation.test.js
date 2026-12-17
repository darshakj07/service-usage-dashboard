import { describe, expect, it } from 'vitest';
import {
  isValidIsoDate,
  validateAndNormalizeDataset,
} from '../utils/dataValidation.js';

describe('isValidIsoDate', () => {
  it('accepts valid YYYY-MM-DD dates and rejects invalid ones', () => {
    expect(isValidIsoDate('2026-10-01')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('10-01-2026')).toBe(false);
    expect(isValidIsoDate('')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });
});

describe('validateAndNormalizeDataset', () => {
  it('throws if dataset root is not an array', () => {
    expect(() => validateAndNormalizeDataset({})).toThrow(
      'Dataset root must be a JSON array.'
    );
  });

  it('deduplicates exact duplicates, quarantines conflicting rows, and handles invalid/null values', () => {
    const sample = [
      // Out of order date
      {
        date: '2026-10-02',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 200,
        errors: 2,
        p95_ms: 100,
        cost_usd: 10.5,
      },
      // Normal row
      {
        date: '2026-10-01',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 100,
        errors: 1,
        p95_ms: null,
        cost_usd: 5.0,
      },
      // Exact duplicate of 2026-10-01 auth-api
      {
        date: '2026-10-01',
        service: 'auth-api',
        region: 'ap-south-1',
        requests: 100,
        errors: 1,
        p95_ms: null,
        cost_usd: 5.0,
      },
      // Conflicting duplicate with mixed casing on same date
      {
        date: '2026-10-01',
        service: 'Auth-API',
        region: 'ap-south-1',
        requests: 999999,
        errors: 10,
        p95_ms: 45,
        cost_usd: 99.0,
      },
      // Negative cost_usd (row kept, cost set to null)
      {
        date: '2026-10-01',
        service: 'search',
        region: 'ap-southeast-1',
        requests: 500,
        errors: 5,
        p95_ms: 250,
        cost_usd: -50.25,
      },
      // Invalid date -> dropped
      {
        date: '2026-99-01',
        service: 'search',
        region: 'ap-southeast-1',
        requests: 500,
        errors: 5,
        p95_ms: 250,
        cost_usd: 10,
      },
      // Negative requests -> dropped
      {
        date: '2026-10-02',
        service: 'search',
        region: 'ap-southeast-1',
        requests: -10,
        errors: 0,
        p95_ms: 200,
        cost_usd: 10,
      },
      // Missing service -> dropped
      {
        date: '2026-10-02',
        service: '   ',
        region: 'ap-southeast-1',
        requests: 100,
        errors: 0,
        p95_ms: 200,
        cost_usd: 10,
      },
    ];

    const { records, dataQuality } = validateAndNormalizeDataset(sample);

    expect(records).toHaveLength(3);
    // Chronologically sorted
    expect(records.map((r) => `${r.date}|${r.service}`)).toEqual([
      '2026-10-01|auth-api',
      '2026-10-01|search',
      '2026-10-02|auth-api',
    ]);

    // Null p95 and negative cost preserved as null rather than fabricated or coerced to 0
    expect(records[0].p95_ms).toBeNull();
    expect(records[1].cost_usd).toBeNull();
    expect(records[1].requests).toBe(500);

    // Data quality counts
    expect(dataQuality.rawCount).toBe(8);
    expect(dataQuality.validCount).toBe(3);
    expect(dataQuality.duplicatesRemoved).toBe(1);
    expect(dataQuality.conflictsQuarantined).toBe(1);
    expect(dataQuality.invalidRowsDropped).toBe(3);
    expect(dataQuality.missingFieldsCount).toBe(1);
    expect(dataQuality.outOfOrderCount).toBe(1);
  });
});
