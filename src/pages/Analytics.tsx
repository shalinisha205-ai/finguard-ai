import { useMemo, useState } from 'react';
import {
  BarChart3, TrendingUp, FlaskConical, HeartPulse, ArrowUpRight, ArrowDownRight, SlidersHorizontal,
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from 'recharts';
import { Card, PageHeader, StatCard, Badge, Progress, Spinner } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, monthLabel, monthKey } from '@/lib/format';
import { categoryTotals, monthlySeries, financialHealth, spendingPredictions, round2 } from '@/lib/analytics';
import { ALL_CATEGORIES, CATEGORY_COLORS } from '@/lib/types';

export default function Analytics() {
  const { transactions, budgets, goals, preferences, loading } = useData();
  const { user } = useAuth();
  const currency = preferences.currency;
  const [simSpend, setSimSpend] = useState<Record<string, number>>({});

  const mk = monthKey();
  const prevMk = useMemo(() => {
    const [y, m] = mk.split('-').map(Number);
    return `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}`;
  }, [mk]);

  const cur = useMemo(() => categoryTotals(transactions, 'expense', mk), [transactions, mk]);
  const prev = useMemo(() => categoryTotals(transactions, 'expense', prevMk), [transactions, prevMk]);
  const series = useMemo(() => monthlySeries(transactions, 6).map((m) => ({
    month: new Date(`${m.key}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' }),
    income: round2(m.income),
    expenses: round2(m.expenses),
    savings: round2(m.savings),
  })), [transactions]);
  const predictions = useMemo(() => spendingPredictions(transactions), [transactions]);
  const health = useMemo(() => financialHealth(transactions, budgets, goals), [transactions, budgets, goals]);
  const mExpenses = Object.values(cur).reduce((a, b) => a + b, 0);
  const pExpenses = Object.values(prev).reduce((a, b) => a + b, 0);

  const name = (user?.user_metadata as { display_name?: string } | undefined)?.display_name ?? 'Your';

  // What-if simulator: hypothetical adjusted spending per category (default = actual)
  const simulatedTotal = Object.entries(cur).reduce((a, [cat, v]) => a + (simSpend[cat] ?? v), 0);
  const actualTotal = mExpenses;

  if (loading) return <Spinner label="Crunching your numbers…" />;

  const compareRows = ALL_CATEGORIES
    .filter((c) => (cur[c] ?? 0) > 0 || (prev[c] ?? 0) > 0)
    .map((c) => {
      const now = cur[c] ?? 0;
      const before = prev[c] ?? 0;
      const delta = now - before;
      return { category: c, now, before, delta, pct: before > 0 ? (delta / before) * 100 : null };
    })
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  return (
    <div>
      <PageHeader title="Spending Analytics" subtitle="Trends, comparisons, predictions and your financial health — all estimated from your data" />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label={`Spent in ${monthLabel(mk)}`} value={formatCurrency(mExpenses, currency)} icon={<BarChart3 size={20} />} tone="negative"
          sub={pExpenses > 0 ? `${mExpenses > pExpenses ? '↑' : '↓'} vs ${formatCurrency(pExpenses, currency)} last month` : undefined} />
        <StatCard label="Avg. Monthly Spending (6 mo)" value={formatCurrency(series.reduce((a, m) => a + m.expenses, 0) / (series.length || 1), currency)} icon={<TrendingUp size={20} />} />
        <StatCard label="Financial Health" value={`${health.score}/100 — ${health.grade}`} icon={<HeartPulse size={20} />} tone={health.score >= 70 ? 'positive' : health.score >= 50 ? 'warning' : 'negative'} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Income, Expenses & Savings (6 months)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={series} margin={{ left: -12, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="income" name="Income" fill="#10b981" radius={[5, 5, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#fb7185" radius={[5, 5, 0, 0]} />
                <Bar dataKey="savings" name="Savings" fill="#06b6d4" radius={[5, 5, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Savings Trend</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={series} margin={{ left: -12, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                <Line type="monotone" dataKey="savings" name="Net savings" stroke="#10b981" strokeWidth={3} dot={{ r: 4, fill: '#10b981' }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h3 className="mb-1 font-semibold text-slate-900 dark:text-white">{monthLabel(mk)} vs {monthLabel(prevMk)} by category</h3>
        <p className="mb-4 text-sm text-slate-500">Category-level spending changes between the two most recent months.</p>
        {compareRows.length === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Not enough data to compare yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
                  <th className="py-3 pr-4 font-semibold">Category</th>
                  <th className="px-4 py-3 text-right font-semibold">{monthLabel(prevMk)}</th>
                  <th className="px-4 py-3 text-right font-semibold">{monthLabel(mk)}</th>
                  <th className="px-4 py-3 text-right font-semibold">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {compareRows.map((r) => (
                  <tr key={r.category}>
                    <td className="py-3 pr-4">
                      <span className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-200">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[r.category] ?? '#64748b' }} />
                        {r.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-slate-500">{formatCurrency(r.before, currency)}</td>
                    <td className="px-4 py-3 text-right font-semibold text-slate-800 dark:text-slate-100">{formatCurrency(r.now, currency)}</td>
                    <td className="px-4 py-3 text-right">
                      {r.pct === null ? (
                        <Badge tone="emerald">new</Badge>
                      ) : Math.abs(r.delta) < 1 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <span className={`inline-flex items-center gap-1 font-semibold ${r.delta > 0 ? 'text-rose-500' : 'text-emerald-600'}`}>
                          {r.delta > 0 ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
                          {formatCurrency(Math.abs(r.delta), currency)} ({Math.abs(Math.round(r.pct))}%)
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-1 flex items-center gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">Smart Spending Predictions</h3>
            <Badge tone="amber">Estimates</Badge>
          </div>
          <p className="mb-4 text-sm text-slate-500">Projected month-end totals based on your spending pace so far. Clearly labeled estimates — not guarantees.</p>
          {predictions.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">No spending recorded yet this month.</p>
          ) : (
            <div className="space-y-3.5">
              {predictions.slice(0, 6).map((p) => (
                <div key={p.category}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{p.category}</span>
                    <span className="font-semibold text-slate-800 dark:text-slate-100">~{formatCurrency(p.estimated, currency)}</span>
                  </div>
                  <Progress value={p.basis} max={p.estimated || 1} />
                  <p className="mt-1 text-xs text-slate-400">{formatCurrency(p.basis, currency)} spent so far</p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Category Mix (this month)</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={Object.entries(cur).filter(([, v]) => v > 0).map(([name, value]) => ({ name, value: round2(value) }))}
                  dataKey="value" nameKey="name" outerRadius={95} innerRadius={50} paddingAngle={2} strokeWidth={0}
                >
                  {Object.entries(cur).map(([c]) => <Cell key={c} fill={CATEGORY_COLORS[c] ?? '#64748b'} />)}
                </Pie>
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="mt-6 p-5">
        <h3 className="font-semibold text-slate-900 dark:text-white">Financial Health Score — How It's Calculated</h3>
        <p className="mt-1 text-sm text-slate-500">
          {name === 'Your' ? 'This' : `${name}'s`} score is an explainable measure of money-management habits — it is <b>not a credit score</b> and is not shared with anyone.
        </p>
        <div className="mt-5 space-y-4">
          {health.factors.map((f) => (
            <div key={f.label}>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-200">{f.label}</span>
                <span className="font-semibold text-slate-500">{f.points} / {f.max} pts</span>
              </div>
              <Progress value={f.points} max={f.max} className="h-2" />
              <p className="mt-1 text-xs text-slate-400">{f.detail}</p>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6 p-5">
        <div className="mb-1 flex items-center gap-2">
          <SlidersHorizontal size={18} className="text-emerald-600" />
          <h3 className="font-semibold text-slate-900 dark:text-white">What-If Budget Simulator</h3>
          <Badge tone="sky">Hypothetical</Badge>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Adjust category spending to see how the changes would affect this month's total. Nothing is saved — pure simulation.
        </p>
        {mExpenses === 0 ? (
          <p className="py-8 text-center text-sm text-slate-400">Add expenses this month to use the simulator.</p>
        ) : (
          <>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {Object.entries(cur).filter(([, v]) => v > 0).map(([cat, v]) => (
                <div key={cat}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{cat}</span>
                    <span className={`font-semibold ${simSpend[cat] !== undefined && simSpend[cat] !== v ? 'text-amber-600' : 'text-slate-500'}`}>
                      {formatCurrency(simSpend[cat] ?? v, currency)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(v * 2, 100)}
                    step={1}
                    value={simSpend[cat] ?? v}
                    onChange={(e) => setSimSpend((s) => ({ ...s, [cat]: Number(e.target.value) }))}
                    className="w-full accent-emerald-600"
                    aria-label={`Simulated ${cat} spending`}
                  />
                </div>
              ))}
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
              <div className="text-sm">
                <p className="text-slate-500">Simulated total</p>
                <p className={`text-2xl font-extrabold ${simulatedTotal > actualTotal ? 'text-rose-500' : 'text-emerald-600'}`}>
                  {formatCurrency(simulatedTotal, currency)}
                </p>
              </div>
              <div className="text-sm text-slate-500">
                <p>vs actual {formatCurrency(actualTotal, currency)}</p>
                <p className={simulatedTotal <= actualTotal ? 'text-emerald-600' : 'text-rose-500'}>
                  {simulatedTotal === actualTotal
                    ? 'No changes yet'
                    : `${simulatedTotal > actualTotal ? '+' : '−'}${formatCurrency(Math.abs(simulatedTotal - actualTotal), currency)} ${simulatedTotal > actualTotal ? 'more' : 'less'} than actual`}
                </p>
              </div>
              <button onClick={() => setSimSpend({})} className="text-sm font-semibold text-emerald-600 hover:underline dark:text-emerald-400">Reset</button>
            </div>
            <div className="mt-4 h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={Object.entries(cur).filter(([, v]) => v > 0).map(([cat, v]) => ({
                    category: cat,
                    actual: round2(v),
                    simulated: round2(simSpend[cat] ?? v),
                  }))}
                  margin={{ left: -12, right: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                  <XAxis dataKey="category" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} interval={0} angle={-20} dy={8} height={40} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="actual" name="Actual" fill="#94a3b8" radius={[5, 5, 0, 0]} />
                  <Bar dataKey="simulated" name="Simulated" fill="#10b981" radius={[5, 5, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
