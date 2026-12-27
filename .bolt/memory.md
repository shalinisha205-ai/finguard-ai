# Project memory

## Product intent & audience

- FinGuard: full-stack AI-powered personal finance management & transaction monitoring platform (vite-react + Tailwind, Supabase auth/DB).
- Modules: dashboard, transaction CRUD, anomaly detection, FinBot chat assistant, budget planner, savings goals, analytics, calendar, reports, notifications, profile/settings, landing page.
- Built to look/behave like a professional fintech SaaS demo-able in a placement interview.

## Brand personality & voice

- Clean, elegant, trustworthy, professional; not cookie-cutter.
- Transparency as a value: anomaly alerts framed as "potential anomalies for review," never auto-blocking; FinBot uses a rule-based demo assistant when no AI key exists and never claims simulated replies are real AI; predictions labeled as estimates; health score explained with a visible breakdown and explicitly not a credit score.

## Visual design & UX direction

- Light and dark mode (dark-mode class support enabled in Tailwind config).
- Professional sidebar with Lucide icons and active navigation states; responsive/mobile-friendly layout.
- Dashboard: KPI cards (balance, income, expenses, monthly savings, budget usage), charts (income vs expense, spending trends, category pie, savings progress, health overview), date filters (week/month/3 months/year) that react to data changes.
- Loading, empty, and error states throughout; global error boundary now renders a friendly "Something went wrong — refresh" screen instead of a blank page.

## Decisions, constraints & rationale

- 15 routed pages in `App.tsx` with route guards protecting the app area; landing page at root.
- Supabase-backed auth with hashed passwords; per-user data isolation on all records; demo account ("Try Live Demo") seeded with six months of sample data including planted anomalies.
- Transactions: full CRUD, search/filter (category, date, type), sort by amount/date, CSV export; fixed category set (Food, Shopping, Education, Healthcare, Transportation, Entertainment, Bills, Salary, Freelancing, Other).
- Anomaly detection: transparent rule-based demo algorithm (duplicates, unusual amounts, unexpected categories) with score, risk level, reason, review status; structured for future Python ML service integration.
- Implemented innovative features: subscription detector, spending predictions (labeled estimates), explainable financial health score, what-if budget simulator, financial calendar, month-over-month comparison, personalized insights, downloadable monthly reports.
- Notifications center with read/unread status (budget warnings, unusual transactions, recurring payments, savings milestones, report availability).
- No fake bank connections or payment processing; schema covers Users, Transactions, Categories, Budgets, Savings Goals, Savings Contributions, Fraud Alerts, Notifications, Subscriptions, User Preferences.
- Production build and typecheck pass. Past blank-preview crash was caused by hot-reloading a mid-edit broken provider file; resolved — app-level error boundary added so a single component error can't blank the app.

## Open questions & assumptions

- Live UI click-through still unverified — user asked to test the demo account flow and confirm rendering after the error fix.
- Planned upgrade work pending: new sidebar structure, custom date ranges + CSV import, budget threshold alerts, Financial Intelligence and Expense Prediction pages, What-If Simulator page, PDF reports.
- Whether a real AI API key will be provided later for FinBot (currently rule-based fallback).
- Whether/when the Python ML fraud service will replace the demo anomaly algorithm.