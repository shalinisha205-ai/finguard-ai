import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { AuthShell, ErrorMessage } from './AuthShared';
import { Field, inputCls, btnPrimary } from '@/components/ui';
import { Loader2, MailCheck } from 'lucide-react';

export default function ForgotPassword() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get('email') ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError('Please enter a valid email address.'); return; }
    setLoading(true); setError('');
    const { error: err } = await supabase.auth.resetPasswordForEmail(email);
    if (err) { setError(err.message); setLoading(false); return; }
    setSent(true); setLoading(false);
  }

  return (
    <AuthShell
      title="Reset your password"
      subtitle="We'll email you a secure reset link"
      footer={<Link to="/login" className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400">Back to sign in</Link>}
    >
      {sent ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center dark:border-emerald-500/30 dark:bg-emerald-500/10">
          <MailCheck size={36} className="text-emerald-500" />
          <p className="font-semibold text-emerald-800 dark:text-emerald-200">Check your inbox</p>
          <p className="text-sm text-emerald-700 dark:text-emerald-300">If an account exists for that email, a password reset link is on its way.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <ErrorMessage message={error} />
          <Field label="Email">
            <input name="email" type="email" required placeholder="you@example.com" className={inputCls} />
          </Field>
          <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
            {loading && <Loader2 size={16} className="animate-spin" />}
            Send Reset Link
          </button>
        </form>
      )}
    </AuthShell>
  );
}
