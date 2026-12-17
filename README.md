# Service Usage Operations Dashboard

A full-stack operational analytics dashboard designed for an operations lead who has 10 minutes each morning to review 30 days of service telemetry across 8 platform services. It reads directly from the root `service-usage.json` dataset, cleans real-world data anomalies transparently without fabricating values, and turns raw metrics into actionable operational signals.

## Live Deployment

- **Frontend (Vercel)**: https://frontend-neon-iota-43.vercel.app
- **Backend API (Render)**: https://service-usage-dashboard-api-lwi9.onrender.com
- **API Health Check**: https://service-usage-dashboard-api-lwi9.onrender.com/api/health

*(Note: The Render free tier sleeps after inactivity; the initial API request may take ~30 seconds to wake up.)*

---

## Features

- **Executive KPI Summary**: Total request volume & daily average, highest-usage service (evaluated independently of health), and fleet reliability / attention count.
- **Interactive Daily Trend Chart (Recharts)**: Switch between **Requests**, **Error Rate (%)**, **Avg P95 Latency (ms)**, and **Cost (USD)**, plus a **Compare Services** multi-line view for the top 5 services.
- **Automatic Operational Insights**: Rule-based detection of degrading services, single-day error spikes, increasing/declining demand, and top resource consumers — with expandable calculation rules.
- **Sortable Service Performance Table**: Displays total/average usage, error rates, P95 latency, cost & cost per 1k requests, period usage trends, and data-backed attention status (`Critical`, `Watch`, `Healthy`). Clicking any service drills into its individual trends.
- **Consistent Filtering**: Filter simultaneously by service dropdown, service name search, and calendar date range (`startDate` / `endDate`). All KPIs, charts, insights, and table rows stay synchronized.
- **Transparent Data Quality Report**: Collapsible panel detailing every anomaly discovered in `service-usage.json` and how it was handled without mutating the source file.
- **Resilient UI States**: Loading skeleton, empty filter state, error state with retry, and responsive desktop/mobile layouts.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, JavaScript (ES Modules), CSS3, Recharts, Lucide React |
| **Backend** | Node.js, Express 4, CORS, REST API |
| **Testing** | Vitest, Supertest |
| **Tooling** | npm workspaces, `concurrently` |
| **Data Source** | Local JSON file (`./service-usage.json`, read-only) |

---

## Project Architecture

```text
service-usage-dashboard/
├── service-usage.json              # Original source dataset (preserved untouched)
├── package.json                    # Root npm workspaces + one-command scripts
├── .gitignore
├── README.md
├── backend/
│   ├── data/
│   │   └── datasetLoader.js        # Reads & caches ../service-usage.json by mtime
│   ├── utils/
│   │   └── dataValidation.js       # Validation, deduplication, quarantine & sorting
│   ├── services/
│   │   └── usageService.js         # KPI, trend, health threshold & insight logic
│   ├── controllers/
│   │   └── usageController.js      # Query validation & HTTP response handling
│   ├── routes/
│   │   └── apiRoutes.js            # /api/health, /api/services, /api/usage
│   ├── tests/
│   │   ├── dataValidation.test.js  # Unit tests for validation & edge cases
│   │   └── api.test.js             # Integration tests with Supertest
│   ├── app.js                      # Express app factory (testable without port bind)
│   └── server.js                   # HTTP server entrypoint (default port 4000)
└── frontend/
    ├── index.html
    ├── vite.config.js              # Proxies /api -> http://localhost:4000
    └── src/
        ├── components/
        │   ├── Header.jsx
        │   ├── FilterBar.jsx
        │   ├── KpiCards.jsx
        │   ├── UsageTrendChart.jsx
        │   ├── ServiceTable.jsx
        │   ├── InsightsPanel.jsx
        │   ├── DataQualityPanel.jsx
        │   └── StateViews.jsx
        ├── hooks/
        │   └── useUsageDashboard.js
        ├── pages/
        │   └── DashboardPage.jsx
        ├── services/
        │   └── api.js
        ├── utils/
        │   └── formatters.js
        ├── App.jsx
        ├── main.jsx
        └── index.css
```

---

## Installation & Execution

### Prerequisites

- **Node.js** v20+ (verified on Node v22.17.0 / npm 10.9.2)

### Install Dependencies

From the project root:

```bash
npm install
```

Root `package.json` uses npm workspaces, so this single command installs root, `backend/`, and `frontend/` dependencies.

### Run the Full Application (One Command)

```bash
npm run dev
```

This uses `concurrently` to start:

- **Backend API**: `http://localhost:4000`
- **Frontend App**: `http://localhost:5173` (with `/api` proxied to port `4000`)

### Build Frontend for Production

```bash
npm run build
```

---

## Deployment (Render Backend + Vercel Frontend)

### 1. Deploy Backend on Render
- **Service Type**: Web Service (connect `darshakj07/service-usage-dashboard`, branch `main`)
- **Root Directory**: *(leave blank / repository root so `service-usage.json` and root workspaces are accessible)*
- **Build Command**: `npm install --workspace=backend`
- **Start Command**: `npm start`
- **Health Check Path**: `/api/health`
- **Environment Variables**:
  - `NODE_ENV=production`
  - `CORS_ORIGIN=*` *(after Vercel is live, update to your exact Vercel URL, e.g. `https://service-usage-dashboard.vercel.app`)*
  - *(Do not set `PORT` manually; Render injects it automatically.)*

