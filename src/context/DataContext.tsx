import { createContext, useContext, useCallback, useEffect, useState, type ReactNode } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from './AuthContext';
import type {
  Transaction, Budget, SavingsGoal, Contribution, FraudAlert, AppNotification,
  Subscription, UserPreferences, TransactionType, RecurringExpense, RecurringStatus,
  SavedScenario, ScenarioAdjustment, ScenarioResult,
} from '@/lib/types';
import { generateDemoTransactions, generateDemoGoals, generateDemoBudgets } from '@/lib/demoData';
import { detectAnomalies } from '@/lib/fraudEngine';
import { detectSubscriptions } from '@/lib/analytics';
import { monthKey } from '@/lib/format';

export interface DataState {
  loading: boolean;
  error: string | null;
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  contributions: Contribution[];
  alerts: FraudAlert[];
  notifications: AppNotification[];
  subscriptions: Subscription[];
  recurring: RecurringExpense[];
  savedScenarios: SavedScenario[];
  preferences: UserPreferences;
  refresh: () => Promise<void>;
  addTransaction: (t: Omit<Transaction, 'id'>) => Promise<string | null>;
  updateTransaction: (id: string, t: Partial<Transaction>) => Promise<string | null>;
  deleteTransaction: (id: string) => Promise<string | null>;
  setBudget: (monthKey: string, category: string, amount: number) => Promise<string | null>;
  deleteBudget: (id: string) => Promise<string | null>;
  addGoal: (g: { name: string; target_amount: number; target_date: string | null; notes: string | null; monthly_contribution?: number }) => Promise<string | null>;
  contribute: (goalId: string, amount: number, note: string) => Promise<string | null>;
  deleteGoal: (id: string) => Promise<string | null>;
  updateAlertStatus: (id: string, status: FraudAlert['status']) => Promise<string | null>;
  markNotificationRead: (id: string, read: boolean) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  updatePreferences: (p: Partial<UserPreferences>) => Promise<void>;
  runFraudScan: () => Promise<number>;
  dismissAlert: (id: string) => Promise<string | null>;
  syncRecurring: () => Promise<number>;
  setRecurringStatus: (id: string, status: RecurringStatus) => Promise<string | null>;
  saveScenario: (name: string, adjustments: ScenarioAdjustment[], results: ScenarioResult) => Promise<string | null>;
  deleteScenario: (id: string) => Promise<void>;
  importTransactions: (rows: { description: string; amount: number; category: string; type: 'income' | 'expense'; date: string; payment_method?: string; notes?: string }[]) => Promise<string | null>;
  seedDemoData: () => Promise<string | null>;
  resetDemoData: () => Promise<string | null>;
  loadDemoIntoForms: () => Transaction[];
}

const DEFAULT_PREFS: UserPreferences = {
  display_name: null, currency: 'INR', theme: 'light',
  monthly_income_goal: null, anomaly_sensitivity: 'balanced',
  budget_thresholds: [50, 75, 90, 100],
  notify_budget: true, notify_anomaly: true, notify_recurring: true, notify_savings: true,
};

const DataContext = createContext<DataState | null>(null);

