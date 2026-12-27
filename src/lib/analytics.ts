import type { Transaction, Budget, SavingsGoal, FinanceSnapshot, FraudAlert } from './types';
import { monthKey, addMonths, monthLabel } from './format';

export function monthKeyOf(t: Transaction): string {
  return t.date.slice(0, 7);
}

export function sumBy<T>(rows: T[], fn: (r: T) => number): number {
  return rows.reduce((a, r) => a + fn(r), 0);
}

export function inMonth(t: Transaction, key: string): boolean {
  return monthKeyOf(t) === key;
}

export function categoryTotals(transactions: Transaction[], type: 'income' | 'expense', key?: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of transactions) {
    if (t.type !== type) continue;
    if (key && !inMonth(t, key)) continue;
    out[t.category] = (out[t.category] ?? 0) + t.amount;
  }
  return out;
}

export function monthlySeries(transactions: Transaction[], months = 6): { key: string; income: number; expenses: number; savings: number }[] {
  const out: { key: string; income: number; expenses: number; savings: number }[] = [];
  const current = monthKey();
  for (let i = months - 1; i >= 0; i--) {
    const key = addMonths(current, -i);
    const rows = transactions.filter((t) => inMonth(t, key));
    const income = sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount);
    const expenses = sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
    out.push({ key, income, expenses, savings: income - expenses });
  }
  return out;
}

export function dailyCumulative(transactions: Transaction[], key: string): { day: string; spent: number; cumulative: number }[] {
  const [y, m] = key.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const perDay = new Array(daysInMonth + 1).fill(0);
  for (const t of transactions) {
    if (t.type === 'expense' && inMonth(t, key)) perDay[Number(t.date.slice(8, 10))] += t.amount;
  }
  let run = 0;
  const out: { day: string; spent: number; cumulative: number }[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    run += perDay[d];
    out.push({ day: String(d), spent: round2(perDay[d]), cumulative: round2(run) });
  }
  return out;
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export interface HealthScore {
  score: number;
  grade: string;
  factors: { label: string; points: number; max: number; detail: string }[];
}

export function financialHealth(transactions: Transaction[], budgets: Budget[], goals: SavingsGoal[], key = monthKey()): HealthScore {
  const rows = transactions.filter((t) => inMonth(t, key));
  const income = sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount);
  const expenses = sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
  const factors: HealthScore['factors'] = [];

  // Factor 1: savings rate (30)
  const savingsRate = income > 0 ? (income - expenses) / income : 0;
  const savingsPts = Math.round(Math.max(0, Math.min(1, savingsRate / 0.2)) * 30);
  factors.push({
    label: 'Savings rate', points: savingsPts, max: 30,
    detail: income > 0
      ? `You kept ${Math.round(savingsRate * 100)}% of income this month (20%+ earns full marks).`
      : 'Add income records to score your savings rate.',
  });

  // Factor 2: budget adherence (30)
  const monthBudgets = budgets.filter((b) => b.month_key === key);
  let budgetPts = 0;
  let budgetDetail = 'No budgets set for this month yet — add some in the Budget Planner.';
  if (monthBudgets.length > 0) {
    const within = monthBudgets.filter((b) => {
      const spent = sumBy(rows.filter((t) => t.type === 'expense' && t.category === b.category), (t) => t.amount);
      return spent <= b.amount;
    }).length;
    budgetPts = Math.round((within / monthBudgets.length) * 30);
    budgetDetail = `${within} of ${monthBudgets.length} category budgets stayed within limit.`;
  }
  factors.push({ label: 'Budget adherence', points: budgetPts, max: 30, detail: budgetDetail });

  // Factor 3: savings consistency (20) — months with net positive out of last 6
  const series = monthlySeries(transactions, 6).filter((m) => m.key <= key);
  const positive = series.filter((m) => m.savings > 0).length;
  const consistPts = series.length > 0 ? Math.round((positive / series.length) * 20) : 0;
  factors.push({
    label: 'Savings consistency', points: consistPts, max: 20,
    detail: `${positive} of the last ${series.length || 6} months ended with money saved.`,
  });

  // Factor 4: monitoring activity (20) — reviewing alerts + logging goals
  const activeGoals = goals.filter((g) => g.status !== 'archived').length;
  const monitoringPts = Math.min(20, activeGoals * 7 + (transactions.length > 30 ? 6 : Math.round(transactions.length / 5)));
  factors.push({
    label: 'Monitoring activity', points: monitoringPts, max: 20,
    detail: `${transactions.length} transactions logged and ${activeGoals} active savings goal(s) being tracked.`,
  });

  const score = Math.max(0, Math.min(100, factors.reduce((a, f) => a + f.points, 0)));
  const grade = score >= 85 ? 'Excellent' : score >= 70 ? 'Good' : score >= 50 ? 'Fair' : 'Needs attention';
  return { score, grade, factors };
}

