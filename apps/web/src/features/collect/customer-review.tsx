"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { featureRequest } from "@/lib/feature-http";
import { money, type Invoice } from "./api";

export interface CustomerRequest {
  id: string;
  invoice_id: string;
  customer_name?: string;
  kind: "promise" | "dispute" | "payment_claim" | "help";
  note: string;
  amount_cents?: number | null;
  promised_date?: string | null;
  status: "pending" | "accepted" | "declined";
  resolution_note?: string | null;
  created_at: string;
}

export const requestLabels = {
  promise: "Payment commitment",
  dispute: "Invoice issue",
  payment_claim: "Payment reported",
  help: "Help requested",
};
const path = (id: string) => `/v1/collect/invoices/${encodeURIComponent(id)}`;

export function CustomerAccess({ invoice }: { invoice: Invoice }) {
  const [link, setLink] = useState("");
  const [expires, setExpires] = useState("");
  const [busy, setBusy] = useState(false);
  const [revoke, setRevoke] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  async function changeAccess(remove: boolean) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true); setError(""); setMessage("");
    try {
      if (remove) {
        await featureRequest(`${path(invoice.id)}/portal-access/revoke`, { method: "POST" });
        setLink(""); setExpires(""); setRevoke(false);
        setMessage("Customer links for this invoice have been revoked.");
      } else {
        const result = await featureRequest<{ access_token: string; expires_at: string }>(`${path(invoice.id)}/portal-access`, { method: "POST" });
        setLink(`${window.location.origin}/collect#access=${encodeURIComponent(result.access_token)}`);
        setExpires(result.expires_at);
        setMessage("Link created. Share it privately with the authorized billing contact.");
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not update customer access."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function copy() {
    try { await navigator.clipboard.writeText(link); setMessage("Link copied. It has not been sent to the customer."); }
    catch { setError("Copy is unavailable. Select and copy the link below."); }
  }
  return <section className="operra-panel space-y-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:p-6">
    <div className="space-y-2"><h3 className="text-headline-medium">Customer access</h3><p className="text-body-regular text-text-secondary">Give {invoice.customer_name} a private page to view this invoice and respond to Finance.</p></div>
    <p className="text-caption-1-regular text-text-secondary">Anyone holding the link can access this invoice for seven days. Share only with its authorized billing contact. No email is sent automatically.</p>
    {link && <div className="space-y-3"><Input label="Private invoice link" value={link} isReadOnly /><p className="text-caption-1-regular text-text-secondary">Expires {new Date(expires).toLocaleString()}</p><Button variant="secondary" onClick={() => void copy()}>Copy customer link</Button></div>}
    <div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void changeAccess(false)}>{busy ? "Updating…" : "Create customer link"}</Button><Button variant="ghost" disabled={busy} onClick={() => setRevoke(true)}>Revoke invoice links</Button></div>
    {revoke && <div className="space-y-3 border-t border-separator-border pt-4"><p className="text-body-regular">All existing customer links for {invoice.id} will stop working. Saved responses remain available.</p><div className="flex flex-wrap gap-2"><Button variant="danger" disabled={busy} onClick={() => void changeAccess(true)}>Confirm revoke</Button><Button variant="secondary" disabled={busy} onClick={() => setRevoke(false)}>Keep access</Button></div></div>}
    {message && <p role="status" className="text-body-regular">{message}</p>}
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
  </section>;
}

