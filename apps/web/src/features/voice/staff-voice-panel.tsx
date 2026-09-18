"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { RiMicLine, RiPhoneLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { ManagedVoiceAdapter } from "@/features/voice/managed-voice-adapter";
import { featureRequest } from "@/lib/feature-http";


interface Session { session_id: string; access_token: string }
interface Proposal { request_id: string }
interface SessionDetail<P extends Proposal> { active: boolean; used: boolean; proposal: P | null; confirmed: boolean }

export function StaffVoicePanel<P extends Proposal>({ agentName, title, introduction, apiBase, startPath, disabled = false, renderProposal, renderApproval, approvalNote, onSaved }: {
  agentName: string; title: string; introduction: string; apiBase: string; startPath: string;
  disabled?: boolean; renderProposal(proposal: P): ReactNode; approvalNote: string; onSaved(): Promise<void>;
  renderApproval?(proposal: P): ReactNode;
}) {
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("Ready for a browser call");
  const [error, setError] = useState("");
  const [session, setSession] = useState<Session | null>(null);
  const [detail, setDetail] = useState<SessionDetail<P> | null>(null);
  const [messages, setMessages] = useState<{ speaker: string; text: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const voice = useRef<ManagedVoiceAdapter | null>(null);
  const generation = useRef(0);
  const startLock = useRef(false);
  const saveLock = useRef(false);

  useEffect(() => () => { generation.current++; voice.current?.end(); }, []);
  useEffect(() => {
    if (!session) return;
    let alive = true;
    let fetching = false;
    async function refresh() {
      if (fetching) return;
      fetching = true;
      try {
        const value = await featureRequest<SessionDetail<P>>(`${apiBase}/voice-sessions/${session!.session_id}`);
        if (alive) setDetail(value);
      } catch (failure) {
        if (alive) setError(failure instanceof Error ? failure.message : "Could not load the current proposal.");
      } finally { fetching = false; }
    }
    void refresh();
    const timer = setInterval(() => void refresh(), 2000);
    return () => { alive = false; clearInterval(timer); };
  }, [session, apiBase]);

  function end() {
    generation.current++;
    startLock.current = false;
    voice.current?.end();
    setRunning(false); setStatus("Call ended. Review any proposal below.");
  }

  async function start() {
    if (startLock.current) return;
    startLock.current = true;
    const current = ++generation.current;
    const valid = () => current === generation.current;
    setRunning(true); setError(""); setDetail(null); setSession(null); setMessages([]); setStatus("Connecting…");
    try {
      voice.current?.dispose();
      const created = await featureRequest<Session>(startPath, { method: "POST", body: JSON.stringify({ consent: true }) });
      if (!valid()) return;
      setSession(created);
      const adapter = new ManagedVoiceAdapter(); voice.current = adapter;
      const url = new URL(`${process.env.NEXT_PUBLIC_API_URL ?? "/api"}${apiBase}/voice-sessions/${created.session_id}/voice`, window.location.origin);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      await adapter.start(url.toString(), created.access_token, {
        onState(value) { if (valid()) { setStatus(value === "speaking" ? `${agentName} is speaking` : value === "listening" ? "Listening to you" : value === "ended" ? "Call ended. Review any proposal below." : "Connecting…"); if (value === "ended") setRunning(false); } },
        onError(message) { if (valid()) { setError(message); setRunning(false); } },
        onEvent(event) { if (valid() && event.text && ["transcript.agent", "transcript.user"].includes(event.type)) setMessages(items => [...items, { speaker: event.type === "transcript.user" ? "Caller" : agentName, text: event.text! }]); },
      });
    } catch (failure) { if (valid()) { setError(failure instanceof Error ? failure.message : "Could not start voice."); setRunning(false); } }
    finally { if (valid()) startLock.current = false; }
  }

  async function confirm() {
    if (!session || !detail?.proposal || saveLock.current) return;
    saveLock.current = true; setSaving(true); setError("");
    try {
      await featureRequest(`${apiBase}/voice-sessions/${session.session_id}/confirm`, { method: "POST", body: JSON.stringify({ proposal_id: detail.proposal.request_id, confirmed: true }) });
      setDetail(value => value ? { ...value, confirmed: true } : value);
      await onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not confirm. Refresh and review the current proposal."); }
    finally { saveLock.current = false; setSaving(false); }
  }

  return <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-secondary-default p-5" aria-label={`${agentName} browser voice`}>
    <div className="flex flex-col gap-2"><h3 className="text-headline-medium">{title}</h3><p className="text-body-regular text-text-secondary">{introduction}</p><p className="text-caption-1-regular text-text-tertiary">Starting shares microphone audio and scoped tool results with AssemblyAI. Use demo data only. The AI proposes; you review and save after the call.</p></div>
    <p role="status" className="text-body-medium">{status}</p>
    <Button variant={running ? "danger" : "secondary"} leadingIcon={running ? RiPhoneLine : RiMicLine} disabled={!running && (disabled || saving)} onClick={running ? end : () => void start()}>{running ? "End call" : "Agree and start browser voice"}</Button>
    {!!messages.length && <div className="flex max-h-64 flex-col gap-4 overflow-y-auto overscroll-contain" role="log" aria-label={`${agentName} transcript`}>{messages.map((message, index) => <article key={index} className="rounded-xl border border-border-button-default bg-background-primary-default p-4"><p className="text-caption-1-semibold text-text-tertiary">{message.speaker}</p><p className="mt-2 whitespace-pre-wrap text-body-regular">{message.text}</p></article>)}</div>}
    {detail?.proposal && <section className="flex flex-col gap-3 rounded-xl border border-border-button-default bg-background-primary-default p-4" aria-label="Review voice draft"><h4 className="text-headline-medium">{detail.confirmed ? "Outcome recorded" : "Review draft"}</h4>{renderProposal(detail.proposal)}<p className="text-caption-1-regular text-text-tertiary">{detail.active || running ? "End the call before approving. Further caller speech invalidates the draft until the AI proposes again." : approvalNote}</p>{!detail.confirmed && (renderApproval ? (!running && !detail.active && detail.used ? renderApproval(detail.proposal) : null) : <Button disabled={running || detail.active || !detail.used || saving} onClick={() => void confirm()}>{saving ? "Saving…" : "Confirm and save"}</Button>)}</section>}
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
  </section>;
}