export interface Insight { id: string; title: string; body: string; tone: 'positive' | 'neutral' | 'warning' }

export function generateInsights(transactions: Transaction[], budgets: Budget[], goals: SavingsGoal[], key = monthKey()): Insight[] {
  const insights: Insight[] = [];
  const thisMonth = transactions.filter((t) => inMonth(t, key));
  const prevKey = addMonths(key, -1);
  const lastMonth = transactions.filter((t) => inMonth(t, prevKey));
  const mIncome = sumBy(thisMonth.filter((t) => t.type === 'income'), (t) => t.amount);
  const mExpenses = sumBy(thisMonth.filter((t) => t.type === 'expense'), (t) => t.amount);

  // vs last month
  const pExpenses = sumBy(lastMonth.filter((t) => t.type === 'expense'), (t) => t.amount);
  if (pExpenses > 0 && mExpenses > 0) {
    const delta = ((mExpenses - pExpenses) / pExpenses) * 100;
    if (Math.abs(delta) >= 8) {
      insights.push({
        id: 'mom',
        title: delta > 0 ? 'Spending is up vs last month' : 'Spending is down vs last month',
        body: `You've spent ${Math.abs(Math.round(delta))}% ${delta > 0 ? 'more' : 'less'} than ${monthLabel(prevKey)} so far.`,
        tone: delta > 0 ? 'warning' : 'positive',
      });
    }
  }

  // category increases
  const cur = categoryTotals(transactions, 'expense', key);
  const prev = categoryTotals(transactions, 'expense', prevKey);
  const increases = Object.entries(cur)
    .filter(([c, v]) => prev[c] && v > prev[c] * 1.25 && v - prev[c] > 40)
    .sort((a, b) => (b[1] - prev[b[0]]) - (a[1] - prev[a[0]]));
  if (increases.length > 0) {
    const [cat, v] = increases[0];
    insights.push({
      id: 'catup',
      title: `${cat} spending increased`,
      body: `${cat} is at ${v.toFixed(0)} this month vs ${prev[cat].toFixed(0)} last month. Worth a quick look.`,
      tone: 'warning',
    });
  }

  // top category
  const topCat = Object.entries(cur).sort((a, b) => b[1] - a[1])[0];
  if (topCat) {
    insights.push({
      id: 'topcat',
      title: `${topCat[0]} is your biggest category`,
      body: `It accounts for ${Math.round((topCat[1] / mExpenses) * 100)}% of this month's spending.`,
      tone: 'neutral',
    });
  }

  // budget warnings
  for (const b of budgets.filter((b) => b.month_key === key)) {
    const spent = cur[b.category] ?? 0;
    const pct = (spent / b.amount) * 100;
    if (pct >= 100) {
      insights.push({
        id: `bud-${b.id}`,
        title: `${b.category} budget exceeded`,
        body: `You've spent ${spent.toFixed(0)} of a ${b.amount.toFixed(0)} budget (${Math.round(pct)}%).`,
        tone: 'warning',
      });
    } else if (pct >= 80) {
      insights.push({
        id: `bud-${b.id}`,
        title: `${b.category} budget nearly used`,
        body: `${Math.round(pct)}% of the ${b.category} budget is gone with days left in the month.`,
        tone: 'warning',
      });
    }
  }

  // savings goal progress
  const bestGoal = goals.filter((g) => g.status === 'active')
    .map((g) => ({ g, pct: (g.current_amount / g.target_amount) * 100 }))
    .sort((a, b) => b.pct - a.pct)[0];
  if (bestGoal && bestGoal.pct >= 50) {
    insights.push({
      id: 'goal',
      title: `"${bestGoal.g.name}" is ${Math.round(bestGoal.pct)}% funded`,
      body: `You've saved ${(bestGoal.g.target_amount - bestGoal.g.current_amount).toFixed(0)} more to reach the target.`,
      tone: 'positive',
    });
  }

  // savings rate
  if (mIncome > 0) {
    const rate = ((mIncome - mExpenses) / mIncome) * 100;
    insights.push({
      id: 'rate',
      title: rate >= 20 ? 'Strong savings month' : rate >= 0 ? 'Positive but modest savings' : 'You spent more than you earned',
      body: `Savings rate this month: ${Math.round(rate)}%. ${rate < 20 ? 'A 20% rate is a common healthy target.' : 'Keep it up.'}`,
      tone: rate >= 20 ? 'positive' : rate >= 0 ? 'neutral' : 'warning',
    });
  }

  return insights.slice(0, 6);
}

