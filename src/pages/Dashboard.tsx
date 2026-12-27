import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Wallet, TrendingUp, TrendingDown, PiggyBank, ArrowRight, ShieldAlert,
  Sparkles, Upload, Plus, AlertTriangle, CheckCircle2, Info,
} from 'lucide-react';
import {
  AreaChart, Area, PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, RadialBarChart, RadialBar, PolarAngleAxis,
} from 'recharts';
import { Card, StatCard, PageHeader, Progress, Badge, EmptyState, btnPrimary, btnGhost } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDate, monthLabel, monthKey, addMonths } from '@/lib/format';
import { categoryTotals, monthlySeries, financialHealth, dailyCumulative, round2 } from '@/lib/analytics';
import { CATEGORY_COLORS } from '@/lib/types';

const RANGES = [
  { id: 'week', label: 'This Week', months: 0 },
  { id: 'month', label: 'This Month', months: 0 },
  { id: 'quarter', label: 'Last 3 Months', months: 3 },
  { id: 'year', label: 'This Year', months: 12 },
] as const;

type RangeId = (typeof RANGES)[number]['id'];

function rangeStart(id: RangeId): string {
  const now = new Date();
  if (id === 'week') {
    const d = new Date(now);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.toISOString().slice(0, 10);
  }
  if (id === 'month') return `${monthKey()}-01`;
  if (id === 'quarter') {
    const d = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    return d.toISOString().slice(0, 10);
  }
  return `${now.getFullYear()}-01-01`;
}

