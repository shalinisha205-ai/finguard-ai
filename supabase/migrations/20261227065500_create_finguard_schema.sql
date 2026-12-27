/*
# FinGuard schema — transactions, budgets, goals, alerts, notifications, preferences

1. Plain-English summary
FinGuard is a personal finance app. Every signed-in user manages their own
private financial data. This migration creates the core tables and locks them
down so each user can only ever read and write their own rows.

2. New Tables
- `categories`: user's spending categories (name, type, color, icon).
- `transactions`: income/expense records (description, amount, category, type,
  date, payment method, notes).
- `budgets`: monthly category budgets (month key YYYY-MM, category, limit,
  optional amount) with a unique constraint per user/month/category.
- `savings_goals`: goals with target amount, target date and current saved amount.
- `savings_contributions`: manual contributions towards a goal.
- `fraud_alerts`: anomaly-detection alerts (score 0-100, risk level, reason,
  review status) linked to a transaction.
- `notifications`: notification center entries with read/unread status and type.
- `subscriptions`: detected recurring payments (merchant, amount, frequency).
- `user_preferences`: one row per user for theme, currency, alert thresholds.

3. Security
- RLS enabled on every table.
- All policies are owner-scoped (`auth.uid() = user_id`) and restricted to
  `authenticated`, so unauthenticated visitors cannot read or write anything.
- Owner columns default to `auth.uid()` so the client can insert without
  passing a user id.
- Child tables (contributions, fraud alerts) are scoped through the parent's
  ownership so users cannot attach rows to someone else's transaction/goal.
- Explicit GRANTs to `authenticated` for exactly the operations the app uses.
- `service_role` grants for server-side admin access.
*/

-- ============ tables ============

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  type text NOT NULL DEFAULT 'expense' CHECK (type IN ('income', 'expense')),
  color text NOT NULL DEFAULT '#64748b',
  icon text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  description text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  category text NOT NULL,
  type text NOT NULL CHECK (type IN ('income', 'expense')),
  date date NOT NULL,
  payment_method text NOT NULL DEFAULT 'card',
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month_key text NOT NULL,
  category text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month_key, category)
);

CREATE TABLE IF NOT EXISTS savings_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  target_amount numeric(14, 2) NOT NULL CHECK (target_amount > 0),
  current_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (current_amount >= 0),
  target_date date,
  notes text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS savings_contributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id uuid NOT NULL REFERENCES savings_goals(id) ON DELETE CASCADE,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  note text,
  date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fraud_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  transaction_id uuid NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  risk_level text NOT NULL CHECK (risk_level IN ('low', 'medium', 'high', 'critical')),
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'reviewed', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  type text NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'budget', 'fraud', 'recurring', 'savings', 'report')),
  is_read boolean NOT NULL DEFAULT false,
  link text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  merchant text NOT NULL,
  amount numeric(14, 2) NOT NULL,
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  last_charge_date date,
  next_expected_date date,
  category text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, merchant)
);

