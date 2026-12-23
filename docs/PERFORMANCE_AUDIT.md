# Performance Audit

**Date:** 2026-12-23
**Workspace:** `D:\p`
**Route tested:** `/welcome` (Expo web export, static serve)
**Lighthouse config (same as baseline):** `npx -y lighthouse http://127.0.0.1:<port>/welcome --output=json --output=html --output-path=<path> --chrome-flags="--headless=new --no-sandbox" --quiet` (mobile emulation/default throttling)
**Runs:** 3 valid runs per measured build; median reported by performance score.

## 1. Baseline (reported before this pass)

| Category/Metric | Value |
|---|---:|
| Performance | 37 |
| Accessibility | 100 |
| Best Practices | 100 |
| SEO | 82 |
| FCP | 0.65 s |
| LCP | 8.15 s |
| TBT | 5.53 s |
| CLS | 0.01 |
| Speed Index | 8.61 s |
| TTI | 11.87 s |

Baseline source: previous Lighthouse run on `dist-web-b16c` (`http://localhost:4173/welcome`).

## 2. Deep profiling (evidence)

### Bundle composition (source-map sections analysis)
Command:
- `npx expo export --platform web --source-maps --output-dir dist-web-prof`
- Section-map aggregation script (`D:\Temp\opencode\sme.py`) over `__common-*.js.map`

Top common-bundle source contributors (source-content size proxy):

| Source | Size (KB) |
|---|---:|
| `lucide-react-native` | 1672.2 |
| `react-native-reanimated` | 704.4 |
| `react-native-gesture-handler` | 466.7 |
| `(app-src)` | 444.2 |
| `@tanstack/query-core` | 177.6 |
| `react-native-svg` | 126.2 |
| `@tanstack/react-query` | 52.9 |
| `expo-router` | 43.7 |
| `zustand` | 24.9 |
| `react-native-web` | 24.1 |

### Key findings
- **Actual bottleneck #1 (fixed):** `lucide-react-native` barrel imports (`import { ... } from 'lucide-react-native'`) pulled the full icon package into common bundle (1672 KB source-content contribution; 15,118 files in package dist). 29 source files used barrel imports.
- **Actual bottleneck #2 (structural):** RN Web + Reanimated + Gesture Handler + navigation/runtime remain large and execute on main thread under mobile throttling.
- **Not a bottleneck:** Skia/CanvasKit was already web-split (`src/components/orb/AiOrb3D.web.tsx`, chart `*.web.tsx` fallbacks). No `Skia`/`CanvasKit` strings found in common web bundle.
- **Startup issues:** root layout blocked web render on font downloads; welcome envelope mount animation ran on web.

## 3. Optimizations implemented (evidence-backed only)

1. **Lucide deep icon imports (major, evidence-backed)**
   - Replaced 29 barrel imports with per-icon deep imports: `lucide-react-native/dist/esm/icons/<icon>.mjs`.
   - Added TS module declaration: `src/types/lucide-icon-modules.d.ts`.
   - Fixed kebab naming for digit icons (`trash-2`, `undo-2`, `check-circle-2`).
   - Why: lucide was the largest common-bundle contributor.

2. **Non-blocking web font readiness**
   - `app/_layout.tsx`: web no longer waits for font download before first render (hydration gate preserved). Native unchanged.

3. **Disable welcome envelope mount animation on web**
   - `src/components/auth/AuthEnvelope.tsx`: skip mount breathing/unfold animation on web; reduced-motion/native preserved.

4. **Welcome-path import cleanup**
   - `app/(auth)/welcome.tsx`, `src/components/auth/AuthScaffold.tsx`: direct glass imports (avoid barrel).

5. **Web SEO metadata (source config)**
   - `app.config.ts`: added web `name`, `shortName`, `description`, `themeColor`.

No auth/security logic changes. No mock APIs/fake data. No major dependency upgrades. No feature removal.

## 4. Bundle size comparison (production Expo web export)