function ReviewRequest({ request, invoice, onSaved }: { request: CustomerRequest; invoice: Invoice; onSaved(): Promise<void> }) {
  const [note, setNote] = useState("");
  const [decision, setDecision] = useState<"accepted" | "declined" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const retry = useRef({ signature: "", id: "" });
  const lock = useRef(false);
  async function save() {
    if (!decision || lock.current) return;
    if (note.trim().length < 5) { setError("Write a reply of at least five characters for the customer."); return; }
    const signature = JSON.stringify({ decision, note: note.trim() });
    if (retry.current.signature !== signature) retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true; setBusy(true); setError("");
    try {
      await featureRequest(`${path(invoice.id)}/customer-requests/${encodeURIComponent(request.id)}/resolve`, {
        method: "POST", body: JSON.stringify({ request_id: retry.current.id, decision, note: note.trim(), confirmation: true }),
      });
      await onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not save the review."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <article className="operra-panel space-y-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:p-6">
    <header className="flex flex-wrap justify-between gap-3 border-b border-separator-border pb-4"><h3 className="text-headline-medium">{requestLabels[request.kind]}</h3><span data-status={request.status} className="operra-request-status rounded-full px-3 py-1 text-caption-1-semibold">{request.status === "pending" ? "Needs review" : request.status === "accepted" ? "Accepted" : "Declined"}</span></header>
    <p className="whitespace-pre-wrap break-words text-body-regular">{request.note}</p>
    {request.amount_cents != null && <p className="text-body-medium">{money(request.amount_cents, invoice.currency)}{request.promised_date ? ` · ${request.promised_date}` : ""}</p>}
    <p className="text-caption-1-regular text-text-tertiary">Received {new Date(request.created_at).toLocaleString()}</p>
    {request.status === "pending" ? <div className="space-y-4 border-t border-separator-border pt-4">
      <Textarea label="Reply to the customer" hint="This reply will appear on their invoice page. Keep internal notes out of this field." value={note} onChange={value => { setNote(value); setDecision(null); }} maxLength={2000} rows={3} isDisabled={busy} />
      {request.kind === "payment_claim" && <p className="text-body-regular text-text-secondary">Review acknowledges the report. Verify the payment in your accounting system; accepting this request does not reduce the balance.</p>}
      {request.kind === "promise" && invoice.status !== "overdue" && <p className="text-body-regular text-text-secondary">Review the existing invoice outcome below before accepting a new commitment.</p>}
      {decision ? <div className="space-y-3 rounded-xl bg-background-secondary-default p-4"><p className="text-body-medium">{decision === "accepted" ? "Accept this response" : "Decline this response"} and publish your reply?</p><div className="flex flex-wrap gap-2"><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Confirm review"}</Button><Button variant="secondary" disabled={busy} onClick={() => setDecision(null)}>Back to reply</Button></div></div> : <div className="flex flex-wrap gap-2"><Button disabled={busy || note.trim().length < 5} onClick={() => setDecision("accepted")}>Accept and reply</Button><Button variant="secondary" disabled={busy || note.trim().length < 5} onClick={() => setDecision("declined")}>Decline and reply</Button></div>}
      {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
    </div> : <div className="operra-reply-well space-y-2"><p className="text-caption-1-semibold text-text-secondary">Your team's reply</p><p className="whitespace-pre-wrap break-words text-body-regular">{request.resolution_note}</p></div>}
  </article>;
}

export function CustomerReviews({ invoice, onSaved }: { invoice: Invoice; onSaved(): Promise<void> }) {
  const [items, setItems] = useState<CustomerRequest[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    featureRequest<CustomerRequest[]>(`${path(invoice.id)}/customer-requests`)
      .then(data => { if (active) setItems(data); })
      .catch(failure => { if (active) setError(failure.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [invoice.id, revision]);
  async function saved() { setRevision(value => value + 1); await onSaved(); }
  return <div className="grid min-w-0 items-start gap-6 xl:grid-cols-3"><div className="operra-review-lane space-y-5 xl:col-span-2"><header className="flex flex-wrap items-center justify-between gap-3"><div className="min-w-0 space-y-1"><h2 className="text-title-3-semibold">Customer responses</h2><p className="text-body-regular text-text-secondary">Review commitments and issues, then give the customer a clear next step.</p></div><Button variant="secondary" size="small" disabled={loading} onClick={() => setRevision(value => value + 1)}>Refresh responses</Button></header>
    {loading ? <p role="status" className="text-body-regular text-text-secondary">Loading customer responses…</p> : error ? <p role="alert" className="text-body-regular text-text-error-primary">{error}</p> : items.length ? items.map(item => <ReviewRequest key={item.id} request={item} invoice={invoice} onSaved={saved} />) : <div className="operra-panel space-y-2 rounded-3xl border border-border-button-default p-8"><h3 className="text-headline-medium">Ready for the conversation</h3><p className="text-body-regular text-text-secondary">Share an invoice link with the billing contact. Their commitments, payment reports and questions will appear here.</p></div>}
  </div><CustomerAccess key={invoice.id} invoice={invoice} /></div>;
}

export function ReviewOutcome({ invoice, expectedOutcomeId, onSaved }: { invoice: Invoice; expectedOutcomeId?: string; onSaved(): Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const retry = useRef({ signature: "", id: "" });
  const lock = useRef(false);
  if (invoice.status === "overdue") return null;
  async function reopen() {
    if (lock.current || note.trim().length < 5 || !expectedOutcomeId) return;
    const signature = JSON.stringify({ note: note.trim(), expectedOutcomeId });
    if (retry.current.signature !== signature) retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true; setBusy(true); setError("");
    try {
      await featureRequest(`${path(invoice.id)}/review-outcome`, { method: "POST", body: JSON.stringify({ request_id: retry.current.id, expected_outcome_id: expectedOutcomeId, note: note.trim(), confirmation: true }) });
      await onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not reopen the invoice."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <section className="operra-panel space-y-4 rounded-3xl border border-border-button-default bg-background-primary-default p-5">
    <h3 className="text-headline-medium">Review the existing outcome</h3>
    <p className="text-body-regular text-text-secondary">Resolved a blocker or need a revised commitment? Reopen collection after reviewing the history. The balance and original record stay intact.</p>
    {!expectedOutcomeId && <p role="alert" className="text-body-regular text-text-error-primary">The outcome history is unavailable. Refresh the invoice before reviewing it.</p>}
    {open ? <>
      <Textarea label="Internal review note" value={note} onChange={setNote} maxLength={1000} isDisabled={busy} />
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy || !expectedOutcomeId || note.trim().length < 5} onClick={() => void reopen()}>{busy ? "Saving…" : "Confirm and reopen collection"}</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>Keep current outcome</Button>
      </div>
    </> : <Button variant="secondary" disabled={!expectedOutcomeId} onClick={() => setOpen(true)}>Review and reopen</Button>}
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
  </section>;
}
