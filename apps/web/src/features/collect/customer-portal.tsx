"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Form } from "react-aria-components";
import { RiArrowRightLine, RiCheckLine, RiRefreshLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea as TextArea } from "@/components/base/textarea/textarea";
import { Tabs, TabList, Tab, TabPanel } from "@/components/base/tabs/tabs";
import { OperraBrand } from "@/components/operra-brand";
import { featureRequest } from "@/lib/feature-http";
import { cx } from "@/utils/cx";
import { money, parseCents, type Invoice } from "./api";
import { InvoiceStateSummary } from "./invoice-state-summary";

type Kind = "promise" | "dispute" | "payment_claim" | "help";
type RequestBody = { request_id: string; kind: Kind; note: string; amount_cents?: number; promised_date?: string };
type Receipt = Omit<RequestBody, "request_id"> & {
  id: string;
  created_at: string;
  status: "pending" | "accepted" | "declined";
  resolution_note?: string;
};
type PortalData = { invoice: Invoice; requests: Receipt[] };
const TOKEN_KEY = "operra.collect.invoice-token";
const PENDING_KEY = "operra.collect.pending-request";
const actions: { id: Kind; label: string; description: string; noteLabel: string }[] = [
  { id: "promise", label: "Promise to pay", description: "Let Finance know how much you plan to pay and when.", noteLabel: "Note for Finance" },
  { id: "dispute", label: "Report an issue", description: "Tell us what needs a closer look so Finance can review your invoice.", noteLabel: "What seems incorrect?" },
  { id: "payment_claim", label: "Already paid", description: "Share your payment details so Finance can match them to this invoice.", noteLabel: "Payment reference and details" },
  { id: "help", label: "Ask Finance", description: "Have a question about this invoice? Send it directly to Finance.", noteLabel: "Your question" },
];
const panel = "rounded-3xl border border-border-button-default bg-background-primary-default";