| Artifact | Baseline (`dist-web-b16c`) | Before this fix (`dist-web-perf`) | After this fix (`dist-web-perf2`) |
|---|---:|---:|---:|
| `__common-*.js` | 3,771,610 B | 3,769,671 B | **1,465,216 B** |
| `entry-*.js` | 1,143,599 B | 1,143,599 B | **1,143,599 B** |
| Total initial JS (common+entry) | 4,915,209 B | 4,913,270 B | **2,608,815 B** |
| Delta vs baseline | - | -1,939 B | **-2,306,394 B (-46.9%)** |
| Welcome route chunk | 5.4 KB (old) | 4.4 KB | 5.2 KB |

## 5. Lighthouse results (same config)

### Baseline (historical)
- Performance **37**, A11y 100, BP 100, SEO 82
- FCP 0.65s, LCP 8.15s, TBT 5.53s, CLS 0.01, SI 8.61s, TTI 11.87s

### Before this fix (same machine session, 3 runs, median perf)
- Performance **33**, FCP 2.42s, LCP 12.62s, TBT 7.58s, CLS 0.0097, SI 9.97s, TTI 13.53s, A11y 100, BP 100, SEO 82

### After lucide deep-import fix (`dist-web-perf2`, 3 valid runs)

| Run | Perf | FCP | LCP | TBT | CLS | SI | TTI | A11y | BP | SEO |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 40 | 2.43s | 5.88s | 4.48s | 0 | 6.15s | 10.48s | 100 | 100 | 91 |
| 2 | 39 | 2.45s | 5.70s | 5.33s | 0 | 6.78s | 11.58s | 100 | 100 | 91 |
| 3 | 40 | 2.53s | 5.88s | 4.36s | 0 | 5.99s | 10.21s | 100 | 100 | 91 |
| **Median (perf)** | **40** | 2.45s | 5.88s | 4.48s | 0 | 6.15s | 10.48s | 100 | 100 | 91 |

## 6. Verification

- `npm run typecheck` — PASS
- `npm run audit:design-system` — PASS
- `npx expo export --platform web --source-maps --output-dir dist-web-prof` — PASS (profiling)
- `npx expo export --platform web --output-dir dist-web-perf2` — PASS
- Playwright smoke (Chromium executable, local static serve, `/welcome`) — PASS, expected content rendered, no console/page errors.

## 7. Android regression status

- No native Android code changed. No Gradle/Kotlin/Java/Expo plugin changes.
- Icon imports changed to deep ESM paths (`.mjs`) in 29 TSX/TS files; TypeScript passes. Metro generally supports `.mjs`, but **Android runtime bundling was not executed in this session** (no device/emulator build run). Risk: low-to-moderate (module resolution). Rollback is straightforward (see below).
- No changes to navigation, auth, stores, API, or native modules.

## 8. Remaining limitations

- **Target 80+ not achieved.** Median performance is 40 (improved from measured 33 and historical 37, but below 80).
- Remaining dominant cost is architectural: RN Web + Reanimated + Gesture Handler + navigation runtime JS parse/execute under mobile throttling (~2.61 MB initial JS after fix).
- Local machine load adds variance; 3-run median used.
- SEO improvement (82 -> 91) comes from `app.config.ts` web metadata; requires fresh export (included in perf2).
- Further gains likely require higher-risk architectural work (route/provider lazy loading, deferring heavy runtime on web auth routes, or dedicated web shell) and would need careful Android regression testing.

## 9. Modified files / rollback

Modified files:
- `app/_layout.tsx`
- `app/(auth)/welcome.tsx`
- `app.config.ts`
- `src/components/auth/AuthEnvelope.tsx`
- `src/components/auth/AuthScaffold.tsx`
- 29 icon-import files under `app/` and `src/components/` (lucide deep imports)
- `src/types/lucide-icon-modules.d.ts` (new)
- `docs/PERFORMANCE_AUDIT.md`
- `docs/FINAL_RELEASE_REPORT.md`

Rollback (no commit created):
- `git restore --source=HEAD -- app/_layout.tsx "app/(auth)/welcome.tsx" app.config.ts src/components/auth/AuthEnvelope.tsx src/components/auth/AuthScaffold.tsx app src/components src/types/lucide-icon-modules.d.ts docs/PERFORMANCE_AUDIT.md docs/FINAL_RELEASE_REPORT.md`
- Or selectively restore only lucide changes: `git restore --source=HEAD -- app src/components src/types/lucide-icon-modules.d.ts` (then re-apply non-icon changes if desired).

**No performance improvement is claimed beyond the measured results above.**
