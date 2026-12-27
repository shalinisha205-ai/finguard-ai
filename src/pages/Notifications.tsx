import { useState } from 'react';
import { Bell, CheckCheck, Trash2, ShieldAlert, PiggyBank, CalendarClock, FileText, Info, MailOpen } from 'lucide-react';
import { Card, PageHeader, Badge, EmptyState, Spinner, btnGhost } from '@/components/ui';
import { useData } from '@/context/DataContext';
import { relativeTime } from '@/lib/format';
import type { NotificationType } from '@/lib/types';
import { cn } from '@/lib/cn';

const typeMeta: Record<NotificationType, { icon: typeof Info; cls: string; label: string }> = {
  fraud: { icon: ShieldAlert, cls: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300', label: 'Fraud alert' },
  budget: { icon: PiggyBank, cls: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300', label: 'Budget' },
  recurring: { icon: CalendarClock, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300', label: 'Recurring' },
  savings: { icon: PiggyBank, cls: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300', label: 'Savings' },
  report: { icon: FileText, cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: 'Report' },
  info: { icon: Info, cls: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300', label: 'Info' },
};

const FILTERS = ['all', 'unread', 'fraud', 'budget', 'savings', 'info'] as const;

export default function Notifications() {
  const { notifications, loading, markNotificationRead, markAllNotificationsRead, deleteNotification } = useData();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all');

  const visible = notifications.filter((n) => {
    if (filter === 'all') return true;
    if (filter === 'unread') return !n.is_read;
    return n.type === filter;
  });
  const unread = notifications.filter((n) => !n.is_read).length;

  if (loading) return <Spinner label="Loading notifications…" />;

  return (
    <div>
      <PageHeader
        title="Notifications"
        subtitle={`${unread} unread of ${notifications.length} total`}
        actions={
          <button onClick={markAllNotificationsRead} disabled={unread === 0} className={btnGhost}>
            <CheckCheck size={16} /> Mark all read
          </button>
        }
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold capitalize transition ${filter === f ? 'bg-emerald-600 text-white' : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:ring-slate-700'}`}
          >
            {f}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Bell size={26} />}
          title={notifications.length === 0 ? 'No notifications yet' : 'Nothing matches this filter'}
          body="Budget warnings, fraud alerts, savings milestones and report availability will appear here."
        />
      ) : (
        <div className="space-y-3">
          {visible.map((n) => {
            const meta = typeMeta[n.type] ?? typeMeta.info;
            const Icon = meta.icon;
            return (
              <Card key={n.id} className={cn('p-4 transition', !n.is_read && 'border-l-4 border-l-emerald-500')}>
                <div className="flex items-start gap-3.5">
                  <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', meta.cls)}>
                    <Icon size={19} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className={cn('text-sm', n.is_read ? 'font-medium text-slate-600 dark:text-slate-300' : 'font-bold text-slate-900 dark:text-white')}>{n.title}</p>
                      {!n.is_read && <Badge tone="emerald">New</Badge>}
                    </div>
                    {n.body && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{n.body}</p>}
                    <p className="mt-1.5 text-xs text-slate-400">{n.created_at ? relativeTime(n.created_at) : ''} • {meta.label}</p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    {!n.is_read && (
                      <button onClick={() => markNotificationRead(n.id, true)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-emerald-600 dark:hover:bg-slate-800" title="Mark read">
                        <MailOpen size={16} />
                      </button>
                    )}
                    <button onClick={() => deleteNotification(n.id)} className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-500 dark:hover:bg-rose-500/10" title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
