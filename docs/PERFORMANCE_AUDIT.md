# Performance Audit

**Date:** 2026-12-23  
**Environment:** local Windows machine, backend on `http://localhost:8080` (local Postgres), web served from `dist-web-b16c` on `http://localhost:4173`. No production data used.

## 1. Autocannon (backend API load test)

**Tool:** `autocannon` (npx)  
**Safe setup:** disposable test account created (`loadtest.*@example.test`) for authenticated endpoint test; no production data used. Public health endpoint test created no user data.

### Commands

```powershell
# Public health endpoint (safe, no data creation)
npx -y autocannon -c 100 -d 10 -j http://localhost:8080/api/v1/health

# Authenticated read endpoint (disposable test user token)
npx -y autocannon -c 100 -d 10 -j -H "Authorization=Bearer <redacted>" http://localhost:8080/api/v1/dashboard/summary
```

### Results

| Endpoint | Conns | Duration | 2xx | Non-2xx | Errors | Timeouts | Avg latency | p99 latency | Max latency | Avg req/s | Avg throughput |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `GET /api/v1/health` (public) | 100 | 10s | 10,777 | 0 | 74* | 0 | 96.17 ms | 1315 ms | 2504 ms | 1077.7 | ~0.81 MB/s |
| `GET /api/v1/dashboard/summary` (auth) | 100 | 10s | 3,049 | 0 | 0 | 0 | 324.7 ms | 2658 ms | 5066 ms | 304.9 | ~0.27 MB/s |

\*Autocannon reported 74 connection-level errors on the health test (no HTTP 4xx/5xx/timeouts). Likely local socket pressure on Windows with 100 connections; authenticated test had 0 errors.

### Observations / bottlenecks

- No HTTP 5xx/4xx observed during these controlled tests.
- Authenticated dashboard summary is materially heavier (DB aggregation/multiple queries) than health endpoint.
- p99 latency spikes (1.3s-2.7s) under 100 concurrent users indicate local DB/app contention; production sizing/tuning would need real environment profiling.
- Rate-limited auth endpoints were **not** load-tested to avoid lockout/rate-limit pollution.

## 2. Lighthouse (Expo web)

**Tool:** Lighthouse (npx) with headless Chrome  
**URL:** `http://localhost:4173/welcome` (local static serve of `dist-web-b16c`)  
**Mode:** Lighthouse default mobile emulation (simulated mobile device + throttling).

### Command

```powershell
npx -y lighthouse http://localhost:4173/welcome --output=json --output=html --output-path=D:\Temp\opencode\lighthouse-welcome --chrome-flags="--headless=new --no-sandbox" --quiet
```

### Scores (actual)

| Category | Score |
|---|---:|
| Performance | 37 |
| Accessibility | 100 |
| Best Practices | 100 |
| SEO | 82 |

### Key metrics

| Metric | Value |
|---|---:|
| First Contentful Paint | 0.65 s |
| Largest Contentful Paint | 8.15 s |
| Total Blocking Time | 5.53 s |
| Cumulative Layout Shift | 0.01 |
| Speed Index | 8.61 s |
| Time to Interactive | 11.87 s |

### Main issues detected

- High JS execution/main-thread work and unused JavaScript (Expo/RN web bundle weight).
- Poor LCP/TBT/TTI under mobile throttling.
- Missing meta description / invalid robots.txt / missing source maps / cache/font-delivery opportunities (web export defaults).

### Fixes applied

- No code changes applied for Lighthouse in this pass (to avoid destabilizing the app/build). Recommended safe follow-ups: web meta description/robots, bundle splitting/lazy loading, font-display/cache headers at CDN, and production web build profiling.

## Limitations

- Load tests were local only (not production), short duration (10s), and limited to safe endpoints.
- Lighthouse was run against local static export, not a deployed production CDN/HTTPS environment.
- No slow-network test beyond Lighthouse default mobile throttling was separately automated.
