/*
# FinGuard AI upgrade: recurring expenses, insights, scenarios, preferences

1. Plain-English summary
Upgrades FinGuard toward the "FinGuard AI" feature set. Adds three new tables
(detected recurring expenses, saved financial insights, saved what-if
scenarios) and gives user preferences new columns for notification settings
and budget alert thresholds. Nothing existing is removed or renamed.

2. New Tables
- `recurring_expenses`: recurring payments a user tracks. `status` is
  'detected' (found by the detector), 'confirmed' (user verified it) or
  'dismissed' (user says it is not recurring). Unique per user+merchant so a
  dismissed detection is remembered.
- `financial_insights`: AI/rule-generated insights saved for a month, with
  tone and supporting data. Unique per user+month+title to avoid duplicates.
- `financial_scenarios`: saved what-if simulations. `adjustments` and
  `results` are JSON snapshots so old simulations stay viewable.

3. Modified Tables
- `user_preferences`: new columns `budget_thresholds` (jsonb int array,
  default [50,75,90,100]) and notification toggles `notify_budget`,
  `notify_anomaly`, `notify_recurring`, `notify_savings` (all default true).

4. Security
- RLS enabled on all new tables with owner-scoped (auth.uid()) policies for
  authenticated users only, matching the existing pattern.
- Explicit GRANTs to authenticated and service_role.
*/

CREATE TABLE IF NOT EXISTS recurring_expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  merchant text NOT NULL,
  amount numeric(14, 2) NOT NULL CHECK (amount > 0),
  frequency text NOT NULL DEFAULT 'monthly' CHECK (frequency IN ('weekly', 'monthly', 'yearly')),
  category text,
  last_charge_date date,
  next_expected_date date,
  status text NOT NULL DEFAULT 'detected' CHECK (status IN ('detected', 'confirmed', 'dismissed')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, merchant)
);

CREATE TABLE IF NOT EXISTS financial_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  month_key text NOT NULL,
  title text NOT NULL,
  body text,
  tone text NOT NULL DEFAULT 'neutral' CHECK (tone IN ('positive', 'neutral', 'warning')),
  source_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, month_key, title)
);

CREATE TABLE IF NOT EXISTS financial_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  adjustments jsonb NOT NULL,
  results jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- user_preferences: safe conditional column additions
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_preferences' AND column_name = 'budget_thresholds') THEN
    ALTER TABLE user_preferences ADD COLUMN budget_thresholds jsonb NOT NULL DEFAULT '[50,75,90,100]'::jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_preferences' AND column_name = 'notify_budget') THEN
    ALTER TABLE user_preferences ADD COLUMN notify_budget boolean NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_preferences' AND column_name = 'notify_anomaly') THEN
    ALTER TABLE user_preferences ADD COLUMN notify_anomaly boolean NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_preferences' AND column_name = 'notify_recurring') THEN
    ALTER TABLE user_preferences ADD COLUMN notify_recurring boolean NOT NULL DEFAULT true;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'user_preferences' AND column_name = 'notify_savings') THEN
    ALTER TABLE user_preferences ADD COLUMN notify_savings boolean NOT NULL DEFAULT true;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_recurring_user ON recurring_expenses (user_id, status);
CREATE INDEX IF NOT EXISTS idx_insights_user_month ON financial_insights (user_id, month_key);
CREATE INDEX IF NOT EXISTS idx_scenarios_user ON financial_scenarios (user_id);

ALTER TABLE recurring_expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE financial_scenarios ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON recurring_expenses, financial_insights, financial_scenarios TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON recurring_expenses, financial_insights, financial_scenarios, user_preferences TO service_role;

DROP POLICY IF EXISTS "select own recurring" ON recurring_expenses;
CREATE POLICY "select own recurring" ON recurring_expenses FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own recurring" ON recurring_expenses;
CREATE POLICY "insert own recurring" ON recurring_expenses FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "update own recurring" ON recurring_expenses;
CREATE POLICY "update own recurring" ON recurring_expenses FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own recurring" ON recurring_expenses;
CREATE POLICY "delete own recurring" ON recurring_expenses FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own insights" ON financial_insights;
CREATE POLICY "select own insights" ON financial_insights FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own insights" ON financial_insights;
CREATE POLICY "insert own insights" ON financial_insights FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own insights" ON financial_insights;
CREATE POLICY "delete own insights" ON financial_insights FOR DELETE TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "select own scenarios" ON financial_scenarios;
CREATE POLICY "select own scenarios" ON financial_scenarios FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "insert own scenarios" ON financial_scenarios;
CREATE POLICY "insert own scenarios" ON financial_scenarios FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "delete own scenarios" ON financial_scenarios;
CREATE POLICY "delete own scenarios" ON financial_scenarios FOR DELETE TO authenticated USING (auth.uid() = user_id);
