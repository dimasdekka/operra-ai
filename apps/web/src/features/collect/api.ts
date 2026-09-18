import { featureRequest } from "@/lib/feature-http";

export interface Invoice {
  id: string;
  customer_name: string;
  description: string;
  amount_cents: number;
  currency: string;
  due_date: string;
  po_number: string;
  status: "overdue" | "promised" | "disputed";
}

export interface CollectionAction {
  id: string;
  kind: "promise" | "dispute" | "followup" | "correction" | "escalation" | "task_resolution";
  actor_id: string;
  created_at: string;
  payload: {
    amount_cents?: number;
    promised_date?: string;
    note?: string;
    reason?: string;
    due_date?: string;
    proposed_po?: string;
    task_id?: string;
    status?: "completed" | "cancelled";
  };
}

export interface InvoiceDetail {
  invoice: Invoice;
  actions: CollectionAction[];
}

const request = <T>(path: string, init?: RequestInit) =>
  featureRequest<T>(`/v1/collect${path}`, init);

export const listInvoices = () => request<Invoice[]>("/invoices");
export const getInvoice = (id: string) =>
  request<InvoiceDetail>(`/invoices/${encodeURIComponent(id)}`);
export const resolveTask = (id: string, body: object) =>
  request(`/invoices/${encodeURIComponent(id)}/tasks/resolve`, {
    method: "POST", body: JSON.stringify(body),
  });
export const saveOutcome = (
  id: string,
  kind: "promises" | "disputes" | "followups" | "corrections" | "escalations",
  body: object,
) =>
  request(`/invoices/${encodeURIComponent(id)}/${kind}`, {
    method: "POST",
    body: JSON.stringify(body),
  });

export function money(cents: number, currency: string) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency }).format(
    cents / 100,
  );
}

export function parseCents(value: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(value.trim())) return null;
  const [whole, decimals = ""] = value.trim().split(".");
  const cents = Number(whole) * 100 + Number(decimals.padEnd(2, "0"));
  return Number.isSafeInteger(cents) && cents > 0 ? cents : null;
}
