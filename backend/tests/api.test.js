import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';

describe('Service Usage Operations API', () => {
  describe('GET /api/health', () => {
    it('returns 200 OK with dataset metadata', async () => {
      const res = await request(app).get('/api/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.dataset.sourceFile).toBe('service-usage.json');
      expect(res.body.dataset.rawRecords).toBe(241);
      expect(res.body.dataset.validRecords).toBe(239);
    });
  });

  describe('GET /api/services', () => {
    it('returns the 8 normalized services and full 30-day date range', async () => {
      const res = await request(app).get('/api/services');

      expect(res.status).toBe(200);
      expect(res.body.services).toHaveLength(8);
      expect(res.body.services.map((s) => s.name)).toEqual([
        'auth-api',
        'ledger',
        'media-resize',
        'notifications',
        'payments-api',
        'reports',
        'search',
        'web-gateway',
      ]);
      expect(res.body.dateRange).toEqual({
        min: '2026-10-01',
        max: '2026-10-30',
        totalDays: 30,
      });
    });
  });

  describe('GET /api/usage', () => {
    it('returns accurate fleet-wide KPIs, trends, service summary, insights, and data quality report', async () => {
      const res = await request(app).get('/api/usage');

      expect(res.status).toBe(200);
      expect(res.body.meta.matchedRecords).toBe(239);
      expect(res.body.meta.activeDays).toBe(30);
      expect(res.body.dailyTrend).toHaveLength(30);
      expect(res.body.servicesSummary).toHaveLength(8);

      // Verify web-gateway is highest usage yet healthy (high usage != poor health)
      expect(res.body.kpis.highestUsageService.service).toBe('web-gateway');
      expect(res.body.kpis.highestUsageService.status).toBe('healthy');

      // Verify search is flagged critical due to latency & error-rate degradation
      const searchRow = res.body.servicesSummary.find(
        (s) => s.service === 'search'
      );
      expect(searchRow).toBeDefined();
      expect(searchRow.status).toBe('critical');
      expect(searchRow.missingCostDays).toBe(1); // negative cost on 2026-10-09 excluded
      expect(searchRow.totalCostUsd).toBe(3314.21);

      // Verify web-gateway reported 29 days (2026-10-19 missing after conflicting Payments-API quarantine)
      const webGatewayRow = res.body.servicesSummary.find(
        (s) => s.service === 'web-gateway'
      );
      expect(webGatewayRow.daysReported).toBe(29);
      expect(webGatewayRow.totalRequests).toBe(15859181);

      // Verify data quality metadata reports discovered anomalies
      expect(res.body.dataQuality.duplicatesRemoved).toBe(1);
      expect(res.body.dataQuality.conflictsQuarantined).toBe(1);
      expect(res.body.dataQuality.missingFieldsCount).toBe(2);
      expect(res.body.dataQuality.invalidValuesCount).toBe(1);
      expect(res.body.dataQuality.outOfOrderCount).toBe(1);
    });

    it('filters cleanly by ?service=SERVICE_NAME (case-insensitive)', async () => {
      const res = await request(app).get('/api/usage?service=Payments-API');

      expect(res.status).toBe(200);
      expect(res.body.filters.service).toBe('payments-api');
      expect(res.body.servicesSummary).toHaveLength(1);
      expect(res.body.servicesSummary[0].service).toBe('payments-api');
      // 30 valid days: exact duplicate on Oct 12 removed & conflicting Oct 19 row quarantined
      expect(res.body.servicesSummary[0].daysReported).toBe(30);
      expect(res.body.kpis.totalRequests).toBe(2450938);
    });

    it('filters consistently by startDate, endDate, and search query', async () => {
      const res = await request(app).get(
        '/api/usage?startDate=2026-10-24&endDate=2026-10-30&search=search'
      );

      expect(res.status).toBe(200);
      expect(res.body.meta.activeDays).toBe(7);
      expect(res.body.servicesSummary).toHaveLength(1);
      expect(res.body.servicesSummary[0].service).toBe('search');
      expect(res.body.dailyTrend[0].date).toBe('2026-10-24');
      expect(res.body.dailyTrend[6].date).toBe('2026-10-30');
    });

    it('returns empty matchedRecords when search matches no service', async () => {
      const res = await request(app).get('/api/usage?search=nonexistent-svc');

      expect(res.status).toBe(200);
      expect(res.body.meta.matchedRecords).toBe(0);
      expect(res.body.servicesSummary).toEqual([]);
      expect(res.body.dailyTrend).toEqual([]);
    });

    it('returns 404 when requesting an unknown service via ?service=', async () => {
      const res = await request(app).get('/api/usage?service=unknown-service');

      expect(res.status).toBe(404);
      expect(res.body.error).toContain('unknown-service');
      expect(res.body.details.availableServices).toHaveLength(8);
    });

    it('returns 400 on invalid date formats or inverted date ranges', async () => {
      const badStart = await request(app).get('/api/usage?startDate=2026-99-99');
      expect(badStart.status).toBe(400);

      const inverted = await request(app).get(
        '/api/usage?startDate=2026-10-20&endDate=2026-10-10'
      );
      expect(inverted.status).toBe(400);
    });
  });

  describe('Unknown routes', () => {
    it('returns 404 JSON for unknown API routes', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).toBe(404);
      expect(res.body.error).toBeDefined();
    });
  });
});
