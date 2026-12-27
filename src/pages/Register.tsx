import { type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AuthShell, ErrorMessage, SubmitButton, useAuthForm, handleValidation, DemoButton } from './AuthShared';
import { Field, inputCls } from '@/components/ui';

export default function Register() {
  const { loading, setLoading, error, setError, navigate, signUp } = useAuthForm();

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const v = handleValidation(data, true);
    if (v) { setError(v); return; }
    setLoading(true); setError('');
    const { error: err } = await signUp(String(data.get('email')), String(data.get('password')), String(data.get('name')));
    if (err) { setError(err); setLoading(false); return; }
    navigate('/app/dashboard');
    form.reset();
  }

  return (
    <AuthShell
      title="Create your account"
      subtitle="Start your journey to smarter money decisions"
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-emerald-600 hover:underline dark:text-emerald-400">Sign in</Link></>}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <ErrorMessage message={error} />
        <Field label="Full name">
          <input name="name" type="text" required autoComplete="name" placeholder="Alex Morgan" className={inputCls} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className={inputCls} />
        </Field>
        <Field label="Password" hint="At least 6 characters.">
          <input name="password" type="password" required autoComplete="new-password" placeholder="••••••••" className={inputCls} />
        </Field>
        <SubmitButton loading={loading}>Create Account</SubmitButton>
      </form>
      <div className="my-6 flex items-center gap-3 text-xs text-slate-400">
        <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" /> or <span className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>
      <DemoButton />
    </AuthShell>
  );
}
