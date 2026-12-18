import Icon from './Icon.jsx';
import { displaySourceName, formatCurrency, formatLatency, formatNumber, serviceLabel } from '../services/dashboardData.js';

function dateLabel(value) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}T00:00:00Z`));
}

function Finding({ title, tone = 'amber', children }) {
  return (
    <article className={`finding finding-${tone}`}>
      <div className="finding-icon"><Icon name={tone === 'green' ? 'check' : 'warning'} size={16} /></div>
      <div className="finding-content">
        <h3>{title}</h3>
        <div className="finding-detail">{children}</div>
      </div>
    </article>
  );
}

export default function QualityPanel({ issues, isFiltered }) {
  const { negativeCosts, missingLatency, missingDates, multipleRecords } = issues;
  const issueCount = negativeCosts.length + missingLatency.length + missingDates.length + multipleRecords.length;

  return (
    <section className="panel quality-panel">
      <div className="panel-heading quality-heading">
        <div>
          <div className="eyebrow">Data integrity</div>
          <h2>Quality &amp; insights</h2>
        </div>
        <span className={`issue-count ${issueCount ? 'has-issues' : ''}`}>{issueCount} {issueCount === 1 ? 'finding' : 'findings'}</span>
      </div>

      {issueCount === 0 ? (
        <div className="quality-clear"><span className="clear-icon"><Icon name="check" /></span><span>No flagged data-quality issues for this selection.</span></div>
      ) : (
        <div className="finding-grid">
          {negativeCosts.length > 0 && (
            <Finding title="Negative cost entry" tone="red">
              {negativeCosts.map((record) => <p key={`${record.date}-${record.service}-${record.region}`}>{dateLabel(record.date)} · {serviceLabel(record.service)} · {record.region} · <strong>{formatCurrency(record.cost_usd)}</strong></p>)}
            </Finding>
          )}

          {missingLatency.length > 0 && (
            <Finding title="Latency not reported" tone="amber">
              {missingLatency.map((record) => <p key={`${record.date}-${record.service}-${record.region}`}>{dateLabel(record.date)} · {serviceLabel(record.service)} · {record.region} · p95 {formatLatency(record.p95_ms)}</p>)}
            </Finding>
          )}

          {missingDates.length > 0 && (
            <Finding title="Missing service-day record" tone="amber">
              {missingDates.map(({ service, date }) => <p key={`${date}-${service}`}>{serviceLabel(service)} · {dateLabel(date)} has no record in the observed date range.</p>)}
              <p className="finding-note">No zero-usage record has been added.</p>
            </Finding>
          )}

          {multipleRecords.length > 0 && (
            <Finding title="Multiple distinct records on one day" tone="blue">
              {multipleRecords.map(({ key, records }) => (
                <div className="record-collision" key={key}>
                  <p><strong>{serviceLabel(records[0].service)} · {dateLabel(records[0].date)}</strong> · {records.length} distinct entries</p>
                  {records.map((record, index) => (
                    <p className="collision-row" key={`${record.date}-${record.service}-${record.requests}-${index}`}>
                      <span>{displaySourceName(record)}{record.source_service ? ' (normalized)' : ''}</span>
                      <span>{formatNumber(record.requests)} req · {formatNumber(record.errors)} errors · {formatLatency(record.p95_ms)} · {formatCurrency(record.cost_usd)}</span>
                    </p>
                  ))}
                </div>
              ))}
            </Finding>
          )}
        </div>
      )}
      <div className="quality-footnote">{isFiltered ? 'Findings reflect the selected service.' : 'Findings reflect the full dataset. Entries and date gaps are shown as supplied; no unusual records are hidden or filled in.'}</div>
    </section>
  );
}
