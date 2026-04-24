/**
 * Home Quest – Risk Engine
 *
 * Produces a transparent, data-grounded RiskAssessment for any quest.
 *
 * Design principles
 * -----------------
 * 1. Every point in the score is traceable to a real field on the record.
 * 2. No synthetic defaults. If data is missing, the score is lower and
 *    confidence is marked accordingly.
 * 3. Delay cost is ONLY shown when the template provides money_saved_estimate.
 * 4. A quest is only eligible for the risk queue when enough signal exists
 *    (template data OR an overdue date with a named category).
 *
 * Score bands
 * -----------
 *   < 20   Low      – on schedule, standard category
 *   20–44  Moderate – approaching due, or risk category
 *   45–69  High     – overdue + risk category, or very overdue
 *   70+    Critical – overdue + safety/structural + significant delay
 */

import type { QuestTemplatesRow, UserQuestsRow } from '@/lib/schemas';

// ─── Constants ────────────────────────────────────────────────────────────────

/** Inherent complexity/effort weight by tier. */
const TIER_SCORE: Record<QuestTemplatesRow['tier'], number> = {
  quick_job: 8,
  weekend_job: 15,
  big_job: 22,
  investigate: 13,
  hire_pro: 20,
};

/**
 * Categories where delayed action compounds risk
 * (potential property damage, safety hazard, or code violation).
 */
const CATEGORY_RISK_BOOST: Partial<
  Record<QuestTemplatesRow['category'], number>
> = {
  safety: 22,
  electrical: 18,
  plumbing: 16,
  roof: 14,
  hvac: 10,
  exterior: 6,
};

/**
 * Maximum points the overdue component can contribute.
 * Keeps the score from being dominated by a single factor.
 */
const MAX_OVERDUE_POINTS = 45;

// ─── Types ────────────────────────────────────────────────────────────────────

export type RiskConfidence = 'low' | 'medium' | 'high';

export type RiskScoreBreakdown = {
  /** Base tier points. 0 when no template linked. */
  tier: number;
  /** Accrued overdue penalty. 0 when not overdue. */
  overdue: number;
  /** Category hazard boost. 0 for low-risk categories. */
  category: number;
};

export type RiskAssessment = {
  /** Composite 0–100 score. */
  score: number;
  /** Where the score came from – shown in UI for transparency. */
  breakdown: RiskScoreBreakdown;
  /**
   * Human-readable explanations of each contributing factor.
   * Always non-empty when eligible = true.
   */
  factors: string[];
  /**
   * Projected cost of delay. Only present when the linked template
   * provides a money_saved_estimate value. Never synthesised.
   */
  delayCost: number | null;
  /**
   * Data confidence behind this assessment.
   *   high   – template + due date + risk category all present
   *   medium – template + (due date OR risk category)
   *   low    – only one signal available
   */
  confidence: RiskConfidence;
  /**
   * Whether this item has sufficient signal to appear in a risk queue.
   * Items without a template AND without an overdue date are excluded.
   */
  eligible: boolean;
  /** Days past due date. 0 when not overdue or no due date. */
  overdueDays: number;
};

// ─── Engine ───────────────────────────────────────────────────────────────────

