import { useMemo, useState, type FormEvent } from 'react';
import { Target, Plus, Trash2, PlusCircle, CalendarClock } from 'lucide-react';
import { Card, PageHeader, Modal, Field, inputCls, btnPrimary, btnGhost, Progress, Badge, Spinner, EmptyState, StatCard } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { formatCurrency, formatDate, todayISO, daysUntil } from '@/lib/format';

export default function SavingsGoals() {
  const { goals, contributions, preferences, loading, addGoal, contribute, deleteGoal } = useData();
  const currency = preferences.currency;
  const [createOpen, setCreateOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [contributeFor, setContributeFor] = useState<string | null>(null);
  const [contribError, setContribError] = useState('');
  const [contribBusy, setContribBusy] = useState(false);

  const activeGoals = goals.filter((g) => g.status !== 'archived');
  const totals = useMemo(() => ({
    saved: activeGoals.reduce((a, g) => a + g.current_amount, 0),
    target: activeGoals.reduce((a, g) => a + g.target_amount, 0),
  }), [activeGoals]);

  const contribsByGoal = useMemo(() => {
    const map = new Map<string, typeof contributions>();
    for (const c of contributions) {
      const arr = map.get(c.goal_id) ?? [];
      arr.push(c);
      map.set(c.goal_id, arr);
    }
    return map;
  }, [contributions]);

  function estimatedCompletion(g: typeof activeGoals[number]): string | null {
    const contribs = contribsByGoal.get(g.id) ?? [];
    if (contribs.length < 2) return null;
    const sorted = [...contribs].sort((a, b) => a.date.localeCompare(b.date));
    const spanDays = Math.max(1, (new Date(sorted[sorted.length - 1].date).getTime() - new Date(sorted[0].date).getTime()) / 86400000);
    const perDay = g.current_amount / spanDays;
    if (perDay <= 0) return null;
    const remaining = g.target_amount - g.current_amount;
    if (remaining <= 0) return 'Complete';
    const days = Math.ceil(remaining / perDay);
    const eta = new Date();
    eta.setDate(eta.getDate() + days);
    return eta.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  }

  async function onCreate(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const target = Number(fd.get('target_amount'));
    const targetDate = String(fd.get('target_date') ?? '');
    const notes = String(fd.get('notes') ?? '').trim();
    const monthly = Number(fd.get('monthly_contribution') ?? 0);
    if (name.length < 2) { setFormError('Give your goal a name (at least 2 characters).'); return; }
    if (!Number.isFinite(target) || target <= 0) { setFormError('Target amount must be a positive number.'); return; }
    if (targetDate && new Date(targetDate) < new Date(todayISO())) { setFormError('Target date cannot be in the past.'); return; }
    setSaving(true);
    const err = await addGoal({
      name, target_amount: target, target_date: targetDate || null, notes: notes || null,
      monthly_contribution: Number.isFinite(monthly) && monthly > 0 ? monthly : undefined,
    });
    setSaving(false);
    if (err) { setFormError(err); return; }
    setCreateOpen(false);
  }

  async function onContribute(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const amount = Number(fd.get('amount'));
    const note = String(fd.get('note') ?? '').trim();
    if (!Number.isFinite(amount) || amount <= 0) { setContribError('Contribution must be a positive number.'); return; }
    setContribBusy(true);
    const err = await contribute(contributeFor!, amount, note);
    setContribBusy(false);
    if (err) { setContribError(err); return; }
    setContributeFor(null);
  }

  if (loading) return <Spinner label="Loading goals…" />;

  return (
    <div>
      <PageHeader
        title="Savings Goals"
        subtitle="Track progress toward the things that matter to you"
        actions={<button onClick={() => { setFormError(''); setCreateOpen(true); }} className={btnPrimary}><Plus size={16} /> New Goal</button>}
      />

      {activeGoals.length > 0 && (
        <div className="mb-6 grid gap-4 sm:grid-cols-3">
          <StatCard label="Total Saved" value={formatCurrency(totals.saved, currency)} icon={<Target size={20} />} tone="positive" />
          <StatCard label="Combined Target" value={formatCurrency(totals.target, currency)} icon={<Target size={20} />} />
          <StatCard label="Overall Progress" value={`${Math.round((totals.saved / (totals.target || 1)) * 100)}%`} icon={<Target size={20} />} />
        </div>
      )}

      {activeGoals.length === 0 ? (
        <EmptyState
          icon={<Target size={26} />}
          title="No savings goals yet"
          body="Create a goal for your emergency fund, a new laptop, travel — anything you're saving toward."
          action={<button onClick={() => setCreateOpen(true)} className={btnPrimary}><Plus size={16} /> Create Your First Goal</button>}
        />
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {activeGoals.map((g) => {
            const pct = Math.min(100, Math.round((g.current_amount / g.target_amount) * 100));
            const done = g.current_amount >= g.target_amount;
            const eta = estimatedCompletion(g);
            const dl = g.target_date ? daysUntil(g.target_date) : null;
            const contribCount = (contribsByGoal.get(g.id) ?? []).length;
            return (
              <Card key={g.id} className="flex flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{g.name}</p>
                    <p className="text-xs text-slate-400">{formatCurrency(g.current_amount, currency)} of {formatCurrency(g.target_amount, currency)}</p>
                  </div>
                  <button
                    onClick={async () => {
                      if (window.confirm(`Delete the "${g.name}" goal and its contribution history?`)) await deleteGoal(g.id);
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10"
                    title="Delete goal"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <div className="mt-4">
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className={`font-bold ${done ? 'text-emerald-600' : 'text-slate-800 dark:text-slate-100'}`}>{pct}%</span>
                    {done
                      ? <Badge tone="emerald">Goal reached!</Badge>
                      : <span className="text-slate-400">{formatCurrency(g.target_amount - g.current_amount, currency)} to go</span>}
                  </div>
                  <Progress value={g.current_amount} max={g.target_amount} className="h-3" />
                </div>
                <div className="mt-4 space-y-1.5 text-xs text-slate-500">
                  {g.target_date && (
                    <p className="flex items-center gap-1.5">
                      <CalendarClock size={13} /> Target {formatDate(g.target_date)}
                      {dl !== null && !done && (dl >= 0 ? ` — ${dl} day${dl === 1 ? '' : 's'} left` : ' — date passed')}
                    </p>
                  )}
                  {eta && !done && <p>Estimated completion at your current pace: <b className="text-slate-700 dark:text-slate-200">{eta}</b> (estimate)</p>}
                  <p>{contribCount} contribution{contribCount === 1 ? '' : 's'} logged</p>
                  {g.notes && <p className="italic text-slate-400">"{g.notes}"</p>}
                </div>
                <div className="mt-auto pt-4">
                  <button onClick={() => { setContributeFor(g.id); setContribError(''); }} disabled={done} className={`${btnGhost} w-full`}>
                    <PlusCircle size={16} /> {done ? 'Completed' : 'Add Contribution'}
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create Savings Goal">
        <form onSubmit={onCreate} className="space-y-4">
          {formError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{formError}</div>}
          <Field label="Goal name"><input name="name" placeholder="e.g. Emergency Fund" className={inputCls} required /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target amount"><input name="target_amount" type="number" step="0.01" min="0.01" placeholder="e.g. 5000" className={inputCls} required /></Field>
            <Field label="Target date"><input name="target_date" type="date" min={todayISO()} className={inputCls} /></Field>
          </div>
          <Field label="Initial contribution (optional)" hint="Logged today.">
            <input name="monthly_contribution" type="number" step="0.01" min="0" placeholder="0.00" className={inputCls} />
          </Field>
          <Field label="Notes (optional)"><textarea name="notes" rows={2} placeholder="What is this goal for?" className={inputCls} /></Field>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setCreateOpen(false)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button type="submit" disabled={saving} className={`${btnPrimary} flex-1`}>{saving ? 'Creating…' : 'Create Goal'}</button>
          </div>
        </form>
      </Modal>

      <Modal open={contributeFor !== null} onClose={() => setContributeFor(null)} title="Add Contribution">
        <form onSubmit={onContribute} className="space-y-4">
          {contribError && <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">{contribError}</div>}
          <Field label="Amount"><input name="amount" type="number" step="0.01" min="0.01" placeholder="0.00" className={inputCls} required autoFocus /></Field>
          <Field label="Note (optional)"><input name="note" placeholder="e.g. Monthly transfer" className={inputCls} /></Field>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setContributeFor(null)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button type="submit" disabled={contribBusy} className={`${btnPrimary} flex-1`}>{contribBusy ? 'Saving…' : 'Add Contribution'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
