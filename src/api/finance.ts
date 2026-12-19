import { apiRequest } from '@/api/client';
import type {
  AccountDto,
  AccountRequestDto,
  BudgetDto,
  BudgetRequestDto,
  FinanceSnapshotDto,
  GoalDto,
  GoalRequestDto,
  TransactionDto,
  TransactionRequestDto,
} from '@/api/contracts';

export function fetchFinanceSnapshot(): Promise<FinanceSnapshotDto> {
  return apiRequest<FinanceSnapshotDto>('/finance');
}

export function createAccount(body: AccountRequestDto): Promise<AccountDto> {
  return apiRequest<AccountDto>('/finance/accounts', { method: 'POST', body });
}

export function updateAccount(id: string, body: AccountRequestDto): Promise<AccountDto> {
  return apiRequest<AccountDto>(`/finance/accounts/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteAccount(id: string): Promise<void> {
  return apiRequest<void>(`/finance/accounts/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createTransaction(body: TransactionRequestDto): Promise<TransactionDto> {
  return apiRequest<TransactionDto>('/finance/transactions', { method: 'POST', body });
}

export function updateTransaction(
  id: string,
  body: TransactionRequestDto,
): Promise<TransactionDto> {
  return apiRequest<TransactionDto>(`/finance/transactions/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteTransaction(id: string): Promise<void> {
  return apiRequest<void>(`/finance/transactions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function createBudget(body: BudgetRequestDto): Promise<BudgetDto> {
  return apiRequest<BudgetDto>('/finance/budgets', { method: 'POST', body });
}

export function updateBudget(id: string, body: BudgetRequestDto): Promise<BudgetDto> {
  return apiRequest<BudgetDto>(`/finance/budgets/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteBudget(id: string): Promise<void> {
  return apiRequest<void>(`/finance/budgets/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function createFinanceGoal(body: GoalRequestDto): Promise<GoalDto> {
  return apiRequest<GoalDto>('/finance/goals', { method: 'POST', body });
}

export function updateFinanceGoal(id: string, body: GoalRequestDto): Promise<GoalDto> {
  return apiRequest<GoalDto>(`/finance/goals/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body,
  });
}

export function deleteFinanceGoal(id: string): Promise<void> {
  return apiRequest<void>(`/finance/goals/${encodeURIComponent(id)}`, { method: 'DELETE' });
}
