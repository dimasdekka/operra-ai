"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ArrowCounterClockwise, ChatCircleDots, Microphone, PaperPlaneTilt, Headset, CheckCircle, CaretRight } from "@phosphor-icons/react";
import type { PublicCareTenant, PublicCareSession, CareFlowResponse, CareHandoff } from "@operra/contracts";
import { createPublicCareSession, getPublicCareTenant, identifyPublicCareCustomer, runPublicCareFlow, getPublicHandoffStatus, getVoiceStatus } from "@/lib/api-client";
import { SupportEntry } from "./support-entry";
import { cx } from "@/utils/cx";
import { LiveVoicePanel } from "./live-voice-panel";
import styles from "./care-experience.module.css";

export function PublicCareExperience({ tenantSlug, surface }: { tenantSlug: string; surface: "standalone" | "embedded" }) {
  const [tenant, setTenant] = useState<PublicCareTenant | null>(null);
  const [voice, setVoice] = useState<{ available: boolean; message: string } | null>(null);
  const [mode, setMode] = useState<"entry" | "chat" | "voice">("entry");
  const [session, setSession] = useState<PublicCareSession | null>(null);
  const [step, setStep] = useState<"name" | "reference" | "question">("name");
  const [name, setName] = useState("");
  const [messages, setMessages] = useState<{ speaker: string; text: string }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flow, setFlow] = useState<CareFlowResponse | null>(null);
  const [handoff, setHandoff] = useState<CareHandoff | null>(null);
  const [handoffError, setHandoffError] = useState(false);
  const lock = useRef(false);

  async function retryVoice() {
    setVoice(null);
    try { setVoice(await getVoiceStatus(tenantSlug)); }
    catch { setVoice({ available: false, message: "Voice is unavailable. Please use chat." }); }
  }
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    getPublicCareTenant(tenantSlug).then(data => { if (active) setTenant(data); }).catch(error => { if (active) setError(error.message); });
    getVoiceStatus(tenantSlug).then(data => { if (active) setVoice(data); }).catch(() => { if (active) setVoice({ available: false, message: "Could not check voice availability. Chat is still available." }); });
    return () => { active = false; };
  }, [tenantSlug]);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy]);
  useEffect(() => {
    if (!session || !flow?.handoff) return;
    let active = true;
    const poll = () => getPublicHandoffStatus(tenantSlug, session, flow.handoff!.handoff_id).then(data => { if (active) { setHandoff(data); setHandoffError(false); } }).catch(() => { if (active) setHandoffError(true); });
    void poll(); const timer = window.setInterval(() => void poll(), 2500);
    return () => { active = false; window.clearInterval(timer); };
  }, [session, flow?.handoff, tenantSlug]);

  async function begin() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(null);
    try {
      const next = await createPublicCareSession(tenantSlug, { channel: "chat", surface });
      setSession(next); setStep("name"); setMode("chat"); setFlow(null); setHandoff(null); setName(""); setInput("");
      setMessages([{ speaker: "Care", text: "Hi, I'm Operra Care for " + tenant?.company_name + ". May I have your full name?" }]);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not start Care."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function send(text: string) {
    const clean = text.trim();
    if (!clean || !session || lock.current || handoff) return;
    lock.current = true; setBusy(true); setError(null); setInput("");
    setMessages(items => [...items, { speaker: "You", text: clean }]);
    try {
      let reply: string;
      if (step === "name") {
        if (clean.length < 2) throw new Error("Please enter your full name.");
        setName(clean); setStep("reference"); reply = "Thanks. What email or order number can I use to find your customer record?";
      } else if (step === "reference") {
        const matched = await identifyPublicCareCustomer(tenantSlug, session, { name, reference: clean });
        setSession(matched); setStep("question"); reply = "I found your demo customer record, " + matched.customer_name?.split(" ")[0] + ". How can I help with your order or refund?";
      } else {
        const result = await runPublicCareFlow(tenantSlug, session, clean);
        setFlow(result); reply = result.response_text;
      }
      setMessages(items => [...items, { speaker: "Care", text: reply }]);
    } catch (error) { setError(error instanceof Error ? error.message : "Care could not respond. Please try again."); }
    finally { lock.current = false; setBusy(false); }
  }
  const prompt = step === "name" ? "Your full name" : step === "reference" ? "Email or order reference" : "Ask about your order or refund";
  const hints = step === "name" ? [[tenant?.demo.customer_name ?? "", "Use Maya Pranoto"]] : step === "reference" ? [[tenant?.demo.order_reference ?? "", "Use ORD-4821"]] : [[tenant?.demo.resolved_prompt ?? "", "Where is my refund?"], [tenant?.demo.escalation_prompt ?? "", "Request a person"]];
  function submit(event: FormEvent) { event.preventDefault(); void send(input); }

  return <main className={cx(styles.page, "[--paper:var(--canvas)]! [--panel:var(--surface)]! [--ink:var(--text)]! [--muted:var(--care-muted)]! [--stroke:var(--line)]! [--tint:var(--surface-raised)]! [--brand:var(--text)]! [--care-muted:#9aa7a0] [color-scheme:dark]")} data-embedded={surface === "embedded"}>
    {surface === "standalone" && <nav className={styles.topNav}><Link href="/"><ArrowLeft size={16} />Operra</Link><Link href="/login">Operator sign in<ArrowRight size={16} /></Link></nav>}
    <div className={styles.layout}>
      {surface === "standalone" && <aside className={styles.intro}><span className={styles.eyebrow}>NOVATECH CUSTOMER SUPPORT</span><h1>A little help.<br />A lot less waiting.</h1><p>Check an order, find a refund, or ask for a support specialist. No account needed.</p><div className={styles.demoGuide}><h2>Trying the hackathon demo?</h2><p>Use this seeded customer when Care asks.</p><dl><dt>Full name</dt><dd>Maya Pranoto</dd><dt>Order reference</dt><dd>ORD-4821</dd></dl><p>This sandbox uses sample data. Do not enter sensitive personal information.</p></div></aside>}
      <section className={cx("min-w-0 overflow-hidden bg-[var(--panel)]", surface === "embedded" ? "min-h-dvh" : "rounded-3xl border border-[var(--stroke)]")} aria-label="NovaTech customer support">
        <header className={styles.supportHeader}><span className={styles.mark}><Headset size={22} weight="bold" /></span><div><strong>{tenant?.support_name ?? "NovaTech Care"}</strong><small>AI support, powered by Operra</small></div>{mode === "chat" && <button className={styles.iconButton} onClick={() => setMode("entry")} aria-label="Back to support options"><ArrowCounterClockwise size={18} /></button>}</header>
        {mode === "voice" ? <LiveVoicePanel tenantSlug={tenantSlug} surface={surface} onBack={() => setMode("entry")} /> : mode === "entry" ? <SupportEntry ready={!!tenant} busy={busy} voiceAvailable={voice?.available} onChat={() => void begin()} onVoice={() => setMode("voice")} onRetryVoice={() => void retryVoice()} /> : <div className={styles.chat}>
          <div className={styles.messages} ref={log} role="log" aria-label="Support conversation" aria-live="polite">{messages.map((message, index) => <article key={index} className={message.speaker === "You" ? styles.customerMessage : styles.agentMessage}><small>{message.speaker}</small><p>{message.text}</p></article>)}{busy && <p className={styles.working} role="status">Care is checking...</p>}</div>
          {flow && flow.outcome !== "active" && <div className={styles.receipt} role="status"><CheckCircle size={16} /> {flow.outcome === "resolved" ? "Your refund update has been saved." : "Your request has been sent to the support team."}</div>}
          {handoffError && <p role="status" className="py-2 text-xs text-[var(--muted)]">Reconnecting to the support queue. Your request is saved; no need to send it again.</p>}
          {flow?.handoff ? <div className={styles.handoff}><Headset size={20} /><p>{handoff?.status === "resolved" ? "Your support case was marked resolved." : handoff?.status === "assigned" ? handoff.assigned_user_name + " has accepted your case for review." : "Your case is in NovaTech's human support queue. Waiting for an operator to accept."}</p><small>This demo queues the case; a live phone transfer is not connected.</small></div> : <><div className={styles.suggestions}>{hints.map(([value, label]) => <button disabled={busy} key={label} onClick={() => void send(value)}>{label}<ArrowRight size={13} /></button>)}</div><form className={styles.composer} onSubmit={submit}><label className={styles.srOnly} htmlFor="care-message">{prompt}</label><input id="care-message" value={input} onChange={event => setInput(event.target.value)} placeholder={prompt} maxLength={step === "question" ? 500 : 120} disabled={busy} autoComplete="off" /><button aria-label="Send message" disabled={!input.trim() || busy}><PaperPlaneTilt size={19} weight="fill" /></button></form></>}
        </div>}
        {error && <div className={styles.error} role="alert">{error}{step === "reference" && <button className={styles.quiet} onClick={() => { setStep("name"); setError(null); }}>Change name</button>}{!tenant && <button className={styles.quiet} onClick={() => window.location.reload()}>Try again</button>}</div>}
        <footer className={styles.supportFooter}>NovaTech sandbox · No customer account required</footer>
      </section>
    </div>
  </main>;
}