export function DataProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  const [contributions, setContributions] = useState<Contribution[]>([]);
  const [alerts, setAlerts] = useState<FraudAlert[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([]);
  const [recurring, setRecurring] = useState<RecurringExpense[]>([]);
  const [savedScenarios, setSavedScenarios] = useState<SavedScenario[]>([]);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFS);

  const refresh = useCallback(async () => {
    if (!user) return;
    setError(null);
    const [tx, bd, gl, ct, al, nt, sb, rc, sc, pf] = await Promise.all([
      supabase.from('transactions').select('*').order('date', { ascending: false }),
      supabase.from('budgets').select('*'),
      supabase.from('savings_goals').select('*').order('created_at'),
      supabase.from('savings_contributions').select('*').order('date', { ascending: false }),
      supabase.from('fraud_alerts').select('*').order('created_at', { ascending: false }),
      supabase.from('notifications').select('*').order('created_at', { ascending: false }),
      supabase.from('subscriptions').select('*'),
      supabase.from('recurring_expenses').select('*'),
      supabase.from('financial_scenarios').select('*').order('created_at', { ascending: false }),
      supabase.from('user_preferences').select('*').eq('user_id', user.id).maybeSingle(),
    ]);
    const firstErr = [tx, bd, gl, ct, al, nt, sb, rc, sc, pf].find((r) => r.error)?.error;
    if (firstErr) {
      setError(firstErr.message);
      setLoading(false);
      return;
    }
    setTransactions((tx.data ?? []) as Transaction[]);
    setBudgets((bd.data ?? []) as Budget[]);
    setGoals((gl.data ?? []) as SavingsGoal[]);
    setContributions((ct.data ?? []) as Contribution[]);
    setAlerts((al.data ?? []) as FraudAlert[]);
    setNotifications((nt.data ?? []) as AppNotification[]);
    setSubscriptions((sb.data ?? []) as Subscription[]);
    setRecurring((rc.data ?? []) as RecurringExpense[]);
    setSavedScenarios((sc.data ?? []) as SavedScenario[]);
    if (pf.data) setPreferences({ ...DEFAULT_PREFS, ...(pf.data as UserPreferences) });
    setLoading(false);
  }, [user]);

  useEffect(() => {
    if (!user) {
      setTransactions([]); setBudgets([]); setGoals([]); setContributions([]);
      setAlerts([]); setNotifications([]); setSubscriptions([]); setRecurring([]); setSavedScenarios([]);
      setPreferences(DEFAULT_PREFS);
      setLoading(false);
      return;
    }
    setLoading(true);
    refresh();
  }, [user, refresh]);

  function fail(e: { message: string } | null): string | null {
    if (e) { setError(e.message); return e.message; }
    return null;
  }

  async function addTransaction(t: Omit<Transaction, 'id'>): Promise<string | null> {
    const { error: e } = await supabase.from('transactions').insert({
      description: t.description, amount: t.amount, category: t.category,
      type: t.type, date: t.date, payment_method: t.payment_method, notes: t.notes,
    });
    await refresh();
    await checkBudgetThresholds();
    return fail(e);
  }

  async function updateTransaction(id: string, t: Partial<Transaction>): Promise<string | null> {
    const { error: e } = await supabase.from('transactions').update(t).eq('id', id);
    await refresh();
    return fail(e);
  }

  async function deleteTransaction(id: string): Promise<string | null> {
    const { error: e } = await supabase.from('transactions').delete().eq('id', id);
    await refresh();
    return fail(e);
  }

  async function setBudget(mk: string, category: string, amount: number): Promise<string | null> {
    const { error: e } = await supabase
      .from('budgets')
      .upsert({ month_key: mk, category, amount }, { onConflict: 'user_id,month_key,category' });
    await refresh();
    return fail(e);
  }

  async function deleteBudget(id: string): Promise<string | null> {
    const { error: e } = await supabase.from('budgets').delete().eq('id', id);
    await refresh();
    return fail(e);
  }

  async function addGoal(g: { name: string; target_amount: number; target_date: string | null; notes: string | null; monthly_contribution?: number }): Promise<string | null> {
    const { data, error: e } = await supabase.from('savings_goals')
      .insert({ name: g.name, target_amount: g.target_amount, target_date: g.target_date, notes: g.notes })
      .select('id')
      .maybeSingle();
    if (!e && data && g.monthly_contribution && g.monthly_contribution > 0) {
      await supabase.from('savings_contributions').insert({
        goal_id: data.id, amount: g.monthly_contribution, note: 'Initial contribution', date: new Date().toISOString().slice(0, 10),
      });
      await supabase.from('savings_goals').update({ current_amount: g.monthly_contribution }).eq('id', data.id);
    }
    await refresh();
    return fail(e);
  }

  async function contribute(goalId: string, amount: number, note: string): Promise<string | null> {
    const { error: e } = await supabase.from('savings_contributions').insert({ goal_id: goalId, amount, note: note || null });
    if (!e) {
      const goal = goals.find((g) => g.id === goalId);
      if (goal) {
        const next = Math.min(goal.target_amount, goal.current_amount + amount);
        await supabase.from('savings_goals').update({ current_amount: next }).eq('id', goalId);
        if (next >= goal.target_amount) {
          await supabase.from('notifications').insert({
            title: `Savings milestone: ${goal.name} reached!`,
            body: `You've fully funded your "${goal.name}" goal. Congratulations!`,
            type: 'savings',
          });
        }
      }
    }
    await refresh();
    return fail(e);
  }

  async function deleteGoal(id: string): Promise<string | null> {
    const { error: e } = await supabase.from('savings_goals').delete().eq('id', id);
    await refresh();
    return fail(e);
  }

  async function dismissAlert(id: string): Promise<string | null> {
    const { error: e } = await supabase.from('fraud_alerts').update({ status: 'dismissed' }).eq('id', id);
    await refresh();
    return fail(e);
  }

  /* Detects recurring patterns from real transaction history and upserts
     them as detected recurring_expenses (never overwriting confirmed rows). */
  async function syncRecurring(): Promise<number> {
    if (!user) return 0;
    const detected = detectSubscriptions(transactions);
    const today = new Date();
    let added = 0;
    for (const s of detected) {
      const existing = recurring.find((r) => r.merchant.toLowerCase() === s.merchant.toLowerCase());
      if (existing && existing.status === 'confirmed') continue;
      const nextDate = new Date(s.lastDate + 'T00:00:00');
      nextDate.setMonth(nextDate.getMonth() + 1);
      if (existing) {
        await supabase.from('recurring_expenses').update({
          amount: s.amount, last_charge_date: s.lastDate,
          next_expected_date: nextDate.toISOString().slice(0, 10), category: s.category,
        }).eq('id', existing.id);
      } else {
        await supabase.from('recurring_expenses').insert({
          merchant: s.merchant, amount: s.amount, frequency: s.frequency,
          category: s.category, last_charge_date: s.lastDate,
          next_expected_date: nextDate.toISOString().slice(0, 10), status: 'detected',
        });
        added += 1;
        if (preferences.notify_recurring) {
          await supabase.from('notifications').insert({
            title: `Recurring payment detected: ${s.merchant}`,
            body: `About ${s.amount} charged ${s.frequency}. Confirm or dismiss it on the Recurring Expenses page.`,
            type: 'recurring', link: '/app/recurring',
          });
        }
      }
    }
    await refresh();
    return added;
  }

  async function setRecurringStatus(id: string, status: RecurringStatus): Promise<string | null> {
    const { error: e } = await supabase.from('recurring_expenses').update({ status }).eq('id', id);
    await refresh();
    return fail(e);
  }

  async function saveScenario(name: string, adjustments: ScenarioAdjustment[], results: ScenarioResult): Promise<string | null> {
    const { error: e } = await supabase.from('financial_scenarios').insert({ name, adjustments, results });
    await refresh();
    return fail(e);
  }

  async function deleteScenario(id: string): Promise<void> {
    await supabase.from('financial_scenarios').delete().eq('id', id);
    await refresh();
  }

  async function importTransactions(rows: { description: string; amount: number; category: string; type: 'income' | 'expense'; date: string; payment_method?: string; notes?: string }[]): Promise<string | null> {
    if (rows.length === 0) return 'No valid rows found in the file.';
    const { error: e } = await supabase.from('transactions').insert(
      rows.map((r) => ({
        description: r.description, amount: r.amount, category: r.category,
        type: r.type, date: r.date, payment_method: r.payment_method ?? 'card',
        notes: r.notes ?? null,
      })),
    );
    await refresh();
    await checkBudgetThresholds();
    return fail(e);
  }

  async function resetDemoData(): Promise<string | null> {
    if (!user) return null;
    const { error: e } = await supabase.from('transactions').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    if (e) return fail(e);
    await supabase.from('budgets').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('savings_goals').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('fraud_alerts').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await supabase.from('recurring_expenses').delete().neq('id', '00000000-0000-0000-0000-000000000000');
    await refresh();
    return seedDemoData();
  }

  async function markNotificationRead(id: string, read: boolean): Promise<void> {
    setNotifications((ns) => ns.map((n) => (n.id === id ? { ...n, is_read: read } : n)));
    await supabase.from('notifications').update({ is_read: read }).eq('id', id);
  }

  async function markAllNotificationsRead(): Promise<void> {
    setNotifications((ns) => ns.map((n) => ({ ...n, is_read: true })));
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', user!.id);
  }

  async function deleteNotification(id: string): Promise<void> {
    setNotifications((ns) => ns.filter((n) => n.id !== id));
    await supabase.from('notifications').delete().eq('id', id);
  }

  async function updateAlertStatus(id: string, status: FraudAlert['status']): Promise<string | null> {
    const { error: e } = await supabase.from('fraud_alerts').update({ status }).eq('id', id);
    await refresh();
    return fail(e);
  }

  async function updatePreferences(p: Partial<UserPreferences>): Promise<void> {
    if (!user) return;
    setPreferences((prev) => ({ ...prev, ...p }));
    const { error: e } = await supabase.from('user_preferences').upsert({
      user_id: user.id, ...preferences, ...p,
    }, { onConflict: 'user_id' });
    if (e) setError(e.message);
  }

  async function runFraudScan(): Promise<number> {
    if (!user) return 0;
    const found = detectAnomalies(transactions, preferences.anomaly_sensitivity);
    const existing = new Set(alerts.map((a) => a.transaction_id));
    const fresh = found.filter((a) => !existing.has(a.transaction_id));
    if (fresh.length > 0) {
      const { error: e } = await supabase.from('fraud_alerts').insert(
        fresh.map((a) => ({
          transaction_id: a.transaction_id, score: a.score,
          risk_level: a.risk_level, reason: a.reason,
        })),
      );
      if (!e) {
        await supabase.from('notifications').insert({
          title: `${fresh.length} unusual transaction${fresh.length > 1 ? 's' : ''} detected`,
          body: 'The monitoring engine flagged new potential anomalies for your review.',
          type: 'fraud',
          link: '/app/fraud',
        });
      }
      await refresh();
    }
    return fresh.length;
  }

  async function seedDemoData(): Promise<string | null> {
    if (!user) return null;
    const demoTx = generateDemoTransactions();
    const { error: e1 } = await supabase.from('transactions').insert(
      demoTx.map((t) => ({
        description: t.description, amount: t.amount, category: t.category,
        type: t.type, date: t.date, payment_method: t.payment_method, notes: t.notes,
      })),
    );
    if (e1) { await refresh(); return fail(e1); }

    await supabase.from('budgets').insert(generateDemoBudgets());
    const goalRows = generateDemoGoals().map((g) => ({
      name: g.name, target_amount: g.target_amount, current_amount: g.current_amount,
      target_date: g.target_date, notes: g.notes,
    }));
    await supabase.from('savings_goals').insert(goalRows);
    await supabase.from('notifications').insert({
      title: 'Welcome to FinGuard!',
      body: 'Demo data loaded. Explore the dashboard, run a fraud scan, and ask FinBot about your finances.',
      type: 'info',
      link: '/app/dashboard',
    });
    await refresh();
    await runFraudScan();
    return null;
  }

  function loadDemoIntoForms(): Transaction[] {
    return generateDemoTransactions();
  }

  /* Creates a notification the first time a category budget crosses each
     configured threshold (50/75/90/100%) in the current month. */
  async function checkBudgetThresholds(): Promise<void> {
    if (!user || !preferences.notify_budget) return;
    const mk = monthKey();
    const spentBy = new Map<string, number>();
    for (const t of transactions.filter((t) => t.type === 'expense' && t.date.startsWith(mk))) {
      spentBy.set(t.category, (spentBy.get(t.category) ?? 0) + t.amount);
    }
    const thresholds = [...(preferences.budget_thresholds ?? [50, 75, 90, 100])].sort((a, b) => a - b);
    for (const b of budgets.filter((b) => b.month_key === mk)) {
      const spent = spentBy.get(b.category) ?? 0;
      const pct = (spent / b.amount) * 100;
      for (const th of thresholds) {
        if (pct >= th) {
          const title = th >= 100
            ? `${b.category} budget exceeded`
            : `${b.category} budget at ${th}%`;
          const existing = notifications.find((n) => n.title === title && n.created_at?.startsWith(mk));
          if (!existing) {
            await supabase.from('notifications').insert({
              title,
              body: `${spent.toFixed(0)} of ${b.amount.toFixed(0)} spent (${Math.round(pct)}%) in ${b.category} this month.`,
              type: 'budget', link: '/app/budgets',
            });
          }
          break;
        }
      }
    }
  }

  const value: DataState = {
    loading, error, transactions, budgets, goals, contributions, alerts,
    notifications, subscriptions, recurring, savedScenarios, preferences, refresh,
    addTransaction, updateTransaction, deleteTransaction,
    setBudget, deleteBudget, addGoal, contribute, deleteGoal,
    updateAlertStatus, dismissAlert, markNotificationRead, markAllNotificationsRead,
    deleteNotification, updatePreferences, runFraudScan, syncRecurring,
    setRecurringStatus, saveScenario, deleteScenario, importTransactions,
    seedDemoData, resetDemoData, loadDemoIntoForms,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData(): DataState {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
}
