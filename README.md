# Service Usage Dashboard

A compact operations dashboard for service demand, reliability, spend, and data quality. The React + Vite client reads the real JSON backed by the Express API; it does not bundle dashboard data or produce placeholder metrics.

## Setup

Requirements: Node.js 20.19+ or 22.12+ and npm.

```sh
npm install
npm start
```

Open [http://localhost:5173](http://localhost:5173). The `start` script launches the API on port `3000` and the Vite client on port `5173`; Vite proxies `/api` requests to Express. Stop both processes with Ctrl+C. If an API is already listening on port 3000, stop it before running `npm start` so the new combined process can own that port.

Useful checks:

```sh
npm test
npm run build
```

## API endpoints

- `GET /api/health` — API liveness check.
- `GET /api/usage` — cleaned usage records and exact duplicate count.
- `GET /api/usage?service=payments-api` — records for one normalized service.
- `GET /api/usage/summary` — backend totals and service summaries.

## Dashboard behavior

- The service selector filters the KPI cards, daily requests trend, service table, and data-quality findings from the API response.
- Overall error rate is total errors divided by total requests. Service rates use the same formula.
- Costs remain signed: negative costs are included in net totals and called out as findings. Currency is displayed in USD to two decimals.
- The performance table shows average p95 latency from numeric values only. Missing values remain `null` and display as `N/A`; they are never converted to zero.
- The trend chart sums requests per observed date. It does not synthesize missing daily data points.
- The quality panel flags negative-cost rows and missing latency values, detects absent service/date combinations within the observed date range, and surfaces multiple distinct records for one service/day. The two `payments-api` records on 2026-10-19 are both shown, including their original service-name spelling where available.
- The backend remains responsible for its existing name normalization, exact duplicate removal, negative-cost flag, and summary behavior. The UI does not mutate records, collapse unusual non-identical rows, or fill missing records.

## Project structure

```text
client/              React/Vite app, dashboard components, and client data helpers
server/              Express API, routes, cleaning/summary service, and JSON dataset
client/tests/        Frontend data and insight tests
server/tests/        Backend route and data-handling tests
```
