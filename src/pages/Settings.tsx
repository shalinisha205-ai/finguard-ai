import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings as SettingsIcon, Sun, Moon, LogOut, Database, RefreshCw, Download, Upload } from 'lucide-react';
import { Card, PageHeader, Field, inputCls, btnPrimary, btnGhost, btnDanger, Spinner } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { useAuth, DEMO_EMAIL, DEMO_PASSWORD } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { downloadCSV, todayISO } from '@/lib/format';

export default function Settings() {
  const { preferences, updatePreferences, transactions, budgets, goals, refresh, seedDemoData, loading } = useData();
  const { user, signOut } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState('');

  async function onSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    setSaving(true); setMsg('');
    await updatePreferences({
      display_name: String(fd.get('display_name') ?? '').trim() || null,
      currency: String(fd.get('currency') ?? 'USD'),
      monthly_income_goal: Number(fd.get('monthly_income_goal')) || null,
      anomaly_sensitivity: String(fd.get('anomaly_sensitivity') ?? 'balanced') as 'low' | 'balanced' | 'high',
    });
    setSaving(false);
    setMsg('Settings saved.');
  }

  async function rescan() {
    setBusy('scan');
    const { supabase } = await import('@/lib/supabase');
    await supabase.from('fraud_alerts').delete().eq('status', 'pending');
    await refresh();
    setBusy('');
    setMsg('Pending alerts cleared. Run a fresh scan from the Fraud Detection page.');
  }

  async function loadDemo() {
    setBusy('demo');
    const err = await seedDemoData();
    setBusy('');
    setMsg(err ? `Could not load demo data: ${err}` : 'Demo data loaded.');
  }

  function exportAll() {
    downloadCSV(`finguard-all-transactions-${todayISO()}.csv`, [
      ['Date', 'Description', 'Category', 'Type', 'Amount', 'Payment Method', 'Notes'],
      ...transactions.map((t) => [t.date, t.description, t.category, t.type, t.amount.toFixed(2), t.payment_method, t.notes ?? '']),
    ]);
  }

  if (loading) return <Spinner />;

  return (
    <div>
      <PageHeader title="Settings" subtitle="Preferences, data controls and account" />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><SettingsIcon size={18} className="text-emerald-600" /> General Preferences</h3>
          {msg && <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{msg}</p>}
          <form onSubmit={onSave} className="mt-5 space-y-4">
            <Field label="Display name">
              <input name="display_name" defaultValue={preferences.display_name ?? ''} placeholder="Your name" className={inputCls} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Currency">
                <select name="currency" defaultValue={preferences.currency} className={inputCls}>
                  {['USD', 'EUR', 'GBP', 'INR', 'CAD', 'AUD', 'JPY'].map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Monthly income goal (optional)">
                <input name="monthly_income_goal" type="number" min="0" step="0.01" defaultValue={preferences.monthly_income_goal ?? ''} placeholder="e.g. 5000" className={inputCls} />
              </Field>
            </div>
            <Field label="Anomaly sensitivity" hint="Higher sensitivity flags more potential anomalies, including smaller deviations.">
              <select name="anomaly_sensitivity" defaultValue={preferences.anomaly_sensitivity} className={inputCls}>
                <option value="low">Low — only the most obvious anomalies</option>
                <option value="balanced">Balanced (recommended)</option>
                <option value="high">High — flag more potential issues</option>
              </select>
            </Field>
            <button type="submit" disabled={saving} className={`${btnPrimary} w-full`}>{saving ? 'Saving…' : 'Save Preferences'}</button>
          </form>
        </Card>

        <div className="space-y-6">
          <Card className="p-6">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Sun size={18} className="text-amber-500" /><Moon size={18} className="text-sky-500" /> Appearance</h3>
            <p className="mt-2 text-sm text-slate-500">Currently using <b className="text-slate-700 dark:text-slate-200">{theme} mode</b>.</p>
            <button onClick={toggleTheme} className={`${btnGhost} mt-4`}>
              Switch to {theme === 'light' ? 'dark' : 'light'} mode
            </button>
          </Card>

          <Card className="p-6">
            <h3 className="flex items-center gap-2 font-semibold text-slate-900 dark:text-white"><Database size={18} className="text-emerald-600" /> Data</h3>
            <p className="mt-2 text-sm text-slate-500">
              {transactions.length} transactions, {budgets.length} budgets and {goals.length} savings goals are stored securely for your account.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={exportAll} disabled={transactions.length === 0} className={btnGhost}><Download size={15} /> Export all transactions</button>
              <button onClick={loadDemo} disabled={busy === 'demo'} className={btnGhost}><Upload size={15} /> {busy === 'demo' ? 'Loading…' : 'Load demo dataset'}</button>
              <button onClick={async () => { setBusy('sync'); await refresh(); setBusy(''); }} className={btnGhost}><RefreshCw size={15} className={busy === 'sync' ? 'animate-spin' : ''} /> Sync now</button>
            </div>
            <button onClick={rescan} disabled={busy === 'scan'} className={`${btnDanger} mt-3`}>
              Clear pending fraud alerts
            </button>
            <p className="mt-3 text-xs text-slate-400">
              Demo account: {DEMO_EMAIL} / {DEMO_PASSWORD} — useful for presentations.
            </p>
          </Card>

          <Card className="p-6">
            <h3 className="font-semibold text-slate-900 dark:text-white">Account</h3>
            <p className="mt-2 text-sm text-slate-500">Signed in as <b className="text-slate-700 dark:text-slate-200">{user?.email}</b>.</p>
            <button onClick={async () => { await signOut(); navigate('/'); }} className={`${btnDanger} mt-4`}>
              <LogOut size={15} /> Sign Out
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
}
