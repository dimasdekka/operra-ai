"use client";

import { StaffVoicePanel } from "@/features/voice/staff-voice-panel";
import { money, type Invoice } from "./api";

interface PaymentProposal { request_id: string; amount_cents: number; promised_date: string; note: string }

export function CollectVoicePanel({ invoice, onSaved }: { invoice: Invoice; onSaved(): Promise<void> }) {
  return <StaffVoicePanel<PaymentProposal>
    agentName="Operra Collect" title="Talk through this invoice"
    introduction={`Browser voice sandbox, not an outgoing phone call. Play the caller using ${invoice.customer_name} and ${invoice.po_number}.`}
    apiBase="/v1/collect" startPath={`/v1/collect/invoices/${encodeURIComponent(invoice.id)}/voice-sessions`}
    disabled={invoice.status !== "overdue"} onSaved={onSaved}
    approvalNote="Confirm only if this matches the customer's agreement. This records a promise, not received payment."
    renderProposal={proposal => <><p className="text-body-medium">{money(proposal.amount_cents, invoice.currency)} · {proposal.promised_date}</p><p className="text-body-regular text-text-secondary">{proposal.note}</p></>}
  />;
}