CREATE TABLE IF NOT EXISTS user_preferences (
  user_id uuid PRIMARY KEY DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text,
  currency text NOT NULL DEFAULT 'USD',
  theme text NOT NULL DEFAULT 'light',
  monthly_income_goal numeric(14, 2),
  anomaly_sensitivity text NOT NULL DEFAULT 'balanced' CHECK (anomaly_sensitivity IN ('low', 'balanced', 'high')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ============ indexes ============

CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_budgets_user_month ON budgets (user_id, month_key);
CREATE INDEX IF NOT EXISTS idx_goals_user ON savings_goals (user_id);
CREATE INDEX IF NOT EXISTS idx_contrib_goal ON savings_contributions (goal_id);
CREATE INDEX IF NOT EXISTS idx_fraud_user_status ON fraud_alerts (user_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, is_read);

-- ============ RLS ============

ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE savings_contributions ENABLE ROW LEVEL SECURITY;
ALTER TABLE fraud_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

-- ============ grants ============

GRANT SELECT, INSERT, UPDATE, DELETE ON categories, transactions, budgets,
  savings_goals, savings_contributions, fraud_alerts, notifications, subscriptions
  TO authenticated;
GRANT SELECT, INSERT, UPDATE ON user_preferences TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON categories, transactions, budgets,
  savings_goals, savings_contributions, fraud_alerts, notifications, subscriptions,
  user_preferences TO service_role;

-- ============ owner-scoped policies (drop-first for idempotency) ============

DROP POLICY IF EXISTS "select own categories" ON categories;
CREATE POLICY "select own categories" ON categories FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own categories" ON categories;
CREATE POLICY "insert own categories" ON categories FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own categories" ON categories;
CREATE POLICY "update own categories" ON categories FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own categories" ON categories;
CREATE POLICY "delete own categories" ON categories FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own transactions" ON transactions;
CREATE POLICY "select own transactions" ON transactions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own transactions" ON transactions;
CREATE POLICY "insert own transactions" ON transactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own transactions" ON transactions;
CREATE POLICY "update own transactions" ON transactions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own transactions" ON transactions;
CREATE POLICY "delete own transactions" ON transactions FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own budgets" ON budgets;
CREATE POLICY "select own budgets" ON budgets FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own budgets" ON budgets;
CREATE POLICY "insert own budgets" ON budgets FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own budgets" ON budgets;
CREATE POLICY "update own budgets" ON budgets FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own budgets" ON budgets;
CREATE POLICY "delete own budgets" ON budgets FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own goals" ON savings_goals;
CREATE POLICY "select own goals" ON savings_goals FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own goals" ON savings_goals;
CREATE POLICY "insert own goals" ON savings_goals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own goals" ON savings_goals;
CREATE POLICY "update own goals" ON savings_goals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own goals" ON savings_goals;
CREATE POLICY "delete own goals" ON savings_goals FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- contributions scoped through goal ownership
DROP POLICY IF EXISTS "select own contributions" ON savings_contributions;
CREATE POLICY "select own contributions" ON savings_contributions FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND EXISTS (SELECT 1 FROM savings_goals g WHERE g.id = goal_id AND g.user_id = auth.uid()));
DROP POLICY IF EXISTS "insert own contributions" ON savings_contributions;
CREATE POLICY "insert own contributions" ON savings_contributions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM savings_goals g WHERE g.id = goal_id AND g.user_id = auth.uid()));
DROP POLICY IF EXISTS "delete own contributions" ON savings_contributions;
CREATE POLICY "delete own contributions" ON savings_contributions FOR DELETE TO authenticated
  USING (auth.uid() = user_id AND EXISTS (SELECT 1 FROM savings_goals g WHERE g.id = goal_id AND g.user_id = auth.uid()));

-- fraud alerts scoped through transaction ownership
DROP POLICY IF EXISTS "select own fraud alerts" ON fraud_alerts;
CREATE POLICY "select own fraud alerts" ON fraud_alerts FOR SELECT TO authenticated
  USING (auth.uid() = user_id AND EXISTS (SELECT 1 FROM transactions t WHERE t.id = transaction_id AND t.user_id = auth.uid()));
DROP POLICY IF EXISTS "insert own fraud alerts" ON fraud_alerts;
CREATE POLICY "insert own fraud alerts" ON fraud_alerts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND EXISTS (SELECT 1 FROM transactions t WHERE t.id = transaction_id AND t.user_id = auth.uid()));
DROP POLICY IF EXISTS "update own fraud alerts" ON fraud_alerts;
CREATE POLICY "update own fraud alerts" ON fraud_alerts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id AND EXISTS (SELECT 1 FROM transactions t WHERE t.id = transaction_id AND t.user_id = auth.uid()))
  WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own fraud alerts" ON fraud_alerts;
CREATE POLICY "delete own fraud alerts" ON fraud_alerts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own notifications" ON notifications;
CREATE POLICY "select own notifications" ON notifications FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own notifications" ON notifications;
CREATE POLICY "insert own notifications" ON notifications FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own notifications" ON notifications;
CREATE POLICY "update own notifications" ON notifications FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own notifications" ON notifications;
CREATE POLICY "delete own notifications" ON notifications FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own subscriptions" ON subscriptions;
CREATE POLICY "select own subscriptions" ON subscriptions FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own subscriptions" ON subscriptions;
CREATE POLICY "insert own subscriptions" ON subscriptions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own subscriptions" ON subscriptions;
CREATE POLICY "update own subscriptions" ON subscriptions FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own subscriptions" ON subscriptions;
CREATE POLICY "delete own subscriptions" ON subscriptions FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own preferences" ON user_preferences;
CREATE POLICY "select own preferences" ON user_preferences FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own preferences" ON user_preferences;
CREATE POLICY "insert own preferences" ON user_preferences FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own preferences" ON user_preferences;
CREATE POLICY "update own preferences" ON user_preferences FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
