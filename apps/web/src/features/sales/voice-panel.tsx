"use client";

import { StaffVoicePanel } from "@/features/voice/staff-voice-panel";
import type { Discovery, SalesLead } from "./types";
import { useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { DiscoveryForm } from "./discovery-form";

interface DiscoveryProposal { request_id: string; expected_revision: number; discovery: Discovery }
const labels: Record<keyof Discovery, string> = {
  pain_point: "Business problem", company_size: "Company size", monthly_volume: "Monthly volume",
  budget_signal: "Budget", decision_role: "Decision role", timeline: "Timeline",
  buying_intent: "Interest", evidence_note: "Conversation evidence",
};

export function SalesVoicePanel({ lead, onSaved }: { lead: SalesLead; onSaved(): Promise<void> }) {
  return <StaffVoicePanel<DiscoveryProposal>
    agentName="Operra Sales" title="Talk through discovery"
    introduction={`Browser voice sandbox, not an outgoing phone call. Play the caller as ${lead.contact_name} from ${lead.company_name}.`}
    apiBase="/v1/sales" startPath={`/v1/sales/leads/${encodeURIComponent(lead.id)}/voice-sessions`}
    disabled={lead.discovery?.buying_intent === "not_interested"} onSaved={onSaved}
    approvalNote="Review and correct the draft before saving. Saving does not book a call or contact the lead."
    renderApproval={proposal => <VoiceDraftReview key={proposal.request_id} proposal={proposal} lead={lead} onSaved={onSaved} />}
    renderProposal={proposal => <dl className="grid gap-3">{Object.entries(proposal.discovery).map(([key, value]) => <div key={key}><dt className="text-caption-1-semibold text-text-tertiary">{labels[key as keyof Discovery]}</dt><dd className="whitespace-pre-wrap text-body-regular">{value === null || value === "" ? "Not provided" : String(value).replaceAll("_", " ")}</dd></div>)}</dl>}
  />;
}

function VoiceDraftReview({ proposal, lead, onSaved }: { proposal: DiscoveryProposal; lead: SalesLead; onSaved(): Promise<void> }) {
  const [editing, setEditing] = useState(false);
  if (!editing) return <Button variant="secondary" onClick={() => setEditing(true)}>Review and edit discovery</Button>;
  return <DiscoveryForm lead={{ ...lead, revision: proposal.expected_revision }} initialDraft={proposal.discovery} onSaved={() => void onSaved()} />;
}
