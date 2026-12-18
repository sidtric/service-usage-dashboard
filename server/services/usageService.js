import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const dataPath = new URL('../data/service-usage.json', import.meta.url);

function stableValue(value) {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value).sort().map((key) => [key, stableValue(value[key])]),
    );
  }
  return value;
}

function exactRecordKey(record) {
  return JSON.stringify(stableValue(record));
}

/** Normalize names, remove exact duplicate source rows, and annotate data issues. */
export function cleanUsageRecords(records) {
  if (!Array.isArray(records)) throw new TypeError('Usage data must be a JSON array');

  const seen = new Set();
  const cleaned = [];
  let duplicatesRemoved = 0;

  for (const sourceRecord of records) {
    const duplicateKey = exactRecordKey(sourceRecord);
    if (seen.has(duplicateKey)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(duplicateKey);

    const originalService = sourceRecord.service;
    const normalizedService = typeof originalService === 'string'
      ? originalService.trim().toLowerCase()
      : originalService;
    const cost = sourceRecord.cost_usd;

    cleaned.push({
      ...sourceRecord,
      service: normalizedService,
      ...(normalizedService !== originalService ? { source_service: originalService } : {}),
      quality_flags: {
        negative_cost: typeof cost === 'number' && cost < 0,
      },
    });
  }

  return { records: cleaned, duplicatesRemoved };
}

export async function loadUsageData(path = fileURLToPath(dataPath)) {
  const content = await readFile(path, 'utf8');
  const sourceRecords = JSON.parse(content);
  return cleanUsageRecords(sourceRecords);
}

function sum(records, field) {
  return records.reduce((total, record) => total + (Number(record[field]) || 0), 0);
}

function sumCurrency(records) {
  return Math.round((sum(records, 'cost_usd') + Number.EPSILON) * 100) / 100;
}

function errorRate(records) {
  const requests = sum(records, 'requests');
  return requests === 0 ? 0 : (sum(records, 'errors') / requests) * 100;
}

function averageLatency(records) {
  const available = records.filter((record) => typeof record.p95_ms === 'number' && Number.isFinite(record.p95_ms));
  if (available.length === 0) return null;
  return available.reduce((total, record) => total + record.p95_ms, 0) / available.length;
}

export function buildDashboardSummary(records, duplicatesRemoved = 0) {
  const services = [...new Set(records.map((record) => record.service))].sort();
  const serviceSummaries = services.map((service) => {
    const serviceRecords = records.filter((record) => record.service === service);
    const negativeCostRecords = serviceRecords.filter((record) => record.quality_flags?.negative_cost);
    return {
      service,
      record_count: serviceRecords.length,
      total_requests: sum(serviceRecords, 'requests'),
      total_errors: sum(serviceRecords, 'errors'),
      error_rate: errorRate(serviceRecords),
      total_cost_usd: sumCurrency(serviceRecords),
      average_p95_ms: averageLatency(serviceRecords),
      missing_p95_records: serviceRecords.filter((record) => record.p95_ms == null).length,
      negative_cost_records: negativeCostRecords.length,
    };
  });
  const negativeCosts = records.filter((record) => record.quality_flags?.negative_cost);

  return {
    record_count: records.length,
    service_count: services.length,
    total_cost_usd: sumCurrency(records),
    total_requests: sum(records, 'requests'),
    total_errors: sum(records, 'errors'),
    error_rate: errorRate(records),
    average_p95_ms: averageLatency(records),
    missing_p95_records: records.filter((record) => record.p95_ms == null).length,
    negative_cost_records: negativeCosts.length,
    negative_cost_total_usd: sumCurrency(negativeCosts),
    duplicates_removed: duplicatesRemoved,
    services: serviceSummaries,
  };
}