export interface Prediction { category: string; estimated: number; basis: number }

export function spendingPredictions(transactions: Transaction[], key = monthKey()): Prediction[] {
  const cur = categoryTotals(transactions, 'expense', key);
  const [y, m] = key.split('-').map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const now = new Date();
  const isCurrent = monthKey() === key;
  const dayOfMonth = isCurrent ? now.getDate() : daysInMonth;
  const elapsed = Math.max(1, dayOfMonth);

  const out: Prediction[] = [];
  for (const [cat, spent] of Object.entries(cur)) {
    if (spent <= 0) continue;
    const pace = (spent / elapsed) * daysInMonth;
    out.push({ category: cat, estimated: round2(pace), basis: round2(spent) });
  }
  return out.sort((a, b) => b.estimated - a.estimated);
}

export function detectSubscriptions(transactions: Transaction[]): { merchant: string; amount: number; frequency: 'weekly' | 'monthly' | 'yearly'; lastDate: string; count: number; category: string }[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions.filter((t) => t.type === 'expense')) {
    const key = `${t.description.toLowerCase().trim()}|${t.amount.toFixed(2)}`;
    const arr = groups.get(key) ?? [];
    arr.push(t);
    groups.set(key, arr);
  }
  const out: { merchant: string; amount: number; frequency: 'weekly' | 'monthly' | 'yearly'; lastDate: string; count: number; category: string }[] = [];
  for (const [key, rows] of groups) {
    if (rows.length < 3) continue;
    const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
    const gaps: number[] = [];
    for (let i = 1; i < sorted.length; i++) {
      gaps.push((new Date(sorted[i].date).getTime() - new Date(sorted[i - 1].date).getTime()) / 86400000);
    }
    const avgGap = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    let frequency: 'weekly' | 'monthly' | 'yearly' | null = null;
    if (avgGap >= 6 && avgGap <= 9) frequency = 'weekly';
    else if (avgGap >= 26 && avgGap <= 33) frequency = 'monthly';
    else if (avgGap >= 360 && avgGap <= 370) frequency = 'yearly';
    if (!frequency) continue;
    const last = sorted[sorted.length - 1];
    out.push({
      merchant: last.description, amount: last.amount, frequency,
      lastDate: last.date, count: rows.length, category: last.category,
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}

export function buildSnapshot(transactions: Transaction[], budgets: Budget[], goals: SavingsGoal[], alerts: FraudAlert[]): FinanceSnapshot {
  const key = monthKey();
  const rows = transactions.filter((t) => inMonth(t, key));
  const totalIncome = sumBy(transactions.filter((t) => t.type === 'income'), (t) => t.amount);
  const totalExpenses = sumBy(transactions.filter((t) => t.type === 'expense'), (t) => t.amount);
  return {
    transactions, budgets, goals, alerts, monthKey: key,
    totalIncome,
    totalExpenses,
    totalBalance: totalIncome - totalExpenses,
    monthlyIncome: sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount),
    monthlyExpenses: sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount),
    monthlySavings: sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount) - sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount),
  };
}

