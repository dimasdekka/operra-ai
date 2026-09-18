export interface Discovery {
  pain_point: string;
  company_size: number | null;
  monthly_volume: number | null;
  budget_signal: "unknown" | "not_set" | "allocated";
  decision_role: "unknown" | "recommender" | "decision_maker";
  timeline: "unknown" | "later" | "this_quarter" | "this_month";
  buying_intent:
    | "unknown"
    | "exploring"
    | "evaluating"
    | "ready"
    | "not_interested";
  evidence_note: string;
}

export interface SalesLead {
  id: string;
  company_name: string;
  contact_name: string;
  source: string;
  status: "new" | "reviewed" | "followup_requested";
  revision: number;
  score: number;
  recommendation: string;
  discovery: Discovery | null;
}

export interface SalesDetail {
  lead: SalesLead;
  actions: {
    id: string;
    kind: "discovery" | "followup" | "followup_resolution";
    actor_id: string;
    created_at: string;
    payload: Record<string, unknown>;
  }[];
}

export const emptyDiscovery: Discovery = {
  pain_point: "",
  company_size: null,
  monthly_volume: null,
  budget_signal: "unknown",
  decision_role: "unknown",
  timeline: "unknown",
  buying_intent: "unknown",
  evidence_note: "",
};
