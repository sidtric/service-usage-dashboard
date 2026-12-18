import test from 'node:test';
import assert from 'node:assert/strict';
import { buildDashboardSummary, cleanUsageRecords } from '../services/usageService.js';

const baseRecord = {
  date: '2026-10-01',
  service: 'Payments-API',
  region: 'ap-south-1',
  requests: 100,
  errors: 2,
  p95_ms: 50,
  cost_usd: 1.25,
};

test('removes exact duplicates while retaining distinct records after name normalization', () => {
  const second = { ...baseRecord, service: 'payments-api', date: '2026-10-02' };
  const result = cleanUsageRecords([baseRecord, { ...baseRecord }, second]);

  assert.equal(result.duplicatesRemoved, 1);
  assert.equal(result.records.length, 2);
  assert.equal(result.records[0].service, 'payments-api');
  assert.equal(result.records[0].source_service, 'Payments-API');
});

test('keeps null p95_ms missing and excludes it from the latency average', () => {
  const result = cleanUsageRecords([{ ...baseRecord, p95_ms: null }]);
  const summary = buildDashboardSummary(result.records);

  assert.equal(result.records[0].p95_ms, null);
  assert.equal(summary.average_p95_ms, null);
  assert.equal(summary.missing_p95_records, 1);
});

test('preserves and flags negative costs, including them in the signed cost total', () => {
  const result = cleanUsageRecords([{ ...baseRecord, cost_usd: -5 }]);
  const summary = buildDashboardSummary(result.records);

  assert.equal(result.records[0].cost_usd, -5);
  assert.equal(result.records[0].quality_flags.negative_cost, true);
  assert.equal(summary.total_cost_usd, -5);
  assert.equal(summary.negative_cost_records, 1);
  assert.equal(summary.negative_cost_total_usd, -5);
});
