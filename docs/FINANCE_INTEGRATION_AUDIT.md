# Finance Integration Audit (Batch 2)

Date: 2026-03-13
Repo: `D:\p` (HEAD `2207a6e` at audit start)
Backend: Spring Boot (`D:\p\backend`, verified commit `0da9a77`), PostgreSQL 16, API base `http://127.0.0.1:8080/api/v1`

## Scope

Audit target is the existing Personal Finance mobile module (`app/module/finance.tsx` -> `src/components/finance/FinanceModuleScreen.tsx`) against the real backend finance contract. No backend changes were made.

## Actual backend contract (source of truth)

Source inspected:
- `backend/src/main/java/com/personalaios/finance/FinanceController.java`
- `backend/src/main/java/com/personalaios/finance/FinanceDtos.java`
- `backend/src/main/java/com/personalaios/finance/FinanceService.java`
- `backend/src/main/java/com/personalaios/finance/FinanceAccount.java`
- `backend/src/main/java/com/personalaios/finance/FinanceBudget.java`
- `backend/src/main/java/com/personalaios/finance/FinanceGoal.java`
- `backend/src/main/java/com/personalaios/finance/FinanceTransaction.java`
- `backend/src/main/java/com/personalaios/finance/FinanceRepositories.java`

### Endpoints (all require authenticated user; ownership enforced by `findByIdAndUserId`)

| Method | Path | Request DTO | Response | Notes |
|---|---|---|---|---|
| GET | `/finance` | - | `FinanceSnapshot` | Snapshot for current user |
| POST | `/finance/accounts` | `AccountRequest` | `AccountResponse` (201) | Create account |
| PUT | `/finance/accounts/{id}` | `AccountRequest` | `AccountResponse` | Update owned account |
| DELETE | `/finance/accounts/{id}` | - | 204 | Delete owned account |
| POST | `/finance/budgets` | `BudgetRequest` | `BudgetResponse` (201) | Create budget |
| PUT | `/finance/budgets/{id}` | `BudgetRequest` | `BudgetResponse` | Update owned budget |
| DELETE | `/finance/budgets/{id}` | - | 204 | Delete owned budget |
| POST | `/finance/goals` | `GoalRequest` | `GoalResponse` (201) | Create goal |
| PUT | `/finance/goals/{id}` | `GoalRequest` | `GoalResponse` | Update owned goal |
| DELETE | `/finance/goals/{id}` | - | 204 | Delete owned goal |
| POST | `/finance/transactions` | `TxRequest` | `TxResponse` (201) | Create transaction |
| PUT | `/finance/transactions/{id}` | `TxRequest` | `TxResponse` | Update owned transaction |
| DELETE | `/finance/transactions/{id}` | - | 204 | Delete owned transaction |

No other finance endpoints exist (no contribution endpoint, no transfer endpoint, no per-account transaction endpoint, no server-side filter/search endpoint).

### DTOs / field contracts

- `AccountRequest { name: string, kind: string, balance: BigDecimal }`
- `AccountResponse { id: string, name: string, kind: string, balance: BigDecimal }`
- `BudgetRequest { category: string, spent: BigDecimal, limit: BigDecimal }`
- `BudgetResponse { id: string, category: string, spent: BigDecimal, limit: BigDecimal }` (backend maps `limitAmount` -> `limit`)
- `GoalRequest { name: string, saved: BigDecimal, target: BigDecimal }`
- `GoalResponse { id: string, name: string, saved: BigDecimal, target: BigDecimal }`
- `TxRequest { title: string, category: string, amount: BigDecimal, type: string, dateLabel: string }`
- `TxResponse { id: string, title: string, category: string, amount: BigDecimal, type: string, dateLabel: string }`
- `FinanceSnapshot { accounts: AccountResponse[], budgets: BudgetResponse[], goals: GoalResponse[], transactions: TxResponse[] }`

Validation: all request fields are `@NotBlank`/`@NotNull` as above. No enum validation on `kind`/`type` in controller/DTO; values are stored as provided strings.

### Persistence/precision notes

- Money fields are `BigDecimal` with DB precision `precision=14, scale=2`.
- Live probe confirmed JSON numbers are returned (e.g. `1234.56`, `10.5`) for decimal fields.
- IDs are UUID strings.
- Snapshot ordering: accounts/budgets/goals by `createdAt ASC`; transactions by `createdAt DESC`.

### Behavior/limitations (important)

- **No automatic balance/budget side effects on transaction CRUD.** Backend stores transactions independently; it does not update account balances or budget `spent`. Client must manage related account/budget updates explicitly (existing mobile behavior does this via store mutations + sync queue).
- **No goal contribution endpoint.** Goal changes are represented only by updating `saved`/`target` via PUT.
- **No server-side search/filter/pagination** for transactions; UI filters are client-side over snapshot data.
- **Transaction has no ISO date/timestamp field**, only `dateLabel` (string). Date filtering beyond label semantics is not supported by backend.
- **Ownership/isolation:** service uses user-scoped repository lookups; missing/not-owned returns 404 `NOT_FOUND` (or account-specific not found path).

## Mobile mapping (existing)

- `src/api/contracts.ts` finance DTOs match backend fields.
- `src/api/finance.ts` uses the exact paths above.
- `src/repositories/finance-repository.ts` maps DTOs to mobile types (`FinanceAccount/Budget/Goal/Transaction`) and maps back on create/update.
- `src/state/workspace-store.ts` already applies local finance side effects for transaction add/update/delete (adjust account balance + budget spent) and logs activity.
- `FinanceModuleScreen.tsx` currently reads/writes Zustand store only; no explicit backend loading/error/empty/mutation-state UI.

## Gaps to close in Batch 2

1. Expose backend sync/loading/error state in Finance UI (uses existing sync store / workspace hydration).
2. Add explicit empty states for new backend accounts (no fake seeded data).
3. Add mutation-in-progress guards and visible failure feedback (create/update/delete) while preserving optimistic store behavior.
4. Ensure refresh/retry path (`refreshBackendWorkspace`) is available from Finance.
5. Keep calculations decimal-safe in UI formatting/totals (avoid floating-point drift in displayed totals/progress).
6. Verify real CRUD + restart persistence + cross-user isolation against live backend.
7. Browser/CDP E2E for Finance journey; Android reported separately.

## Risks / non-goals

- No backend contribution endpoint: "contribution" can only be represented as goal `saved` update (supported) — no separate contribution record.
- No backend transaction-account linkage: account balance side effects remain client-orchestrated; must remain consistent and synced.
- Web token storage is memory-only (session restore limitation already documented).
