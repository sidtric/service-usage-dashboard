export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);
}

export function formatNumber(value) {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Number(value) || 0);
}

export function formatPercent(value) {
  return `${(Number(value) || 0).toFixed(2)}%`;
}

export function formatLatency(value) {
  return typeof value === 'number' && Number.isFinite(value)
    ? `${Math.round(value)} ms`
    : 'N/A';
}

export function serviceLabel(value = '') {
  return value
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

export function getDateRange(records) {
  const dates = records.map((record) => record.date).filter(Boolean).sort();
  return dates.length ? { start: dates[0], end: dates.at(-1) } : null;
}

export function summarizeRecords(records) {
  const totalRequests = records.reduce((sum, record) => sum + (Number(record.requests) || 0), 0);
  const totalErrors = records.reduce((sum, record) => sum + (Number(record.errors) || 0), 0);
  const totalCost = records.reduce((sum, record) => sum + (Number(record.cost_usd) || 0), 0);
  const services = [...new Set(records.map((record) => record.service))].sort();

  const serviceSummaries = services.map((service) => {
    const items = records.filter((record) => record.service === service);
    const requests = items.reduce((sum, record) => sum + (Number(record.requests) || 0), 0);
    const errors = items.reduce((sum, record) => sum + (Number(record.errors) || 0), 0);
    const latencyRecords = items.filter((record) => typeof record.p95_ms === 'number' && Number.isFinite(record.p95_ms));
    const latency = latencyRecords.length
      ? latencyRecords.reduce((sum, record) => sum + record.p95_ms, 0) / latencyRecords.length
      : null;

    return {
      service,
      requests,
      errors,
      errorRate: requests ? errors / requests * 100 : 0,
      averageP95: latency,
      cost: Math.round((items.reduce((sum, record) => sum + (Number(record.cost_usd) || 0), 0) + Number.EPSILON) * 100) / 100,
    };
  }).sort((a, b) => b.cost - a.cost);

  const dailyMap = new Map();
  for (const record of records) {
    const point = dailyMap.get(record.date) || { date: record.date, requests: 0, errors: 0, cost: 0 };
    point.requests += Number(record.requests) || 0;
    point.errors += Number(record.errors) || 0;
    point.cost += Number(record.cost_usd) || 0;
    dailyMap.set(record.date, point);
  }

  return {
    totalRequests,
    totalErrors,
    totalCost: Math.round((totalCost + Number.EPSILON) * 100) / 100,
    errorRate: totalRequests ? totalErrors / totalRequests * 100 : 0,
    serviceSummaries,
    dailyTrend: [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
  };
}

function datesBetween(start, end) {
  const days = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  const last = new Date(`${end}T00:00:00Z`);
  while (cursor <= last) {
    days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

export function findDataQualityIssues(records) {
  const range = getDateRange(records);
  const negativeCosts = records.filter((record) => record.quality_flags?.negative_cost || Number(record.cost_usd) < 0);
  const missingLatency = records.filter((record) => record.p95_ms == null);
  const dateRange = range ? datesBetween(range.start, range.end) : [];
  const services = [...new Set(records.map((record) => record.service))];
  const observedDates = new Map(services.map((service) => [service, new Set(
    records.filter((record) => record.service === service).map((record) => record.date),
  )]));
  const missingDates = [];

  for (const service of services) {
    for (const date of dateRange) {
      if (!observedDates.get(service).has(date)) missingDates.push({ service, date });
    }
  }

  const byServiceDate = new Map();
  for (const record of records) {
    const key = `${record.service}|${record.date}`;
    const group = byServiceDate.get(key) || [];
    group.push(record);
    byServiceDate.set(key, group);
  }
  const multipleRecords = [...byServiceDate.entries()]
    .filter(([, group]) => group.length > 1)
    .map(([key, group]) => ({ key, records: group }));

  return { negativeCosts, missingLatency, missingDates, multipleRecords };
}

export function displaySourceName(record) {
  return record.source_service || record.service;
}