// ============ Phase 3: prediction & intelligence engines ============

export interface CategoryPrediction {
  category: string;
  predicted: number;
  confidence: 'high' | 'medium' | 'low';
  basis: string;
  monthsUsed: number;
}

/*
 * Weighted linear-trend forecast per category using up to 6 months of
 * history: 60% weight on a 3-month weighted moving average, 40% on the
 * linear-regression trend projection. Confidence falls when history is thin
 * or volatile. Returns null when there is not enough data to say anything
 * honest (fewer than 2 months with spending).
 */
export function predictCategoryExpenses(transactions: Transaction[], months = 6): { total: CategoryPrediction; categories: CategoryPrediction[] } {
  const keys: string[] = [];
  const current = monthKey();
  for (let i = months; i >= 1; i--) keys.push(addMonths(current, -i));

  const seriesByCat = new Map<string, number[]>();
  for (const t of transactions.filter((t) => t.type === 'expense')) {
    if (!keys.includes(monthKeyOf(t))) continue;
    const arr = seriesByCat.get(t.category) ?? new Array(keys.length).fill(0);
    arr[keys.indexOf(monthKeyOf(t))] += t.amount;
    seriesByCat.set(t.category, arr);
  }

  function forecast(values: number[]): { predicted: number; confidence: 'high' | 'medium' | 'low'; monthsUsed: number } | null {
    const used = values.filter((v) => v > 0);
    const n = used.length;
    if (n < 2) return null;
    // weighted moving average over available months (recent months weigh more)
    let wSum = 0, wTotal = 0;
    values.forEach((v, i) => {
      if (v > 0) {
        const w = i + 1;
        wSum += v * w;
        wTotal += w;
      }
    });
    const wma = wTotal > 0 ? wSum / wTotal : 0;
    // simple linear regression slope over the series
    const xs = values.map((_, i) => i);
    const meanX = (xs.length - 1) / 2;
    const meanY = values.reduce((a, b) => a + b, 0) / values.length;
    let num = 0, den = 0;
    xs.forEach((x, i) => { num += (x - meanX) * (values[i] - meanY); den += (x - meanX) ** 2; });
    const slope = den > 0 ? num / den : 0;
    const trendProjection = meanY + slope * xs.length;
    const predicted = Math.max(0, round2(0.6 * wma + 0.4 * trendProjection));
    // volatility: coefficient of variation of non-zero months
    const mean = used.reduce((a, b) => a + b, 0) / n;
    const cv = mean > 0 ? Math.sqrt(used.reduce((a, b) => a + (b - mean) ** 2, 0) / n) / mean : 1;
    const confidence = n >= 4 && cv < 0.35 ? 'high' : n >= 3 && cv < 0.6 ? 'medium' : 'low';
    return { predicted, confidence, monthsUsed: n };
  }

  const categories: CategoryPrediction[] = [];
  for (const [cat, values] of seriesByCat) {
    const f = forecast(values);
    if (!f) continue;
    categories.push({
      category: cat,
      predicted: f.predicted,
      confidence: f.confidence,
      monthsUsed: f.monthsUsed,
      basis: `${f.monthsUsed} month${f.monthsUsed === 1 ? '' : 's'} of history; recent months weighted more heavily${f.confidence !== 'high' ? '; low confidence due to limited or irregular history' : ''}`,
    });
  }
  categories.sort((a, b) => b.predicted - a.predicted);

  const allValues = keys.map((k) => round2(sumBy(transactions.filter((t) => t.type === 'expense' && inMonth(t, k)), (t) => t.amount)));
  const totalF = forecast(allValues);
  const total: CategoryPrediction | null = totalF && {
    category: 'All expenses',
    predicted: totalF.predicted,
    confidence: totalF.confidence,
    monthsUsed: totalF.monthsUsed,
    basis: `${totalF.monthsUsed} months of history; blends a weighted moving average with a linear trend`,
  };
  return { total: total as CategoryPrediction, categories };
}