### 2. Deploy Frontend on Vercel
- **Import Repository**: `darshakj07/service-usage-dashboard` (branch `main`)
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Environment Variables**:
  - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com` *(no trailing slash)*

---

## API Documentation

### `GET /api/health`

Returns API health status and loaded dataset statistics.

```json
{
  "status": "ok",
  "service": "service-usage-dashboard-api",
  "timestamp": "2026-10-31T08:00:00.000Z",
  "dataset": {
    "sourceFile": "service-usage.json",
    "rawRecords": 241,
    "validRecords": 239,
    "lastModified": "..."
  }
}
```

### `GET /api/services`

Returns the sorted list of normalized services, their regions, reported day counts, and the dataset's min/max date boundaries.

### `GET /api/usage`

Returns computed KPIs, daily time series, per-service performance summary, automatic insights, health thresholds, and data-quality diagnostics.

**Optional Query Parameters:**

| Parameter | Type | Description |
| --- | --- | --- |
| `service` | string | Filter to a single service (case-insensitive, e.g., `?service=search`). Returns `404` if unknown. |
| `startDate` | `YYYY-MM-DD` | Inclusive start date. Returns `400` if invalid or after `endDate`. |
| `endDate` | `YYYY-MM-DD` | Inclusive end date. Returns `400` if invalid or before `startDate`. |
| `search` | string | Case-insensitive substring filter on service name. |

**Example:**

```text
GET /api/usage?service=search&startDate=2026-10-20&endDate=2026-10-30
```

---

## Dataset Structure & Data-Quality Issues Discovered

### Source Dataset (`./service-usage.json`)

- **Raw records**: `241` JSON objects covering `2026-10-01` through `2026-10-30` (30 days) across 8 services (`auth-api`, `ledger`, `media-resize`, `notifications`, `payments-api`, `reports`, `search`, `web-gateway`).
- **Fields per record**: `date`, `service`, `region`, `requests`, `errors`, `p95_ms`, `cost_usd`.

### Discovered Issues & Handling Rules

The original `service-usage.json` is never modified. All cleaning runs in `backend/utils/dataValidation.js` and is exposed in `dataQuality` on every API response:

1. **Exact duplicate row (`2026-10-12`, `payments-api`)**: Appears twice with identical values. **Handled** by deduplicating exact matches (1 row removed).
2. **Case-mismatched & conflicting duplicate (`2026-10-19`, `"Payments-API"`)**: On `2026-10-19`, `payments-api` already has a standard entry (`95,398` requests, `183 ms` P95, `$96.98`), while a second row labeled `"Payments-API"` reports `588,035` requests, `46 ms` P95, and `$147.03` — and `web-gateway` has no entry for that date. **Handled** by normalizing casing and quarantining the colliding `(date, service)` row rather than inflating `payments-api` or guessing/fabricating a reassignment to `web-gateway`. `web-gateway` averages divide strictly by its 29 valid reported days.
3. **Missing `p95_ms` (`null`) values (2 rows)**: `2026-10-05` (`media-resize`) and `2026-10-15` (`auth-api`). **Handled** by keeping the row's valid request/error/cost data while excluding `null` from latency averages (never coerced to `0`).
4. **Negative `cost_usd` (`2026-10-09`, `search`: `-130.28`)**: Invalid negative cost value. **Handled** by setting cost to `null` for that record (excluded from cost sums/averages without fabricating a positive value) while preserving its valid requests/errors/latency.
5. **Out-of-order row (`2026-10-25`, `ledger`)**: Appears in the JSON array after `2026-10-26` entries. **Handled** by sorting normalized records chronologically by `date`, then `service`.

### Attention & Trend Calculation Rules

- **Usage Trend**: Compares average daily requests in the last 7 days vs. first 7 days (both contain 5 weekdays + 2 weekend days in this 30-day window; shorter custom windows compare second half vs. first half). Marked `increasing` (`> +3%`), `declining` (`< -3%`), or `stable`.
- **Attention Status** (high traffic alone never triggers poor health):
  - **Critical**: Recent error rate `>= 1.5%` OR recent P95 latency `>= 2.0x` baseline (with recent P95 `>= 500 ms`). *(Flags `search`, whose error rate climbed from 0.63% to 2.70% and P95 latency surged from 239 ms to 1,059 ms.)*
  - **Watch (`warning`)**: Error rate `>= 0.75%` OR average P95 latency `>= 500 ms` OR rapid usage surge `>= +15%`. *(Flags `reports` and `media-resize`.)*
  - **Healthy**: Within normal thresholds. *(e.g. `web-gateway` has the highest usage and spend at 15.86M requests / $3,838.46, yet stays Healthy with 0.10% error rate and 45 ms P95.)*

---

## Testing

Run the automated test suite from the project root:

```bash
npm test
```

Tests cover:
- `GET /api/health`, `GET /api/services`, and `GET /api/usage`
- Service filtering (case-insensitive & unknown service `404`), date range filtering & validation (`400`), and search queries
- Exact KPI, cost, latency, and attention status calculations against `service-usage.json`
- Unit tests for malformed rows, invalid dates, duplicates, conflicting collisions, negative values, and chronological sorting

---

## Known Limitations

- Reads from a single local JSON file in memory (cached by file `mtime`) rather than a time-series database; suitable for small-to-medium operational snapshots.
- No authentication/RBAC layer, as this is a single-team internal operations dashboard.
- The quarantined `2026-10-19` `"Payments-API"` record is intentionally excluded from automated aggregates pending upstream telemetry confirmation.

## Future Improvements

- Add CSV/JSON export for the filtered service performance table and incident report snapshots.
- Add configurable SLA/SLO threshold overrides per service (e.g. batch services like `reports` naturally tolerate higher P95 latency than synchronous APIs like `auth-api`).
- Add frontend component tests (React Testing Library) and CI workflow (GitHub Actions) to run tests and builds on every push.