function stored(key: string) {
  try { return sessionStorage.getItem(key); } catch { return null; }
}
function store(key: string, value: string | null) {
  try { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } catch { /* The current tab still works without storage. */ }
}
function expired(error: unknown) {
  const status = (error as { status?: number } | null)?.status;
  return status === 401 || status === 403 || status === 410 ||
    (error instanceof Error && /expired|invalid.*token|token.*invalid|unauthorized|forbidden|invalid.*link|access.*(invalid|revoked|denied)/i.test(error.message));
}
function request<T>(token: string, path: string, init?: RequestInit) {
  // Shared transport must honor init.credentials; no workspace auth is used here.
  return featureRequest<T>(`/v1/public/collect${path}`, {
    ...init, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer",
    headers: { Authorization: `Bearer ${token}` },
  });
}
function dateLabel(value: string) {
  const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00` : value);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(date);
}
function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
function isPortalData(value: PortalData): boolean {
  const invoice = value?.invoice;
  if (!invoice || !Array.isArray(value.requests) ||
      ![invoice.id, invoice.customer_name, invoice.description, invoice.currency, invoice.due_date, invoice.po_number].every(field => typeof field === "string") ||
      !Number.isSafeInteger(invoice.amount_cents) || invoice.amount_cents < 0 ||
      !["overdue", "promised", "disputed"].includes(invoice.status) ||
      !["outstanding", "unknown"].includes(invoice.balance_status) ||
      !["recorded", "none", "unknown"].includes(invoice.promise_status) ||
      !["under_review", "none", "unknown"].includes(invoice.dispute_status)) return false;
  try { money(invoice.amount_cents, invoice.currency); } catch { return false; }
  return value.requests.every(item => item && typeof item.id === "string" && typeof item.note === "string" &&
    typeof item.created_at === "string" && actions.some(action => action.id === item.kind) &&
    ["pending", "accepted", "declined"].includes(item.status) &&
    (item.amount_cents == null || Number.isSafeInteger(item.amount_cents)) &&
    (item.promised_date == null || typeof item.promised_date === "string") &&
    (item.resolution_note == null || typeof item.resolution_note === "string"));
}
function Detail({ label, children }: { label: string; children: ReactNode }) {
  return <div className="min-w-0 space-y-1"><dt className="text-caption-1-medium text-text-tertiary">{label}</dt><dd className="break-words text-body-medium text-text-primary">{children}</dd></div>;
}

export function CustomerPortal() {
  const [access, setAccess] = useState<{ token: string; revision: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [invalid, setInvalid] = useState(false);
  useLayoutEffect(() => {
    let revision = 0;
    const readAccess = () => {
      const fragment = window.location.hash;
      const params = new URLSearchParams(fragment.slice(1));
      // Strip the fragment before storage, rendering invoice details, or API work.
      if (fragment) window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
      const hasFragment = fragment.length > 0;
      const token = hasFragment ? (params.get("access") ?? "").trim() : stored(TOKEN_KEY);
      if (hasFragment) {
        store(TOKEN_KEY, null);
        store(PENDING_KEY, null);
      }
      if (token) store(TOKEN_KEY, token);
      setAccess(token ? { token, revision: ++revision } : null);
      setInvalid(false);
      setReady(true);
    };
    readAccess();
    window.addEventListener("hashchange", readAccess);
    return () => window.removeEventListener("hashchange", readAccess);
  }, []);
  function invalidate() {
    store(TOKEN_KEY, null);
    store(PENDING_KEY, null);
    setAccess(null);
    setInvalid(true);
  }
  return <div className="min-h-dvh bg-background-full text-text-primary">
    <header className="border-b border-separator-border bg-background-primary-default">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-5 sm:px-8">
        <OperraBrand />
        <span className="text-caption-1-medium text-text-secondary">Collect / Customer billing</span>
      </div>
    </header>
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-8 sm:py-12">
      {!ready ? <StateCard title="Opening your invoice…" loading /> : access ?
        <InvoiceSession key={access.revision} token={access.token} invalidate={invalidate} /> :
        <StateCard title={invalid ? "This invoice link is no longer available" : "Open your private invoice link"}>
          <p>{invalid ? "Your link may have expired or been revoked. Ask Finance for a new invoice link." : "Use the private link Finance shared to view your balance and contact Finance."}</p>
        </StateCard>}
    </main>
    <footer className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 pb-8 text-caption-1-medium text-text-tertiary sm:px-8">
      <span>Powered by Operra Collect</span><span>Your invoice. A direct line to Finance.</span>
    </footer>
  </div>;
}

function StateCard({ title, children, loading = false }: { title: string; children?: ReactNode; loading?: boolean }) {
  return <section aria-busy={loading} className={cx(panel, "mx-auto flex max-w-xl flex-col gap-4 p-8 sm:p-12")}>
    <h1 className="text-title-2-medium" role={loading ? "status" : undefined}>{title}</h1>
    <div className="space-y-4 text-body-regular text-text-secondary">{children}</div>
  </section>;
}

function InvoiceSession({ token, invalidate }: { token: string; invalidate: () => void }) {
  const [data, setData] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const active = useRef(true);
  const invalidateRef = useRef(invalidate);
  invalidateRef.current = invalidate;
  useEffect(() => {
    active.current = true;
    return () => { active.current = false; };
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    let disposed = false;
    setLoading(true);
    setFailed(false);
    // Never show a cached customer's invoice while revalidating access.
    setData(null);
    request<PortalData>(token, "/invoice", { signal: AbortSignal.any([abort.signal, AbortSignal.timeout(12000)]) })
      .then(next => {
        if (disposed) return;
        if (!isPortalData(next)) throw new Error("Unexpected invoice response");
        setData(next);
      })
      .catch(error => {
        if (disposed) return;
        if (expired(error)) invalidateRef.current();
        else setFailed(true);
      })
      // A timeout must finish loading and expose retry; only cleanup suppresses updates.
      .finally(() => { if (!disposed) setLoading(false); });
    return () => { disposed = true; abort.abort(); };
  }, [token, refresh]);
  if (loading) return <StateCard title="Loading your invoice…" loading><p>Retrieving your invoice and request history.</p></StateCard>;
  if (failed || !data) return <StateCard title="We couldn’t open this invoice">
    <p role="alert">Please retry. If your link has expired, ask Finance to send a new one.</p>
    <Button variant="secondary" leadingIcon={RiRefreshLine} onClick={() => setRefresh(value => value + 1)}>Retry loading invoice</Button>
  </StateCard>;
  const invoice = data.invoice;
  return <div className="space-y-8">
    <div className="space-y-3"><p className="text-caption-1-semibold text-text-tertiary">YOUR BILLING PORTAL</p><h1 className="text-title-1-medium">Let’s take care of your invoice.</h1><p className="break-words text-body-regular text-text-secondary">Hello, {invoice.customer_name}. Review the details and choose how we can help.</p></div>
    <div className="grid min-w-0 items-start gap-6 lg:grid-cols-5">
      <aside aria-label="Invoice details" className={cx(panel, "min-w-0 overflow-hidden lg:col-span-2")}>
        <div className="space-y-4 border-b border-separator-border p-6 sm:p-8">
          <h2 className="text-body-medium text-text-secondary">Outstanding invoice amount</h2>
          <p className="break-words text-title-1-medium tabular-nums">{money(invoice.amount_cents, invoice.currency)}</p>
          <p className="text-body-regular text-text-secondary">Due {dateLabel(invoice.due_date)}</p>
          <InvoiceStateSummary invoice={invoice} />
        </div>
        <dl className="grid gap-6 p-6 sm:p-8"><Detail label="Billed to">{invoice.customer_name}</Detail><Detail label="Invoice reference">{invoice.id}</Detail><Detail label="Description">{invoice.description || "No description provided"}</Detail><Detail label="Purchase order">{invoice.po_number || "Not provided"}</Detail><Detail label="Currency">{invoice.currency}</Detail></dl>
        <p className="border-t border-separator-border px-6 py-5 text-caption-1-medium text-text-tertiary sm:px-8">Requests are reviewed by Finance. Submitting a request does not process a payment or change your invoice balance.</p>
      </aside>
      <section aria-label="Contact Finance" className={cx(panel, "min-w-0 p-4 sm:p-8 lg:col-span-3")}>
        <RequestComposer invoice={invoice} token={token} requests={data.requests} onExpired={() => { if (active.current) invalidateRef.current(); }} onReceipt={receipt => {
          if (active.current) setData(current => current ? { ...current, requests: [...current.requests.filter(item => item.id !== receipt.id), receipt] } : current);
        }} />
      </section>
    </div>
    <section aria-labelledby="history-heading" className={cx(panel, "p-6 sm:p-8")}>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4"><div className="space-y-1"><h2 id="history-heading" className="text-title-3-semibold">Your requests</h2><p className="text-body-regular text-text-secondary">Receipts and updates from Finance, all in one place.</p></div><Button variant="secondary" leadingIcon={RiRefreshLine} onClick={() => setRefresh(value => value + 1)}>Refresh history</Button></div>
      {data.requests.length === 0 ? <p className="rounded-xl bg-background-secondary-default p-6 text-body-regular text-text-secondary">No requests yet. Any updates you send will appear here.</p> :
        <ol className="divide-y divide-separator-border">{[...data.requests].sort((a, b) => b.created_at.localeCompare(a.created_at)).map(receipt => <li key={receipt.id} className="space-y-4 py-6 first:pt-0 last:pb-0">
          <div className="flex flex-wrap justify-between gap-3"><div><h3 className="text-body-medium">{actions.find(action => action.id === receipt.kind)?.label ?? "Invoice request"}</h3><p className="text-caption-1-medium text-text-tertiary"><time dateTime={receipt.created_at}>{dateLabel(receipt.created_at)}</time></p></div><span className={cx("h-fit rounded-full px-3 py-1 text-caption-1-semibold", receipt.status === "declined" ? "bg-background-tertiary-error text-text-error-primary" : "bg-background-secondary-default text-text-secondary")}>{receipt.status === "pending" ? "Awaiting Finance" : receipt.status === "accepted" ? "Accepted" : "Declined"}</span></div>
          <p className="whitespace-pre-wrap break-words text-body-regular text-text-secondary">{receipt.note}</p>
          <dl className="flex flex-wrap gap-6">{receipt.amount_cents != null && <Detail label="Amount">{money(receipt.amount_cents, invoice.currency)}</Detail>}{receipt.promised_date && <Detail label="Promised payment date">{dateLabel(receipt.promised_date)}</Detail>}</dl>
          {receipt.resolution_note && <div className="space-y-1 rounded-xl bg-background-secondary-default p-4"><p className="text-caption-1-semibold">Finance’s response</p><p className="whitespace-pre-wrap break-words text-body-regular text-text-secondary">{receipt.resolution_note}</p></div>}
          <p className="break-all text-caption-1-medium text-text-tertiary">Receipt reference: {receipt.id}</p>
        </li>)}</ol>}
    </section>
  </div>;
}

function RequestComposer({ invoice, token, requests, onExpired, onReceipt }: { invoice: Invoice; token: string; requests: Receipt[]; onExpired: () => void; onReceipt: (receipt: Receipt) => void }) {
  const [kind, setKind] = useState<Kind>("promise");
  const [note, setNote] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [review, setReview] = useState<RequestBody | null>(null);
  const [attempted, setAttempted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState<RequestBody | null>(null);
  const lock = useRef(false);
  const alive = useRef(true);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    alive.current = true;
    try {
      const saved = JSON.parse(stored(PENDING_KEY) ?? "null") as { token: string; invoiceId: string; body: RequestBody } | null;
      if (saved?.token === token && saved.invoiceId === invoice.id && saved.body?.request_id && actions.some(action => action.id === saved.body.kind)) {
        if (requests.some(item => item.id === saved.body.request_id)) { store(PENDING_KEY, null); setReceipt(saved.body); }
        else { setReview(saved.body); setAttempted(true); }
      }
    } catch { store(PENDING_KEY, null); }
    return () => { alive.current = false; };
    // Restore only when this invoice's composer mounts, including after a history refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoice.id, token]);
  useEffect(() => { if (review || receipt) heading.current?.focus(); }, [review, receipt]);
  const action = actions.find(item => item.id === kind)!;
  const needsAmount = kind === "promise" || kind === "payment_claim";
  function prepare() {
    setError("");
    const cents = needsAmount ? parseCents(amount) : null;
    const trimmedNote = note.trim();
    if (Array.from(trimmedNote).length < 5 || Array.from(trimmedNote).length > 2000) { setError("Enter a note between 5 and 2,000 characters, excluding surrounding spaces."); return; }
    if (needsAmount && cents === null) { setError("Enter a positive amount with no more than two decimal places."); return; }
    if (kind === "promise" && cents !== null && cents > invoice.amount_cents) { setError("Your promised amount cannot exceed the outstanding invoice amount."); return; }
    if (kind === "promise" && (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date < today())) { setError("Choose today or a future date for your payment promise."); return; }
    setReview({ request_id: crypto.randomUUID(), kind, note: trimmedNote, ...(cents !== null ? { amount_cents: cents } : {}), ...(kind === "promise" ? { promised_date: date } : {}) });
  }
  async function commit() {
    if (!review || lock.current) return;
    lock.current = true;
    setBusy(true);
    setAttempted(true);
    setError("");
    // Keep the exact payload and UUID through uncertain responses and reloads.
    store(PENDING_KEY, JSON.stringify({ token, invoiceId: invoice.id, body: review }));
    try {
      const received = await request<Receipt>(token, "/requests", { method: "POST", body: JSON.stringify(review) });
      if (!alive.current) return;
      if (!isPortalData({ invoice, requests: [received] }) || received.id !== review.request_id) throw new Error("Unexpected receipt response");
      store(PENDING_KEY, null);
      onReceipt(received);
      setReceipt({ ...received, request_id: received.id });
      setReview(null);
    } catch (caught) {
      if (!alive.current) return;
      if (expired(caught)) onExpired();
      else {
        const status = (caught as { status?: number } | null)?.status;
        if (status !== undefined && status >= 400 && status < 500 && status !== 408) {
          // A definite rejection permits correction, including after restoring a pending draft.
          store(PENDING_KEY, null);
          setKind(review.kind);
          setNote(review.note);
          setAmount(review.amount_cents == null ? "" : (review.amount_cents / 100).toFixed(2));
          setDate(review.promised_date ?? "");
          setReview(null);
          setAttempted(false);
          setError(status === 409 ? "This request conflicts with the current invoice or request reference. Review the details and submit again." : "Finance could not accept this request. Check the details and review it again before sending.");
        } else setError("We couldn’t confirm receipt. Retry this same request; its reference stays the same to prevent duplicates.");
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function reset() {
    setReceipt(null); setReview(null); setAttempted(false); setNote(""); setAmount(""); setDate(""); setError("");
  }
  if (receipt) return <div className="space-y-6" role="status">
    <div className="space-y-2"><h2 ref={heading} tabIndex={-1} className="text-title-2-medium outline-none">Your request has been received.</h2><p className="text-body-regular text-text-secondary">Your request is now in the history below. Refresh history later for updates from Finance.</p></div>
    <ReviewDetails body={receipt} invoice={invoice} />
    <Button variant="secondary" leadingIcon={RiCheckLine} onClick={reset}>Send another request</Button>
  </div>;
  if (review) return <div className="space-y-6" aria-busy={busy}>
    <div className="space-y-2"><p className="text-caption-1-semibold text-text-tertiary">{attempted ? "REQUEST READY TO RETRY" : "REVIEW BEFORE SENDING"}</p><h2 ref={heading} tabIndex={-1} className="text-title-2-medium outline-none">Everything look right?</h2><p className="text-body-regular text-text-secondary">These exact details will be sent to Finance for this invoice.</p></div>
    <ReviewDetails body={review} invoice={invoice} />
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button disabled={busy} onClick={() => void commit()}>{busy ? "Sending request…" : attempted ? "Retry same request" : "Confirm and send"}</Button>{!attempted && <Button variant="secondary" onClick={() => { setReview(null); setError(""); }}>Edit details</Button>}</div>
    {attempted && <p className="text-caption-1-medium text-text-tertiary">The details stay locked while receipt is uncertain. Retrying uses the same request reference.</p>}
  </div>;
  return <div className="space-y-6">
    <div className="space-y-2"><h2 className="text-title-2-medium">How can we help?</h2><p className="text-body-regular text-text-secondary">Choose an option. You’ll review everything before sending.</p></div>
    <Tabs selectedKey={kind} onSelectionChange={key => { setKind(key as Kind); setError(""); setNote(""); setAmount(""); setDate(""); }}>
      <TabList aria-label="Invoice request type" className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">{actions.map(item => <Tab key={item.id} id={item.id} className={({ isSelected }) => cx("min-h-11 justify-center rounded-lg px-1 sm:px-2", isSelected && "bg-background-secondary-default")}>{item.label}</Tab>)}</TabList>
      {actions.map(item => <TabPanel key={item.id} id={item.id}>
        <Form className="space-y-5" onSubmit={event => { event.preventDefault(); prepare(); }}>
          <p className="text-body-regular text-text-secondary">{action.description}</p>
          {needsAmount && <Input label={`${kind === "promise" ? "Amount you plan to pay" : "Amount paid"} (${invoice.currency})`} value={amount} onChange={setAmount} inputMode="decimal" isRequired hint="Enter an amount using a decimal point, for example 1250.00." />}
          {kind === "promise" && <Input label="Planned payment date" type="date" value={date} onChange={setDate} isRequired hint="Choose today or a future date." />}
          <TextArea label={action.noteLabel} value={note} onChange={setNote} isRequired minLength={5} rows={5} maxLength={2000} showCount hint={kind === "payment_claim" ? "Use 5–2,000 characters. Include the payment date, method and reference. Do not include full card or bank account numbers." : "Use 5–2,000 characters. Include the details Finance needs. Do not include passwords or sensitive payment information."} />
          {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
          <Button type="submit" trailingIcon={RiArrowRightLine}>Review request</Button>
        </Form>
      </TabPanel>)}
    </Tabs>
  </div>;
}

function ReviewDetails({ body, invoice }: { body: RequestBody; invoice: Invoice }) {
  return <dl className="grid min-w-0 gap-5 rounded-2xl bg-background-secondary-default p-5">
    <Detail label="Request">{actions.find(action => action.id === body.kind)?.label}</Detail>
    <Detail label="Invoice">{invoice.id} · {invoice.customer_name}</Detail>
    {body.amount_cents != null && <Detail label="Amount">{money(body.amount_cents, invoice.currency)}</Detail>}
    {body.promised_date && <Detail label="Promised payment date">{dateLabel(body.promised_date)} ({body.promised_date})</Detail>}
    <Detail label="Message to Finance"><span className="whitespace-pre-wrap">{body.note}</span></Detail>
    <Detail label="Request reference"><span className="break-all">{body.request_id}</span></Detail>
  </dl>;
}
