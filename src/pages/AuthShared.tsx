import { useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldCheck, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Field, inputCls, btnPrimary } from '@/components/ui';

export function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: ReactNode; footer: ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-slate-950">
      <div className="hidden w-1/2 flex-col justify-between bg-slate-950 p-12 text-slate-100 lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
            <ShieldCheck size={20} />
          </div>
          <span className="text-xl font-bold">FinGuard</span>
        </Link>
        <div>
          <h2 className="max-w-md text-3xl font-bold leading-snug">Take Control of Your Money. Think Smarter. Spend Better.</h2>
          <p className="mt-4 max-w-md leading-relaxed text-slate-400">
            Intelligent budgeting, anomaly detection and an AI assistant — all working from your own transaction data.
          </p>
          <div className="mt-8 grid max-w-md grid-cols-3 gap-4">
            {[['$24.3k', 'Avg. balance tracked'], ['4.2k', 'Transactions analyzed'], ['98%', 'Alerts explained']].map(([v, l]) => (
              <div key={l} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <p className="text-xl font-bold text-emerald-400">{v}</p>
                <p className="mt-1 text-xs text-slate-400">{l}</p>
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-slate-600">Demo analytics — not financial advice. No real bank connections.</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
                <ShieldCheck size={20} />
              </div>
              <span className="text-xl font-bold text-slate-900 dark:text-white">FinGuard</span>
            </Link>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{title}</h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</div>
        </div>
      </div>
    </div>
  );
}

export function ErrorMessage({ message }: { message: string }) {
  if (!message) return null;
  return (
    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
      {message}
    </div>
  );
}

export function SubmitButton({ loading, children }: { loading: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={loading} className={`${btnPrimary} w-full`}>
      {loading && <Loader2 size={16} className="animate-spin" />}
      {children}
    </button>
  );
}

export function useAuthForm() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const { signIn, signUp, signInDemo } = useAuth();
  return { loading, setLoading, error, setError, navigate, signIn, signUp, signInDemo };
}

export function handleValidation(form: FormData, needName: boolean): string {
  const email = String(form.get('email') ?? '');
  const password = String(form.get('password') ?? '');
  const name = String(form.get('name') ?? '');
  if (needName && name.trim().length < 2) return 'Please enter your name (at least 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Please enter a valid email address.';
  if (password.length < 6) return 'Password must be at least 6 characters.';
  return '';
}

export function DemoButton() {
  const { loading, setLoading, navigate, signInDemo } = useAuthForm();
  async function handleClick() {
    setLoading(true);
    const { error } = await signInDemo();
    if (!error) navigate('/app/dashboard');
    else setLoading(false);
  }
  return (
    <button type="button" onClick={handleClick} disabled={loading} className="w-full rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20">
      {loading ? <Loader2 size={16} className="mx-auto animate-spin" /> : 'Explore with the demo account'}
    </button>
  );
}

export function LoginPage() {
  const { loading, setLoading, error, setError, navigate, signIn } = useAuthForm();
  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const v = handleValidation(data, false);
    if (v) { setError(v); return; }
    setLoading(true); setError('');
    const { error: err } = await signIn(String(data.get('email')), String(data.get('password')));
    if (err) { setError(err); setLoading(false); return; }
    navigate('/app/dashboard');
    form.reset();
  }
  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your FinGuard account"
      footer={<>New here? <Link to="/register" className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400">Create an account</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <ErrorMessage message={error} />
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={inputCls} />
        </Field>
        <Field label="Password">
          <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" className={inputCls} />
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-sm font-medium text-emerald-600 hover:underline dark:text-emerald-400">Forgot password?</Link>
        </div>
        <SubmitButton loading={loading}>Sign In</SubmitButton>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /> or <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>
      <DemoButton />
    </AuthShell>
  );
}