export interface IncomeStability {
  score: number;
  label: string;
  months: number;
  avgMonthlyIncome: number;
  volatility: number;
  detail: string;
}

export function incomeStability(transactions: Transaction[], months = 6): IncomeStability {
  const series = monthlySeries(transactions, months);
  const incomes = series.map((m) => m.income);
  const withIncome = incomes.filter((v) => v > 0);
  const avg = withIncome.length > 0 ? withIncome.reduce((a, b) => a + b, 0) / withIncome.length : 0;
  const cv = avg > 0 && withIncome.length > 1
    ? Math.sqrt(withIncome.reduce((a, b) => a + (b - avg) ** 2, 0) / withIncome.length) / avg
    : 1;
  const consistency = withIncome.length / series.length;
  const score = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, cv)) * 70 + consistency * 30)));
  const label = score >= 75 ? 'Stable' : score >= 50 ? 'Somewhat variable' : 'Irregular';
  return {
    score, label, months: series.length,
    avgMonthlyIncome: round2(avg),
    volatility: round2(cv * 100),
    detail: `${withIncome.length} of the last ${series.length} months recorded income; month-to-month variation is about ${Math.round(cv * 100)}%.`,
  };
}

export interface BehaviourPattern { title: string; body: string; tone: 'positive' | 'neutral' | 'warning' }

export function behaviourPatterns(transactions: Transaction[], budgets: Budget[]): BehaviourPattern[] {
  const out: BehaviourPattern[] = [];
  const series = monthlySeries(transactions, 6);
  const expensesByCat = (k: string) => categoryTotals(transactions, 'expense', k);

  // recurring share
  const subs = detectSubscriptions(transactions);
  if (subs.length > 0) {
    const monthlyRecurring = subs.filter((s) => s.frequency === 'monthly').reduce((a, s) => a + s.amount, 0);
    const recentExp = series[series.length - 1]?.expenses ?? 0;
    if (recentExp > 0) {
      out.push({
        title: 'Recurring commitments',
        body: `You have ${subs.length} detected recurring payment(s) totalling about ${Math.round(monthlyRecurring)} per month — ${Math.round((monthlyRecurring / recentExp) * 100)}% of last month's spending.`,
        tone: monthlyRecurring / Math.max(1, recentExp) > 0.3 ? 'warning' : 'neutral',
      });
    }
  }

  // weekend vs weekday spending
  let weekendTotal = 0, weekdayTotal = 0;
  for (const t of transactions.filter((t) => t.type === 'expense')) {
    const dow = new Date(t.date + 'T00:00:00').getDay();
    if (dow === 0 || dow === 6) weekendTotal += t.amount; else weekdayTotal += t.amount;
  }
  const weekendDays = Math.max(1, Math.round(transactions.reduce((acc, t) => {
    const dow = new Date(t.date + 'T00:00:00').getDay();
    return acc + (dow === 0 || dow === 6 ? 1 : 0);
  }, 0)));
  if (weekendTotal > 0 && weekdayTotal > 0) {
    const perWeekendDay = weekendTotal / Math.min(weekendDays, 60);
    const perWeekdayDay = weekdayTotal / Math.max(1, transactions.length - weekendDays);
    if (perWeekendDay > perWeekdayDay * 1.3) {
      out.push({
        title: 'Weekend spending effect',
        body: 'Your per-day spending is noticeably higher on weekends than weekdays — timing purchases consciously could smooth this.',
        tone: 'neutral',
      });
    }
  }

  // expense growth trend
  const halves = series.length >= 4 ? [series.slice(0, Math.floor(series.length / 2)), series.slice(Math.floor(series.length / 2))] : [];
  if (halves.length === 2) {
    const older = sumBy(halves[0], (m) => m.expenses) / Math.max(1, halves[0].length);
    const newer = sumBy(halves[1], (m) => m.expenses) / Math.max(1, halves[1].length);
    if (older > 0) {
      const growth = ((newer - older) / older) * 100;
      if (Math.abs(growth) >= 10) {
        out.push({
          title: growth > 0 ? 'Expenses are trending up' : 'Expenses are trending down',
          body: `Recent months average ${Math.round(growth)}% ${growth > 0 ? 'more' : 'less'} than earlier months.`,
          tone: growth > 0 ? 'warning' : 'positive',
        });
      }
    }
  }

  // budget discipline
  if (budgets.length > 0) {
    const overCount = budgets.filter((b) => {
      const spent = expensesByCat(b.month_key)[b.category] ?? 0;
      return spent > b.amount;
    }).length;
    out.push({
      title: overCount === 0 ? 'Consistent budget discipline' : 'Budget overruns happening',
      body: overCount === 0
        ? `All ${budgets.length} tracked monthly category budgets stayed within their limits.`
        : `${overCount} of ${budgets.length} tracked budgets were exceeded — consider revising limits or spending.`,
      tone: overCount === 0 ? 'positive' : 'warning',
    });
  }

  return out;
}