export default function Dashboard() {
  const { transactions, budgets, goals, alerts, preferences, loading } = useData();
  const { user } = useAuth();
  const [range, setRange] = useState<RangeId>('month');

  const currency = preferences.currency;
  const name = (user?.user_metadata as { display_name?: string } | undefined)?.display_name
    ?? user?.email?.split('@')[0] ?? 'there';

  const stats = useMemo(() => {
    const start = rangeStart(range);
    const rows = transactions.filter((t) => t.date >= start);
    const income = rows.filter((t) => t.type === 'income').reduce((a, t) => a + t.amount, 0);
    const expenses = rows.filter((t) => t.type === 'expense').reduce((a, t) => a + t.amount, 0);
    const lifetime = transactions.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0);
    const mk = monthKey();
    const mIncome = transactions.filter((t) => t.type === 'income' && t.date.startsWith(mk)).reduce((a, t) => a + t.amount, 0);
    const mExpenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(mk)).reduce((a, t) => a + t.amount, 0);
    const monthBudgets = budgets.filter((b) => b.month_key === mk);
    const budgetUsed = monthBudgets.reduce((a, b) => a + b.amount, 0);
    const budgetSpent = monthBudgets.reduce((a, b) => a + (categoryTotals(transactions, 'expense', mk)[b.category] ?? 0), 0);
    return { income, expenses, lifetime, mIncome, mExpenses, budgetUsed, budgetSpent, recent: transactions.slice(0, 6) };
  }, [transactions, budgets, range]);

  const chartData = useMemo(() => {
    const months = range === 'year' ? 12 : range === 'quarter' ? 3 : 6;
    return monthlySeries(transactions, months).map((m) => ({
      month: new Date(`${m.key}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' }),
      income: round2(m.income),
      expenses: round2(m.expenses),
      savings: round2(m.savings),
    }));
  }, [transactions, range]);

  const pieData = useMemo(() => {
    const totals = categoryTotals(transactions, 'expense', range === 'week' ? monthKey() : undefined);
    return Object.entries(totals)
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, v]) => ({ name: cat, value: round2(v) }));
  }, [transactions, range]);

  const health = useMemo(() => financialHealth(transactions, budgets, goals), [transactions, budgets, goals]);
  const cumulative = useMemo(() => dailyCumulative(transactions, monthKey()).slice(0, new Date().getDate()), [transactions]);

  if (loading) return null;

  const hasData = transactions.length > 0;

  return (
    <div>
      <PageHeader
        title={`Welcome back, ${name}`}
        subtitle={monthLabel(monthKey())}
        actions={
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {RANGES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRange(r.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${range === r.id ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'}`}
              >
                {r.label}
              </button>
            ))}
          </div>
        }
      />

      {!hasData && (
        <Card className="mb-6 border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-6 dark:border-emerald-500/30 dark:from-emerald-500/10 dark:to-teal-500/10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white"><Sparkles size={20} /></div>
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">New here? Load realistic demo data</p>
                <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">Six months of sample transactions, budgets and goals so you can explore every feature.</p>
              </div>
            </div>
            <SeedButton />
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Balance" value={formatCurrency(stats.lifetime, currency)} icon={<Wallet size={20} />} sub="All-time income minus expenses" />
        <StatCard label={`Income (${range === 'week' ? 'week' : range === 'month' ? 'month' : range === 'quarter' ? '3 months' : 'year'})`} value={formatCurrency(stats.income, currency)} icon={<TrendingUp size={20} />} tone="positive" />
        <StatCard label={`Expenses (${range === 'week' ? 'week' : range === 'month' ? 'month' : range === 'quarter' ? '3 months' : 'year'})`} value={formatCurrency(stats.expenses, currency)} icon={<TrendingDown size={20} />} tone="negative" />
        <StatCard label="Monthly Savings" value={formatCurrency(stats.mIncome - stats.mExpenses, currency)} icon={<PiggyBank size={20} />} tone={stats.mIncome - stats.mExpenses >= 0 ? 'positive' : 'negative'} sub="This month, income minus expenses" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-white">Income vs Expenses</h3>
            <div className="flex gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Income</span>
              <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-400" /> Expenses</span>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ left: -12, right: 8, top: 8 }}>
                <defs>
                  <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#fb7185" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#fb7185" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} className="text-slate-400" />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} className="text-slate-400" />
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12, border: '1px solid rgb(203 213 225)' }} />
                <Area type="monotone" dataKey="income" stroke="#10b981" strokeWidth={2.5} fill="url(#gInc)" />
                <Area type="monotone" dataKey="expenses" stroke="#fb7185" strokeWidth={2.5} fill="url(#gExp)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Financial Health Score</h3>
          <div className="relative h-44">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart innerRadius="72%" outerRadius="110%" data={[{ value: health.score }]} startAngle={210} endAngle={-30}>
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar background={{ fill: 'currentColor', className: 'text-slate-100 dark:text-slate-800' }} dataKey="value" cornerRadius={20} fill={health.score >= 70 ? '#10b981' : health.score >= 50 ? '#f59e0b' : '#fb7185'} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold text-slate-900 dark:text-white">{health.score}</span>
              <span className="text-sm font-medium text-slate-500">{health.grade}</span>
            </div>
          </div>
          <Link to="/app/analytics" className="mt-2 flex items-center justify-center gap-1.5 text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
            See how it's calculated <ArrowRight size={15} />
          </Link>
          <div className="mt-4 space-y-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-500">Budget usage</span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {stats.budgetUsed > 0 ? `${Math.round((stats.budgetSpent / stats.budgetUsed) * 100)}%` : '—'}
              </span>
            </div>
            <Progress value={stats.budgetSpent} max={stats.budgetUsed || 1} />
            <p className="text-xs text-slate-400">
              {stats.budgetUsed > 0
                ? `${formatCurrency(stats.budgetSpent, currency)} of ${formatCurrency(stats.budgetUsed, currency)} in category budgets`
                : 'No budgets set for this month yet.'}
            </p>
          </div>
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Spending by Category</h3>
          {pieData.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">No expenses recorded yet.</p>
          ) : (
            <>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3} strokeWidth={0}>
                      {pieData.map((d) => <Cell key={d.name} fill={CATEGORY_COLORS[d.name] ?? '#64748b'} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5">
                {pieData.slice(0, 5).map((d) => (
                  <div key={d.name} className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[d.name] ?? '#64748b' }} />
                      {d.name}
                    </span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">{formatCurrency(d.value, currency)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-white">Recent Transactions</h3>
            <Link to="/app/transactions" className="flex items-center gap-1 text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {stats.recent.length === 0 ? (
            <EmptyState icon={<Wallet size={26} />} title="No transactions yet" body="Add your first transaction or load the demo data to see the dashboard come alive." action={<SeedButton small />} />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {stats.recent.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{t.description}</p>
                    <p className="text-xs text-slate-400">{t.category} • {formatDate(t.date)}</p>
                  </div>
                  <span className={`shrink-0 text-sm font-bold ${t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}>
                    {t.type === 'income' ? '+' : '−'}{formatCurrency(t.amount, currency)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-white">This Month's Spending Pace</h3>
            <Badge tone="sky">Cumulative</Badge>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={cumulative} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} labelFormatter={(l) => `Day ${l}`} contentStyle={{ borderRadius: 12 }} />
                <Area type="monotone" dataKey="cumulative" stroke="#06b6d4" strokeWidth={2.5} fill="#06b6d4" fillOpacity={0.12} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-semibold text-slate-900 dark:text-white">Needs Your Attention</h3>
          </div>
          <div className="space-y-3">
            {alerts.filter((a) => a.status === 'pending').slice(0, 2).map((a) => (
              <Link key={a.id} to="/app/fraud" className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 transition hover:shadow-sm dark:border-amber-500/30 dark:bg-amber-500/10">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-500" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">Unusual transaction flagged (risk: {a.risk_level})</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">{a.reason}</p>
                </div>
              </Link>
            ))}
            {budgets.filter((b) => b.month_key === monthKey()).map((b) => {
              const spent = categoryTotals(transactions, 'expense', monthKey())[b.category] ?? 0;
              const pct = (spent / b.amount) * 100;
              if (pct < 80) return null;
              return (
                <Link key={b.id} to="/app/budgets" className="flex items-start gap-3 rounded-xl border border-rose-200 bg-rose-50 p-3.5 transition hover:shadow-sm dark:border-rose-500/30 dark:bg-rose-500/10">
                  {pct >= 100 ? <AlertTriangle size={18} className="mt-0.5 shrink-0 text-rose-500" /> : <Info size={18} className="mt-0.5 shrink-0 text-rose-400" />}
                  <div>
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{b.category} budget {pct >= 100 ? 'exceeded' : 'nearly used'}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{Math.round(pct)}% of {formatCurrency(b.amount, currency)} spent this month.</p>
                  </div>
                </Link>
              );
            })}
            {alerts.filter((a) => a.status === 'pending').length === 0 && (
              <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                <CheckCircle2 size={18} className="text-emerald-500" />
                <p className="text-sm text-slate-600 dark:text-slate-300">No pending alerts — everything looks calm.</p>
              </div>
            )}
            <div className="flex gap-2 pt-1">
              <Link to="/app/fraud" className={`${btnGhost} flex-1`}><ShieldAlert size={16} /> Review alerts</Link>
              <Link to="/app/transactions" className={`${btnPrimary} flex-1`}><Plus size={16} /> Add transaction</Link>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}

function SeedButton({ small = false }: { small?: boolean }) {
  const { seedDemoData, transactions } = useData();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (transactions.length > 0 && !small) return null;
  return (
    <div>
      <button
        onClick={async () => { setBusy(true); setErr(''); const e = await seedDemoData(); setErr(e ?? ''); setBusy(false); }}
        disabled={busy}
        className={small ? btnGhost : btnPrimary}
      >
        <Upload size={16} /> {busy ? 'Loading demo data…' : 'Load Demo Data'}
      </button>
      {err && <p className="mt-2 text-xs text-rose-500">{err}</p>}
    </div>
  );
}
