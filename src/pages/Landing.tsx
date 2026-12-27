import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck, ArrowLeftRight, Bot, PiggyBank, Target, BarChart3, ShieldAlert,
  CalendarDays, FileText, Sparkles, Lock, Eye, EyeOff, TrendingUp, CheckCircle2, Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { btnPrimary, btnGhost } from '@/components/ui';

const features = [
  { icon: ArrowLeftRight, title: 'Smart Transactions', desc: 'Log, search, filter and export every transaction with instant category insights.' },
  { icon: ShieldAlert, title: 'AI Fraud Detection', desc: 'Anomaly scoring flags unusual amounts, duplicates and suspicious patterns with clear reasons.' },
  { icon: Bot, title: 'FinBot Assistant', desc: 'Ask questions about your money in plain language and get answers from your real data.' },
  { icon: PiggyBank, title: 'Budget Planner', desc: 'Category-wise monthly budgets with progress bars and early-warning alerts.' },
  { icon: Target, title: 'Savings Goals', desc: 'Set targets, add contributions and watch estimated completion dates move closer.' },
  { icon: BarChart3, title: 'Spending Analytics', desc: 'Trends, comparisons and predictions that estimate where this month is heading.' },
  { icon: CalendarDays, title: 'Financial Calendar', desc: 'Income dates, recurring bills and reminders on one clear timeline.' },
  { icon: FileText, title: 'Report Generator', desc: 'Downloadable monthly reports with spending, budgets, alerts and insights.' },
];

const howItWorks = [
  { step: '1', title: 'Create your account', desc: 'Sign up in seconds — or use the demo account to explore instantly.' },
  { step: '2', title: 'Log your transactions', desc: 'Record income and expenses with categories and payment methods.' },
  { step: '3', title: 'Let the engines work', desc: 'Anomaly detection, budgets, insights and predictions update automatically.' },
  { step: '4', title: 'Decide with confidence', desc: 'Review alerts, adjust budgets, and grow your savings with FinBot at your side.' },
];

