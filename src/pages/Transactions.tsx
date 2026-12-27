import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Search, Download, Pencil, Trash2, ArrowLeftRight, ArrowUpDown, Loader2 } from 'lucide-react';
import { Card, PageHeader, Modal, Field, inputCls, btnPrimary, btnGhost, btnDanger, EmptyState, Badge, Spinner, ErrorBanner } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { ALL_CATEGORIES, PAYMENT_METHODS, CATEGORY_COLORS, type Transaction, type TransactionType } from '@/lib/types';
import { formatCurrency, formatDate, todayISO, downloadCSV } from '@/lib/format';

type SortKey = 'date' | 'amount';

export default function Transactions() {
  const { transactions, preferences, loading, error, refresh, addTransaction, updateTransaction, deleteTransaction } = useData();
  const currency = preferences.currency;

  const [search, setSearch] = useState('');
  const [fCategory, setFCategory] = useState('all');
  const [fType, setFType] = useState('all');
  const [fFrom, setFFrom] = useState('');
  const [fTo, setFTo] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const rows = transactions.filter((t) => {
      if (q && !t.description.toLowerCase().includes(q) && !t.category.toLowerCase().includes(q) && !(t.notes ?? '').toLowerCase().includes(q)) return false;
      if (fCategory !== 'all' && t.category !== fCategory) return false;
      if (fType !== 'all' && t.type !== fType) return false;
      if (fFrom && t.date < fFrom) return false;
      if (fTo && t.date > fTo) return false;
      return true;
    });
    rows.sort((a, b) => {
      const cmp = sortKey === 'amount' ? a.amount - b.amount : a.date.localeCompare(b.date);
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return rows;
  }, [transactions, search, fCategory, fType, fFrom, fTo, sortKey, sortDir]);

  function openAdd() { setEditing(null); setFormError(''); setModalOpen(true); }
  function openEdit(t: Transaction) { setEditing(t); setFormError(''); setModalOpen(true); }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const description = String(fd.get('description') ?? '').trim();
    const amount = Number(fd.get('amount'));
    const category = String(fd.get('category') ?? '');
    const type = String(fd.get('type') ?? '') as TransactionType;
    const date = String(fd.get('date') ?? '');
    const payment_method = String(fd.get('payment_method') ?? 'card');
    const notes = String(fd.get('notes') ?? '').trim();
    if (description.length < 2) { setFormError('Please enter a description (at least 2 characters).'); return; }
    if (!Number.isFinite(amount) || amount <= 0) { setFormError('Amount must be a positive number.'); return; }
    if (!date) { setFormError('Please choose a date.'); return; }
    setSaving(true);
    const err = editing
      ? await updateTransaction(editing.id, { description, amount, category, type, date, payment_method, notes: notes || null })
      : await addTransaction({ description, amount, category, type, date, payment_method, notes: notes || null });
    setSaving(false);
    if (err) { setFormError(err); return; }
    setModalOpen(false);
  }

  async function onDelete(t: Transaction) {
    if (!window.confirm(`Delete "${t.description}" (${formatCurrency(t.amount, currency)})? This cannot be undone.`)) return;
    await deleteTransaction(t.id);
  }

  function exportCSV() {
    downloadCSV(`finguard-transactions-${todayISO()}.csv`, [
      ['Date', 'Description', 'Category', 'Type', 'Amount', 'Payment Method', 'Notes'],
      ...filtered.map((t) => [t.date, t.description, t.category, t.type, t.amount.toFixed(2), t.payment_method, t.notes ?? '']),
    ]);
  }

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortKey(key); setSortDir('desc'); }
  }

  if (loading) return <Spinner label="Loading transactions…" />;

  const totals = filtered.reduce(
    (acc, t) => { if (t.type === 'income') acc.inc += t.amount; else acc.exp += t.amount; return acc; },
    { inc: 0, exp: 0 },
  );

  return (
    <div>
      <PageHeader
        title="Transactions"
        subtitle={`${filtered.length} of ${transactions.length} transactions • In ${formatCurrency(totals.inc, currency)} / Out ${formatCurrency(totals.exp, currency)}`}
        actions={
          <>
            <button onClick={exportCSV} disabled={filtered.length === 0} className={btnGhost}><Download size={16} /> Export CSV</button>
            <button onClick={openAdd} className={btnPrimary}><Plus size={16} /> Add Transaction</button>
          </>
        }
      />

      {error && <div className="mb-4"><ErrorBanner message={error} onRetry={refresh} /></div>}

      <Card className="mb-5 p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className={`${inputCls} pl-9`} />
          </div>
          <select value={fCategory} onChange={(e) => setFCategory(e.target.value)} className={inputCls}>
            <option value="all">All categories</option>
            {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={fType} onChange={(e) => setFType(e.target.value)} className={inputCls}>
            <option value="all">All types</option>
            <option value="income">Income</option>
            <option value="expense">Expense</option>
          </select>
          <input type="date" value={fFrom} onChange={(e) => setFFrom(e.target.value)} className={inputCls} aria-label="From date" />
          <input type="date" value={fTo} onChange={(e) => setFTo(e.target.value)} className={inputCls} aria-label="To date" />
        </div>
        {(search || fCategory !== 'all' || fType !== 'all' || fFrom || fTo) && (
          <button
            onClick={() => { setSearch(''); setFCategory('all'); setFType('all'); setFFrom(''); setFTo(''); }}
            className="mt-3 text-xs font-semibold text-emerald-600 hover:underline dark:text-emerald-400"
          >
            Clear all filters
          </button>
        )}
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ArrowLeftRight size={26} />}
          title={transactions.length === 0 ? 'No transactions yet' : 'Nothing matches these filters'}
          body={transactions.length === 0 ? 'Add your first transaction to start tracking your money.' : 'Try loosening the search or filters to see more results.'}
          action={<button onClick={openAdd} className={btnPrimary}><Plus size={16} /> Add Transaction</button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-400 dark:border-slate-800">
                  <th className="px-5 py-3.5 font-semibold">Description</th>
                  <th className="px-5 py-3.5 font-semibold">Category</th>
                  <th className="cursor-pointer px-5 py-3.5 font-semibold" onClick={() => toggleSort('date')}>
                    <span className="inline-flex items-center gap-1">Date <ArrowUpDown size={12} className={sortKey === 'date' ? 'text-emerald-500' : 'text-slate-300'} /></span>
                  </th>
                  <th className="px-5 py-3.5 font-semibold">Method</th>
                  <th className="cursor-pointer px-5 py-3.5 text-right font-semibold" onClick={() => toggleSort('amount')}>
                    <span className="inline-flex items-center gap-1">Amount <ArrowUpDown size={12} className={sortKey === 'amount' ? 'text-emerald-500' : 'text-slate-300'} /></span>
                  </th>
                  <th className="px-5 py-3.5 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filtered.slice(0, 100).map((t) => (
                  <tr key={t.id} className="transition hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="max-w-[240px] px-5 py-3.5">
                      <p className="truncate font-medium text-slate-800 dark:text-slate-100">{t.description}</p>
                      {t.notes && <p className="truncate text-xs text-slate-400">{t.notes}</p>}
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: `${CATEGORY_COLORS[t.category] ?? '#64748b'}1a`, color: CATEGORY_COLORS[t.category] ?? '#64748b' }}>
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: CATEGORY_COLORS[t.category] ?? '#64748b' }} />
                        {t.category}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{formatDate(t.date)}</td>
                    <td className="px-5 py-3.5"><Badge>{t.payment_method.replace('_', ' ')}</Badge></td>
                    <td className={`whitespace-nowrap px-5 py-3.5 text-right font-bold ${t.type === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-200'}`}>
                      {t.type === 'income' ? '+' : '−'}{formatCurrency(t.amount, currency)}
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => openEdit(t)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800" title="Edit"><Pencil size={15} /></button>
                        <button onClick={() => onDelete(t)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10" title="Delete"><Trash2 size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length > 100 && (
            <p className="border-t border-slate-100 px-5 py-3 text-center text-xs text-slate-400 dark:border-slate-800">
              Showing the 100 most recent of {filtered.length} matching transactions — narrow the filters or export to CSV for the full list.
            </p>
          )}
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Transaction' : 'Add Transaction'}>
        <form onSubmit={onSubmit} className="space-y-4">
          {formError && <ErrorMessage message={formError} />}
          <Field label="Description">
            <input name="description" defaultValue={editing?.description ?? ''} placeholder="e.g. Grocery run" className={inputCls} required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount">
              <input name="amount" type="number" step="0.01" min="0.01" defaultValue={editing?.amount ?? ''} placeholder="0.00" className={inputCls} required />
            </Field>
            <Field label="Type">
              <select name="type" defaultValue={editing?.type ?? 'expense'} className={inputCls}>
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category">
              <select name="category" defaultValue={editing?.category ?? 'Food'} className={inputCls}>
                {ALL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field label="Payment method">
              <select name="payment_method" defaultValue={editing?.payment_method ?? 'card'} className={inputCls}>
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m.replace('_', ' ')}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Date">
            <input name="date" type="date" defaultValue={editing?.date ?? todayISO()} max={todayISO()} className={inputCls} required />
          </Field>
          <Field label="Notes (optional)">
            <textarea name="notes" defaultValue={editing?.notes ?? ''} rows={2} placeholder="Anything worth remembering…" className={inputCls} />
          </Field>
          <div className="flex gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className={`${btnGhost} flex-1`}>Cancel</button>
            <button type="submit" disabled={saving} className={`${btnPrimary} flex-1`}>
              {saving && <Loader2 size={16} className="animate-spin" />}
              {editing ? 'Save Changes' : 'Add Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function ErrorMessage({ message }: { message: string }) {
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
      {message}
    </div>
  );
}
