"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { RiArrowUpLine, RiCloseLine, RiVolumeUpLine, RiVolumeMuteLine, RiChat3Line, RiMicLine, RiArrowRightLine, RiPhoneLine, RiMicOffLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { LiveVoicePanel } from "@/features/care/live-voice-panel";
import { featureRequest } from "@/lib/feature-http";
import { topics, conversationShortcuts, type Topic } from "./topics";
import { cx } from "@/utils/cx";
import { usePresenterVoice } from "./use-presenter-voice";
import { appendSpokenWord } from "./transcript-text";
import { ThinkingOrb } from "thinking-orbs";
import { useReducedMotion } from "motion/react";
import { DemoVideoStage } from "./demo-video-stage";
import { DemoVideoPlaceholder } from "./demo-video-placeholder";
import { OperraBrand } from "@/components/operra-brand";
import { AgentProgress } from "@/components/agents/loading-states/agent-progress";


type Message = { role: "user" | "assistant"; content: string };
type Answer = { text: string; section: Topic };

export function ProductDemo() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const videoSource = process.env.NEXT_PUBLIC_DEMO_VIDEO_URL;
  const [started, setStarted] = useState(false);
  const [finished, setFinished] = useState(false);
  const [presenting, setPresenting] = useState(false);
  const [care, setCare] = useState(false);
  const [topic, setTopic] = useState<Topic>("overview");
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [audio, setAudio] = useState(false);
  const [audioSupported, setAudioSupported] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const pending = useRef(false);
  const audioEnabled = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const selected = topics[topic];
  const shortcuts = conversationShortcuts(messages.filter(item => item.role === "user").at(-1)?.content ?? "", messages.filter(item => item.role === "assistant").at(-1)?.content ?? "", topic);
  const [partial, setPartial] = useState("");
  const [partialRole, setPartialRole] = useState<"user" | "assistant">("assistant");
  const partialReply = useRef("");
  const spokenText = useRef("");
  const questionStarted = useRef(false);
  const responseTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function finishSession() {
    voice.end(); controller.current?.abort(); pending.current = false;
    clearTimeout(responseTimer.current);
    setBusy(false); stopAudio(); setPartial(""); setFinished(true);
  }
  const finishRef = useRef(finishSession);
  finishRef.current = finishSession;
  useEffect(() => {
    if (!started || finished) return;
    let hiddenAt: number | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = 60000;
    const checkVisibility = () => {
      if (document.hidden) {
        if (hiddenAt === null) hiddenAt = Date.now();
        clearTimeout(timer);
        timer = setTimeout(() => finishRef.current(), timeout);
      } else {
        clearTimeout(timer);
        if (hiddenAt !== null && Date.now() - hiddenAt >= timeout) finishRef.current();
        hiddenAt = null;
      }
    };
    document.addEventListener("visibilitychange", checkVisibility);
    checkVisibility();
    return () => { clearTimeout(timer); document.removeEventListener("visibilitychange", checkVisibility); };
  }, [started, finished]);
  const voice = usePresenterVoice(event => {
    if (event.type === "session.ended") { finishRef.current(); return; }
    if (event.type === "demo.question.started") questionStarted.current = true;
    if (event.type === "demo.section" && event.text && Object.hasOwn(topics, event.text)) { setTopic(event.text as Topic); setPresenting(event.text !== "overview"); }
    if (event.type === "input.speech.started") setPresenting(false);
    if (event.type === "transcript.user.delta") { setPartialRole("user"); setPartial(event.text ?? ""); }
    if (event.type === "transcript.agent.delta") {
      setPartialRole("assistant");
      const key = event.item_id ?? event.reply_id ?? "current";
      if (key !== partialReply.current) { partialReply.current = key; spokenText.current = ""; }
      spokenText.current = appendSpokenWord(spokenText.current, event.delta ?? event.text ?? "");
      setPartial(spokenText.current);
    }
    if ((event.type === "transcript.user" || event.type === "transcript.agent") && event.text) {
      setPartial("");
      const content = event.type === "transcript.agent" && spokenText.current.replace(/\s/g, "") === event.text.replace(/\s/g, "") ? spokenText.current : event.text;
      setMessages(items => [...items, { role: event.type === "transcript.user" ? "user" : "assistant", content }]);
      if (event.type === "transcript.agent") { spokenText.current = ""; partialReply.current = ""; }
      if (event.type === "transcript.agent" && questionStarted.current) { questionStarted.current = false; pending.current = false; setBusy(false); clearTimeout(responseTimer.current); }
    }
  });
  function startVoice() {
    setFinished(false);
    controller.current?.abort(); pending.current = false; setBusy(false);
    stopAudio(); setStarted(true); setPresenting(false); setError(""); setPartial("");
    void voice.start();
  }
  useEffect(() => {
    if (voice.state === "listening" || voice.state === "ended") setPresenting(false);
  }, [voice.state]);

  useEffect(() => {
    const initial = new URLSearchParams(window.location.search).get("question");
    if (initial) { setQuestion(initial.slice(0, 600)); setStarted(true); setShowTranscript(true); }
    setAudioSupported("speechSynthesis" in window);
    return () => { controller.current?.abort(); clearTimeout(responseTimer.current); window.speechSynthesis?.cancel(); };
  }, []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy, partial]);
  useEffect(() => {
    if (!voice.error) return;
    // The transport has already released the microphone. Return to a clean
    // entry screen; reconnecting still requires an explicit Start demo click.
    controller.current?.abort();
    clearTimeout(responseTimer.current);
    window.speechSynthesis?.cancel();
    pending.current = false;
    questionStarted.current = false;
    spokenText.current = "";
    partialReply.current = "";
    setBusy(false);
    setPartial("");
    setMessages([]);
    setQuestion("");
    setError("");
    setShowTranscript(false);
    setPresenting(false);
    setTopic("overview");
    setCare(false);
    setFinished(false);
    setStarted(false);
  }, [voice.error]);
  function stopAudio() { window.speechSynthesis?.cancel(); }
  function readAloud(text: string) {
    if (voice.active || !audioEnabled.current || !("speechSynthesis" in window)) return;
    stopAudio();
    const speech = new SpeechSynthesisUtterance(text);
    speech.lang = "en-US";
    speech.onerror = () => { setAudio(false); audioEnabled.current = false; };
    window.speechSynthesis.speak(speech);
  }
  async function ask(text: string) {
    if (pending.current || !text.trim()) return;
    setPresenting(false);
    pending.current = true; setBusy(true); setError(""); setStarted(true); setShowTranscript(true); stopAudio();
    const abort = new AbortController(); controller.current = abort;
    const history = messages.slice(-8);
    setMessages(items => [...items, { role: "user", content: text }]); setQuestion("");
    if (voice.active) {
      if (!voice.sendText(text)) { pending.current = false; setBusy(false); setError("Voice is still connecting. Please retry when the guide is ready."); return; }
      responseTimer.current = setTimeout(() => { pending.current = false; setBusy(false); setError("The guide is taking longer than expected. Try again or restart voice."); }, 45000);
      return;
    }
    try {
      const reply = await featureRequest<Answer>("/v1/public/demo/ask", { method: "POST", body: JSON.stringify({ text, history }), signal: AbortSignal.any([abort.signal, AbortSignal.timeout(35000)]) });
      if (abort.signal.aborted) return;
      if (!Object.hasOwn(topics, reply.section) || typeof reply.text !== "string") throw new Error("The guide returned an unexpected answer. Please try again.");
      setTopic(reply.section); setPresenting(reply.section !== "overview"); setMessages(items => [...items, { role: "assistant", content: reply.text }]); readAloud(reply.text);
    } catch (caught) { if (!abort.signal.aborted) setError(caught instanceof Error ? caught.message : "The guide is unavailable."); }
    finally { if (!abort.signal.aborted) { pending.current = false; setBusy(false); } }
  }
  function openCare() { voice.end(); controller.current?.abort(); pending.current = false; setBusy(false); stopAudio(); setCare(true); }
  return <main className="operra-demo-light demo-backdrop min-h-dvh p-3 text-text-primary sm:p-5">
    <div className={cx("mx-auto flex w-full flex-col overflow-hidden rounded-3xl bg-background-primary-default", started ? "h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-2.5rem)]" : "min-h-[calc(100dvh-2.5rem)]")}>
      <header className="flex h-16 shrink-0 items-center justify-between gap-4 px-6">
        <span className="flex items-center gap-2 text-caption-1-regular text-text-secondary">powered by <OperraBrand compact markClassName="size-8" /></span>
        <div className="flex items-center gap-3"><span className="text-caption-1-regular text-text-secondary">English</span><Button variant="ghost" iconOnly leadingIcon={RiCloseLine} aria-label="Close demo" onClick={() => { stopAudio(); router.push("/"); }} /></div>
      </header>
      {finished ? <section className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col justify-center gap-6 overflow-y-auto p-6 sm:p-10" aria-label="Session summary">
        <ThinkingOrb size={64} state="breathing" theme="light" paused={!!reducedMotion} aria-hidden="true" />
        <div><h1 className="text-title-1-medium">That’s the session done!</h1><p className="mt-3 text-body-regular text-text-secondary">Your session has ended and your microphone is off.</p></div>
        <div className="my-6 max-h-64 overflow-y-auto">
          <h2 className="mb-3 text-body-medium">From our conversation</h2>
          {messages.some(item => item.role === "assistant") ? <ul className="space-y-3 text-body-regular text-text-secondary">{messages.filter(item => item.role === "assistant").slice(-3).map((item, index) => <li key={index}>{item.content}</li>)}</ul> : <p className="text-body-regular text-text-secondary">No explanation was completed in this session. Start again whenever you’re ready.</p>}
        </div>
        <div className="flex flex-wrap gap-3"><ButtonLink href="/login" variant="secondary" className="rounded-full">Open workspace</ButtonLink><Button variant="ghost" onClick={() => { setMessages([]); setQuestion(""); setError(""); setPresenting(false); setFinished(false); setStarted(false); }}>Restart session</Button></div>
      </section> : started && voice.state === "connecting" ? <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-6" role="status"><ThinkingOrb size={64} state="connecting" theme="light" paused={!!reducedMotion} aria-hidden="true" /><p className="text-headline-regular text-text-secondary">Connecting to Operra…</p></div> : care ? <div className="flex-1"><LiveVoicePanel tenantSlug="novatech" surface="standalone" guided onBack={() => setCare(false)} /></div> : <>
        <div className={cx("grid min-h-0 flex-1 gap-4 px-5 pb-3", started && showTranscript ? "overflow-y-auto md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)] md:overflow-hidden" : !started ? "grid-cols-1" : "grid-cols-1 overflow-hidden")}>
          {!started ? <>
            <section className="mx-auto flex w-full max-w-lg flex-col justify-center gap-6 py-12 text-center">
              <div><h1 className="demo-entry-title">Operra Demo</h1><p className="mt-3! text-headline-regular text-text-secondary">AI will show you the product. Ask questions any time.</p></div>
              <div className="flex items-center justify-center gap-4"><ThinkingOrb size={64} state="breathing" theme="light" paused={!!reducedMotion} aria-hidden="true" /><div><p className="text-body-medium">Operra <span className="text-text-secondary">AI demo guide</span></p><p className="mt-1! text-caption-1-regular text-text-secondary">Voice connection checked when you start</p></div></div>
              <Button variant="secondary" className="demo-start mt-12 h-14 w-full rounded-full" onClick={startVoice}>Start demo</Button>
              <p className="text-caption-1-regular text-text-secondary">Starting requests microphone permission and sends audio to AssemblyAI for this five-minute introduction. Do not share private company information.</p>
              <Button variant="ghost" leadingIcon={RiChat3Line} onClick={() => void ask(topics.overview.question)}>Start with chat</Button>
            </section>
          </> : <>
            {showTranscript && <aside className="flex min-h-0 min-w-0 flex-col gap-3">
              <div ref={log} className="flex min-h-24 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain" role="log" aria-label="Product guide conversation">
                {messages.map((message, index) => <p key={index} className={cx("shrink-0 rounded-2xl px-4 py-3 text-body-regular", message.role === "user" ? "ml-4 bg-background-tertiary-default" : "mr-4 bg-background-secondary-default")}>{message.content}</p>)}
                {busy && !partial && <AgentProgress label="Preparing your explanation" />}
                {partial && <p className={cx("shrink-0 rounded-2xl px-4 py-3 text-body-regular", partialRole === "user" ? "ml-4 bg-background-tertiary-default" : "mr-4 bg-background-secondary-default")}>{partial}<span aria-hidden="true"> ▍</span></p>}
              </div>
              {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
              {voice.error && <p role="alert" className="text-body-regular text-text-error-primary">{voice.error}</p>}
              <div className="flex flex-col items-start gap-2" aria-label="Suggested follow-up questions">{!busy && !partial && shortcuts.map(question => <Button key={question} variant="secondary" size="small" className="h-auto whitespace-normal rounded-2xl text-left" onClick={() => void ask(question)}>{question}</Button>)}</div>
              <form className="mt-auto flex items-end gap-2" onSubmit={event => { event.preventDefault(); void ask(question); }}>
                <Input label="Ask about Operra" placeholder="What would you like to know?" value={question} onChange={setQuestion} maxLength={600} isDisabled={busy} />
                <Button variant="secondary" iconOnly leadingIcon={RiArrowUpLine} aria-label="Send question" disabled={busy || !question.trim()} type="submit" />
              </form>
            </aside>}
            <section className="relative flex min-h-0 min-w-0 flex-col items-center justify-center gap-4 overflow-y-auto" aria-label="Product presentation">
              {presenting ? (videoSource ? <DemoVideoStage source={videoSource} /> : <DemoVideoPlaceholder topic={topic} speaking={voice.state === "speaking"} />) : <>
                <div className="flex size-32 shrink-0 items-center justify-center sm:size-40" aria-hidden="true">
                  <div className="scale-[2] sm:scale-[2.5]">
                    <ThinkingOrb size={64} theme="light" paused={!!reducedMotion} state={voice.state === "speaking" ? "composing" : voice.state === "listening" ? "listening" : busy ? "searching" : "breathing"} />
                  </div>
                </div>
              </>}
              {(!presenting || !showTranscript) && <p className="max-w-2xl break-words px-6 text-center text-headline-regular">{partial || messages.filter(item => item.role === "assistant").at(-1)?.content || (voice.active ? "The guide is ready. What would you like to explore?" : "Start voice or open the conversation to explore Operra.")}</p>}
              {!showTranscript && (voice.error || error) && <p role="alert" className="max-w-xl text-center text-body-regular text-text-error-primary">{voice.error || error}</p>}
            </section>
          </>}
        </div>
        {started && <footer className={cx("grid shrink-0 gap-4 px-5 py-3", showTranscript && "md:grid-cols-[minmax(240px,320px)_minmax(0,1fr)]")}>
          {showTranscript && <div className="hidden md:block" aria-hidden="true" />}
          <div className="flex flex-col items-center gap-3">
          <div className="flex items-center justify-center gap-2" aria-label="Demo controls">
            <Button variant={showTranscript ? "primary" : "secondary"} className="rounded-full" iconOnly leadingIcon={RiChat3Line} aria-label={showTranscript ? "Hide conversation" : "Show conversation"} aria-pressed={showTranscript} onClick={() => setShowTranscript(value => !value)} />
            <Button variant="secondary" className="rounded-full" iconOnly leadingIcon={voice.microphoneMuted ? RiMicOffLine : RiMicLine} aria-label={!voice.active ? "Start voice" : voice.microphoneMuted ? "Unmute microphone" : "Mute microphone"} aria-pressed={voice.active && !voice.microphoneMuted} onClick={voice.active ? voice.toggleMicrophone : startVoice} />
            <Button variant="secondary" className="rounded-full" iconOnly leadingIcon={voice.speakerMuted ? RiVolumeMuteLine : RiVolumeUpLine} aria-label={voice.speakerMuted ? "Unmute speaker" : "Mute speaker"} aria-pressed={voice.speakerMuted} disabled={!voice.active} onClick={voice.toggleSpeaker} />
            <Button variant="secondary" className="rounded-full text-text-error-primary" iconOnly leadingIcon={RiPhoneLine} aria-label="End demo" onClick={finishSession} />
          </div>
          <p className="text-center text-caption-1-regular text-text-secondary">Chat and voice share the same conversation. Microphone and speaker controls are independent.</p>
          </div>
        </footer>}
      </>}
    </div>
  </main>;
}