export default function Landing() {
  const { signInDemo, user } = useAuth();
  const navigate = useNavigate();

  async function handleDemo() {
    const { error } = await signInDemo();
    if (!error) navigate('/app/dashboard');
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-slate-950/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500 text-slate-950">
              <ShieldCheck size={20} />
            </div>
            <span className="text-xl font-bold">FinGuard</span>
          </div>
          <div className="flex items-center gap-2">
            {user ? (
              <Link to="/app/dashboard" className={btnPrimary}>Open Dashboard</Link>
            ) : (
              <>
                <Link to="/login" className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:bg-white/5">Sign in</Link>
                <Link to="/register" className={btnPrimary}>Get Started</Link>
              </>
            )}
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[900px] -translate-x-1/2 rounded-full bg-emerald-500/15 blur-3xl" />
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-2 lg:py-24">
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Sparkles size={13} /> AI-powered personal finance
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.15] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Take Control of Your Money.{' '}
              <span className="bg-gradient-to-r from-emerald-300 to-teal-400 bg-clip-text text-transparent">
                Think Smarter. Spend Better.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-400">
              Your intelligent financial companion for smarter budgeting, transaction monitoring
              and better financial decisions.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={btnPrimary}>
                Get Started — It's Free <TrendingUp size={17} />
              </Link>
              <button onClick={handleDemo} className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10">
                <Eye size={16} /> Try Live Demo
              </button>
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-500">
              <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-400" /> No bank connection needed</span>
              <span className="flex items-center gap-1.5"><CheckCircle2 size={15} className="text-emerald-400" /> Your data stays yours</span>
            </div>
          </div>

          <div className="relative">
            <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-slate-900 to-slate-900/60 p-5 shadow-2xl shadow-emerald-500/5">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-slate-400">Total Balance</p>
                  <p className="text-2xl font-bold">$24,318.40</p>
                </div>
                <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300">+12.4% this month</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-800/70 p-3.5">
                  <p className="text-xs text-slate-400">Income</p>
                  <p className="text-lg font-bold text-emerald-400">$5,150</p>
                </div>
                <div className="rounded-2xl bg-slate-800/70 p-3.5">
                  <p className="text-xs text-slate-400">Expenses</p>
                  <p className="text-lg font-bold text-rose-400">$3,268</p>
                </div>
              </div>
              <div className="mt-3 rounded-2xl bg-slate-800/70 p-4">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-300">Spending vs budget</span>
                  <span className="text-slate-400">68%</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-slate-700">
                  <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-emerald-400 to-teal-400" />
                </div>
              </div>
              <div className="mt-3 space-y-2">
                {[
                  ['Grocery run', 'Food', '-$86.20'],
                  ['Monthly salary', 'Salary', '+$4,200.00'],
                  ['Electronics store purchase', 'Flagged', '-$1,450.00'],
                ].map(([d, c, a]) => (
                  <div key={d} className="flex items-center justify-between rounded-xl bg-slate-800/50 px-3.5 py-2.5 text-sm">
                    <div className="flex items-center gap-3">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg ${c === 'Flagged' ? 'bg-amber-500/15 text-amber-300' : 'bg-slate-700 text-slate-300'}`}>
                        {c === 'Flagged' ? <ShieldAlert size={15} /> : <Wallet size={15} />}
                      </div>
                      <div>
                        <p className="font-medium">{d}</p>
                        <p className={`text-xs ${c === 'Flagged' ? 'text-amber-300' : 'text-slate-500'}`}>{c}</p>
                      </div>
                    </div>
                    <span className={`font-semibold ${a.startsWith('+') ? 'text-emerald-400' : 'text-slate-200'}`}>{a}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Everything your money needs</h2>
            <p className="mt-3 text-slate-400">A complete toolkit for tracking, understanding and growing your finances.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 transition hover:border-emerald-500/40 hover:bg-emerald-500/[0.04]">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300">
                  <Icon size={20} />
                </div>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
                <Bot size={13} /> AI Capabilities
              </span>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Intelligence that explains itself</h2>
              <p className="mt-4 leading-relaxed text-slate-400">
                FinGuard's detection and assistant engines are transparent: every alert shows a
                score, a risk level and a human-readable reason. Predictions are clearly labeled
                as estimates. In demo mode a rule-based engine runs on your data — a machine
                learning service can plug in behind the same interface later.
              </p>
              <ul className="mt-6 space-y-3 text-sm">
                {[
                  'Anomaly scoring for amounts, duplicates and suspicious patterns',
                  'FinBot answers grounded in your actual transaction and budget data',
                  'Financial health score with a full breakdown of every factor',
                  'Spending predictions and what-if budget simulations',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-slate-300">
                    <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-emerald-400" /> {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6">
              <div className="flex items-center gap-2 text-sm font-semibold text-sky-300"><Bot size={16} /> FinBot</div>
              <div className="mt-4 space-y-3 text-sm">
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-4 py-2.5">What is my highest spending category?</div>
                <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-slate-800 px-4 py-2.5 leading-relaxed">
                  Your highest spending category this month is <b>Food</b> at $612.40 (28% of spending). Top three: Food, Bills, Transportation.
                </div>
                <div className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-emerald-600 px-4 py-2.5">Any unusual transactions?</div>
                <div className="w-fit max-w-[85%] rounded-2xl rounded-bl-md bg-slate-800 px-4 py-2.5 leading-relaxed">
                  1 pending alert — risk <b>high</b> (score 78): an amount 4.2x above your normal Electronics range. Review it on the Fraud Detection page.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Security & privacy first</h2>
            <p className="mt-3 text-slate-400">Built to protect your financial data from day one.</p>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {[
              { icon: Lock, title: 'Encrypted & isolated', desc: 'Authentication is handled by Supabase with industry-standard password hashing. Every record is row-level isolated to your account.' },
              { icon: EyeOff, title: 'No bank credentials', desc: 'FinGuard never asks for bank logins or card numbers. You stay in full control of what you record.' },
              { icon: ShieldCheck, title: 'Alerts, never actions', desc: 'Suspicious transactions are flagged for your review only. FinGuard never blocks or executes payments.' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="rounded-2xl border border-white/10 bg-white/[0.03] p-6 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-emerald-300">
                  <Icon size={22} />
                </div>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-t border-white/5 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">How it works</h2>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {howItWorks.map((h) => (
              <div key={h.step} className="relative rounded-2xl border border-white/10 bg-white/[0.03] p-6">
                <span className="text-4xl font-extrabold text-emerald-500/30">{h.step}</span>
                <h3 className="mt-2 font-semibold">{h.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{h.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-white/10 py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="flex flex-col items-center justify-between gap-6 sm:flex-row">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                <ShieldCheck size={17} />
              </div>
              <span className="font-bold">FinGuard</span>
            </div>
            <p className="text-sm text-slate-500">Demo analytics — not financial advice. No real bank connections or payment processing.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