export function assessRisk(
  quest: UserQuestsRow,
  template: QuestTemplatesRow | null,
): RiskAssessment {
  const now = Date.now();

  // ── Overdue signal ──────────────────────────────────────────────────────
  const dueMs = quest.due_date ? new Date(quest.due_date).getTime() : null;
  const overdueDays =
    dueMs != null ? Math.max(0, Math.floor((now - dueMs) / 86_400_000)) : 0;

  // Overdue accrual: first week is weighted heavier (urgent alarm period),
  // then tapers to reflect diminishing marginal urgency.
  const overduePoints =
    overdueDays === 0
      ? 0
      : Math.min(
          MAX_OVERDUE_POINTS,
          overdueDays <= 7
            ? overdueDays * 5 // 5 pts/day for first week
            : 35 + (overdueDays - 7) * 2, // +2 pts/day after week 1
        );

  // ── Category risk ───────────────────────────────────────────────────────
  const categoryBoost = template?.category
    ? (CATEGORY_RISK_BOOST[template.category] ?? 0)
    : 0;

  // ── Tier complexity ─────────────────────────────────────────────────────
  const tierPoints = template?.tier ? TIER_SCORE[template.tier] : 0;

  // ── Composite score ─────────────────────────────────────────────────────
  const score = Math.min(100, tierPoints + overduePoints + categoryBoost);

  const breakdown: RiskScoreBreakdown = {
    tier: tierPoints,
    overdue: overduePoints,
    category: categoryBoost,
  };

  // ── Factor labels (plain language) ─────────────────────────────────────
  const factors: string[] = [];

  if (template?.tier) {
    factors.push(`${formatTier(template.tier)} task`);
  }
  if (overdueDays > 0) {
    factors.push(`${overdueDays} day${overdueDays === 1 ? '' : 's'} overdue`);
  } else if (dueMs != null) {
    const daysUntilDue = Math.ceil((dueMs - now) / 86_400_000);
    if (daysUntilDue <= 14) {
      factors.push(
        `due in ${daysUntilDue} day${daysUntilDue === 1 ? '' : 's'}`,
      );
    }
  }
  if (categoryBoost > 0 && template?.category) {
    factors.push(`${formatCategory(template.category)} risk category`);
  }

  // ── Delay cost ─────────────────────────────────────────────────────────
  // Only computed when the template has a real savings estimate.
  // Formula: savings_estimate × (1 + overdueDays / 30), capped at 3×.
  // This represents cumulative cost of each additional month of delay.
  const baseline = template?.money_saved_estimate ?? null;
  const delayCost =
    baseline == null || overdueDays === 0
      ? null
      : Math.round(baseline * Math.min(3, 1 + overdueDays / 30));

  // ── Confidence ─────────────────────────────────────────────────────────
  const signalCount = [
    Boolean(template?.tier),
    dueMs != null,
    categoryBoost > 0,
  ].filter(Boolean).length;

  const confidence: RiskConfidence =
    signalCount >= 3 ? 'high' : signalCount === 2 ? 'medium' : 'low';

  // ── Eligibility ─────────────────────────────────────────────────────────
  // Require at least one of: a linked template with a tier, OR an overdue
  // due date on a named task. Untitled/uncategorised custom tasks without
  // due dates have no meaningful signal and are excluded.
  const hasTemplate = Boolean(template?.tier);
  const hasOverdueDate = overdueDays > 0;
  const hasCategorySignal = categoryBoost > 0;
  const eligible = hasTemplate || hasOverdueDate || hasCategorySignal;

  return {
    score,
    breakdown,
    factors,
    delayCost,
    confidence,
    eligible,
    overdueDays,
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatTier(tier: QuestTemplatesRow['tier']): string {
  return tier
    .split('_')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function formatCategory(category: QuestTemplatesRow['category']): string {
  return category.charAt(0).toUpperCase() + category.slice(1);
}

/** Human-readable score band label. */
export function riskBand(
  score: number,
): 'low' | 'moderate' | 'high' | 'critical' {
  if (score >= 70) return 'critical';
  if (score >= 45) return 'high';
  if (score >= 20) return 'moderate';
  return 'low';
}

/** Colour per band, used consistently across Quests and Upkeep screens. */
export const RISK_BAND_COLORS = {
  low: { text: '#166534', bg: '#F0FDF4', border: '#86EFAC' },
  moderate: { text: '#92400E', bg: '#FFFBEB', border: '#FCD34D' },
  high: { text: '#C2410C', bg: '#FFF7ED', border: '#FDBA74' },
  critical: { text: '#991B1B', bg: '#FEF2F2', border: '#FCA5A5' },
} as const;
