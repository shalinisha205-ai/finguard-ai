import { useMemo, useState, type FormEvent } from 'react';
import { Plus, PiggyBank, Trash2, Pencil, ChevronLeft, ChevronRight, AlertTriangle, TrendingDown } from 'lucide-react';
import { Card, PageHeader, Modal, Field, inputCls, btnPrimary, btnGhost, btnDanger, Progress, Badge, Spinner, EmptyState } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { formatCurrency, monthKey, monthLabel, addMonths } from '@/lib/format';
import { categoryTotals, monthlySeries, round2 } from '@/lib/analytics';
import { EXPENSE_CATEGORIES, CATEGORY_COLORS } from '@/lib/types';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

export default function Budgets() {
  const { transactions, budgets, preferences, loading, setBudget, deleteBudget } = useData();
  const [month, setMonth] = useState(monthKey());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<{ id: string; category: string; amount: number } | null>(null);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const currency = preferences.currency;

  const monthBudgets = useMemo(() => budgets.filter((b) => b.month_key === month), [budgets, month]);
  const spentByCategory = useMemo(() => categoryTotals(transactions, 'expense', month), [transactions, month]);

  const unbudgeted = useMemo(() => {
    const withBudget = new Set(monthBudgets.map((b) => b.category));
    return EXPENSE_CATEGORIES.filter((c) => !withBudget.has(c) && (spentByCategory[c] ?? 0) > 0);
  }, [monthBudgets, spentByCategory]);

  const totalBudget = monthBudgets.reduce((a, b) => a + b.amount, 0);
  const totalSpent = monthBudgets.reduce((a, b) => a + (spentByCategory[b.category] ?? 0), 0);
  const comparison = useMemo(() =>
    monthlySeries(transactions, 6).map((m) => ({
      month: new Date(`${m.key}-01T00:00:00`).toLocaleDateString('en-US', { month: 'short' }),
      budget: monthBudgets.reduce((a, b) => a + b.amount, 0) * (m.key === month ? 1 : 0),
      spent: round2(m.expenses),
    })), [transactions, monthBudgets, month]);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const category = String(fd.get('category') ?? '');
    const amount = Number(fd.get('amount'));
    if (!category) { setFormError('Choose a category.'); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setFormError('Limit must be a positive number.'); return; }
    setSaving(true);
    const err = await setBudget(month, category, amount);
    setSaving(false);
    if (err) { setFormError(err); return; }
    setModalOpen(false);
  }

  if (loading) return <Spinner label="Loading budgets…" />;

  return (
    <div>
      <PageHeader
        title="Budget Planner"
        subtitle={`${monthLabel(month)} • ${monthBudgets.length} category budget${monthBudgets.length === 1 ? '' : 's'}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
              <button onClick={() => setMonth(addMonths(month, -1))} className="p-2.5 text-slate-400 hover:text-slate-600" aria-label="Previous month"><ChevronLeft size={16} /></button>
              <span className="min-w-[110px] text-center text-sm font-semibold text-slate-700 dark:text-slate-200">{monthLabel(month)}</span>
              <button onClick={() => setMonth(addMonths(month, 1))} disabled={month >= monthKey()} className="p-2.5 text-slate-400 hover:text-slate-600 disabled:opacity-30" aria-label="Next month"><ChevronRight size={16} /></button>
            </div>
            <button onClick={() => { setEditing(null); setFormError(''); setModalOpen(true); }} className={btnPrimary}><Plus size={16} /> Set Budget</button>
          </div>
        }
      />

      {monthBudgets.length > 0 && (
        <Card className="mb-6 p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold text-slate-900 dark:text-white">Total for {monthLabel(month)}</h3>
            <Badge tone={totalSpent > totalBudget ? 'rose' : totalSpent > totalBudget * 0.8 ? 'amber' : 'emerald'}>
              {Math.round((totalSpent / (totalBudget || 1)) * 100)}% used
            </Badge>
          </div>
          <Progress value={totalSpent} max={totalBudget || 1} className="h-3" />
          <div className="mt-3 flex flex-wrap justify-between gap-2 text-sm text-slate-500">
            <span>Spent <b className="text-slate-800 dark:text-slate-100">{formatCurrency(totalSpent, currency)}</b></span>
            <span>{totalSpent <= totalBudget
              ? <>Remaining <b className="text-emerald-600">{formatCurrency(totalBudget - totalSpent, currency)}</b></>
              : <><b className="text-rose-500">{formatCurrency(totalSpent - totalBudget, currency)} over</b></>}
            </span>
            <span>Budget <b className="text-slate-800 dark:text-slate-100">{formatCurrency(totalBudget, currency)}</b></span>
          </div>
        </Card>
      )}

      {monthBudgets.length === 0 ? (
        <EmptyState
          icon={<PiggyBank size={26} />}
          title={`No budgets for ${monthLabel(month)}`}
          body="Set category limits to get progress bars, warnings, and budget-aware insights."
          action={<button onClick={() => { setEditing(null); setModalOpen(true); }} className={btnPrimary}><Plus size={16} /> Set Budget</button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {monthBudgets.map((b) => {
            const spent = spentByCategory[b.category] ?? 0;
            const pct = (spent / b.amount) * 100;
            const remaining = b.amount - spent;
            const over = remaining < 0;
            return (
              <Card key={b.id} className={`p-5 ${pct >= 100 ? 'border-rose-300 dark:border-rose-500/50' : pct >= 80 ? 'border-amber-300 dark:border-amber-500/50' : ''}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full" style={{ background: CATEGORY_COLORS[b.category] ?? '#64748b' }} />
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-white">{b.category}</p>
                      <p className="text-xs text-slate-400">Limit {formatCurrency(b.amount, currency)}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => { setEditing({ id: b.id, category: b.category, amount: b.amount }); setFormError(''); setModalOpen(true); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Edit"><Pencil size={14} /></button>
                    <button onClick={async () => { if (window.confirm(`Delete the ${b.category} budget for ${monthLabel(month)}?`)) await deleteBudget(b.id); }} className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10" title="Delete"><Trash2 size={14} /></button>
                  </div>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="text-slate-500">{formatCurrency(spent, currency)} spent</span>
                    <span className={`font-semibold ${over ? 'text-rose-500' : 'text-emerald-600'}`}>
                      {over ? `${formatCurrency(-remaining, currency)} over` : `${formatCurrency(remaining, currency)} left`}
                    </span>
                  </div>
                  <Progress value={spent} max={b.amount} />
                  {pct >= 80 && (
                    <p className={`mt-2.5 flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium ${pct >= 100 ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300' : 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300'}`}>
                      {pct >= 100 ? <AlertTriangle size={13} /> : <TrendingDown size={13} />}
                      {pct >= 100 ? 'Budget exceeded — review this category.' : `Careful — ${Math.round(pct)}% of this budget is used.`}
                    </p>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {unbudgeted.length > 0 && (
        <Card className="mt-6 p-5">
          <h3 className="font-semibold text-slate-900 dark:text-white">Spending without a budget this month</h3>
          <p className="mt-1 text-sm text-slate-500">You spent money in these categories but haven't set a limit yet.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {unbudgeted.map((c) => (
              <button key={c} onClick={() => { setEditing(null); setFormError(''); setModalOpen(true); }} className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-3.5 py-1.5 text-sm font-medium text-slate-600 transition hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-700 dark:text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ background: CATEGORY_COLORS[c] }} />
                {c} — {formatCurrency(spentByCategory[c] ?? 0, currency)}
              </button>
            ))}
          </div>
        </Card>
      )}

      {monthBudgets.length > 0 && (
        <Card className="mt-6 p-5">
          <h3 className="mb-4 font-semibold text-slate-900 dark:text-white">Monthly Spending Comparison</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparison} margin={{ left: -12, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-slate-200 dark:text-slate-800" vertical={false} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatCurrency(Number(v), currency)} contentStyle={{ borderRadius: 12 }} />
                <Bar dataKey="spent" name="Spent" fill="#10b981" radius={[6, 6, 0, 0]} />
                <Bar dataKey="budget" name="Budget (selected month)" fill="#94a3b8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.category} Budget` : `Set Budget for ${monthLabel(month)}`}>
        <form onSubmit={onSubmit} className="space-y-4">
          {formError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{formError}</div>}
          <Field label="Category" hint={editing ? 'Category is fixed when editing — delete and recreate to change it.' : undefined}>
            <select name="category" defaultValue={editing?.category ?? ''} disabled={!!editing} className={inputCls} required>
              <option value="" disabled>Choose a category…</option>
              {EXPENSE_CATEGORIES.map((c) => {
                const existing = monthBudgets.find((b) => b.category === c && (!editing || b.id !== editing.id));
                return <option key={c} value={c} disabled={!!existing}>{c}{existing ? ' (already set)' : ''}</option>;
              })}
            </select>
          </Field>
          <Field label="Monthly limit">
            <input name="amount" type="number" step="0.01" min="0.01" defaultValue={editing?.amount ?? ''} placeholder="e.g. 500" className={inputCls} required />
          </Field>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button type="submit" disabled={saving} className={`${btnPrimary} flex-1`}>{saving ? 'Saving…' : 'Save Budget'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
