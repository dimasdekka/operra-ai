"use client";

import MatrixOrb from "@/components/ui/matrix-orb";
import { useEffect, useRef, useState } from "react";
import { RiMicLine, RiPhoneLine, RiArrowLeftLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { evidenceFromEvent, type VoiceEvidence } from "./voice-evidence";
import { ManagedVoiceAdapter } from "@/features/voice/managed-voice-adapter";
import { careVoiceUrl, createPublicCareSession } from "@/lib/api-client";
import { cx } from "@/utils/cx";

export function LiveVoicePanel({ tenantSlug, surface, onBack, guided = false }: { tenantSlug: string; surface: "standalone" | "embedded"; onBack(): void; guided?: boolean }) {
  const [state, setState] = useState("Ready to call");
  const [running, setRunning] = useState(false);
  const [partial, setPartial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<{ speaker: string; text: string }[]>([]);
  const [evidence, setEvidence] = useState<VoiceEvidence[]>([]);
  const [selected, setSelected] = useState(0);
  const adapter = useRef<ManagedVoiceAdapter | null>(null);
  const active = useRef(true);
  const pending = useRef(false);
  const attempt = useRef(0);
  function endCall() {
    attempt.current += 1;
    pending.current = false;
    adapter.current?.end();
    setRunning(false); setPartial(""); setState("Call ended");
  }
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    active.current = true;
    const end = () => { attempt.current += 1; adapter.current?.end(); };
    window.addEventListener("pagehide", end);
    return () => { active.current = false; end(); window.removeEventListener("pagehide", end); };
  }, []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages]);
  async function start() {
    if (pending.current) return;
    pending.current = true;
    const currentAttempt = ++attempt.current;
    const isCurrent = () => active.current && attempt.current === currentAttempt;
    setRunning(true); setError(null); setMessages([]); setEvidence([]); setSelected(0); setState("Connecting");
    try {
      adapter.current?.dispose();
      const session = await createPublicCareSession(tenantSlug, { channel: "voice", surface, voice_adapter: "assemblyai" });
      if (!isCurrent()) return;
      const voice = new ManagedVoiceAdapter(); adapter.current = voice;
      await voice.start(careVoiceUrl(tenantSlug, session.session_id), session.access_token, {
        onState: state => { if (!isCurrent()) return; setState(state === "speaking" ? "Care is speaking" : state === "listening" ? "Listening to you" : state === "ended" ? "Call ended" : "Connecting"); if (state === "ended") setRunning(false); },
        onError: message => { if (!isCurrent()) return; setError(message); setRunning(false); },
        onEvent: event => {
          if (!isCurrent()) return;
          if (event.type === "transcript.user.delta") setPartial(event.text ?? "");
          if (event.type === "transcript.user") setPartial("");
          if ((event.type === "transcript.user" || event.type === "transcript.agent") && event.text) setMessages(items => [...items, { speaker: event.type === "transcript.user" ? "You" : "Care", text: event.text! }]);
          const next = evidenceFromEvent(event);
          if (next) setEvidence(items => [...items, next]);
        },
      });
    } catch (caught) { if (isCurrent()) { setError(caught instanceof Error ? caught.message : "Call could not start"); setRunning(false); } }
    finally { if (isCurrent()) pending.current = false; }
  }
  useEffect(() => { setSelected(Math.max(0, evidence.length - 1)); }, [evidence.length]);
  const current = evidence[selected];
  return <div className={cx("grid bg-background-primary-default text-text-primary", guided && "md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]")}>
    <section className="flex min-w-0 flex-col gap-4 p-6">
      <div className="flex items-center justify-between gap-4">
        <div><h2 className="text-title-3-semibold">Operra Care</h2><p className="text-body-regular text-text-secondary" role="status">{state}</p></div>
        <MatrixOrb size={80} level={0} state={running && state === "Listening to you" ? "listening" : running ? "thinking" : "idle"} labels={{idle: state, listening: "Listening", thinking: state}} />
      </div>
      <div className={cx("flex flex-col gap-4 overflow-y-auto overscroll-contain py-4", guided ? "h-80 lg:h-96" : "h-60")} ref={log} role="log" aria-label="Live voice transcript">
        {!messages.length && <div className="space-y-4 text-body-regular text-text-secondary">
          <p>Speak naturally. Care will ask for your name and an email or order reference, then check the company records.</p>
          {guided && <div className="rounded-xl bg-background-secondary-default p-4"><p className="text-body-medium text-text-primary">Try a refund question</p><p>For the NovaTech sample account, use Maya Pranoto and ORD-4821. Ask: “Where is my refund?”</p><p className="mt-3">You can interrupt Care or ask for a support review at any time.</p></div>}
        </div>}
        {messages.map((message, i) => <article className={cx("max-w-[90%] shrink-0 space-y-2 rounded-xl p-4 text-body-regular", message.speaker === "You" ? "self-end bg-background-tertiary-default" : "self-start bg-background-secondary-default")} key={i}><p className="text-caption-1-semibold text-text-secondary">{message.speaker === "Care" ? "Operra Care" : "You"}</p><p>{message.text}</p></article>)}
        {partial && <p className="text-body-regular text-text-secondary" aria-live="off">{partial}</p>}
      </div>
      {error && <p role="alert" className="rounded-xl border border-border-error-default p-4 text-body-regular text-text-error-primary">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" leadingIcon={running ? RiPhoneLine : RiMicLine} onClick={running ? endCall : () => void start()}>{running ? "End call" : "Start voice call"}</Button>
        <Button variant="ghost" leadingIcon={RiArrowLeftLine} onClick={() => { endCall(); onBack(); }}>{guided ? "Back to home" : "Back to chat"}</Button>
      </div>
      <p className="text-caption-1-regular text-text-secondary">Audio is sent to AssemblyAI. Matched-customer transcripts and tool activity are saved in NovaTech&apos;s demo workspace.</p>
    </section>
    {guided && <section className="flex min-w-0 flex-col gap-6 border-t border-separator-border bg-background-secondary-default p-6 md:border-l md:border-t-0 lg:p-8" aria-label="Records checked during this call">
      <div><p className="text-caption-1-semibold text-text-secondary">Company records</p><h2 className="mt-2 text-title-2-medium">See what Care finds.</h2></div>
      {evidence.length > 0 && <nav className="flex flex-wrap gap-2" aria-label="Review call results">{evidence.map((item, index) => <Button key={index} size="small" variant={selected === index ? "secondary" : "ghost"} aria-pressed={selected === index} onClick={() => setSelected(index)}>{item.title}</Button>)}</nav>}
      <div className="flex flex-1 flex-col justify-center rounded-3xl border border-border-button-default bg-background-primary-default p-6 lg:p-8" aria-live="polite">
        <h3 className="text-title-2-medium">{current?.title ?? "Your conversation leads the way."}</h3>
        <p className="mt-3 text-body-regular text-text-secondary">{current?.description ?? "Order details, refund status and support requests appear here only after Care checks them. No pre-filled results."}</p>
        {current && <dl className="mt-8 grid gap-5 sm:grid-cols-2">{current.fields.map(field => <div key={field.label}><dt className="text-caption-1-regular text-text-secondary">{field.label}</dt><dd className="mt-1 break-words text-headline-medium">{field.value}</dd></div>)}</dl>}
      </div>
      <p className="text-caption-1-regular text-text-secondary">Live backend results using seeded company data. This view does not move money or connect a phone call to an operator.</p>
    </section>}
  </div>;
}
