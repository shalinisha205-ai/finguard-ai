import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { User as UserIcon, LogOut, Wallet, Bell, ShieldCheck, Pencil } from 'lucide-react';
import { Card, PageHeader, Field, inputCls, btnPrimary, btnGhost, Spinner, StatCard } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { useAuth } from '@/context/AuthContext';
import { formatCurrency, formatDate } from '@/lib/format';

export default function Profile() {
  const { user, signOut } = useAuth();
  const { transactions, goals, preferences, updatePreferences, loading } = useData();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(preferences.display_name ?? (user?.user_metadata as { display_name?: string } | undefined)?.display_name ?? '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');

  if (loading) return <Spinner />;

  const email = user?.email ?? '';
  const joined = user?.created_at ? formatDate(user.created_at.slice(0, 10)) : '—';
  const balance = transactions.reduce((acc, t) => acc + (t.type === 'income' ? t.amount : -t.amount), 0);

  async function onSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true); setMsg('');
    await updatePreferences({ display_name: name.trim() });
    // also persist to auth metadata so the sidebar picks it up after reload
    const { supabase } = await import('@/lib/supabase');
    await supabase.auth.updateUser({ data: { display_name: name.trim() } });
    setSaving(false);
    setEditing(false);
    setMsg('Profile updated.');
  }

  return (
    <div>
      <PageHeader title="My Profile" subtitle="Your account details and activity snapshot" />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-1">
          <div className="flex flex-col items-center text-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-2xl font-extrabold text-white">
              {(name || email).slice(0, 1).toUpperCase()}
            </div>
            <h2 className="mt-4 text-lg font-bold text-slate-900 dark:text-white">{name || 'My Account'}</h2>
            <p className="text-sm text-slate-500">{email}</p>
            <p className="mt-1 text-xs text-slate-400">Member since {joined}</p>
            <div className="mt-5 flex gap-2">
              <button onClick={() => setEditing((v) => !v)} className={editing ? btnGhost : btnPrimary}>
                <Pencil size={15} /> {editing ? 'Cancel' : 'Edit Profile'}
              </button>
              <button onClick={async () => { await signOut(); navigate('/'); }} className={btnGhost}>
                <LogOut size={15} /> Sign Out
              </button>
            </div>
          </div>

          {editing && (
            <form onSubmit={onSave} className="mt-6 space-y-4 border-t border-slate-100 pt-5 dark:border-slate-800">
              {msg && <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">{msg}</p>}
              <Field label="Display name">
                <input value={name} onChange={(e) => setName(e.target.value)} className={inputCls} placeholder="Your name" />
              </Field>
              <button type="submit" disabled={saving} className={`${btnPrimary} w-full`}>{saving ? 'Saving…' : 'Save Changes'}</button>
            </form>
          )}

          <div className="mt-6 space-y-2.5 border-t border-slate-100 pt-5 text-sm dark:border-slate-800">
            <p className="flex items-center gap-2 text-slate-500"><ShieldCheck size={15} className="text-emerald-500" /> Password stored hashed by Supabase Auth</p>
            <p className="flex items-center gap-2 text-slate-500"><Bell size={15} className="text-emerald-500" /> {preferences.anomaly_sensitivity} anomaly sensitivity</p>
            <p className="flex items-center gap-2 text-slate-500"><Wallet size={15} className="text-emerald-500" /> Display currency: {preferences.currency}</p>
          </div>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Lifetime Balance" value={formatCurrency(balance, preferences.currency)} icon={<Wallet size={20} />} tone={balance >= 0 ? 'positive' : 'negative'} />
            <StatCard label="Transactions Logged" value={String(transactions.length)} icon={<UserIcon size={20} />} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <StatCard label="Active Savings Goals" value={String(goals.filter((g) => g.status === 'active').length)} icon={<Wallet size={20} />} tone="positive" />
            <StatCard label="Display Name" value={name || 'Not set'} icon={<UserIcon size={20} />} />
          </div>

          <Card className="p-5">
            <h3 className="font-semibold text-slate-900 dark:text-white">Account Security</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-500 dark:text-slate-400">
              <li className="flex items-start gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-500" /> Your password is never stored in plain text — authentication is handled by Supabase with industry-standard hashing.</li>
              <li className="flex items-start gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-500" /> All financial records are isolated to your account at the database level; no other user can read them.</li>
              <li className="flex items-start gap-2"><ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-500" /> FinGuard never asks for bank credentials and never executes payments.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
