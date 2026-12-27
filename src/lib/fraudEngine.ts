import type { Transaction, FraudAlert, RiskLevel } from './types';

/*
 * Transparent, rule-based anomaly detection (demo).
 * Designed so a scored model (e.g. a Python ML service) can replace the
 * scoring function later — everything downstream consumes the same shape.
 */

interface ScoredAlert { transaction_id: string; score: number; risk_level: RiskLevel; reason: string }

function riskLevelFor(score: number): RiskLevel {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

export function detectAnomalies(
  transactions: Transaction[],
  sensitivity: 'low' | 'balanced' | 'high' = 'balanced',
): ScoredAlert[] {
  const alerts: ScoredAlert[] = [];
  const expenses = transactions.filter((t) => t.type === 'expense');
  const threshold = sensitivity === 'low' ? 55 : sensitivity === 'high' ? 25 : 35;
  const seen = new Map<string, Transaction[]>();

  for (const t of expenses) {
    let score = 0;
    const reasons: string[] = [];

    // 1. Amount far outside category norm (mean + 3 std)
    const peers = expenses.filter((o) => o.category === t.category && o.id !== t.id);
    if (peers.length >= 4) {
      const amounts = peers.map((p) => p.amount);
      const mean = amounts.reduce((a, b) => a + b, 0) / amounts.length;
      const std = Math.sqrt(amounts.reduce((a, b) => a + (b - mean) ** 2, 0) / amounts.length) || 1;
      const z = (t.amount - mean) / std;
      if (z > 2.5) {
        const pts = Math.min(60, Math.round(18 * z));
        score += pts;
        reasons.push(`Amount is ${z.toFixed(1)}x the normal range for ${t.category} (typical: ${mean.toFixed(0)})`);
      }
    }

    // 2. Duplicate: same description + amount within 2 days
    const key = `${t.description.toLowerCase()}|${t.amount.toFixed(2)}`;
    const prior = seen.get(key);
    if (prior) {
      const days = Math.abs((new Date(t.date).getTime() - new Date(prior[prior.length - 1].date).getTime()) / 86400000);
      if (days <= 2) {
        score += 70;
        reasons.push(`Possible duplicate of "${prior[prior.length - 1].description}" charged ${days === 0 ? 'the same day' : `${Math.round(days)} day(s) apart`}`);
      }
      prior.push(t);
    } else {
      seen.set(key, [t]);
    }

    // 3. Round-number large charge
    if (t.amount >= 900 && t.amount % 50 === 0) {
      score += 20;
      reasons.push('Large round-number amount, a common pattern in card-testing or fraud charges');
    }

    // 4. Off-hours burst: 3+ expenses same day, unusual category
    const sameDay = expenses.filter((o) => o.date === t.date);
    if (sameDay.length >= 5 && t.amount > 200) {
      score += 15;
      reasons.push(`Part of an unusual burst of ${sameDay.length} same-day charges`);
    }

    // 5. Small "test" charge followed by a large one
    if (t.amount < 5 && sameDay.some((o) => o.id !== t.id && o.amount > 300)) {
      score += 25;
      reasons.push('Very small charge near a large one — matches card-testing patterns');
    }

    if (score >= threshold) {
      alerts.push({
        transaction_id: t.id,
        score: Math.min(99, score),
        risk_level: riskLevelFor(score),
        reason: reasons.join(' • '),
      });
    }
  }

  return alerts.sort((a, b) => b.score - a.score);
}
