import { formatNumber } from '../services/dashboardData.js';

const width = 920;
const height = 270;
const pad = { top: 16, right: 16, bottom: 38, left: 58 };

function shortDate(value) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
    .format(new Date(`${value}T00:00:00Z`));
}

export default function TrendChart({ points }) {
  if (!points.length) {
    return <div className="chart-empty">No request activity is available for this selection.</div>;
  }

  const plotWidth = width - pad.left - pad.right;
  const plotHeight = height - pad.top - pad.bottom;
  const peak = Math.max(...points.map((point) => point.requests), 1);
  const scale = 10 ** Math.floor(Math.log10(peak / 4));
  const ceiling = Math.ceil((peak / 4) / scale) * scale * 4 || peak;
  const pointAt = (point, index) => ({
    x: pad.left + (points.length === 1 ? plotWidth / 2 : index * plotWidth / (points.length - 1)),
    y: pad.top + plotHeight - point.requests / ceiling * plotHeight,
  });
  const coordinates = points.map(pointAt);
  const line = coordinates.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  const area = `${line} L ${coordinates.at(-1).x} ${pad.top + plotHeight} L ${coordinates[0].x} ${pad.top + plotHeight} Z`;
  const labelIndices = [...new Set([0, Math.floor((points.length - 1) / 2), points.length - 1])];
  const yTicks = [0, 1, 2, 3, 4];

  return (
    <div className="chart-wrap">
      <svg className="trend-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Daily request volume trend">
        <defs>
          <linearGradient id="trend-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#4b75e8" stopOpacity=".2" />
            <stop offset="100%" stopColor="#4b75e8" stopOpacity="0" />
          </linearGradient>
        </defs>
        {yTicks.map((tick) => {
          const y = pad.top + plotHeight - tick / 4 * plotHeight;
          return (
            <g key={tick}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} className="chart-grid" />
              <text x={pad.left - 10} y={y + 4} textAnchor="end" className="chart-axis-label">{formatNumber(ceiling * tick / 4)}</text>
            </g>
          );
        })}
        <path d={area} fill="url(#trend-fill)" />
        <path d={line} fill="none" className="chart-line" />
        {coordinates.map((point, index) => (
          <circle key={points[index].date} cx={point.x} cy={point.y} r={points.length < 8 ? 3.5 : 2} className="chart-dot">
            <title>{`${shortDate(points[index].date)} · ${formatNumber(points[index].requests)} requests`}</title>
          </circle>
        ))}
        {labelIndices.map((index) => {
          const x = coordinates[index].x;
          const anchor = index === 0 ? 'start' : index === points.length - 1 ? 'end' : 'middle';
          return <text key={index} x={x} y={height - 9} textAnchor={anchor} className="chart-axis-label">{shortDate(points[index].date)}</text>;
        })}
      </svg>
    </div>
  );
}
