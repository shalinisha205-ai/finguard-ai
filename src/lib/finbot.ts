import type { Transaction, Budget, SavingsGoal, FraudAlert, FinBotMessage } from './types';
import { categoryTotals, sumBy, inMonth, monthlySeries } from './analytics';
import { monthKey, addMonths, monthLabel, formatCurrencyExact, formatCurrency } from './format';

/*
 * Transparent rule-based assistant (demo). Answers are generated from the
 * user's real transaction/budget data — clearly labeled as rule-based, not a
 * live AI model.
 */

const DEFAULT_SUGGESTIONS = [
  'How much did I spend this month?',
  'What is my highest spending category?',
  'Compare this month with last month',
  'How much budget is remaining?',
  'Summarize my financial activities',
  'Which categories have increased in spending?',
];

export { DEFAULT_SUGGESTIONS };

interface Ctx {
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  alerts: FraudAlert[];
  currency: string;
}

function money(v: number, c: string): string {
  return formatCurrencyExact(v, c);
}

export function answerFinBot(question: string, ctx: Ctx): string {
  const q = question.toLowerCase();
  const key = monthKey();
  const prev = addMonths(key, -1);
  const rows = ctx.transactions.filter((t) => inMonth(t, key));
  const income = sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount);
  const expenses = sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
  const c = ctx.currency;

  const has = (...words: string[]) => words.some((w) => q.includes(w));

  if (has('spend', 'spent', 'expenses') && has('this month', 'current month')) {
    return `This month (${monthLabel(key)}) you've spent ${money(expenses, c)} across ${rows.filter((t) => t.type === 'expense').length} expense transactions. Income so far is ${money(income, c)}, so your net position is ${money(income - expenses, c)}.`;
  }
  if (has('highest', 'biggest', 'most', 'top') && has('categor', 'where')) {
    const totals = categoryTotals(ctx.transactions, 'expense', key);
    const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
    if (sorted.length === 0) return 'I could not find any expense records for this month yet. Add a few transactions and ask me again.';
    const total = expenses || 1;
    const lines = sorted.slice(0, 3).map(([cat, v], i) => `${i + 1}. ${cat} — ${money(v, c)} (${Math.round((v / total) * 100)}%)`);
    return `Your highest spending category this month is ${sorted[0][0]} at ${money(sorted[0][1], c)}. Top three:\n${lines.join('\n')}`;
  }
  if (has('compare', 'last month', 'vs', 'previous')) {
    const lastRows = ctx.transactions.filter((t) => inMonth(t, prev));
    const lastExp = sumBy(lastRows.filter((t) => t.type === 'expense'), (t) => t.amount);
    const lastInc = sumBy(lastRows.filter((t) => t.type === 'income'), (t) => t.amount);
    if (lastExp === 0) return `I don't have expense data for ${monthLabel(prev)} to compare against.`;
    const delta = expenses - lastExp;
    const pct = Math.round((delta / lastExp) * 100);
    return `Comparing the two months:\n• ${monthLabel(key)}: ${money(expenses, c)} spent / ${money(income, c)} earned\n• ${monthLabel(prev)}: ${money(lastExp, c)} spent / ${money(lastInc, c)} earned\n\nYou're spending ${pct >= 0 ? `${pct}% more` : `${-pct}% less`} than last month (${money(Math.abs(delta), c)} ${delta >= 0 ? 'higher' : 'lower'}).`;
  }
  if (has('trend', 'over time', 'months')) {
    const series = monthlySeries(ctx.transactions, 6);
    const lines = series.map((m) => `• ${monthLabel(m.key)}: spent ${money(m.expenses, c)}, saved ${money(m.savings, c)}`);
    return `Here's your last ${series.length} months at a glance:\n${lines.join('\n')}`;
  }
  if (has('budget', 'remaining', 'left')) {
    const monthBudgets = ctx.budgets.filter((b) => b.month_key === key);
    if (monthBudgets.length === 0) return `You haven't set any budgets for ${monthLabel(key)} yet. Head to the Budget Planner to create category limits — I can then track them for you.`;
    const lines: string[] = [];
    for (const b of monthBudgets) {
      const spent = sumBy(rows.filter((t) => t.type === 'expense' && t.category === b.category), (t) => t.amount);
      const left = b.amount - spent;
      const pct = Math.round((spent / b.amount) * 100);
      const mark = left < 0 ? '⚠ over' : pct >= 80 ? '⚠ close to limit' : '✓';
      lines.push(`${mark} ${b.category}: ${money(spent, c)} of ${money(b.amount, c)} — ${left >= 0 ? `${money(left, c)} remaining` : `${money(-left, c)} over`} (${pct}%)`);
    }
    return `Budget status for ${monthLabel(key)}:\n${lines.join('\n')}`;
  }
  if (has('summar', 'overview', 'activities', 'how am i doing', 'financial health')) {
    const savings = income - expenses;
    const rate = income > 0 ? Math.round((savings / income) * 100) : 0;
    const activeAlerts = ctx.alerts.filter((a) => a.status === 'pending').length;
    const goalsOnTrack = ctx.goals.filter((g) => g.status === 'active' && g.current_amount / g.target_amount >= 0.5).length;
    return `Financial summary for ${monthLabel(key)}:\n• Income: ${money(income, c)}\n• Expenses: ${money(expenses, c)}\n• Net savings: ${money(savings, c)} (${rate}% savings rate)\n• Pending fraud alerts: ${activeAlerts}\n• Savings goals at/over 50%: ${goalsOnTrack} of ${ctx.goals.filter((g) => g.status === 'active').length}\n\n${rate >= 20 ? 'You are above the commonly cited 20% healthy savings rate.' : 'Try to work toward a 20% savings rate if you can.'}`;
  }
  if (has('increase', 'up', 'risen', 'grew')) {
    const cur = categoryTotals(ctx.transactions, 'expense', key);
    const pr = categoryTotals(ctx.transactions, 'expense', prev);
    const inc = Object.entries(cur).filter(([cat, v]) => pr[cat] && v > pr[cat] * 1.1)
      .map(([cat, v]) => `• ${cat}: ${money(v, c)} vs ${money(pr[cat], c)} (+${Math.round(((v - pr[cat]) / pr[cat]) * 100)}%)`);
    if (inc.length === 0) return `No category has increased meaningfully vs ${monthLabel(prev)}. Nice and steady.`;
    return `Categories with increased spending vs ${monthLabel(prev)}:\n${inc.join('\n')}`;
  }
  if (has('save', 'saving', 'goal')) {
    if (ctx.goals.length === 0) return 'You have no savings goals yet. Create one in Savings Goals and I will track your progress.';
    const lines = ctx.goals.map((g) => {
      const pct = Math.round((g.current_amount / g.target_amount) * 100);
      return `• ${g.name}: ${money(g.current_amount, c)} of ${money(g.target_amount, c)} (${pct}%)${g.target_date ? ` — target ${g.target_date}` : ''}`;
    });
    return `Your savings goals:\n${lines.join('\n')}`;
  }
  if (has('fraud', 'alert', 'suspicious', 'unusual')) {
    const pending = ctx.alerts.filter((a) => a.status === 'pending');
    if (pending.length === 0) return 'No pending fraud alerts right now. The monitoring engine flags anything unusual — you can review flagged items on the AI Fraud Detection page.';
    const lines = pending.slice(0, 4).map((a) => `• Risk ${a.risk_level} (score ${a.score}): ${a.reason}`);
    return `You have ${pending.length} pending alert(s):\n${lines.join('\n')}\n\nRemember: an alert is a potential anomaly to review, not confirmed fraud.`;
  }
  if (has('income', 'earn', 'salary')) {
    return `This month you've recorded ${money(income, c)} of income across ${rows.filter((t) => t.type === 'income').length} deposit(s). Lifetime recorded income is ${money(sumBy(ctx.transactions.filter((t) => t.type === 'income'), (t) => t.amount), c)}.`;
  }
  if (has('hello', 'hi', 'hey', 'help')) {
    return `Hi! I'm FinBot. I answer questions using your actual FinGuard data (rule-based demo, not a live AI model). Try asking:\n• "How much did I spend this month?"\n• "What is my highest spending category?"\n• "Compare this month with last month"\n• "How much budget is remaining?"`;
  }

  return `I'm a rule-based demo assistant, so I can only answer questions I recognize about your spending, budgets, savings goals, income, trends, and fraud alerts. Try one of the suggested questions — everything I report comes straight from your FinGuard data.`;
}

export function initialMessages(): FinBotMessage[] {
  return [
    {
      role: 'assistant',
      content: `Hi, I'm FinBot — your FinGuard assistant (rule-based demo). I answer using your real transaction and budget data. What would you like to know?`,
      timestamp: Date.now(),
    },
  ];
}