export interface SimulationOutput {
  original: { income: number; expenses: number; savings: number };
  simulated: { income: number; expenses: number; savings: number };
  deltaSavings: number;
  projection3: number;
  projection6: number;
  lines: string[];
}

/*
 * Pure in-memory simulation — never writes to the database.
 * Adjustments: category percent change, category fixed amount change,
 * income change, or an extra recurring savings contribution.
 */
export function runSimulation(
  transactions: Transaction[],
  adjustments: { kind: 'category_percent' | 'category_amount' | 'income_amount' | 'savings_contribution'; category?: string; value: number }[],
  key = monthKey(),
): SimulationOutput {
  const rows = transactions.filter((t) => inMonth(t, key));
  const income = sumBy(rows.filter((t) => t.type === 'income'), (t) => t.amount);
  const expenses = sumBy(rows.filter((t) => t.type === 'expense'), (t) => t.amount);
  const byCat = categoryTotals(transactions, 'expense', key);

  let simExpenses = expenses;
  let simIncome = income;
  const lines: string[] = [];

  for (const adj of adjustments) {
    if (adj.kind === 'category_percent' && adj.category) {
      const base = byCat[adj.category] ?? 0;
      const change = base * (adj.value / 100);
      simExpenses = Math.max(0, simExpenses + change);
      lines.push(`${adj.category} spending ${adj.value >= 0 ? 'increased' : 'reduced'} by ${Math.abs(adj.value)}% (${formatNumber(Math.abs(change))} based on ${formatNumber(base)} actual).`);
    } else if (adj.kind === 'category_amount' && adj.category) {
      const base = byCat[adj.category] ?? 0;
      const capped = Math.max(0, base - adj.value);
      simExpenses = Math.max(0, simExpenses - (base - capped));
      lines.push(`${adj.category} spending reduced by ${formatNumber(Math.min(base, adj.value))} (from ${formatNumber(base)}).`);
    } else if (adj.kind === 'income_amount') {
      simIncome = Math.max(0, simIncome + adj.value);
      lines.push(`Monthly income ${adj.value >= 0 ? 'increased' : 'reduced'} by ${formatNumber(Math.abs(adj.value))}.`);
    } else if (adj.kind === 'savings_contribution') {
      simExpenses += 0; // contribution is a transfer, but treat extra saving as reduced disposable spending
      lines.push(`An extra ${formatNumber(adj.value)} monthly savings contribution is assumed to come out of spending capacity.`);
      simExpenses = Math.max(0, simExpenses - adj.value);
    }
  }

  const savings = income - expenses;
  const simSavings = simIncome - simExpenses;
  return {
    original: { income: round2(income), expenses: round2(expenses), savings: round2(savings) },
    simulated: { income: round2(simIncome), expenses: round2(simExpenses), savings: round2(simSavings) },
    deltaSavings: round2(simSavings - savings),
    projection3: round2((simSavings - savings) * 3),
    projection6: round2((simSavings - savings) * 6),
    lines,
  };
}

function formatNumber(n: number): string {
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(n);
}
