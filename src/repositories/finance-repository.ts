import {
  createAccount,
  createBudget,
  createFinanceGoal,
  createTransaction,
  deleteAccount,
  deleteBudget,
  deleteFinanceGoal,
  deleteTransaction,
  fetchFinanceSnapshot,
  updateAccount,
  updateBudget,
  updateFinanceGoal,
  updateTransaction,
} from '@/api/finance';
import type {
  AccountDto,
  BudgetDto,
  GoalDto,
  TransactionDto,
} from '@/api/contracts';
import type {
  FinanceAccount,
  FinanceBudget,
  FinanceGoal,
  FinanceTransaction,
  TransactionType,
} from '@/data/mock-data';
import type { SyncCollection, SyncModule } from '@/repositories/sync-engine';
import { asNumber, asString } from '@/repositories/helpers';

const TRANSACTION_TYPES: TransactionType[] = ['income', 'expense', 'savings', 'transfer'];

function mapAccount(dto: AccountDto): FinanceAccount {
  return {
    id: asString(dto.id),
    name: asString(dto.name),
    kind: dto.kind === 'savings' ? 'savings' : 'checking',
    balance: asNumber(dto.balance),
  };
}

function mapTransaction(dto: TransactionDto): FinanceTransaction {
  return {
    id: asString(dto.id),
    title: asString(dto.title),
    category: asString(dto.category),
    amount: asNumber(dto.amount),
    type: TRANSACTION_TYPES.includes(dto.type as TransactionType)
      ? (dto.type as TransactionType)
      : 'expense',
    dateLabel: asString(dto.dateLabel, 'Today'),
  };
}

function mapBudget(dto: BudgetDto): FinanceBudget {
  return {
    id: asString(dto.id),
    category: asString(dto.category),
    spent: asNumber(dto.spent),
    limit: asNumber(dto.limit),
  };
}

function mapGoal(dto: GoalDto): FinanceGoal {
  return {
    id: asString(dto.id),
    name: asString(dto.name),
    saved: asNumber(dto.saved),
    target: asNumber(dto.target),
  };
}

const accounts: SyncCollection = {
  key: 'finance.accounts',
  stateKey: 'financeAccounts',
  select: (snapshot) => snapshot.accounts ?? [],
  mapServer: (dto: AccountDto) => mapAccount(dto),
  create: (item: FinanceAccount) =>
    createAccount({ name: item.name, kind: item.kind, balance: item.balance }),
  update: (id, item: FinanceAccount) =>
    updateAccount(id, { name: item.name, kind: item.kind, balance: item.balance }),
  remove: (id) => deleteAccount(id),
};

const transactions: SyncCollection = {
  key: 'finance.transactions',
  stateKey: 'financeTransactions',
  select: (snapshot) => snapshot.transactions ?? [],
  mapServer: (dto: TransactionDto) => mapTransaction(dto),
  create: (item: FinanceTransaction) =>
    createTransaction({
      title: item.title,
      category: item.category,
      amount: item.amount,
      type: item.type,
      dateLabel: item.dateLabel,
    }),
  update: (id, item: FinanceTransaction) =>
    updateTransaction(id, {
      title: item.title,
      category: item.category,
      amount: item.amount,
      type: item.type,
      dateLabel: item.dateLabel,
    }),
  remove: (id) => deleteTransaction(id),
};

const budgets: SyncCollection = {
  key: 'finance.budgets',
  stateKey: 'financeBudgets',
  select: (snapshot) => snapshot.budgets ?? [],
  mapServer: (dto: BudgetDto) => mapBudget(dto),
  create: (item: FinanceBudget) =>
    createBudget({ category: item.category, spent: item.spent, limit: item.limit }),
  update: (id, item: FinanceBudget) =>
    updateBudget(id, { category: item.category, spent: item.spent, limit: item.limit }),
  remove: (id) => deleteBudget(id),
};

const goals: SyncCollection = {
  key: 'finance.goals',
  stateKey: 'financeGoals',
  select: (snapshot) => snapshot.goals ?? [],
  mapServer: (dto: GoalDto) => mapGoal(dto),
  create: (item: FinanceGoal) =>
    createFinanceGoal({ name: item.name, saved: item.saved, target: item.target }),
  update: (id, item: FinanceGoal) =>
    updateFinanceGoal(id, { name: item.name, saved: item.saved, target: item.target }),
  remove: (id) => deleteFinanceGoal(id),
};

export const financeSyncModule: SyncModule = {
  id: 'finance',
  fetchSnapshot: fetchFinanceSnapshot,
  collections: [accounts, transactions, budgets, goals],
};
