"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { RiArrowRightUpLine, RiRefreshLine } from "@remixicon/react";

import type { CareDashboard, AuditEntry } from "@operra/contracts";
import { getCareDashboard, acceptCareHandoff, resolveCareHandoff, subscribeToCareDashboard, getAuditLog, getConversationMessages, getVoiceStatus } from "@/lib/api-client";
import { useAuth } from "@/features/auth/auth-provider";


export function CareWorkspace({ preview = false }: { preview?: boolean } = {}) {
  const { user } = useAuth();
  const [data, setData] = useState<CareDashboard | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [messages, setMessages] = useState<{ speaker: string; text: string; created_at: string }[]>([]);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [live, setLive] = useState(false);
  const [voice, setVoice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"conversation" | "tools">("conversation");
  const [filter, setFilter] = useState<"all" | "waiting">("all");
  const refreshing = useRef(false);
  const refresh = useCallback(async () => {
    if (preview) return;
    if (refreshing.current) return;
    refreshing.current = true;
    try { setData(await getCareDashboard()); setError(null); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not load conversations"); }
    finally { refreshing.current = false; }
  }, [preview]);
  useEffect(() => {
    if (preview) return;
    void refresh(); void getVoiceStatus("novatech").then(status => setVoice(status.available)).catch(() => {});
    const unsubscribe = subscribeToCareDashboard(() => void refresh(), setLive);
    const interval = setInterval(() => void refresh(), 4000);
    return () => { unsubscribe(); clearInterval(interval); };
  }, [refresh, preview]);
  useEffect(() => { if (!selected && data?.conversations.length) setSelected(data.conversations[0].id); }, [data, selected]);
  const current = data?.conversations.find(item => item.id === selected);
  const updated = current?.updated_at;
  useEffect(() => {
    if (preview || !selected) return;
    let active = true;
    setDetailLoading(true); setDetailError(null);
    Promise.all([getAuditLog(selected), getConversationMessages(selected)]).then(([audit, messages]) => {
      if (active) { setAudit(audit); setMessages(messages); }
    }).catch(error => { if (active) setDetailError(error.message); }).finally(() => { if (active) setDetailLoading(false); });
    return () => { active = false; };
  }, [selected, updated, data?.audited_tool_executions, preview]);
  async function act(id: string, action: "accept" | "resolve") {
    if (preview || busy) return;
    setBusy(true);
    try { await (action === "accept" ? acceptCareHandoff(id) : resolveCareHandoff(id)); await refresh(); }
    catch (error) { setError(error instanceof Error ? error.message : "Could not update handoff"); }
    finally { setBusy(false); }
  }
  if (!preview && !user?.departments.includes("customer_service")) return <p>Customer Service access is not assigned to this account.</p>;
  const conversations = data?.conversations.filter(item => filter === "all" || data.handoffs.some(h => h.conversation_id === item.id && h.status === "waiting")) ?? [];
  const handoff = data?.handoffs.find(item => item.conversation_id === selected);
  const statusLabel = (status: string) => ({ resolved: "Resolved", escalated: "Needs a person", active: "In progress", open: "In progress" }[status] ?? status);
  const toolLabel = (name: string) => ({ verify_customer: "Customer verification", get_order: "Order lookup", get_refund_status: "Refund status", create_ticket: "Support case", escalate_to_human: "Human review", get_customer: "Customer details" }[name] ?? "Support action");
  return <main className="flex flex-col gap-6 text-text-primary">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="flex flex-col gap-2"><p className="text-caption-1-semibold text-text-tertiary">{preview ? "Demo workspace" : user?.company_name} / Customer service</p><h1 className="text-title-1-medium">Care inbox</h1><p className="text-body-regular text-text-secondary">See what happened. Step in when a customer needs you.</p></div>
      {!preview && <ButtonLink variant="secondary" href="/care/novatech" target="_blank" rel="noopener noreferrer" trailingIcon={RiArrowRightUpLine}>Open customer portal</ButtonLink>}
    </header>
    <div className="flex flex-wrap items-center gap-3 text-body-regular text-text-secondary">
      <span role="status">{preview ? "Read-only preview · No company data loaded" : live ? "Live updates on" : data ? "Checking for updates" : "Connecting…"}</span><span aria-hidden="true">·</span><span>{data?.waiting_handoffs ?? 0} waiting for help</span><span aria-hidden="true">·</span><span>{data?.ai_resolved ?? 0} resolved</span>
      {!preview && <Button variant="ghost" className="ml-auto" leadingIcon={RiRefreshLine} onClick={() => void refresh()}>Refresh</Button>}
    </div>
    {error && <p role="alert" className="rounded-xl border border-border-error-default p-4 text-body-regular text-text-error-primary">{error}</p>}
    <section className="operra-panel grid min-h-96 overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default lg:grid-cols-[18rem_minmax(0,1fr)]" aria-label="Customer conversation inbox">
      <aside className="min-w-0 border-b border-separator-border lg:border-b-0 lg:border-r">
        <div className="flex gap-2 border-b border-separator-border p-4">
          <Button variant={filter === "all" ? "secondary" : "ghost"} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All ({data?.conversations_total ?? 0})</Button>
          <Button variant={filter === "waiting" ? "secondary" : "ghost"} aria-pressed={filter === "waiting"} onClick={() => setFilter("waiting")}>Needs you</Button>
        </div>
        <div className="max-h-64 overflow-y-auto lg:max-h-[36rem]">
          {!conversations.length && <div className="flex flex-col gap-2 p-6"><h2 className="text-headline-medium">{filter === "waiting" ? "You're all caught up" : "No conversations yet"}</h2><p className="text-body-regular text-text-secondary">{filter === "waiting" ? "New requests for a person will appear here." : "Conversations from your customer portal will appear here."}</p></div>}
          {conversations.map(item => <Button variant="ghost" className={cx("h-auto w-full justify-start whitespace-normal rounded-none border-b border-separator-border p-4 text-left [&>span]:w-full [&>span]:min-w-0 [&>span]:justify-start", selected === item.id && "bg-background-secondary-default")} aria-pressed={selected === item.id} key={item.id} onClick={() => { if (selected !== item.id) { setSelected(item.id); setAudit([]); setMessages([]); } }}>
            <span className="flex min-w-0 flex-col gap-2"><span className="text-headline-medium">{item.customer_name}</span><span className="line-clamp-2 text-body-regular text-text-secondary">{item.summary || "Conversation in progress"}</span><span className="text-caption-1-semibold text-text-tertiary">{item.channel === "voice" ? "Voice call" : "Chat"} · {statusLabel(item.status)}</span></span>
          </Button>)}
        </div>
      </aside>
      <div className="min-w-0">
        {!current ? <div className="flex min-h-96 flex-col items-center justify-center gap-3 p-8 text-center"><h2 className="text-title-3-semibold">Choose a conversation</h2><p className="max-w-sm text-body-regular text-text-secondary">Read the conversation, see what Care checked, and take over a support case.</p></div> : <>
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-separator-border p-6"><div className="flex flex-col gap-2"><h2 className="text-title-3-semibold">{current.customer_name}</h2><p className="text-body-regular text-text-secondary">{current.channel === "voice" ? "Voice call" : "Chat conversation"}</p></div><span className="rounded-full bg-background-secondary-default px-3 py-2 text-caption-1-semibold">{statusLabel(current.status)}</span></header>
          {handoff && <section className="flex flex-wrap items-center gap-4 border-b border-separator-border bg-background-secondary-default p-6" aria-label="Human support request"><div className="flex min-w-0 flex-1 flex-col gap-2"><h3 className="text-headline-medium">{handoff.status === "waiting" ? "This customer needs your help" : handoff.status === "assigned" ? "Assigned to " + handoff.assigned_user_name : "Support case resolved"}</h3><p className="text-body-regular text-text-secondary">{handoff.reason}</p></div>{handoff.status !== "resolved" && <Button disabled={busy} onClick={() => void act(handoff.id, handoff.status === "waiting" ? "accept" : "resolve")}>{busy ? "Saving…" : handoff.status === "waiting" ? "Accept case" : "Mark resolved"}</Button>}</section>}
          <div className="flex gap-2 border-b border-separator-border px-6 py-3" aria-label="Conversation views">
            <Button variant={tab === "conversation" ? "secondary" : "ghost"} aria-pressed={tab === "conversation"} onClick={() => setTab("conversation")}>Conversation</Button>
            <Button variant={tab === "tools" ? "secondary" : "ghost"} aria-pressed={tab === "tools"} onClick={() => setTab("tools")}>What Care checked</Button>
          </div>
          <div className="flex h-[28rem] flex-col gap-6 overflow-y-auto overscroll-contain p-6 md:p-8" aria-label={tab === "conversation" ? "Conversation transcript" : "Support actions"}>
            {detailLoading && !messages.length ? <p role="status" className="text-body-regular text-text-secondary">Loading conversation…</p> : detailError ? <p role="alert" className="text-body-regular text-text-error-primary">{detailError}</p> : tab === "conversation" ? messages.length ? messages.map((message, i) => <article className={cx("flex max-w-full shrink-0 flex-col gap-2 rounded-2xl p-4 md:max-w-[90%]", message.speaker === "customer" ? "self-end bg-background-secondary-default" : "self-start rounded-tl-md border border-border-button-default bg-background-secondary-default")} key={i}><div className="flex flex-wrap items-center gap-3 text-caption-1-semibold text-text-tertiary"><span>{message.speaker === "customer" ? current.customer_name : "Operra Care"}</span><time dateTime={message.created_at}>{new Date(message.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</time></div><p className="whitespace-pre-wrap break-words text-body-regular text-text-primary">{message.text}</p></article>) : <p className="text-body-regular text-text-secondary">Care is still collecting the customer's details.</p> : audit.map(item => <article key={item.call_id} className="flex flex-col gap-3 border-b border-separator-border pb-4"><div className="flex items-center justify-between gap-3"><h3 className="text-headline-medium">{toolLabel(item.tool_name)}</h3><span className="text-caption-1-semibold text-text-secondary">{item.status === "succeeded" ? "Completed" : "Needs attention"}</span></div><details className="text-body-regular text-text-secondary"><summary className="cursor-pointer">Technical details</summary><pre className="mt-3 whitespace-pre-wrap break-words rounded-xl bg-background-secondary-default p-4 text-caption-1-regular">{JSON.stringify({ tool: item.tool_name, result: item.result, error: item.error }, null, 2)}</pre></details></article>)}
          </div>
        </>}
      </div>
    </section>
    <p className="text-caption-1-regular text-text-tertiary">{preview ? "Same Care inbox component as the signed-in workspace. This public preview cannot read or update tenant records." : `Sandbox data · ${voice ? "Voice configured" : "Voice setup required"} · Accepting a case assigns it to your team; it does not transfer a phone call.`}</p>
  </main>;
}
