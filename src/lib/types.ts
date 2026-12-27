export type TransactionType = 'income' | 'expense';

export const EXPENSE_CATEGORIES = [
  'Food', 'Shopping', 'Education', 'Healthcare', 'Transportation',
  'Entertainment', 'Bills', 'Other',
] as const;

export const INCOME_CATEGORIES = ['Salary', 'Freelancing', 'Other'] as const;

export const ALL_CATEGORIES = [
  'Food', 'Shopping', 'Education', 'Healthcare', 'Transportation',
  'Entertainment', 'Bills', 'Salary', 'Freelancing', 'Other',
] as const;

export type Category = (typeof ALL_CATEGORIES)[number];

export const CATEGORY_COLORS: Record<string, string> = {
  Food: '#10b981',
  Shopping: '#f59e0b',
  Education: '#3b82f6',
  Healthcare: '#ef4444',
  Transportation: '#8b5cf6',
  Entertainment: '#ec4899',
  Bills: '#06b6d4',
  Salary: '#10b981',
  Freelancing: '#14b8a6',
  Other: '#64748b',
};

export const PAYMENT_METHODS = ['card', 'cash', 'bank_transfer', 'mobile_wallet', 'upi'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Transaction {
  id: string;
  description: string;
  amount: number;
  category: string;
  type: TransactionType;
  date: string;
  payment_method: string;
  notes: string | null;
  created_at?: string;
}

export interface Budget {
  id: string;
  month_key: string;
  category: string;
  amount: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target_amount: number;
  current_amount: number;
  target_date: string | null;
  notes: string | null;
  status: 'active' | 'completed' | 'archived';
  monthly_contribution?: number;
}

export interface Contribution {
  id: string;
  goal_id: string;
  amount: number;
  note: string | null;
  date: string;
}

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type AlertStatus = 'pending' | 'reviewed' | 'dismissed';

export interface FraudAlert {
  id: string;
  transaction_id: string;
  score: number;
  risk_level: RiskLevel;
  reason: string;
  status: AlertStatus;
  created_at?: string;
}

export type NotificationType = 'info' | 'budget' | 'fraud' | 'recurring' | 'savings' | 'report';

export interface AppNotification {
  id: string;
  title: string;
  body: string | null;
  type: NotificationType;
  is_read: boolean;
  link: string | null;
  created_at?: string;
}

export interface Subscription {
  id: string;
  merchant: string;
  amount: number;
  frequency: 'weekly' | 'monthly' | 'yearly';
  last_charge_date: string | null;
  next_expected_date: string | null;
  category: string | null;
  is_active: boolean;
}

export interface UserPreferences {
  display_name: string | null;
  currency: string;
  theme: 'light' | 'dark';
  monthly_income_goal: number | null;
  anomaly_sensitivity: 'low' | 'balanced' | 'high';
  budget_thresholds: number[];
  notify_budget: boolean;
  notify_anomaly: boolean;
  notify_recurring: boolean;
  notify_savings: boolean;
}

export type RecurringStatus = 'detected' | 'confirmed' | 'dismissed';

export interface RecurringExpense {
  id: string;
  merchant: string;
  amount: number;
  frequency: 'weekly' | 'monthly' | 'yearly';
  category: string | null;
  last_charge_date: string | null;
  next_expected_date: string | null;
  status: RecurringStatus;
  notes: string | null;
}

export interface SavedInsight {
  id: string;
  month_key: string;
  title: string;
  body: string | null;
  tone: 'positive' | 'neutral' | 'warning';
  source_data: Record<string, unknown> | null;
}

export interface SavedScenario {
  id: string;
  name: string;
  adjustments: ScenarioAdjustment[];
  results: ScenarioResult | null;
  created_at?: string;
}

export interface ScenarioAdjustment {
  kind: 'category_percent' | 'category_amount' | 'income_amount' | 'savings_contribution';
  category?: string;
  value: number;
}

export interface ScenarioResult {
  originalExpenses: number;
  simulatedExpenses: number;
  originalIncome: number;
  simulatedIncome: number;
  originalSavings: number;
  simulatedSavings: number;
  deltaSavings: number;
  projection3: number;
  projection6: number;
}

export interface FinBotMessage {
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

export const GOAL_PRESETS = [
  'Education', 'Travel', 'Electronics', 'Emergency Savings', 'Home Expenses', 'Business Planning', 'Other',
] as const;

export interface FinanceSnapshot {
  transactions: Transaction[];
  budgets: Budget[];
  goals: SavingsGoal[];
  alerts: FraudAlert[];
  monthKey: string;
  totalIncome: number;
  totalExpenses: number;
  totalBalance: number;
  monthlyIncome: number;
  monthlyExpenses: number;
  monthlySavings: number;
}
