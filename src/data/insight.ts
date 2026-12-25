/**
 * Unified output contract for every intelligent-layer signal — deterministic
 * rules today, statistics/ML and optional LLM later (see intelligent-layer/PLAN.md §12).
 */
export interface Insight {
  id: string;
  scope: 'personal' | 'team';
  type:
    | 'deadline_risk'
    | 'priority_suggestion'
    | 'focus_pick'
    | 'stale_task'
    | 'overload_warning'
    | 'follow_up_prompt'
    | 'duplicate_warning'
    | 'recurring_prediction'
    | 'deadline_recommendation'
    | 'workload_balance'
    | 'briefing';
  targetTaskId?: string;
  title: string;
  reason: string;
  confidence: number;
  readiness: 'cold' | 'warming' | 'personalized';
  source: 'rule' | 'statistical' | 'ml' | 'llm';
  suggestedAction?: {
    kind: string;
    payload: Record<string, unknown>;
  };
  status: 'active' | 'accepted' | 'dismissed' | 'snoozed';
  expiresAt?: string;
}

export type InsightAction = 'accepted' | 'dismissed' | 'snoozed' | 'edited';
