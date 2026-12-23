import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams } from 'expo-router';
import { safeBack } from '@/lib/navigation';
import ArrowLeft from 'lucide-react-native/dist/esm/icons/arrow-left.mjs';
import Plus from 'lucide-react-native/dist/esm/icons/plus.mjs';
import Pencil from 'lucide-react-native/dist/esm/icons/pencil.mjs';
import Trash2 from 'lucide-react-native/dist/esm/icons/trash-2.mjs';
import Wallet from 'lucide-react-native/dist/esm/icons/wallet.mjs';
import TrendingUp from 'lucide-react-native/dist/esm/icons/trending-up.mjs';
import TrendingDown from 'lucide-react-native/dist/esm/icons/trending-down.mjs';
import PiggyBank from 'lucide-react-native/dist/esm/icons/piggy-bank.mjs';
import X from 'lucide-react-native/dist/esm/icons/x.mjs';

import {
  AnimatedDonutChart,
  ForecastTrendChart,
  InteractiveMonthlyBarChart,
  type BarDatum,
  type DonutSlice,
  type ForecastPoint,
} from '@/components/charts';
import {
  GlassChip,
  GlassIconButton,
  GlassTextField,
  GlassPillBadge,
  GlassProgressBar,
  GlassSegmentedControl,
  LiquidGlassCard,
  GlassPrimaryButton,
  GlassOutlinedButton,
  SkeletonGlassBlock,
} from '@/components/glass';
import { Screen } from '@/components/layout/Screen';
import {
  formatCurrency,
  type FinanceBudget,
  type FinanceGoal,
  type FinanceTransaction,
  type TransactionType,
} from '@/data/mock-data';
import { getSessionMode } from '@/services/session';
import { refreshBackendWorkspace } from '@/repositories/sync-engine';
import { useSyncStore } from '@/state/sync-store';
import { getFinanceTotals, useWorkspaceStore } from '@/state/workspace-store';
import { fontFamily, fontSizes, lineHeights, layout, radii, spacing, type, withAlpha } from '@/theme';
import { useTheme } from '@/theme/ThemeProvider';

type FinanceTab = 'overview' | 'history' | 'budgets' | 'reports';

const TAB_OPTIONS: { value: FinanceTab; label: string }[] = [
  { value: 'overview', label: 'Overview' },
  { value: 'history', label: 'History' },
  { value: 'budgets', label: 'Budgets' },
  { value: 'reports', label: 'Reports' },
];

const TX_TYPES: { value: TransactionType; label: string }[] = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income' },
  { value: 'savings', label: 'Savings' },
  { value: 'transfer', label: 'Transfer' },
];

const CATEGORY_COLORS = ['#2B8FE6', '#1EA3B8', '#C99442', '#5D89B0', '#C86D63', '#7D86D8'];

