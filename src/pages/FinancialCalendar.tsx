import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays, TrendingUp, RefreshCw, PiggyBank } from 'lucide-react';
import { Card, PageHeader, Badge, EmptyState } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { formatCurrency, monthKey, monthLabel, addMonths, todayISO } from '@/lib/format';
import { detectSubscriptions, round2 } from '@/lib/analytics';
import { CATEGORY_COLORS } from '@/lib/types';

interface DayEvent { kind: 'income' | 'expense' | 'recurring' | 'contribution' | 'budget'; label: string; amount?: number; detail?: string }

const kindStyle: Record<DayEvent['kind'], string> = {
  income: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  expense: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  recurring: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  contribution: 'bg-teal-50 text-teal-700 dark:bg-teal-500/15 dark:text-teal-300',
  budget: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function FinancialCalendar() {
  const { transactions, budgets, contributions, goals, preferences, loading } = useData();
  const currency = preferences.currency;
  const [month, setMonth] = useState(monthKey());
  const [selected, setSelected] = useState<string | null>(null);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, DayEvent[]>();
    const push = (date: string, ev: DayEvent) => {
      const arr = map.get(date) ?? [];
      arr.push(ev);
      map.set(date, arr);
    };

    for (const t of transactions) {
      push(t.date, t.type === 'income'
        ? { kind: 'income', label: t.description, amount: t.amount, detail: `Income • ${t.category}` }
        : { kind: 'expense', label: t.description, amount: t.amount, detail: `Expense • ${t.category}` });
    }

    const [y, m] = month.split('-').map(Number);
    const daysInMonth = new Date(y, m, 0).getDate();
    for (const s of detectSubscriptions(transactions)) {
      const day = Number(s.lastDate.slice(8, 10));
      if (day <= daysInMonth) {
        const date = `${month}-${String(day).padStart(2, '0')}`;
        push(date, {
          kind: 'recurring', label: s.merchant, amount: s.amount,
          detail: `Recurring ${s.frequency} • ${s.count} charges detected`,
        });
      }
    }

    for (const c of contributions) push(c.date, { kind: 'contribution', label: 'Savings contribution', amount: c.amount, detail: goalName(c.goal_id) });
    for (const g of goals) {
      if (g.target_date && g.target_date.startsWith(month) && g.status === 'active') {
        push(g.target_date, { kind: 'budget', label: `Goal deadline: ${g.name}`, detail: 'Savings goal target date' });
      }
    }
    // month-start budget reminder
    push(`${month}-01`, { kind: 'budget', label: 'New month — check budgets', detail: 'Review category limits for the month ahead' });

    function goalName(id: string): string {
      return goals.find((g) => g.id === id)?.name ?? 'Savings goal';
    }
    return map;
  }, [transactions, budgets, contributions, goals, month]);

  const grid = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const firstDow = new Date(y, m - 1, 1).getDay();
    const daysInMonth = new Date(y, m, 0).getDate();
    const cells: (string | null)[] = Array(firstDow).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(`${month}-${String(d).padStart(2, '0')}`);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [month]);

  const monthEvents = useMemo(() => {
    const out: { date: string; ev: DayEvent }[] = [];
    for (const [date, evs] of eventsByDate) {
      if (date.startsWith(month)) for (const ev of evs) out.push({ date, ev });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date));
  }, [eventsByDate, month]);

  if (loading) return null;

  const today = todayISO();
  const upcoming = monthEvents.filter(({ date }) => date >= today).slice(0, 8);

  return (
    <div>
      <PageHeader
        title="Financial Calendar"
        subtitle={`${monthLabel(month)} • income dates, recurring charges, contributions and reminders`}
        actions={
          <div className="flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <button onClick={() => setMonth(addMonths(month, -1))} className="p-2.5 text-slate-400 hover:text-slate-600" aria-label="Previous month"><ChevronLeft size={16} /></button>
            <span className="min-w-[130px] text-center text-sm font-semibold text-slate-700 dark:text-slate-200">{monthLabel(month)}</span>
            <button onClick={() => setMonth(addMonths(month, 1))} className="p-2.5 text-slate-400 hover:text-slate-600" aria-label="Next month"><ChevronRight size={16} /></button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        {([['income', 'Income'], ['expense', 'Expenses'], ['recurring', 'Recurring'], ['contribution', 'Contributions'], ['budget', 'Reminders']] as const).map(([k, l]) => (
          <span key={k} className={`rounded-full px-3 py-1 text-xs font-semibold ${kindStyle[k]}`}>{l}</span>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-5 lg:col-span-2">
          <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-semibold text-slate-400">
            {WEEKDAYS.map((d) => <div key={d} className="py-1">{d.slice(0, 1)}</div>)}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1.5">
            {grid.map((date, i) => {
              if (!date) return <div key={`e${i}`} className="min-h-[64px] rounded-lg bg-slate-50/50 dark:bg-slate-900/40" />;
              const evs = eventsByDate.get(date) ?? [];
              const isToday = date === today;
              const day = Number(date.slice(8, 10));
              return (
                <button
                  key={date}
                  onClick={() => setSelected(date)}
                  className={`min-h-[64px] rounded-lg border p-1.5 text-left align-top transition hover:border-emerald-400 ${isToday ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-500/5' : 'border-slate-100 dark:border-slate-800'}`}
                >
                  <span className={`text-xs font-semibold ${isToday ? 'text-emerald-600' : 'text-slate-500'}`}>{day}</span>
                  <div className="mt-1 space-y-0.5">
                    {evs.slice(0, 2).map((ev, j) => (
                      <span key={j} className={`block truncate rounded px-1 py-0.5 text-[10px] font-medium ${kindStyle[ev.kind]}`}>
                        {ev.amount !== undefined ? `${ev.kind === 'income' ? '+' : '−'}${formatCurrency(ev.amount, currency)}` : ev.label}
                      </span>
                    ))}
                    {evs.length > 2 && <span className="block text-[10px] text-slate-400">+{evs.length - 2} more</span>}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-slate-900 dark:text-white">
              {selected ? `Events on ${selected}` : 'Upcoming this month'}
            </h3>
            {(() => {
              const rows = selected ? monthEvents.filter(({ date }) => date === selected) : upcoming;
              if (rows.length === 0) return <p className="py-6 text-center text-sm text-slate-400">Nothing scheduled. {selected && <button onClick={() => setSelected(null)} className="font-semibold text-emerald-600 hover:underline">Back to upcoming</button>}</p>;
              return (
                <div className="space-y-2.5">
                  {!selected && <button onClick={() => setSelected(today)} className="text-xs font-semibold text-emerald-600 hover:underline">Show today only</button>}
                  {rows.map(({ date, ev }, i) => (
                    <div key={i} className="flex items-start justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{ev.label}</p>
                        <p className="text-xs text-slate-400">{date.slice(8, 10)} {monthLabel(month).slice(0, 3)} • {ev.detail ?? ev.kind}</p>
                      </div>
                      {ev.amount !== undefined && (
                        <span className={`shrink-0 text-sm font-bold ${ev.kind === 'income' || ev.kind === 'contribution' ? 'text-emerald-600' : 'text-slate-600 dark:text-slate-300'}`}>
                          {ev.kind === 'income' ? '+' : ev.kind === 'contribution' ? '' : '−'}{formatCurrency(ev.amount, currency)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              );
            })()}
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 font-semibold text-slate-900 dark:text-white">Detected Recurring Payments</h3>
            {(() => {
              const subs = detectSubscriptions(transactions);
              if (subs.length === 0) return <p className="py-6 text-center text-sm text-slate-400">No recurring patterns detected yet. Subscriptions appear here after a few months of data.</p>;
              return (
                <div className="space-y-2.5">
                  {subs.slice(0, 6).map((s) => (
                    <div key={s.merchant} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 dark:bg-slate-800">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{s.merchant}</p>
                        <p className="text-xs text-slate-400 capitalize">{s.frequency} • {s.count} charges • {s.category}</p>
                      </div>
                      <Badge tone="sky">{formatCurrency(s.amount, currency)}</Badge>
                    </div>
                  ))}
                  <p className="pt-1 text-xs text-slate-400">Detected from repeating transactions with similar amounts and dates. Shown for awareness only — FinGuard never charges or cancels anything.</p>
                </div>
              );
            })()}
          </Card>
        </div>
      </div>
    </div>
  );
}
