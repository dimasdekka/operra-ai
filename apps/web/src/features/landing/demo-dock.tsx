"use client";
import { useEffect, useRef, useState } from "react";
import { RiArrowUpLine, RiCloseLine, RiVoiceprintLine } from "@remixicon/react";
import { Button, ButtonLink } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { ThinkingOrb } from "thinking-orbs";
import { useReducedMotion } from "motion/react";
import { featureRequest } from "@/lib/feature-http";
import { cx } from "@/utils/cx";

type Message = { role: "user" | "assistant"; content: string };
const INITIAL = ["What does Operra do?", "How do I set up my company?", "Which agents are available?"];
const FOLLOW_UP = ["How does Care work?", "Can I see the voice demo?", "How is company knowledge added?"];

export function DemoDock() {
  const [question, setQuestion] = useState("");
  const reducedMotion = useReducedMotion();
  const [focused, setFocused] = useState(false);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const log = useRef<HTMLDivElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [messages, busy, error]);

  async function ask(value: string) {
    const text = value.trim().slice(0, 600);
    if (!text || pending.current) return;
    pending.current = true;
    setBusy(true); setError(""); setOpen(true); setQuestion("");
    const abort = new AbortController();
    controller.current = abort;
    const history = messages.slice(-8);
    setMessages(items => [...items, { role: "user", content: text }]);
    try {
      const reply = await featureRequest<{ text: string }>("/v1/public/demo/ask", {
        method: "POST", body: JSON.stringify({ text, history }),
        signal: AbortSignal.any([abort.signal, AbortSignal.timeout(35000)]),
      });
      if (abort.signal.aborted) return;
      if (typeof reply.text !== "string" || !reply.text.trim()) throw new Error("The guide returned an empty answer. Please try again.");
      setMessages(items => [...items, { role: "assistant", content: reply.text }]);
    } catch (caught) {
      if (!abort.signal.aborted) {
        setError(caught instanceof Error ? caught.message : "Couldn't reach the guide. Please try again.");
        setQuestion(text); setMessages(history);
      }
    } finally {
      if (!abort.signal.aborted) { pending.current = false; setBusy(false); }
    }
  }
  return <div className="pointer-events-none fixed inset-x-4 bottom-4 z-40 flex items-end justify-center gap-3">
    <div className="flex w-full max-w-xl flex-col gap-3">
      {open && <section aria-label="Operra product guide" className="pointer-events-auto overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-lg">
        <header className="flex items-center gap-3 px-4 py-3">
          <span className="shrink-0" aria-hidden="true"><ThinkingOrb size={20} state={busy ? "searching" : "breathing"} theme="light" paused={!!reducedMotion} /></span>
          <span className="text-body-medium">Operra <span className="text-caption-1-regular text-text-secondary">Product guide</span></span>
          <Button variant="ghost" iconOnly leadingIcon={RiCloseLine} aria-label="Close conversation" className="ml-auto" onClick={() => { setOpen(false); setFocused(false); form.current?.querySelector("input")?.focus(); }} />
        </header>
        <div ref={log} role="log" aria-label="Conversation" aria-busy={busy} className="flex max-h-[min(45dvh,24rem)] flex-col gap-5 overflow-y-auto overscroll-contain px-5 py-3">
          {messages.map((message, index) => <p key={index} className={cx("whitespace-pre-wrap text-body-regular", message.role === "user" ? "ml-auto max-w-[85%] rounded-3xl bg-background-secondary-default px-4 py-3" : "text-text-primary")}>{message.content}</p>)}
          {busy && <p role="status" className="text-body-regular text-text-secondary">Operra is answering…</p>}
          {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
        </div>
        <footer className="px-4 py-3 text-caption-1-regular text-text-tertiary">Powered by Operra · AI can make mistakes. Product information only.</footer>
      </section>}
    <form ref={form} className="pointer-events-auto rounded-3xl border border-border-button-default bg-background-primary-default p-2 shadow-lg"
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
      onKeyDown={event => { if (event.key === "Escape") { setOpen(false); setFocused(false); form.current?.querySelector("input")?.blur(); } }}
      onSubmit={event => { event.preventDefault(); void ask(question); }}>
      {(focused || open) && <div className="mb-2 flex gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Suggested questions">
        {(messages.length ? FOLLOW_UP : INITIAL).map(text => <Button key={text} type="button" variant="secondary" className="shrink-0 whitespace-nowrap rounded-full" disabled={busy} onClick={() => void ask(text)}>{text}</Button>)}
      </div>}
      <div className="flex items-center gap-2">
      <span className="grid size-9 shrink-0 place-items-center" aria-hidden="true"><ThinkingOrb size={20} state={busy ? "searching" : "breathing"} theme="light" paused={!!reducedMotion} /></span>
      <Input aria-label="Ask about Operra" placeholder="What does Operra do?" value={question} onChange={setQuestion} maxLength={600} />
      <Button type="submit" variant="secondary" iconOnly leadingIcon={RiArrowUpLine} className="shrink-0 rounded-full" aria-label="Ask the AI guide" disabled={busy || !question.trim()} />
      </div>
    </form>
    </div>
    <ButtonLink href="/demo" variant="secondary" leadingIcon={RiVoiceprintLine} className="pointer-events-auto hidden h-14 shrink-0 rounded-full bg-text-primary px-6 text-background-primary-default sm:inline-flex">See AI demo</ButtonLink>
  </div>;
}
