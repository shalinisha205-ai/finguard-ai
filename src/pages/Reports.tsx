import { useMemo, useState } from 'react';
import { FileText, Download, ChevronLeft, ChevronRight, Lightbulb, ShieldAlert, PiggyBank } from 'lucide-react';
import { Card, PageHeader, Badge, btnPrimary, btnGhost, EmptyState } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { formatCurrency, monthKey, monthLabel, addMonths, todayISO, downloadCSV } from '@/lib/format';
import { categoryTotals, sumBy, inMonth, round2, generateInsights, financialHealth } from '@/lib/analytics';
import { CATEGORY_COLORS } from '@/lib/types';

export default function Reports() {
  const { transactions, budgets, goals, alerts, preferences, loading } = useData();
  const currency = preferences.currency;
  const [month, setMonth] = useState(monthKey());
  const [generated, setGenerated] = useState(false);

  const report = useMemo(() => {
    const rows = transactions.filter((t) => inMonth(t, month));
    const income = sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount);
    const expenses = sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
    const catTotals = categoryTotals(transactions, 'expense', month);
    const monthBudgets = budgets.filter((b) => b.month_key === month);
    const monthAlerts = alerts.filter((a) => {
      const created = a.created_at?.slice(0, 7);
      return created === month;
    });
    return {
      rows, income, expenses, savings: income - expenses,
      catTotals, monthBudgets, monthAlerts,
      insights: generateInsights(transactions, budgets, goals, month),
      health: financialHealth(transactions, budgets, goals, month),
      txCount: rows.length,
    };
  }, [transactions, budgets, goals, alerts, month]);

  function download() {
    const lines: string[][] = [
      ['FinGuard Monthly Financial Report'],
      ['Period', monthLabel(month)],
      ['Generated', new Date().toLocaleString('en-US')],
      [],
      ['Summary', 'Amount (USD)'],
      ['Total Income', report.income.toFixed(2)],
      ['Total Expenses', report.expenses.toFixed(2)],
      ['Net Savings', report.savings.toFixed(2)],
      ['Savings Rate', report.income > 0 ? `${Math.round((report.savings / report.income) * 100)}%` : 'n/a'],
      ['Transactions', String(report.txCount)],
      ['Financial Health Score', `${report.health.score}/100 (${report.health.grade})`],
      [],
      ['Category', 'Spent (USD)'],
      ...Object.entries(report.catTotals).sort((a, b) => b[1] - a[1]).map(([c, v]) => [c, v.toFixed(2)]),
      [],
      ['Budget', 'Limit (USD)', 'Spent (USD)', 'Status'],
      ...report.monthBudgets.map((b) => {
        const spent = report.catTotals[b.category] ?? 0;
        return [b.category, b.amount.toFixed(2), spent.toFixed(2), spent > b.amount ? 'Over budget' : 'Within budget'];
      }),
      [],
      ['Anomaly Alerts', 'Risk Level', 'Score', 'Reason'],
      ...report.monthAlerts.map((a) => [a.status, a.risk_level, String(a.score), a.reason]),
      [],
      ['Insights'],
      ...report.insights.map((i) => [i.title, i.body]),
      [],
      ['Disclaimer', 'Demo analytics generated from user-entered data. Not financial advice.'],
    ];
    downloadCSV(`finguard-report-${month}.csv`, lines);
  }

  if (loading) return null;
  const hasData = report.txCount > 0 || report.monthBudgets.length > 0;

  return (
    <div>
      <PageHeader
        title="Financial Reports"
        subtitle="Downloadable monthly reports generated from your data"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <button onClick={() => setMonth(addMonths(month, -1))} className="p-2.5 text-slate-400 hover:text-slate-600" aria-label="Previous month"><ChevronLeft size={16} /></button>
              <span className="min-w-[120px] text-center text-sm font-semibold text-slate-700 dark:text-slate-200">{monthLabel(month)}</span>
              <button onClick={() => setMonth(addMonths(month, 1))} disabled={month >= monthKey()} className="p-2.5 text-slate-400 hover:text-slate-600 disabled:opacity-30" aria-label="Next month"><ChevronRight size={16} /></button>
            </div>
            <button onClick={download} disabled={!hasData} className={btnPrimary}><Download size={16} /> Download Report</button>
          </div>
        }
      />

      {!hasData ? (
        <EmptyState
          icon={<FileText size={26} />}
          title={`Nothing to report for ${monthLabel(month)}`}
          body="Once you have transactions or budgets in a month, a full report is generated here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 bg-gradient-to-r from-slate-50 to-emerald-50/50 p-6 dark:border-slate-800 dark:from-slate-900 dark:to-emerald-500/5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white"><FileText size={22} /></div>
                <div>
                  <p className="text-lg font-bold text-slate-900 dark:text-white">Monthly Report — {monthLabel(month)}</p>
                  <p className="text-sm text-slate-500">{report.txCount} transactions • generated {formatDate(todayISO())}</p>
                </div>
              </div>
              <Badge tone="emerald">Health {report.health.score}/100</Badge>
            </div>
          </div>

          <div className="grid gap-4 p-6 sm:grid-cols-3">
            <ReportStat label="Total Income" value={formatCurrency(report.income, currency)} tone="text-emerald-600" />
            <ReportStat label="Total Expenses" value={formatCurrency(report.expenses, currency)} tone="text-rose-500" />
            <ReportStat label="Net Savings" value={formatCurrency(report.savings, currency)} tone={report.savings >= 0 ? 'text-emerald-600' : 'text-rose-500'} sub={report.income > 0 ? `${Math.round((report.savings / report.income) * 100)}% savings rate` : undefined} />
          </div>

          <div className="grid gap-6 border-t border-slate-100 p-6 dark:border-slate-800 lg:grid-cols-2">
            <section>
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><PiggyBank size={17} className="text-emerald-600" /> Category-wise spending</h3>
              {Object.keys(report.catTotals).length === 0 ? (
                <p className="text-sm text-slate-400">No expenses recorded this month.</p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(report.catTotals).sort((a, b) => b[1] - a[1]).map(([cat, v]) => (
                    <div key={cat} className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ background: CATEGORY_COLORS[cat] ?? '#64748b' }} />{cat}
                      </span>
                      <span className="font-semibold text-slate-800 dark:text-slate-100">{formatCurrency(v, currency)}</span>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="mb-3 mt-6 font-semibold text-slate-900 dark:text-white">Budget performance</h3>
              {report.monthBudgets.length === 0 ? (
                <p className="text-sm text-slate-400">No budgets were set for this month.</p>
              ) : (
                <div className="space-y-2 text-sm">
                  {report.monthBudgets.map((b) => {
                    const spent = report.catTotals[b.category] ?? 0;
                    return (
                      <div key={b.id} className="flex items-center justify-between">
                        <span className="text-slate-600 dark:text-slate-300">{b.category}</span>
                        <Badge tone={spent > b.amount ? 'rose' : 'emerald'}>
                          {formatCurrency(spent, currency)} / {formatCurrency(b.amount, currency)}
                        </Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section>
              <h3 className="mb-3 flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><ShieldAlert size={17} className="text-amber-500" /> Anomaly alerts ({report.monthAlerts.length})</h3>
              {report.monthAlerts.length === 0 ? (
                <p className="text-sm text-slate-400">No anomaly alerts were raised this month.</p>
              ) : (
                <div className="space-y-2">
                  {report.monthAlerts.slice(0, 5).map((a) => (
                    <div key={a.id} className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={a.risk_level === 'high' || a.risk_level === 'critical' ? 'rose' : 'amber'}>{a.risk_level} • {a.score}/100</Badge>
                        <span className="text-xs text-slate-400">{a.status}</span>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{a.reason}</p>
                    </div>
                  ))}
                </div>
              )}

              <h3 className="mb-3 mt-6 flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Lightbulb size={17} className="text-amber-500" /> Insights</h3>
              <div className="space-y-2">
                {report.insights.length === 0 && <p className="text-sm text-slate-400">No notable observations for this month.</p>}
                {report.insights.map((i) => (
                  <div key={i.id} className="rounded-xl border border-slate-100 p-3 dark:border-slate-800">
                    <p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{i.title}</p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{i.body}</p>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 p-4 text-xs text-slate-400 dark:border-slate-800 dark:bg-slate-900">
            <span>Demo analytics generated from your entered data — not financial advice, and not a credit assessment.</span>
            <button onClick={download} className={btnGhost}><Download size={15} /> Export as CSV</button>
          </div>
        </Card>
      )}
    </div>
  );
}

function ReportStat({ label, value, tone, sub }: { label: string; value: string; tone: string; sub?: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 p-4 dark:bg-slate-800">
      <p className="text-sm text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-400">{sub}</p>}
    </div>
  );
}

function formatDate(d: string): string {
  return new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
}
