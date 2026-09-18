import type { ManagedVoiceEvent } from "@/features/voice/managed-voice-adapter";

export interface VoiceEvidence {
  title: string;
  description: string;
  fields: { label: string; value: string }[];
}

const views: Record<string, { title: string; description: string; fields: Record<string, string> }> = {
  verify_customer: { title: "Customer matched", description: "Care can now check this customer's records.", fields: { name: "Customer", email_masked: "Email" } },
  get_order: { title: "Your order", description: "Retrieved from company records during this call.", fields: { order_id: "Order", item_summary: "Items", status: "Order status", ordered_at: "Ordered" } },
  get_refund_status: { title: "Your refund", description: "The recorded status, not a new payment or refund approval.", fields: { order_id: "Order", status: "Refund status", expected_by: "Expected by", destination: "Destination" } },
  escalate_to_human: { title: "Support review requested", description: "A request is in the team's queue. This does not mean a person has joined the call.", fields: { handoff_id: "Request", status: "Queue status", priority: "Priority" } },
};

/** Whitelist customer-safe fields. Never render arbitrary tool payloads or errors. */
export function evidenceFromEvent(event: ManagedVoiceEvent): VoiceEvidence | null {
  if (event.type !== "care.tool" || event.result?.status !== "succeeded") return null;
  const view = views[event.name ?? ""];
  const data = event.result.result;
  if (!view || !data || typeof data !== "object" || Array.isArray(data)) return null;
  const record = data as Record<string, unknown>;
  const fields = Object.entries(view.fields).flatMap(([key, label]) =>
    typeof record[key] === "string" && record[key] ? [{ label, value: String(record[key]).replaceAll("_", " ") }] : []);
  if (!fields.length) return null;
  if (event.name === "get_refund_status" && typeof record.amount_cents === "number" && Number.isFinite(record.amount_cents) && typeof record.currency === "string" && /^[A-Z]{3}$/.test(record.currency)) {
    fields.push({ label: "Amount", value: `${record.currency} ${(record.amount_cents / 100).toFixed(2)}` });
  }
  return { title: view.title, description: view.description, fields };
}