function monthLabelFromDateLabel(label: string): string {
  // Seed labels like "Nov 01", "Yesterday" -> bucket into Nov for demo.
  const m = label.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/);
  if (m) return m[1]!;
  return 'Nov';
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function parseAmount(value: string): number {
  const n = Number(value.replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function amountLabel(tx: FinanceTransaction): string {
  const sign = tx.type === 'income' ? '+' : '-';
  return `${sign}${formatCurrency(tx.amount, { decimals: true })}`;
}

function txTone(tx: FinanceTransaction) {
  if (tx.type === 'income') return 'success' as const;
  if (tx.type === 'savings') return 'accent' as const;
  return 'default' as const;
}

export function FinanceModuleScreen() {
  const { width } = useWindowDimensions();
  const stackCards = width < 520;
  const { colors, isDark } = useTheme();
  const params = useLocalSearchParams<{ quick?: string }>();
  const quick = Array.isArray(params.quick) ? params.quick[0] : params.quick;

  const accounts = useWorkspaceStore((s) => s.financeAccounts);
  const transactions = useWorkspaceStore((s) => s.financeTransactions);
  const budgets = useWorkspaceStore((s) => s.financeBudgets);
  const goals = useWorkspaceStore((s) => s.financeGoals);
  const addFinanceTransaction = useWorkspaceStore((s) => s.addFinanceTransaction);
  const updateFinanceTransaction = useWorkspaceStore((s) => s.updateFinanceTransaction);
  const deleteFinanceTransaction = useWorkspaceStore((s) => s.deleteFinanceTransaction);
  const addFinanceAccount = useWorkspaceStore((s) => s.addFinanceAccount);
  const updateFinanceAccount = useWorkspaceStore((s) => s.updateFinanceAccount);
  const deleteFinanceAccount = useWorkspaceStore((s) => s.deleteFinanceAccount);
  const addFinanceBudget = useWorkspaceStore((s) => s.addFinanceBudget);
  const updateFinanceBudget = useWorkspaceStore((s) => s.updateFinanceBudget);
  const deleteFinanceBudget = useWorkspaceStore((s) => s.deleteFinanceBudget);
  const addFinanceGoal = useWorkspaceStore((s) => s.addFinanceGoal);
  const updateFinanceGoal = useWorkspaceStore((s) => s.updateFinanceGoal);
  const deleteFinanceGoal = useWorkspaceStore((s) => s.deleteFinanceGoal);

  const totals = useMemo(
    () => getFinanceTotals({ financeAccounts: accounts, financeTransactions: transactions, financeBudgets: budgets }),
    [accounts, budgets, transactions],
  );

  const backendMode = getSessionMode() === 'backend';
  const syncStatus = useSyncStore((s) => s.status);
  const syncError = useSyncStore((s) => s.error);
  const syncHydrated = useSyncStore((s) => s.hydrated);
  const financeLoading = backendMode && !syncHydrated && syncStatus === 'loading';
  const [mutationBusy, setMutationBusy] = useState(false);
  const [mutationMessage, setMutationMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const runMutation = (label: string, work: () => void) => {
    if (mutationBusy) return;
    setMutationBusy(true);
    setMutationMessage(null);
    try {
      work();
      setMutationMessage({ tone: 'success', text: label });
    } catch (error) {
      setMutationMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'The finance change could not be completed.',
      });
    } finally {
      setMutationBusy(false);
    }
  };

  const [tab, setTab] = useState<FinanceTab>('overview');
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<TransactionType | 'all'>('all');

  // Transaction sheet
  const [txSheetOpen, setTxSheetOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<FinanceTransaction | null>(null);
  const [txTitle, setTxTitle] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txCategory, setTxCategory] = useState('');
  const [txType, setTxType] = useState<TransactionType>('expense');
  const [txDate, setTxDate] = useState('Today');
  const [txError, setTxError] = useState<string | null>(null);

  // Budget sheet
  const [budgetSheetOpen, setBudgetSheetOpen] = useState(false);
  const [editingBudget, setEditingBudget] = useState<FinanceBudget | null>(null);
  const [budgetCategory, setBudgetCategory] = useState('');
  const [budgetSpent, setBudgetSpent] = useState('');
  const [budgetLimit, setBudgetLimit] = useState('');
  const [budgetError, setBudgetError] = useState<string | null>(null);

  // Goal sheet
  const [goalSheetOpen, setGoalSheetOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<FinanceGoal | null>(null);
  const [goalName, setGoalName] = useState('');
  const [goalSaved, setGoalSaved] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalError, setGoalError] = useState<string | null>(null);

  // Account sheet
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<{ id:string; name:string; kind:'checking'|'savings'; balance:number } | null>(null);
  const [accountName, setAccountName] = useState('');
  const [accountKind, setAccountKind] = useState<'checking'|'savings'>('checking');
  const [accountBalance, setAccountBalance] = useState('');
  const [accountError, setAccountError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{ kind:'account'|'transaction'|'budget'|'goal'; id:string; label:string } | null>(null);

  useEffect(() => {
    if (quick === 'new-expense') {
      openNewTx('expense');
    }
  }, [quick]);

  const openNewTx = (defaultType: TransactionType = 'expense') => {
    setEditingTx(null);
    setTxTitle('');
    setTxAmount('');
    setTxCategory(defaultType === 'income' ? 'Income' : '');
    setTxType(defaultType);
    setTxDate('Today');
    setTxError(null);
    setTxSheetOpen(true);
  };

  const openEditTx = (tx: FinanceTransaction) => {
    setEditingTx(tx);
    setTxTitle(tx.title);
    setTxAmount(String(tx.amount));
    setTxCategory(tx.category);
    setTxType(tx.type);
    setTxDate(tx.dateLabel);
    setTxError(null);
    setTxSheetOpen(true);
  };

  const saveTx = () => {
    const amount = parseAmount(txAmount);
    if (!txTitle.trim()) { setTxError('Title is required.'); return; }
    if (amount <= 0) { setTxError('Amount must be greater than 0.'); return; }
    if (!txCategory.trim()) { setTxError('Category is required.'); return; }
    const payload = { title: txTitle, amount, category: txCategory, type: txType, dateLabel: txDate || 'Today' };
    runMutation(editingTx ? 'Transaction updated and queued for sync.' : 'Transaction saved and queued for sync.', () => {
      if (editingTx) updateFinanceTransaction(editingTx.id, payload);
      else addFinanceTransaction(payload);
    });
    setTxSheetOpen(false);
  };

  const openNewBudget = () => {
    setEditingBudget(null);
    setBudgetCategory('');
    setBudgetSpent('0');
    setBudgetLimit('');
    setBudgetError(null);
    setBudgetSheetOpen(true);
  };

  const openEditBudget = (b: FinanceBudget) => {
    setEditingBudget(b);
    setBudgetCategory(b.category);
    setBudgetSpent(String(b.spent));
    setBudgetLimit(String(b.limit));
    setBudgetError(null);
    setBudgetSheetOpen(true);
  };

  const saveBudget = () => {
    const limit = parseAmount(budgetLimit);
    const spent = parseAmount(budgetSpent);
    if (!budgetCategory.trim()) { setBudgetError('Category is required.'); return; }
    if (limit <= 0) { setBudgetError('Limit must be greater than 0.'); return; }
    if (!Number.isFinite(limit) || !Number.isFinite(spent) || spent < 0) { setBudgetError('Enter valid budget amounts.'); return; }
    const patch = { category: budgetCategory.trim(), spent, limit };
    runMutation(editingBudget ? 'Budget updated and queued for sync.' : 'Budget saved and queued for sync.', () => {
      if (editingBudget) updateFinanceBudget(editingBudget.id, patch);
      else addFinanceBudget(patch);
    });
    setBudgetSheetOpen(false);
  };

  const openNewGoal = () => {
    setEditingGoal(null);
    setGoalName('');
    setGoalSaved('0');
    setGoalTarget('');
    setGoalError(null);
    setGoalSheetOpen(true);
  };

  const openEditGoal = (g: FinanceGoal) => {
    setEditingGoal(g);
    setGoalName(g.name);
    setGoalSaved(String(g.saved));
    setGoalTarget(String(g.target));
    setGoalError(null);
    setGoalSheetOpen(true);
  };

  const saveGoal = () => {
    const target = parseAmount(goalTarget);
    const saved = parseAmount(goalSaved);
    if (!goalName.trim()) { setGoalError('Goal name is required.'); return; }
    if (target <= 0) { setGoalError('Target must be greater than 0.'); return; }
    if (!Number.isFinite(target) || !Number.isFinite(saved) || saved < 0) { setGoalError('Enter valid goal amounts.'); return; }
    const patch = { name: goalName.trim(), saved, target };
    runMutation(editingGoal ? 'Goal updated and queued for sync.' : 'Goal saved and queued for sync.', () => {
      if (editingGoal) updateFinanceGoal(editingGoal.id, patch);
      else addFinanceGoal(patch);
    });
    setGoalSheetOpen(false);
  };

  const openNewAccount = () => { setEditingAccount(null); setAccountName(''); setAccountKind('checking'); setAccountBalance(''); setAccountError(null); setAccountSheetOpen(true); };
  const openEditAccount = (a: { id:string; name:string; kind:'checking'|'savings'; balance:number }) => { setEditingAccount(a); setAccountName(a.name); setAccountKind(a.kind); setAccountBalance(String(a.balance)); setAccountError(null); setAccountSheetOpen(true); };
  const saveAccount = () => {
    if (!accountName.trim()) { setAccountError('Account name is required.'); return; }
    if (accountBalance.trim() !== '' && !Number.isFinite(Number(accountBalance.replace(/[^0-9.-]/g,'')))) { setAccountError('Balance must be a valid number.'); return; }
    const balance = Number(accountBalance.replace(/[^0-9.-]/g,'')) || 0;
    const payload = { name: accountName.trim(), kind: accountKind, balance };
    runMutation(editingAccount ? 'Account updated and queued for sync.' : 'Account saved and queued for sync.', () => {
      if (editingAccount) updateFinanceAccount(editingAccount.id, payload); else addFinanceAccount(payload);
    });
    setAccountSheetOpen(false);
  };
  const confirmDeleteNow = () => {
    if (!confirmDelete) return;
    const target = confirmDelete;
    const label = `${target.kind.charAt(0).toUpperCase()}${target.kind.slice(1)} deleted and queued for sync.`;
    runMutation(label, () => {
      if (target.kind === 'account') {
        const r = deleteFinanceAccount(target.id);
        if (!r.ok) throw new Error(r.message ?? 'Could not delete account.');
      }
      if (target.kind === 'transaction') deleteFinanceTransaction(target.id);
      if (target.kind === 'budget') deleteFinanceBudget(target.id);
      if (target.kind === 'goal') deleteFinanceGoal(target.id);
    });
    setConfirmDelete(null);
  };

  const spendingByCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(map.entries()).map(([label, value], index) => ({
      key: label.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      label,
      value,
      color: CATEGORY_COLORS[index % CATEGORY_COLORS.length],
    })) as DonutSlice[];
  }, [transactions]);

  const filteredTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter && tx.category !== categoryFilter) return false;
      return true;
    });
  }, [categoryFilter, transactions, typeFilter]);

  const monthlyBars: BarDatum[] = useMemo(() => {
    // Build a simple 6-month series from seed labels; bucket unknowns into Nov.
    const months = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    const totalsByMonth = new Map<string, number>();
    for (const m of months) totalsByMonth.set(m, 0);
    for (const tx of transactions) {
      if (tx.type !== 'expense') continue;
      const m = monthLabelFromDateLabel(tx.dateLabel);
      if (!totalsByMonth.has(m)) totalsByMonth.set(m, 0);
      totalsByMonth.set(m, (totalsByMonth.get(m) ?? 0) + tx.amount);
    }
    // Ensure a reasonable shape even if most tx are in Nov.
    const base = [420, 510, 460, 590, 540];
    return months.map((m, i) => ({
      key: m.toLowerCase(),
      label: m,
      value: m === 'Nov' ? (totalsByMonth.get('Nov') || totals.monthlyExpenses || 0) : base[i] ?? 400,
    }));
  }, [transactions, totals.monthlyExpenses]);

  const forecastData: ForecastPoint[] = useMemo(() => {
    const base = Math.max(800, totals.monthlyExpenses);
    return [
      { label: 'Jun', actual: 420 },
      { label: 'Jul', actual: 510 },
      { label: 'Aug', actual: 460 },
      { label: 'Sep', actual: 590 },
      { label: 'Oct', actual: 540 },
      { label: 'Nov', actual: Math.round(base) },
      { label: 'Dec', projected: Math.round(base * 1.04) },
      { label: 'Jan', projected: Math.round(base * 0.98) },
    ];
  }, [totals.monthlyExpenses]);

  const activeCategory = categoryFilter;
  const donutCenterValue = activeCategory
    ? formatCurrency(spendingByCategory.find((s) => s.label === activeCategory)?.value ?? 0)
    : formatCurrency(totals.monthlyExpenses);

  return (
    <Screen bottomInset={spacing.xl}>
      <View style={styles.header}>
        <GlassIconButton
          accessibilityLabel="Go back"
          onPress={() => safeBack('/(tabs)/modules')}
          icon={<ArrowLeft size={19} color={colors.onSurface} strokeWidth={2} />}
        />
        <View style={styles.headerCopy}>
          <Text style={[styles.eyebrow, { color: colors.primary }]}>M2 Â· PERSONAL FINANCE</Text>
          <Text style={[type.headlineLarge, { color: colors.onSurface }]} numberOfLines={1}>
            Finance
          </Text>
        </View>
        <GlassIconButton
          accessibilityLabel="Add transaction"
          onPress={() => openNewTx('expense')}
          icon={<Plus size={19} color={colors.primary} strokeWidth={2.2} />}
        />
      </View>

      <GlassSegmentedControl
        options={TAB_OPTIONS}
        value={tab}
        onChange={setTab}
      />

      {backendMode ? (
        <LiquidGlassCard padding={spacing.md} radius={radii.medium}>
          <View style={styles.syncRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[type.titleSmall, { color: colors.onSurface }]}>
                {financeLoading ? 'Loading finance dataâ€¦' : syncStatus === 'syncing' ? 'Syncing finance changesâ€¦' : syncStatus === 'error' ? 'Finance sync issue' : 'Backend synced'}
              </Text>
              <Text style={[type.bodySmall, { color: syncStatus === 'error' ? colors.error : colors.mutedText }]} numberOfLines={3}>
                {syncError ?? (syncHydrated ? 'Your finance data is loaded from the backend.' : 'Fetching your accounts, transactions, budgets, and goals.')}
              </Text>
            </View>
            {syncStatus === 'error' ? (
              <GlassOutlinedButton label="Retry" onPress={() => { void refreshBackendWorkspace(); }} />
            ) : null}
          </View>
          {financeLoading ? (
            <View style={{ gap: 8, marginTop: spacing.sm }}>
              <SkeletonGlassBlock height={14} width="92%" />
              <SkeletonGlassBlock height={14} width="76%" />
              <SkeletonGlassBlock height={14} width="58%" />
            </View>
          ) : null}
        </LiquidGlassCard>
      ) : null}

      {mutationMessage ? (
        <LiquidGlassCard padding={spacing.sm} radius={radii.medium}>
          <Text style={[type.bodySmall, { color: mutationMessage.tone === 'error' ? colors.error : colors.success }]}>
            {mutationMessage.text}
          </Text>
        </LiquidGlassCard>
      ) : null}

      {tab === 'overview' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.balanceTop}>
              <View style={{ flex: 1 }}>
                <Text style={[type.labelSmall, { color: colors.mutedText }]}>TOTAL BALANCE</Text>
                <Text style={[styles.balanceValue, { color: colors.onSurface }]}>
                  {formatCurrency(totals.totalBalance, { decimals: true })}
                </Text>
              </View>
              <View style={[styles.balanceIcon, { backgroundColor: withAlpha(colors.primary, isDark ? 0.18 : 0.1) }]}>
                <Wallet size={20} color={colors.primary} strokeWidth={2} />
              </View>
            </View>
            <View style={styles.balanceMetaRow}>
              <MetaPill icon={<TrendingUp size={14} color={colors.success} strokeWidth={2} />} label={`Income ${formatCurrency(totals.monthlyIncome)}`} color={colors.success} />
              <MetaPill icon={<TrendingDown size={14} color={colors.error} strokeWidth={2} />} label={`Spend ${formatCurrency(totals.monthlyExpenses)}`} color={colors.error} />
              <MetaPill icon={<PiggyBank size={14} color={colors.chartCerulean} strokeWidth={2} />} label={`Saved ${formatCurrency(totals.monthlySavings)}`} color={colors.chartCerulean} />
            </View>
          </LiquidGlassCard>

          <View style={styles.sectionHead}>
            <View style={{ flex: 1 }}>
              <Text style={[type.titleMedium, { color: colors.onSurface }]}>Accounts</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>{accounts.length} account{accounts.length === 1 ? '' : 's'} â€¢ balances stay in sync</Text>
            </View>
            <GlassChip label="Add" selected={false} onPress={openNewAccount} />
          </View>
          <View style={[styles.cardRow, stackCards && styles.cardRowStack]}>
            {accounts.length === 0 ? (
              <LiquidGlassCard padding={spacing.lg} radius={radii.medium} style={{ flex: 1 }}>
                <Text style={[type.titleSmall, { color: colors.onSurface }]}>No accounts yet</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText, marginTop: 4 }]}>
                  Add an account to track balances. Fresh backend accounts start empty.
                </Text>
              </LiquidGlassCard>
            ) : accounts.map((account) => (
              <LiquidGlassCard
                key={account.id}
                padding={spacing.md}
                radius={radii.medium}
                style={stackCards ? styles.halfCardStacked : styles.halfCard}
              >
                <View style={styles.accountTopRow}>
                  <Text
                    style={[type.titleSmall, { color: colors.onSurface, flex: 1 }]}
                    numberOfLines={2}
                  >
                    {account.name}
                  </Text>
                  <View style={styles.accountActions}>
                    <GlassIconButton accessibilityLabel={`Edit ${account.name}`} size={40} onPress={() => openEditAccount(account)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                    <GlassIconButton accessibilityLabel={`Delete ${account.name}`} size={40} onPress={() => setConfirmDelete({ kind:'account', id: account.id, label: account.name })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                  </View>
                </View>
                <Text style={[styles.accountValue, { color: colors.onSurface }]}>{formatCurrency(account.balance, { decimals: true })}</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{account.kind === 'savings' ? 'Savings' : 'Checking'}</Text>
              </LiquidGlassCard>
            ))}
          </View>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Spending by category</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {activeCategory ? `Filtered: ${activeCategory}` : 'Tap a slice to filter transactions'}
                </Text>
              </View>
              {activeCategory ? (
                <GlassChip label="Clear" selected onPress={() => setCategoryFilter(null)} />
              ) : null}
            </View>
            <View style={styles.donutWrap}>
              <AnimatedDonutChart
                data={spendingByCategory.length ? spendingByCategory : [{ key: 'none', label: 'No spend', value: 1, color: colors.borderSubtle }]}
                size={Math.min(260, 320)}
                strokeWidth={26}
                centerLabel={activeCategory ?? 'Spending'}
                centerValue={donutCenterValue}
                onSelect={(key) => {
                  const found = spendingByCategory.find((s) => s.key === key);
                  setCategoryFilter((prev) => (prev === found?.label ? null : found?.label ?? null));
                }}
              />
            </View>
            <View style={styles.legendWrap}>
              {spendingByCategory.map((slice) => (
                <Pressable key={slice.key} onPress={() => setCategoryFilter((prev) => (prev === slice.label ? null : slice.label))} accessibilityRole="button" accessibilityLabel={`Filter by ${slice.label}`} style={styles.legendItem}>
                  <View style={[styles.legendDot, { backgroundColor: slice.color ?? colors.primary }]} />
                  <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>{slice.label}</Text>
                  <Text style={[type.labelSmall, { color: colors.mutedText }]}>{formatCurrency(slice.value)}</Text>
                </Pressable>
              ))}
            </View>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Monthly spending</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>6 months</Text>
            </View>
            <ChartWidth>
              {(width) => (
                <InteractiveMonthlyBarChart
                  data={monthlyBars}
                  width={width}
                  height={190}
                  formatValue={(v) => formatCurrency(v)}
                />
              )}
            </ChartWidth>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Recent transactions</Text>
              <GlassChip label="See all" selected={false} onPress={() => setTab('history')} />
            </View>
            <View style={{ gap: spacing.sm }}>
              {(activeCategory ? filteredTransactions : transactions).slice(0, 4).map((tx) => (
                <TransactionRow key={tx.id} tx={tx} onPress={() => { setTab('history'); openEditTx(tx); }} />
              ))}
              {(activeCategory ? filteredTransactions : transactions).length === 0 ? (
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>No transactions yet. Add one to start tracking cash flow.</Text>
              ) : null}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'history' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Transaction history</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{filteredTransactions.length} item{filteredTransactions.length === 1 ? '' : 's'}</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={() => openNewTx('expense')} />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              <GlassChip label="All" selected={typeFilter === 'all'} onPress={() => setTypeFilter('all')} />
              {TX_TYPES.map((opt) => (
                <GlassChip key={opt.value} label={opt.label} selected={typeFilter === opt.value} onPress={() => setTypeFilter(opt.value)} />
              ))}
            </ScrollView>
            {activeCategory ? (
              <View style={[styles.activeFilter, { backgroundColor: withAlpha(colors.primary, isDark ? 0.14 : 0.08), borderColor: withAlpha(colors.primary, 0.25) }]}> 
                <Text style={[type.bodySmall, { color: colors.onSurface, flex: 1 }]}>Category: {activeCategory}</Text>
                <Pressable accessibilityRole="button" accessibilityLabel="Clear category filter" onPress={() => setCategoryFilter(null)}>
                  <X size={16} color={colors.mutedText} />
                </Pressable>
              </View>
            ) : null}
          </LiquidGlassCard>

          <View style={{ gap: spacing.sm }}>
            {filteredTransactions.map((tx) => (
              <LiquidGlassCard key={tx.id} padding={spacing.md} radius={radii.medium}>
                <View style={styles.txRow}>
                  <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit ${tx.title}`} onPress={() => openEditTx(tx)}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{tx.title}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{tx.category} Â· {tx.dateLabel}</Text>
                  </Pressable>
                  <View style={styles.txRight}>
                    <Text style={[styles.txAmount, { color: tx.type === 'income' ? colors.success : colors.onSurface }]}>{amountLabel(tx)}</Text>
                    <View style={styles.txActions}>
                      <GlassIconButton accessibilityLabel={`Edit ${tx.title}`} size={36} onPress={() => openEditTx(tx)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                      <GlassIconButton accessibilityLabel={`Delete ${tx.title}`} size={36} onPress={() => setConfirmDelete({ kind:'transaction', id: tx.id, label: tx.title })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                    </View>
                  </View>
                </View>
              </LiquidGlassCard>
            ))}
            {filteredTransactions.length === 0 ? (
              <LiquidGlassCard padding={spacing.lg}><Text style={[type.bodyMedium, { color: colors.mutedText }]}>{transactions.length === 0 ? 'No transactions yet. Add your first transaction to see real history here.' : 'No transactions match this filter.'}</Text></LiquidGlassCard>
            ) : null}
          </View>
        </View>
      ) : null}

      {tab === 'budgets' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Budgets</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>
                  {formatCurrency(totals.budgetSpent)} of {formatCurrency(totals.budgetTotal)} used
                </Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={openNewBudget} />
            </View>
            <GlassProgressBar value={totals.budgetTotal > 0 ? totals.budgetSpent / totals.budgetTotal : 0} height={10} />
          </LiquidGlassCard>

          <View style={{ gap: spacing.sm }}>
            {budgets.length === 0 ? (
              <LiquidGlassCard padding={spacing.lg}><Text style={[type.bodyMedium, { color: colors.mutedText }]}>No budgets yet. Create a budget to track spending limits.</Text></LiquidGlassCard>
            ) : budgets.map((b) => {
              const ratio = b.limit > 0 ? b.spent / b.limit : 0;
              const over = ratio >= 1;
              const warn = ratio >= 0.9;
              return (
                <LiquidGlassCard key={b.id} padding={spacing.md} radius={radii.medium}>
                  <Pressable accessibilityRole="button" accessibilityLabel={`Edit budget ${b.category}`} onPress={() => openEditBudget(b)}>
                    <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{b.category}</Text>
                    <Text style={[type.bodySmall, { color: colors.mutedText }]}>{formatCurrency(b.spent, { decimals: true })} / {formatCurrency(b.limit, { decimals: true })}</Text>
                  </Pressable>
                  <View style={styles.budgetMetaRow}>
                    <GlassPillBadge label={over ? 'Over' : warn ? 'Near limit' : 'On track'} tone={over ? 'error' : warn ? 'warning' : 'success'} />
                    <View style={styles.txActions}>
                      <GlassIconButton accessibilityLabel={`Edit budget ${b.category}`} size={40} onPress={() => openEditBudget(b)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                      <GlassIconButton accessibilityLabel={`Delete budget ${b.category}`} size={40} onPress={() => setConfirmDelete({ kind:'budget', id:b.id, label:b.category })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                    </View>
                  </View>
                  <View style={{ marginTop: spacing.xs }}>
                    <GlassProgressBar value={Math.min(ratio, 1)} height={8} />
                  </View>
                </LiquidGlassCard>
              );
            })}
          </View>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Savings goals</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>{goals.length} active goals</Text>
              </View>
              <GlassPrimaryButton label="Add" onPress={openNewGoal} />
            </View>
            <View style={{ gap: spacing.md }}>
              {goals.map((g) => {
                const ratio = g.target > 0 ? g.saved / g.target : 0;
                return (
                  <View key={g.id} style={styles.goalBlock}>
                    <View style={styles.budgetRow}>
                      <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={`Edit goal ${g.name}`} onPress={() => openEditGoal(g)}>
                        <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{g.name}</Text>
                        <Text style={[type.bodySmall, { color: colors.mutedText }]}>{formatCurrency(g.saved)} / {formatCurrency(g.target)} Â· {Math.round(ratio * 100)}%</Text>
                      </Pressable>
                      <View style={styles.txActions}>
                        <GlassIconButton accessibilityLabel={`Edit goal ${g.name}`} size={40} onPress={() => openEditGoal(g)} icon={<Pencil size={15} color={colors.mutedText} strokeWidth={2} />} />
                        <GlassIconButton accessibilityLabel={`Delete goal ${g.name}`} size={40} onPress={() => setConfirmDelete({ kind:'goal', id:g.id, label:g.name })} icon={<Trash2 size={15} color={colors.error} strokeWidth={2} />} />
                      </View>
                    </View>
                    <GlassProgressBar value={Math.min(ratio, 1)} height={8} />
                  </View>
                );
              })}
              {goals.length === 0 ? <Text style={[type.bodyMedium, { color: colors.mutedText }]}>No savings goals yet.</Text> : null}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      {tab === 'reports' ? (
        <View style={styles.section}>
          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <View style={{ flex: 1 }}>
                <Text style={[type.titleMedium, { color: colors.onSurface }]}>Cashflow forecast</Text>
                <Text style={[type.bodySmall, { color: colors.mutedText }]}>Actual spend + projected trend</Text>
              </View>
              <GlassPillBadge label="Local preview" tone="default" />
            </View>
            <ChartWidth>
              {(width) => (
                <ForecastTrendChart data={forecastData} width={width} height={190} formatValue={(v) => formatCurrency(v)} />
              )}
            </ChartWidth>
          </LiquidGlassCard>

          <LiquidGlassCard padding={spacing.lg}>
            <View style={styles.sectionHead}>
              <Text style={[type.titleMedium, { color: colors.onSurface, flex: 1 }]}>Monthly spending</Text>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>6 months</Text>
            </View>
            <ChartWidth>
              {(width) => (
                <InteractiveMonthlyBarChart data={monthlyBars} width={width} height={190} formatValue={(v) => formatCurrency(v)} />
              )}
            </ChartWidth>
          </LiquidGlassCard>

          <View style={styles.cardRow}>
            <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={styles.halfCard}>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>Net surplus</Text>
              <Text style={[styles.accountValue, { color: colors.success }]}>{formatCurrency(totals.monthlyIncome - totals.monthlyExpenses)}</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>Income minus expenses</Text>
            </LiquidGlassCard>
            <LiquidGlassCard padding={spacing.md} radius={radii.medium} style={styles.halfCard}>
              <Text style={[type.labelSmall, { color: colors.mutedText }]}>Budget used</Text>
              <Text style={[styles.accountValue, { color: colors.onSurface }]}>{totals.budgetTotal > 0 ? Math.round((totals.budgetSpent / totals.budgetTotal) * 100) : 0}%</Text>
              <Text style={[type.bodySmall, { color: colors.mutedText }]}>{formatCurrency(totals.budgetSpent)} / {formatCurrency(totals.budgetTotal)}</Text>
            </LiquidGlassCard>
          </View>

          <LiquidGlassCard padding={spacing.lg}>
            <Text style={[type.titleMedium, { color: colors.onSurface }]}>Category breakdown</Text>
            <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
              {spendingByCategory.map((slice) => {
                const pct = totals.monthlyExpenses > 0 ? Math.round((slice.value / totals.monthlyExpenses) * 100) : 0;
                return (
                  <View key={slice.key} style={styles.reportRow}>
                    <View style={[styles.legendDot, { backgroundColor: slice.color ?? colors.primary }]} />
                    <Text style={[type.bodyMedium, { color: colors.onSurface, flex: 1 }]} numberOfLines={1}>{slice.label}</Text>
                    <Text style={[type.labelSmall, { color: colors.mutedText }]}>{pct}%</Text>
                    <Text style={[styles.reportAmount, { color: colors.onSurface }]}>{formatCurrency(slice.value)}</Text>
                  </View>
                );
              })}
            </View>
          </LiquidGlassCard>
        </View>
      ) : null}

      <FormSheet
        visible={txSheetOpen}
        title={editingTx ? 'Edit transaction' : 'Add transaction'}
        onClose={() => setTxSheetOpen(false)}
        onSave={saveTx}
        saveLabel={editingTx ? 'Save' : 'Add'}
      >
        <Text style={[type.labelSmall, { color: colors.mutedText, marginBottom: spacing.xs }]}>TYPE</Text>
        <View style={styles.chipRow}>
          {TX_TYPES.map((opt) => (
            <GlassChip key={opt.value} label={opt.label} selected={txType === opt.value} onPress={() => setTxType(opt.value)} />
          ))}
        </View>
        <GlassTextField label="Title" value={txTitle} onChangeText={setTxTitle} placeholder="e.g. Grocery run" />
        <GlassTextField label="Amount (USD)" value={txAmount} onChangeText={setTxAmount} placeholder="0.00" keyboardType="decimal-pad" />
        <GlassTextField label="Category" value={txCategory} onChangeText={setTxCategory} placeholder="e.g. Food & Dining" />
        <GlassTextField label="Date label" value={txDate} onChangeText={setTxDate} placeholder="Today" />
        {txError ? <Text style={[type.bodySmall, { color: colors.error }]}>{txError}</Text> : null}
        {editingTx ? (
          <GlassOutlinedButton label="Delete transaction" onPress={() => { deleteFinanceTransaction(editingTx.id); setTxSheetOpen(false); }} />
        ) : null}
      </FormSheet>

      <FormSheet
        visible={budgetSheetOpen}
        title={editingBudget ? 'Edit budget' : 'Add budget'}
        onClose={() => setBudgetSheetOpen(false)}
        onSave={saveBudget}
        saveLabel={editingBudget ? 'Save' : 'Add'}
      >
        <GlassTextField label="Category" value={budgetCategory} onChangeText={setBudgetCategory} placeholder="e.g. Food & Dining" />
        <GlassTextField label="Spent (USD)" value={budgetSpent} onChangeText={setBudgetSpent} placeholder="0" keyboardType="decimal-pad" />
        <GlassTextField label="Limit (USD)" value={budgetLimit} onChangeText={setBudgetLimit} placeholder="0" keyboardType="decimal-pad" />
        {budgetError ? <Text style={[type.bodySmall, { color: colors.error }]}>{budgetError}</Text> : null}
        {editingBudget ? (
          <GlassOutlinedButton label="Delete budget" onPress={() => { setBudgetSheetOpen(false); setConfirmDelete({ kind:'budget', id: editingBudget.id, label: editingBudget.category }); }} />
        ) : null}
      </FormSheet>

      <FormSheet
        visible={goalSheetOpen}
        title={editingGoal ? 'Edit savings goal' : 'Add savings goal'}
        onClose={() => setGoalSheetOpen(false)}
        onSave={saveGoal}
        saveLabel={editingGoal ? 'Save' : 'Add'}
      >
        <GlassTextField label="Goal name" value={goalName} onChangeText={setGoalName} placeholder="e.g. Emergency Fund" />
        <GlassTextField label="Saved (USD)" value={goalSaved} onChangeText={setGoalSaved} placeholder="0" keyboardType="decimal-pad" />
        <GlassTextField label="Target (USD)" value={goalTarget} onChangeText={setGoalTarget} placeholder="0" keyboardType="decimal-pad" />
        {goalError ? <Text style={[type.bodySmall, { color: colors.error }]}>{goalError}</Text> : null}
        {editingGoal ? (
          <GlassOutlinedButton label="Delete goal" onPress={() => { setGoalSheetOpen(false); setConfirmDelete({ kind:'goal', id: editingGoal.id, label: editingGoal.name }); }} />
        ) : null}
      </FormSheet>

      <FormSheet
        visible={accountSheetOpen}
        title={editingAccount ? 'Edit account' : 'Add account'}
        onClose={() => setAccountSheetOpen(false)}
        onSave={saveAccount}
        saveLabel={editingAccount ? 'Save' : 'Add'}
      >
        <GlassTextField label="Account name" value={accountName} onChangeText={setAccountName} placeholder="e.g. Base Checking" />
        <Text style={[type.labelSmall, { color: colors.mutedText }]}>ACCOUNT TYPE</Text>
        <View style={styles.filterRow}>
          <GlassChip label="Checking" selected={accountKind === 'checking'} onPress={() => setAccountKind('checking')} />
          <GlassChip label="Savings" selected={accountKind === 'savings'} onPress={() => setAccountKind('savings')} />
        </View>
        <GlassTextField label="Balance (USD)" value={accountBalance} onChangeText={setAccountBalance} placeholder="0.00" keyboardType="decimal-pad" />
        {accountError ? <Text style={[type.bodySmall, { color: colors.error }]}>{accountError}</Text> : null}
        {editingAccount ? <GlassOutlinedButton label="Delete account" onPress={() => { setAccountSheetOpen(false); setConfirmDelete({ kind:'account', id: editingAccount.id, label: editingAccount.name }); }} /> : null}
      </FormSheet>

      <Modal visible={!!confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(null)}>
        <View style={styles.modalRoot}>
          <Pressable style={styles.backdrop} onPress={() => setConfirmDelete(null)} />
          <View style={[styles.sheet, { borderColor: 'rgba(255,255,255,0.08)', backgroundColor: colors.surface, borderWidth: 1, borderTopLeftRadius: radii.extraLarge, borderTopRightRadius: radii.extraLarge }]}>
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHeader}>
              <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>Confirm delete</Text>
            </View>
            <View style={styles.sheetContent}>
              <Text style={[type.bodyMedium, { color: colors.mutedText }]}>Delete â€œ{confirmDelete?.label}â€? This action canâ€™t be undone.</Text>
              <View style={styles.sheetActions}>
                <GlassOutlinedButton label="Cancel" onPress={() => setConfirmDelete(null)} />
                <GlassPrimaryButton label="Delete" onPress={confirmDeleteNow} />
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function MetaPill({ icon, label, color }: { icon: React.ReactNode; label: string; color: string }) {
  return (
    <View style={styles.metaPill}>
      {icon}
      <Text style={[type.labelSmall, { color }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

function TransactionRow({ tx, onPress }: { tx: FinanceTransaction; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Open ${tx.title}`} onPress={onPress} style={styles.txRow}>
      <View style={{ flex: 1 }}>
        <Text style={[type.titleSmall, { color: colors.onSurface }]} numberOfLines={2}>{tx.title}</Text>
        <Text style={[type.bodySmall, { color: colors.mutedText }]} numberOfLines={2}>{tx.category} Â· {tx.dateLabel}</Text>
      </View>
      <Text style={[styles.txAmount, { color: tx.type === 'income' ? colors.success : colors.onSurface }]}>{amountLabel(tx)}</Text>
    </Pressable>
  );
}

function ChartWidth({ children }: { children: (width: number) => React.ReactNode }) {
  const [width, setWidth] = useState(280);
  return (
    <View onLayout={(e) => setWidth(Math.max(240, e.nativeEvent.layout.width))}>
      {children(width)}
    </View>
  );
}

function FormSheet({
  visible,
  title,
  onClose,
  onSave,
  saveLabel,
  children,
}: {
  visible: boolean;
  title: string;
  onClose: () => void;
  onSave: () => void;
  saveLabel: string;
  children: React.ReactNode;
}) {
  const { colors, glass } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { borderColor: glass.border, backgroundColor: colors.surface, borderWidth: 1, borderTopLeftRadius: radii.extraLarge, borderTopRightRadius: radii.extraLarge, paddingBottom: Math.max(insets.bottom, spacing.lg) }]}>
          <View style={styles.sheetHandle} />
          <View style={styles.sheetHeader}>
            <Text style={[type.titleLarge, { color: colors.onSurface, flex: 1 }]}>{title}</Text>
            <GlassIconButton accessibilityLabel="Close" onPress={onClose} icon={<X size={18} color={colors.onSurface} strokeWidth={2} />} />
          </View>
          <ScrollView contentContainerStyle={styles.sheetContent} keyboardShouldPersistTaps="handled">
            {children}
            <View style={styles.sheetActions}>
              <GlassOutlinedButton label="Cancel" onPress={onClose} />
              <GlassPrimaryButton label={saveLabel} onPress={onSave} />
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerCopy: { flex: 1 },
  eyebrow: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xs, lineHeight: lineHeights.xs, letterSpacing: 1.1 },
  section: { gap: spacing.md },
  balanceTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  balanceValue: { fontFamily: fontFamily.semibold, fontSize: fontSizes.hero, lineHeight: lineHeights.hero, marginTop: 4 },
  balanceIcon: { width: 44, height: 44, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  balanceMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, marginTop: spacing.md },
  metaPill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  cardRow: { flexDirection: 'row', gap: spacing.sm },
  cardRowStack: { flexDirection: 'column' },
  halfCard: { flex: 1 },
  halfCardStacked: { width: '100%' },
  accountTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  accountActions: { flexDirection: 'row', alignItems: 'center', marginRight: -4 },
  accountValue: { fontFamily: fontFamily.semibold, fontSize: fontSizes.xxl, lineHeight: lineHeights.xxl, marginTop: 2, marginBottom: 2 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  syncRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  donutWrap: { alignItems: 'center', marginVertical: spacing.sm },
  legendWrap: { gap: spacing.xs, marginTop: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44 },
  legendDot: { width: 10, height: 10, borderRadius: radii.pill },
  filterRow: { gap: spacing.sm, paddingVertical: 2 },
  activeFilter: { marginTop: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 44, paddingVertical: 4 },
  txRight: { alignItems: 'flex-end', gap: 4 },
  txAmount: { fontFamily: fontFamily.semibold, fontSize: fontSizes.sm, lineHeight: lineHeights.sm },
  txActions: { flexDirection: 'row', alignItems: 'center', gap: 0 },
  budgetRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  budgetMetaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, marginTop: spacing.xs },
  goalBlock: { gap: spacing.sm },
  reportRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reportAmount: { fontFamily: fontFamily.medium, fontSize: fontSizes.sm, lineHeight: lineHeights.sm, minWidth: 72, textAlign: 'right' },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { maxHeight: '88%', paddingBottom: spacing.lg },
  sheetHandle: { alignSelf: 'center', width: 42, height: 4, borderRadius: radii.pill, backgroundColor: 'rgba(128,128,128,0.35)', marginTop: spacing.sm, marginBottom: spacing.sm },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  sheetContent: { paddingHorizontal: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl },
  sheetActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
});
