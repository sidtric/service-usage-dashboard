import { useEffect, useMemo, useState } from 'react';
import Icon from './components/Icon.jsx';
import QualityPanel from './components/QualityPanel.jsx';
import TrendChart from './components/TrendChart.jsx';
import {
  findDataQualityIssues,
  formatCurrency,
  formatLatency,
  formatNumber,
  formatPercent,
  getDateRange,
  serviceLabel,
  summarizeRecords,
} from './services/dashboardData.js';

function dateRangeLabel(range) {
  if (!range) return 'No reporting period';
  const options = { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' };
  const format = (value) => new Intl.DateTimeFormat('en-US', options).format(new Date(`${value}T00:00:00Z`));
  return `${format(range.start)} – ${format(range.end)}`;
}

function LoadingDashboard() {
  return (
    <div className="dashboard-content loading-content" aria-label="Loading dashboard" aria-busy="true">
      <div className="loading-kpis">{[1, 2, 3].map((item) => <div className="skeleton kpi-skeleton" key={item} />)}</div>
      <div className="skeleton large-skeleton" />
      <div className="skeleton table-skeleton" />
    </div>
  );
}

function ErrorState({ message, onRetry }) {
  return (
    <div className="state-card error-state" role="alert">
      <div className="state-icon error-icon"><Icon name="activity" size={22} /></div>
      <h2>We couldn’t load service usage</h2>
      <p>{message}</p>
      <p className="state-hint">Check that the API is running, then try again.</p>
      <button className="button-primary" type="button" onClick={onRetry}><Icon name="refresh" size={16} /> Retry connection</button>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="state-card empty-state">
      <div className="state-icon"><Icon name="layers" size={22} /></div>
      <h2>No usage records found</h2>
      <p>There are no records for this service in the selected reporting period.</p>
    </div>
  );
}

function KpiCard({ label, value, note, icon, accent }) {
  return (
    <article className={`kpi-card kpi-${accent}`}>
      <div className="kpi-top"><span>{label}</span><span className="kpi-icon"><Icon name={icon} size={18} /></span></div>
      <div className="kpi-value">{value}</div>
      <div className="kpi-note">{note}</div>
    </article>
  );
}

function PerformanceTable({ services }) {
  return (
    <div className="table-scroll">
      <table>
        <thead>
          <tr>
            <th scope="col">Service</th>
            <th scope="col" className="numeric">Requests</th>
            <th scope="col" className="numeric">Errors</th>
            <th scope="col" className="numeric">Error rate</th>
            <th scope="col" className="numeric">Avg. p95</th>
            <th scope="col" className="numeric">Cost</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.service}>
              <td><span className="service-mark" />{serviceLabel(service.service)}</td>
              <td className="numeric tabular">{formatNumber(service.requests)}</td>
              <td className="numeric tabular">{formatNumber(service.errors)}</td>
              <td className="numeric tabular"><span className={`rate-value ${service.errorRate >= 1 ? 'rate-high' : ''}`}>{formatPercent(service.errorRate)}</span></td>
              <td className="numeric tabular">{formatLatency(service.averageP95)}</td>
              <td className="numeric tabular cost-cell">{formatCurrency(service.cost)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function App() {
  const [records, setRecords] = useState([]);
  const [duplicatesRemoved, setDuplicatesRemoved] = useState(0);
  const [selectedService, setSelectedService] = useState('all');
  const [status, setStatus] = useState('loading');
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setStatus('loading');
    setErrorMessage('');

    fetch('/api/usage', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(`The usage API returned HTTP ${response.status}.`);
        const payload = await response.json();
        if (!Array.isArray(payload.records)) throw new Error('The usage API response did not include a records list.');
        setRecords(payload.records);
        setDuplicatesRemoved(Number(payload.duplicates_removed) || 0);
        setStatus('ready');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setErrorMessage(error.message || 'A network error interrupted the request.');
        setStatus('error');
      });

    return () => controller.abort();
  }, [reloadKey]);

  const services = useMemo(() => [...new Set(records.map((record) => record.service))].sort(), [records]);
  const visibleRecords = useMemo(() => selectedService === 'all'
    ? records
    : records.filter((record) => record.service === selectedService), [records, selectedService]);
  const summary = useMemo(() => summarizeRecords(visibleRecords), [visibleRecords]);
  const issues = useMemo(() => findDataQualityIssues(visibleRecords), [visibleRecords]);
  const range = useMemo(() => getDateRange(visibleRecords), [visibleRecords]);
  const selectedLabel = selectedService === 'all' ? 'All services' : serviceLabel(selectedService);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="#top" aria-label="Opsboard home">
          <span className="brand-mark"><Icon name="activity" size={20} strokeWidth={2.2} /></span>
          <span className="brand-copy"><strong>opsboard</strong><small>PLATFORM INTELLIGENCE</small></span>
        </a>
        <div className="nav-caption">WORKSPACE</div>
        <nav className="main-nav" aria-label="Main navigation">
          <a className="nav-item active" href="#overview"><Icon name="grid" /><span>Overview</span><span className="nav-active-dot" /></a>
          <a className="nav-item" href="#trend"><Icon name="activity" /><span>Usage analytics</span></a>
          <a className="nav-item" href="#services"><Icon name="layers" /><span>Services</span></a>
        </nav>
        <div className="sidebar-bottom">
          <div className={`sidebar-status ${status === 'error' ? 'status-error' : ''}`}><span className="status-dot" /><span>{status === 'ready' ? 'API connected' : status === 'error' ? 'API unavailable' : 'Connecting to API'}</span></div>
          <div className="sidebar-version">SERVICE USAGE DASHBOARD <span>v1.0</span></div>
        </div>
      </aside>

      <main className="main-area" id="top">
        <header className="topbar">
          <div className="breadcrumbs"><span>Workspace</span><span className="crumb-separator">/</span><strong>Operations</strong></div>
          <div className="topbar-meta"><span className={`live-indicator ${status === 'error' ? 'live-error' : ''}`}><span />{status === 'ready' ? 'Live data' : status === 'error' ? 'API unavailable' : 'Connecting'}</span><span className="topbar-divider" /><span className="topbar-date">Reporting period · {dateRangeLabel(getDateRange(records))}</span></div>
        </header>

        <div className="page-wrap" id="overview">
          <section className="page-heading">
            <div>
              <div className="eyebrow page-eyebrow">OPERATIONS OVERVIEW</div>
              <h1>Service usage</h1>
              <p className="page-subtitle">A clear view of demand, reliability, and spend across your platform.</p>
            </div>
            <div className="filter-control">
              <label htmlFor="service-filter"><Icon name="filter" size={16} /> Service</label>
              <select id="service-filter" value={selectedService} onChange={(event) => setSelectedService(event.target.value)} disabled={status !== 'ready'}>
                <option value="all">All services</option>
                {services.map((service) => <option key={service} value={service}>{serviceLabel(service)}</option>)}
              </select>
            </div>
          </section>

          {status === 'loading' && <LoadingDashboard />}
          {status === 'error' && <ErrorState message={errorMessage} onRetry={() => setReloadKey((value) => value + 1)} />}
          {status === 'ready' && visibleRecords.length === 0 && <EmptyState />}
          {status === 'ready' && visibleRecords.length > 0 && (
            <div className="dashboard-content">
              <section className="kpi-grid" aria-label="Key performance indicators">
                <KpiCard label="Total requests" value={formatNumber(summary.totalRequests)} note={`${formatNumber(summary.totalErrors)} errors recorded · ${summary.serviceSummaries.length} services`} icon="pulse" accent="blue" />
                <KpiCard label="Overall error rate" value={formatPercent(summary.errorRate)} note="Errors as a share of all requests" icon="activity" accent="violet" />
                <KpiCard label="Total cost" value={formatCurrency(summary.totalCost)} note="Net usage cost · USD" icon="arrow" accent="teal" />
              </section>

              <section className="panel trend-panel" id="trend">
                <div className="panel-heading trend-heading">
                  <div><div className="eyebrow">REQUEST VOLUME</div><h2>Usage trend</h2></div>
                  <div className="trend-legend"><span className="legend-dot" /> Requests <span className="legend-range">{dateRangeLabel(range)}</span></div>
                </div>
                <div className="trend-summary"><strong>{selectedLabel}</strong><span>Daily request volume</span></div>
                <TrendChart points={summary.dailyTrend} />
              </section>

              <section className="panel performance-panel" id="services">
                <div className="panel-heading table-heading">
                  <div><div className="eyebrow">SERVICE HEALTH</div><h2>Performance by service</h2></div>
                  <span className="record-count">{summary.serviceSummaries.length} {summary.serviceSummaries.length === 1 ? 'service' : 'services'}</span>
                </div>
                <PerformanceTable services={summary.serviceSummaries} />
                <div className="table-footer"><span>Average p95 is calculated from reported daily values only.</span><span>{duplicatesRemoved > 0 ? `${formatNumber(duplicatesRemoved)} exact duplicate ${duplicatesRemoved === 1 ? 'record excluded' : 'records excluded'} by API` : 'No exact duplicates reported by API'}</span></div>
              </section>

              <QualityPanel issues={issues} isFiltered={selectedService !== 'all'} />

              <footer className="page-footer"><span>Source: service usage API</span><span>Latency values marked N/A were not reported.</span></footer>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
