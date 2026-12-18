import test from 'node:test';
import assert from 'node:assert/strict';
import { loadUsageData } from '../../server/services/usageService.js';
import { findDataQualityIssues, formatLatency, summarizeRecords } from '../src/services/dashboardData.js';

const exampleRecords = [
  { date: '2026-10-01', service: 'alpha', requests: 100, errors: 4, p95_ms: 80, cost_usd: 2 },
  { date: '2026-10-02', service: 'alpha', requests: 100, errors: 6, p95_ms: null, cost_usd: -1.25, quality_flags: { negative_cost: true } },
  { date: '2026-10-02', service: 'alpha', source_service: 'Alpha', requests: 50, errors: 2, p95_ms: 100, cost_usd: 1 },
];

test('summaries calculate request weighted error rate, signed costs, and daily trend', () => {
  const summary = summarizeRecords(exampleRecords);
  assert.equal(summary.totalRequests, 250);
  assert.equal(summary.totalErrors, 12);
  assert.equal(summary.errorRate, 4.8);
  assert.equal(summary.totalCost, 1.75);
  assert.equal(summary.serviceSummaries[0].averageP95, 90);
  assert.equal(summary.dailyTrend.length, 2);
});

test('null latency renders as N/A and anomaly detection preserves both same-day records', () => {
  const issues = findDataQualityIssues(exampleRecords);
  assert.equal(formatLatency(null), 'N/A');
  assert.equal(issues.missingLatency.length, 1);
  assert.equal(issues.negativeCosts.length, 1);
  assert.equal(issues.missingDates.length, 0);
  assert.equal(issues.multipleRecords.length, 1);
  assert.equal(issues.multipleRecords[0].records.length, 2);
});

test('real dataset exposes the known cost, latency, date-gap, and distinct-record findings', async () => {
  const { records } = await loadUsageData();
  const issues = findDataQualityIssues(records);

  assert.ok(issues.negativeCosts.some((record) => record.date === '2026-10-09' && record.cost_usd === -130.28));
  assert.deepEqual(issues.missingLatency.map(({ date, service }) => `${date}:${service}`).sort(), [
    '2026-10-05:media-resize',
    '2026-10-15:auth-api',
  ]);
  assert.ok(issues.missingDates.some(({ date, service }) => date === '2026-10-19' && service === 'web-gateway'));
  const paymentsDay = issues.multipleRecords.find(({ records: rows }) => rows[0].service === 'payments-api' && rows[0].date === '2026-10-19');
  assert.ok(paymentsDay);
  assert.equal(paymentsDay.records.length, 2);
  assert.deepEqual(paymentsDay.records.map((record) => record.requests).sort((a, b) => a - b), [95398, 588035]);
});
