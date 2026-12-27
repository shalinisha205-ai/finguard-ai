import type { Transaction, SavingsGoal } from './types';
import { monthKey, addMonths } from './format';

let seq = 0;
function uid(): string {
  seq += 1;
  return `demo-${seq}-${Math.random().toString(36).slice(2, 8)}`;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

interface Template { desc: string; cat: string; min: number; max: number; pm: string }

const expenseTemplates: Template[] = [
  { desc: 'Grocery run', cat: 'Food', min: 450, max: 1800, pm: 'card' },
  { desc: 'Restaurant dinner', cat: 'Food', min: 300, max: 1400, pm: 'card' },
  { desc: 'Chai & snacks', cat: 'Food', min: 40, max: 180, pm: 'cash' },
  { desc: 'Food delivery', cat: 'Food', min: 180, max: 650, pm: 'mobile_wallet' },
  { desc: 'Online order', cat: 'Shopping', min: 400, max: 4500, pm: 'card' },
  { desc: 'Clothing store', cat: 'Shopping', min: 700, max: 3500, pm: 'card' },
  { desc: 'Course subscription', cat: 'Education', min: 300, max: 1500, pm: 'card' },
  { desc: 'Pharmacy visit', cat: 'Healthcare', min: 150, max: 1200, pm: 'card' },
  { desc: 'Bus & metro fares', cat: 'Transportation', min: 60, max: 300, pm: 'upi' },
  { desc: 'Fuel refill', cat: 'Transportation', min: 500, max: 1800, pm: 'card' },
  { desc: 'Ride share', cat: 'Transportation', min: 120, max: 450, pm: 'mobile_wallet' },
  { desc: 'Cinema tickets', cat: 'Entertainment', min: 250, max: 900, pm: 'card' },
  { desc: 'Streaming service', cat: 'Entertainment', min: 149, max: 649, pm: 'card' },
  { desc: 'Electricity bill', cat: 'Bills', min: 900, max: 2400, pm: 'bank_transfer' },
  { desc: 'Internet bill', cat: 'Bills', min: 599, max: 1200, pm: 'bank_transfer' },
  { desc: 'Mobile plan', cat: 'Bills', min: 239, max: 799, pm: 'card' },
  { desc: 'Water & gas', cat: 'Bills', min: 400, max: 1100, pm: 'bank_transfer' },
];

function addDays(iso: string, days: number): string {
  const d = new Date(iso + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function generateDemoTransactions(): Transaction[] {
  const out: Transaction[] = [];
  const currentKey = monthKey();
  const startKey = addMonths(currentKey, -5);
  const [sy, sm] = startKey.split('-').map(Number);
  const start = new Date(sy, sm - 1, 1);
  const today = new Date();

  for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const day = d.getDate();
    const dom = new Date(iso + 'T00:00:00').getDay();
    const isWeekend = dom === 0 || dom === 6;

    if (day === 1) {
      out.push({
        id: uid(), description: 'Monthly salary', amount: 85000, category: 'Salary',
        type: 'income', date: iso, payment_method: 'bank_transfer', notes: 'Employer payroll',
      });
    }
    if (day === 15 && Math.random() < 0.8) {
      out.push({
        id: uid(), description: 'Freelance project', amount: round2(8000 + Math.random() * 22000),
        category: 'Freelancing', type: 'income', date: iso, payment_method: 'bank_transfer',
        notes: 'Client work',
      });
    }
    const perDay = isWeekend ? 2 : Math.random() < 0.7 ? 1 : 2;
    for (let i = 0; i < perDay; i++) {
      const t = pick(expenseTemplates);
      out.push({
        id: uid(), description: t.desc, amount: round2(t.min + Math.random() * (t.max - t.min)),
        category: t.cat, type: 'expense', date: iso, payment_method: t.pm, notes: null,
      });
    }
    // recurring subscriptions on fixed days
    if (day === 5) out.push({ id: uid(), description: 'Netflix', amount: 649, category: 'Entertainment', type: 'expense', date: iso, payment_method: 'card', notes: null });
    if (day === 12) out.push({ id: uid(), description: 'Spotify', amount: 119, category: 'Entertainment', type: 'expense', date: iso, payment_method: 'card', notes: null });
    if (day === 18) out.push({ id: uid(), description: 'Gym membership', amount: 1499, category: 'Healthcare', type: 'expense', date: iso, payment_method: 'card', notes: null });
  }

  // a couple of planted anomalies for the fraud demo
  const recent = out.filter((t) => t.type === 'expense').slice(-4);
  if (recent.length >= 2) {
    recent[0].amount = 42000;
    recent[0].description = 'Electronics store purchase';
    recent[1].amount = 2;
    recent[1].amount = round2(recent[1].amount * 25);
  }

  return out;
}

export function generateDemoGoals(): SavingsGoal[] {
  return [
    { id: uid(), name: 'Emergency Savings', target_amount: 600000, current_amount: 340000, target_date: '2027-06-30', notes: 'Six months of essential expenses', status: 'active' },
    { id: uid(), name: 'New Laptop', target_amount: 150000, current_amount: 52000, target_date: '2026-08-31', notes: null, status: 'active' },
    { id: uid(), name: 'Travel: Japan', target_amount: 400000, current_amount: 96000, target_date: '2027-04-01', notes: 'Flights, stay, and daily budget', status: 'active' },
  ];
}

export function generateDemoBudgets(): { month_key: string; category: string; amount: number }[] {
  const base: Record<string, number> = {
    Food: 12000, Shopping: 8000, Transportation: 5000, Entertainment: 4000,
    Bills: 9000, Healthcare: 4000, Education: 3000, Other: 3000,
  };
  const out: { month_key: string; category: string; amount: number }[] = [];
  for (let i = 0; i < 3; i++) {
    for (const [cat, amt] of Object.entries(base)) {
      out.push({ month_key: addMonths(monthKey(), i === 0 ? 0 : -i), category: cat, amount: amt });
    }
  }
  return out;
}
