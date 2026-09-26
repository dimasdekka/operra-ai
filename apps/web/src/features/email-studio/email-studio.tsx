"use client";

import { useEffect, useRef, useState } from "react";
import { RiMailLine, RiSaveLine, RiSendPlaneLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { featureRequest } from "@/lib/feature-http";

type Template = { feature: string; subject: string; body: string; revision: number };
type TemplateRevision = { revision: number; subject: string; body: string; actor: string; saved_at: string | null };
type TemplateHistory = { revisions: TemplateRevision[]; next_before: number | null };
type Source = { id: string; label: string; version: string; recipient: string; blocked: string | null; values: { name: string; reference: string; summary: string; company: string } };
type Draft = { id: string; feature: string; recipient: string; subject: string; body: string; status: string };
type Overview = { templates: Template[]; drafts: Draft[]; configured: boolean; sender: string | null; test_recipient: string };
const panel = "flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6";

export function EmailStudio() {
  const [data, setData] = useState<Overview | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  const [history, setHistory] = useState<TemplateRevision[]>([]);
  const [historyBefore, setHistoryBefore] = useState<number | null>(null);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [values, setValues] = useState({ name: "", reference: "", summary: "", company: "" });
  const [recipient, setRecipient] = useState("");
  const [sources, setSources] = useState<Source[]>([]);
  const [source, setSource] = useState<Source | null>(null);
  const [preview, setPreview] = useState<{ subject: string; body: string } | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const requestKey = useRef({ payload: "", id: "" });
  useEffect(() => { setSource(null); setSources([]); setValues({ name: "", reference: "", summary: "", company: "" }); setRecipient(""); setPreview(null); setHistory([]); setHistoryBefore(null); setHistoryLoaded(false); }, [template?.feature]);
  async function reload() {
    const next = await featureRequest<Overview>("/v1/email");
    setData(next);
    return next;
  }
  useEffect(() => { let alive = true; featureRequest<Overview>("/v1/email").then(next => {
    if (alive) { setData(next); setTemplate(next.templates[0] ?? null); }
  }).catch(e => { if (alive) setError(e.message); }); return () => { alive = false; }; }, []);
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(""); setNotice("");
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : "Request failed"); }
    finally { lock.current = false; setBusy(false); }
  }
  const post = <T,>(path: string, body: unknown) => featureRequest<T>(`/v1/email${path}`, { method: "POST", body: JSON.stringify(body) }, 25000);
  function edit(change: Partial<Template>) { setTemplate(current => current ? { ...current, ...change } : current); setPreview(null); }
  async function loadHistory(append = false) {
    if (!template) return;
    const query = append && historyBefore ? `?before=${historyBefore}` : "";
    const result = await featureRequest<TemplateHistory>(`/v1/email/templates/${template.feature}/history${query}`);
    setHistory(current => append ? [...current, ...result.revisions] : result.revisions);
    setHistoryBefore(result.next_before);
    setHistoryLoaded(true);
  }
  async function queue(test: boolean) {
    const payload = { ...template, values, source_id: source?.id ?? null, source_version: source?.version ?? null, recipient: test ? data?.test_recipient : recipient };
    const encoded = JSON.stringify(payload);
    if (requestKey.current.payload !== encoded) requestKey.current = { payload: encoded, id: crypto.randomUUID() };
    await post("/drafts", { ...payload, request_id: requestKey.current.id });
    await reload(); setNotice("Draft saved for approval. No email has been sent.");
  }
  return <main className="flex flex-col gap-8 text-body-regular text-text-primary">
    <header className="flex flex-wrap items-start justify-between gap-5">
      <div className="flex flex-col gap-2"><p className="text-caption-1-semibold text-text-secondary">COMPANY COMMUNICATIONS</p><h1 className="text-display-4-medium">Email Studio</h1><p className="text-text-secondary">Thoughtful messages. Your data. A human check before every send.</p></div>
      <Button variant="secondary" leadingIcon={RiMailLine} disabled={busy} onClick={() => void run(async () => { const next = await reload(); if (!template) setTemplate(next.templates[0] ?? null); setNotice("Inbox refreshed."); })}>Refresh</Button>
    </header>
    {error && <p role="alert" className="rounded-xl border border-border-button-default bg-background-primary-default p-4 text-text-error-primary">{error}</p>}
    {notice && <p role="status" className="rounded-xl bg-background-primary-default p-4">{notice}</p>}
    <section className={panel} aria-label="Sending connection"><h2 className="text-title-3-semibold">{data?.configured ? "SMTP configured · connection not yet tested" : "Connect your company email"}</h2><p className="text-text-secondary">{data?.sender ?? "No sender connected. Your administrator must configure this company's SMTP credentials on the server."}</p><p className="text-caption-1-regular text-text-secondary">Templates and previews work without a connection. Credentials never enter the browser. Only one-to-one operational emails; automated campaigns are not enabled.</p></section>
    {!data && !error && <p role="status">Loading your templates…</p>}
    {data && !template && <p>No email features are available for your role.</p>}
    {template && <>
      <nav aria-label="Email templates" className="flex flex-wrap gap-2">{data?.templates.map(item => <Button key={item.feature} disabled={busy} variant={template.feature === item.feature ? "secondary" : "ghost"} aria-pressed={template.feature === item.feature} onClick={() => { if ((template.subject !== data.templates.find(t => t.feature === template.feature)?.subject || template.body !== data.templates.find(t => t.feature === template.feature)?.body) && !window.confirm("Discard unsaved template edits?")) return; setTemplate(item); setPreview(null); }}>{item.feature === "care" ? "Care · Support update" : item.feature === "collect" ? "Collect · Invoice follow-up" : "Sales · Conversation follow-up"}</Button>)}</nav>
      <div className="grid gap-6 xl:grid-cols-2">
        <section className={panel}><h2 className="text-title-2-medium">Write the template</h2>
          <Input label="Subject" value={template.subject} onChange={subject => edit({ subject })} isDisabled={busy} maxLength={300} />
          <Textarea label="Email body" value={template.body} onChange={body => edit({ body })} rows={9} isDisabled={busy} maxLength={10000} />
          <p className="text-caption-1-regular text-text-secondary">Variables: {"{{name}}, {{reference}}, {{summary}}, {{company}}"}. Plain text only. Nothing is inferred by AI.</p>
          <div className="flex flex-wrap gap-3"><Button variant="secondary" leadingIcon={RiSaveLine} disabled={busy} onClick={() => void run(async () => { await post("/templates", template); const next = await reload(); setTemplate(next.templates.find(t => t.feature === template.feature) ?? null); setHistory([]); setHistoryBefore(null); setHistoryLoaded(false); setNotice("Template saved as a new revision for your company."); })}>Save template</Button><Button variant="ghost" disabled={busy} onClick={() => void run(() => loadHistory(false))}>{historyLoaded ? "Refresh version history" : "View version history"}</Button></div>
          {historyLoaded && <div className="flex flex-col gap-3 border-t border-separator-border pt-5" aria-label="Template version history"><div className="flex items-center justify-between gap-3"><h3 className="text-headline-medium">Version history</h3><span className="text-caption-1-regular text-text-secondary">Current revision {template.revision}</span></div>{history.length === 0 && <p className="text-text-secondary">No saved versions yet.</p>}{history.map(item => <article key={item.revision} className="flex flex-col gap-3 rounded-xl bg-background-secondary-default p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><p className="text-body-medium">Revision {item.revision}</p><p className="text-caption-1-regular text-text-secondary">{item.saved_at ? new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(item.saved_at)) : "Imported version · original save time unavailable"} · {item.actor}</p></div>{item.revision === template.revision && <span className="rounded-full bg-background-tertiary-default px-3 py-1 text-caption-1-semibold">Current</span>}</div><details><summary className="cursor-pointer text-body-medium">Review content</summary><div className="mt-3 flex flex-col gap-2"><p className="text-body-medium">{item.subject}</p><p className="whitespace-pre-wrap break-words text-text-secondary">{item.body}</p></div></details><Button variant="ghost" disabled={busy || item.revision === template.revision} onClick={() => { const current = data?.templates.find(value => value.feature === template.feature); const dirty = !!current && (current.subject !== template.subject || current.body !== template.body); if (dirty && !window.confirm("Replace your unsaved editor changes with this version?")) return; setTemplate(value => value ? { ...value, subject: item.subject, body: item.body } : value); setPreview(null); setNotice(`Revision ${item.revision} loaded into the editor. Press Save template to create a new revision.`); }}>Use this version</Button></article>)}{historyBefore && <Button variant="ghost" disabled={busy} onClick={() => void run(() => loadHistory(true))}>Load older versions</Button>}<p className="text-caption-1-regular text-text-secondary">Restoring never overwrites history. Save creates a new revision from the selected content.</p></div>}
        </section>
        <section className={panel}><h2 className="text-title-2-medium">Fill with reviewed data</h2><p className="text-text-secondary">Load an existing workspace record or enter reviewed data manually. Sandbox records remain sample data.</p>
          <Button variant="secondary" disabled={busy} onClick={() => void run(async () => { const rows = await featureRequest<Source[]>(`/v1/email/sources/${template.feature}`); setSources(rows); if (!rows.length) setNotice("No source records available for this feature."); })}>Load workspace records</Button>
          {sources.length > 0 && <div className="flex max-h-60 flex-col gap-2 overflow-y-auto" aria-label="Available source records">{sources.map(row => <div key={row.id} className="flex flex-col gap-1"><Button variant="ghost" disabled={busy || !!row.blocked} onClick={() => { setSource(row); setValues(row.values); setRecipient(row.recipient); setPreview(null); }}>{row.label}</Button>{row.blocked && <p className="text-caption-1-regular text-text-secondary">{row.blocked}</p>}</div>)}</div>}
          {source && <div className="flex flex-col gap-2"><p className="text-caption-1-semibold">Bound to {source.label}. The server checks for changes before sending.</p><Button variant="ghost" disabled={busy} onClick={() => { setSource(null); setValues({ name: "", reference: "", summary: "", company: "" }); setRecipient(""); setPreview(null); }}>Clear source · use manual entry</Button></div>}
          {(["name", "reference", "company"] as const).map(key => <Input key={key} label={key === "name" ? "Recipient name" : key === "reference" ? "Ticket / invoice / conversation reference" : "Company signature"} value={values[key]} isDisabled={busy} isReadOnly={!!source} maxLength={250} onChange={value => { setValues(current => ({ ...current, [key]: value })); setPreview(null); }} />)}
          <Textarea label="Confirmed summary / next steps" value={values.summary} rows={4} isDisabled={busy} isReadOnly={!!source} maxLength={4000} onChange={summary => { setValues(current => ({ ...current, summary })); setPreview(null); }} />
          <Button variant="secondary" disabled={busy} onClick={() => void run(async () => { setPreview(await post("/preview", { ...template, values, source_id: source?.id ?? null, source_version: source?.version ?? null })); })}>Generate preview</Button>
        </section>
      </div>
      {preview && <section className={panel}><p className="text-caption-1-semibold text-text-secondary">EMAIL PREVIEW · NOT SENT</p><h2 className="text-title-2-medium">{preview.subject}</h2><p className="whitespace-pre-wrap break-words">{preview.body}</p><Input label="Recipient email" type="email" value={recipient} onChange={setRecipient} isDisabled={busy} /><div className="flex flex-wrap gap-3"><Button variant="secondary" disabled={busy || !recipient} onClick={() => void run(() => queue(false))}>Create approval draft</Button><Button variant="ghost" disabled={busy} onClick={() => void run(() => queue(true))}>Create test draft to my email</Button></div><p className="text-caption-1-regular text-text-secondary">Test destination: {data?.test_recipient}. The draft below must be approved separately.</p></section>}
    </>}
    <section className="flex flex-col gap-4"><h2 className="text-title-2-medium">Approval queue & history</h2><p className="text-text-secondary">Accepted means the mail server accepted the message—not delivered or read. Uncertain delivery is never retried automatically.</p>{data?.drafts.length === 0 && <div className={panel}><h3 className="text-title-3-semibold">No emails yet</h3><p className="text-text-secondary">Preview a template and create a draft. Nothing sends automatically.</p></div>}
      {data?.drafts.map(draft => <article key={draft.id} className={panel}><div className="flex flex-wrap justify-between gap-3"><h3 className="text-headline-medium">{draft.subject}</h3><span className="text-caption-1-semibold text-text-secondary">{draft.status.replaceAll("_", " ")}</span></div><p className="break-all text-text-secondary">To: {draft.recipient} · {draft.feature}</p><details><summary className="cursor-pointer">Review exact email</summary><p className="mt-4 whitespace-pre-wrap break-words">{draft.body}</p></details>{draft.status === "pending_approval" && <div className="flex flex-wrap gap-3"><Button variant="secondary" leadingIcon={RiSendPlaneLine} disabled={busy || !data.configured} onClick={() => { if (!window.confirm(`Send this email to ${draft.recipient}? This cannot be undone.`)) return; void run(async () => { try { await post(`/drafts/${draft.id}/send`, { confirmed: true }); setNotice("Mail server accepted the email. Delivery is not yet confirmed."); } finally { await reload(); } }); }}>Approve & send</Button><Button variant="ghost" disabled={busy} onClick={() => void run(async () => { await post(`/drafts/${draft.id}/cancel`, { confirmed: true }); await reload(); setNotice("Draft cancelled."); })}>Cancel draft</Button></div>}</article>)}
    </section>
  </main>;
}
