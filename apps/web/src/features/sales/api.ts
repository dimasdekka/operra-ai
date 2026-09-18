import { featureRequest } from "@/lib/feature-http";
import type { Discovery, SalesDetail, SalesLead } from "./types";

const path = (id: string) => `/v1/sales/leads/${encodeURIComponent(id)}`;
export const resolveFollowup = (
  lead: SalesLead,
  followupId: string,
  outcome: "completed" | "cancelled",
  note: string,
  requestId: string,
) =>
  featureRequest(`${path(lead.id)}/followups/resolve`, {
    method: "POST",
    body: JSON.stringify({
      request_id: requestId,
      expected_revision: lead.revision,
      confirmed: true,
      followup_id: followupId,
      outcome,
      note,
    }),
  });
export const listLeads = () => featureRequest<SalesLead[]>("/v1/sales/leads");
export const getLead = (id: string) => featureRequest<SalesDetail>(path(id));
export const analyzeNotes = (id: string, notes: string) =>
  featureRequest<{ discovery: Discovery; requires_review: true }>(
    `${path(id)}/draft`,
    { method: "POST", body: JSON.stringify({ notes }) },
    40000,
  );
export const saveDiscovery = (
  lead: SalesLead,
  discovery: Discovery,
  requestId: string,
) =>
  featureRequest(`${path(lead.id)}/discovery`, {
    method: "POST",
    body: JSON.stringify({
      request_id: requestId,
      expected_revision: lead.revision,
      confirmed: true,
      discovery,
    }),
  });
export const requestFollowup = (
  lead: SalesLead,
  dueDate: string,
  note: string,
  requestId: string,
) =>
  featureRequest(`${path(lead.id)}/followups`, {
    method: "POST",
    body: JSON.stringify({
      request_id: requestId,
      expected_revision: lead.revision,
      confirmed: true,
      due_date: dueDate,
      note,
    }),
  });
