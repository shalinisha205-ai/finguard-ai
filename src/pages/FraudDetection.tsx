import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ShieldAlert, ShieldCheck, RefreshCw, Search, Info, CircleCheck, CircleX } from 'lucide-react';
import { Card, PageHeader, Badge, Spinner, EmptyState, btnPrimary, btnGhost, Progress, Modal } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { formatCurrency, formatDate, relativeTime } from '@/lib/format';
import type { FraudAlert } from '@/lib/types';

const riskTone: Record<string, 'rose' | 'amber' | 'slate'> = {
  critical: 'rose', high: 'rose', medium: 'amber', low: 'slate',
};

export default function FraudDetection() {
  const { transactions, alerts, preferences, loading, runFraudScan, updateAlertStatus } = useData();
  const [scanning, setScanning] = useState(false);
  const [scanMsg, setScanMsg] = useState('');
  const [filter, setFilter] = useState<'all' | 'pending' | 'reviewed' | 'dismissed'>('all');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<FraudAlert | null>(null);

  const txById = useMemo(() => new Map(transactions.map((t) => [t.id, t])), [transactions]);
  const currency = preferences.currency;

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return alerts.filter((a) => {
      if (filter !== 'all' && a.status !== filter) return false;
      if (q) {
        const t = txById.get(a.transaction_id);
        if (!t || !t.description.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [alerts, filter, search, txById]);

  const counts = useMemo(() => ({
    total: alerts.length,
    pending: alerts.filter((a) => a.status === 'pending').length,
    highRisk: alerts.filter((a) => a.status === 'pending' && (a.risk_level === 'high' || a.risk_level === 'critical')).length,
  }), [alerts]);

  async function handleScan() {
    setScanning(true);
    setScanMsg('');
    const added = await runFraudScan();
    setScanMsg(added > 0 ? `Scan complete — ${added} new alert${added > 1 ? 's' : ''} flagged.` : 'Scan complete — no new anomalies found.');
    setScanning(false);
  }

  if (loading) return <Spinner label="Loading alerts…" />;

  return (
    <div>
      <PageHeader
        title="AI Fraud & Anomaly Detection"
        subtitle="Transparent rule-based monitoring of your transaction patterns"
        actions={
          <button onClick={handleScan} disabled={scanning} className={btnPrimary}>
            <RefreshCw size={16} className={scanning ? 'animate-spin' : ''} />
            {scanning ? 'Scanning…' : 'Run New Scan'}
          </button>
        }
      />

      <Card className="mb-6 flex items-start gap-3 border-sky-200 bg-sky-50 p-4 dark:border-sky-500/30 dark:bg-sky-500/10">
        <Info size={18} className="mt-0.5 shrink-0 text-sky-500" />
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Alerts highlight <b>potential anomalies</b> for your review — they are never confirmed fraud, and FinGuard
          never blocks, reverses, or executes any payment. Each alert shows its score, risk level and the exact
          reason it was flagged, so you always stay in control. The engine is rule-based in demo mode; a machine
          learning service can plug in later behind the same interface.
        </p>
      </Card>

      {scanMsg && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {scanMsg}
        </div>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">Total Alerts</p>
          <p className="mt-1 text-3xl font-bold text-slate-900 dark:text-white">{counts.total}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">Pending Review</p>
          <p className="mt-1 text-3xl font-bold text-amber-500">{counts.pending}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm font-medium text-slate-500">High / Critical Risk</p>
          <p className="mt-1 text-3xl font-bold text-rose-500">{counts.highRisk}</p>
        </Card>
      </div>

      <Card className="mb-5 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search flagged transactions…" className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white" />
          </div>
          <div className="flex rounded-xl border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            {(['all', 'pending', 'reviewed', 'dismissed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize transition ${filter === f ? 'bg-emerald-600 text-white' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'}`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {visible.length === 0 ? (
        <EmptyState
          icon={alerts.length === 0 ? <ShieldCheck size={26} /> : <ShieldAlert size={26} />}
          title={alerts.length === 0 ? 'No alerts yet' : 'Nothing here'}
          body={alerts.length === 0 ? 'Run a scan to analyze your transaction history for unusual patterns, duplicates and odd amounts.' : 'No alerts match this filter.'}
          action={alerts.length === 0 && transactions.length > 0 ? <button onClick={handleScan} className={btnPrimary}><RefreshCw size={16} /> Run Scan</button> : undefined}
        />
      ) : (
        <div className="space-y-3">
          {visible.map((a) => {
            const t = txById.get(a.transaction_id);
            return (
              <Card key={a.id} className="p-5 transition hover:shadow-md">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3">
                    <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${a.risk_level === 'high' || a.risk_level === 'critical' ? 'bg-rose-50 text-rose-500 dark:bg-rose-500/10' : 'bg-amber-50 text-amber-500 dark:bg-amber-500/10'}`}>
                      {a.status === 'dismissed' || a.status === 'reviewed' ? <ShieldCheck size={20} /> : <ShieldAlert size={20} />}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900 dark:text-white">{t ? t.description : 'Transaction'}</p>
                        <Badge tone={riskTone[a.risk_level]}>{a.risk_level.toUpperCase()} RISK</Badge>
                        <Badge tone={a.status === 'pending' ? 'sky' : 'emerald'}>{a.status}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{a.reason}</p>
                      <p className="mt-1.5 text-xs text-slate-400">
                        {t ? `${formatCurrency(t.amount, currency)} • ${t.category} • ${formatDate(t.date)}` : ''} • flagged {a.created_at ? relativeTime(a.created_at) : 'recently'}
                      </p>
                    </div>
                  </div>
                  <div className="flex w-full items-center gap-4 sm:w-auto">
                    <div className="min-w-[110px] flex-1">
                      <div className="mb-1 flex justify-between text-xs">
                        <span className="text-slate-400">Anomaly score</span>
                        <span className="font-bold text-slate-700 dark:text-slate-200">{a.score}/100</span>
                      </div>
                      <Progress value={a.score} max={100} />
                    </div>
                    <div className="flex gap-1.5">
                      {a.status === 'pending' && (
                        <>
                          <button onClick={() => updateAlertStatus(a.id, 'reviewed')} className="rounded-lg p-2 text-slate-400 hover:bg-emerald-50 hover:text-emerald-600 dark:hover:bg-emerald-500/10" title="Mark reviewed"><CircleCheck size={18} /></button>
                          <button onClick={() => updateAlertStatus(a.id, 'dismissed')} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800" title="Dismiss"><CircleX size={18} /></button>
                        </>
                      )}
                      <button onClick={() => setDetail(a)} className="rounded-lg px-3 py-2 text-xs font-semibold text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/10">Details</button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal open={detail !== null} onClose={() => setDetail(null)} title="Alert Details">
        {detail && (() => {
          const t = txById.get(detail.transaction_id);
          return (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-4 dark:bg-slate-800">
                <span className="text-slate-500">Anomaly score</span>
                <span className="text-2xl font-extrabold text-slate-900 dark:text-white">{detail.score}<span className="text-sm font-medium text-slate-400">/100</span></span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <DetailRow label="Risk level" value={<Badge tone={riskTone[detail.risk_level]}>{detail.risk_level.toUpperCase()}</Badge>} />
                <DetailRow label="Review status" value={<Badge tone={detail.status === 'pending' ? 'sky' : 'emerald'}>{detail.status}</Badge>} />
              </div>
              <DetailRow label="Detection reason" value={<p className="text-slate-700 dark:text-slate-200">{detail.reason}</p>} />
              {t && (
                <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <p className="mb-2 font-semibold text-slate-800 dark:text-slate-100">{t.description}</p>
                  <div className="grid grid-cols-2 gap-2 text-slate-500">
                    <span>Amount: <b className="text-slate-700 dark:text-slate-200">{formatCurrency(t.amount, currency)}</b></span>
                    <span>Type: <b className="text-slate-700 dark:text-slate-200">{t.type}</b></span>
                    <span>Category: <b className="text-slate-700 dark:text-slate-200">{t.category}</b></span>
                    <span>Date: <b className="text-slate-700 dark:text-slate-200">{formatDate(t.date)}</b></span>
                    <span className="col-span-2">Method: <b className="text-slate-700 dark:text-slate-200">{t.payment_method.replace('_', ' ')}</b></span>
                  </div>
                </div>
              )}
              <p className="rounded-xl bg-amber-50 p-3 text-xs leading-relaxed text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
                This is a potential anomaly surfaced for review, not confirmed fraud. Verify the charge with your bank or payment provider before acting. FinGuard never blocks or executes transactions.
              </p>
              <div className="flex gap-2">
                <button onClick={() => { updateAlertStatus(detail.id, 'reviewed'); setDetail(null); }} className={`${btnPrimary} flex-1`}>Mark Reviewed</button>
                <button onClick={() => { updateAlertStatus(detail.id, 'dismissed'); setDetail(null); }} className={`${btnGhost} flex-1`}>Dismiss</button>
              </div>
              <Link to="/app/transactions" className="block text-center text-xs font-semibold text-slate-400 hover:text-emerald-600">View all transactions</Link>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      {value}
    </div>
  );
}
