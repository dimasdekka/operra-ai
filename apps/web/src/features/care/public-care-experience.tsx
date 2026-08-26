"use client";

import type {
  CareChannel,
  CareFlowResponse,
  CareHandoff,
  PublicCareSession,
  PublicCareTenant,
} from "@operra/contracts";
import {
  ArrowRight,
  Buildings,
  ChatCircleDots,
  CheckCircle,
  ClockCountdown,
  Headset,
  LockKey,
  Microphone,
  PaperPlaneTilt,
  PhoneCall,
  ShieldCheck,
  UserCheck,
  WarningCircle,
  Waveform,
} from "@phosphor-icons/react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { BrowserDemoVoiceAdapter } from "@/features/voice/browser-demo-adapter";
import {
  createPublicCareSession,
  getPublicCareTenant,
  getPublicHandoffStatus,
  identifyPublicCareCustomer,
  runPublicCareFlow,
} from "@/lib/api-client";

interface ConversationMessage {
  id: string;
  speaker: "customer" | "care";
  text: string;
}

type IdentityStep = "name" | "reference" | "identified";
type PublicPhase =
  | "loading"
  | "entry"
  | "connecting"
  | "ready"
  | "listening"
  | "processing"
  | "complete"
  | "error";

export function PublicCareExperience({
  tenantSlug,
  surface,
}: {
  tenantSlug: string;
  surface: "standalone" | "embedded";
}) {
  const [tenant, setTenant] = useState<PublicCareTenant | null>(null);
  const [channel, setChannel] = useState<CareChannel>("chat");
  const [phase, setPhase] = useState<PublicPhase>("loading");
  const [session, setSession] = useState<PublicCareSession | null>(null);
  const [identityStep, setIdentityStep] = useState<IdentityStep>("name");
  const [customerName, setCustomerName] = useState("");
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [input, setInput] = useState("");
  const [flow, setFlow] = useState<CareFlowResponse | null>(null);
  const [handoff, setHandoff] = useState<CareHandoff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const adapterRef = useRef(new BrowserDemoVoiceAdapter());

  useEffect(() => {
    let active = true;
    void getPublicCareTenant(tenantSlug)
      .then((result) => {
        if (!active) return;
        setTenant(result);
        setPhase("entry");
      })
      .catch((caught) => {
        if (!active) return;
        setError(caught instanceof Error ? caught.message : "Care is unavailable.");
        setPhase("error");
      });
    return () => {
      active = false;
      adapterRef.current.stop();
    };
  }, [tenantSlug]);

  useEffect(() => {
    if (
      !session ||
      !flow?.handoff ||
      handoff?.status === "assigned" ||
      handoff?.status === "resolved"
    ) return;
    let active = true;
    const handoffId = flow.handoff.handoff_id;
    const poll = async () => {
      try {
        const next = await getPublicHandoffStatus(tenantSlug, session, handoffId);
        if (active) setHandoff(next);
      } catch {
        // The active conversation remains usable if a status poll is interrupted.
      }
    };
    void poll();
    const interval = window.setInterval(() => void poll(), 2_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [flow?.handoff, handoff?.status, session, tenantSlug]);

  async function beginSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPhase("connecting");
    setError(null);
    try {
      const next = await createPublicCareSession(tenantSlug, { channel, surface });
      const welcome = `Hi, I’m Operra Care for ${tenant?.company_name}. ${next.next_prompt}`;
      setSession(next);
      setIdentityStep("name");
      setMessages([{ id: "care-welcome", speaker: "care", text: welcome }]);
      setPhase("ready");
      if (next.channel === "voice") await adapterRef.current.speak(welcome);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Care could not start.");
      setPhase("entry");
    }
  }

  async function sendMessage(text: string) {
    const clean = text.trim();
    if (!session || !clean || phase === "processing") return;
    adapterRef.current.stop();
    setError(null);
    setInput("");
    setMessages((current) => [
      ...current,
      { id: `customer-${Date.now()}`, speaker: "customer", text: clean },
    ]);

    if (identityStep === "name") {
      const firstName = clean.split(/\s+/)[0];
      const reply = `Thanks, ${firstName}. What email or order number can I use to find your ${tenant?.company_name} customer record?`;
      setCustomerName(clean);
      setIdentityStep("reference");
      setMessages((current) => [
        ...current,
        { id: `care-reference-${Date.now()}`, speaker: "care", text: reply },
      ]);
      setPhase("ready");
      if (session.channel === "voice") await adapterRef.current.speak(reply);
      return;
    }

    if (identityStep === "reference") {
      setPhase("processing");
      try {
        const identified = await identifyPublicCareCustomer(tenantSlug, session, {
          name: customerName,
          reference: clean,
        });
        const firstName = identified.customer_name?.split(" ")[0] ?? "there";
        const reply = `I found your ${tenant?.company_name} customer profile, ${firstName}. How can I help today?`;
        setSession(identified);
        setIdentityStep("identified");
        setMessages((current) => [
          ...current,
          { id: `care-identified-${Date.now()}`, speaker: "care", text: reply },
        ]);
        setPhase("ready");
        if (identified.channel === "voice") await adapterRef.current.speak(reply);
      } catch (caught) {
        const detail = caught instanceof Error
          ? caught.message
          : "I couldn't match those details.";
        const reply = `${detail} Let’s try again. What is your full name?`;
        setCustomerName("");
        setIdentityStep("name");
        setMessages((current) => [
          ...current,
          { id: `care-retry-${Date.now()}`, speaker: "care", text: reply },
        ]);
        setPhase("ready");
        if (session.channel === "voice") await adapterRef.current.speak(reply);
      }
      return;
    }

    setPhase("processing");
    try {
      const result = await runPublicCareFlow(tenantSlug, session, clean);
      setFlow(result);
      setMessages((current) => [
        ...current,
        { id: `care-${Date.now()}`, speaker: "care", text: result.response_text },
      ]);
      if (result.handoff && session.customer_id && session.customer_name) {
        setHandoff({
          id: result.handoff.handoff_id,
          conversation_id: session.session_id,
          customer_id: session.customer_id,
          customer_name: session.customer_name,
          channel: session.channel,
          status: result.handoff.status,
          priority: result.handoff.priority,
          reason: clean,
          assigned_user_name: null,
          created_at: new Date().toISOString(),
          accepted_at: null,
        });
      }
      if (session.channel === "voice") {
        await adapterRef.current.speak(result.response_text);
      }
      setPhase("complete");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Care could not respond.");
      setPhase("ready");
    }
  }

  function startVoice() {
    if (!adapterRef.current.isSupported()) {
      setError("Voice recognition is unavailable here. You can type below instead.");
      return;
    }
    setError(null);
    adapterRef.current.start({
      onStatus: (status) => {
        if (status === "listening") setPhase("listening");
      },
      onTranscript: (text, isFinal) => {
        setInput(text);
        if (isFinal) {
          adapterRef.current.stop();
          void sendMessage(text);
        }
      },
      onError: (message) => {
        setError(message);
        setPhase("ready");
      },
    });
  }

  function submitMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(input);
  }

  const isIdentified = identityStep === "identified" && Boolean(session?.customer_id);
  const composerPlaceholder = identityStep === "name"
    ? "Type your full name"
    : identityStep === "reference"
      ? "Type your email or order number"
      : session?.channel === "voice"
        ? "Or type your message"
        : "Write your message";

  if (phase === "loading") {
    return (
      <main className={`public-care public-care-${surface}`}>
        <div className="public-care-loading">
          <span className="brand-mark" aria-hidden="true">O</span>
          <p>Opening secure Care channel...</p>
        </div>
      </main>
    );
  }

  return (
    <main className={`public-care public-care-${surface}`}>
      <header className="public-care-header">
        <div className="client-care-brand">
          <span className="client-brand-mark" aria-hidden="true">
            <Buildings size={19} weight="duotone" />
          </span>
          <div>
            <strong>{tenant?.support_name ?? "Customer Care"}</strong>
            <span>Powered by Operra</span>
          </div>
        </div>
        <div className="public-care-security">
          <ShieldCheck size={16} weight="fill" aria-hidden="true" />
          Secure company channel
        </div>
      </header>

      {!session ? (
        <section className="public-identify-shell">
          <div className="public-identify-copy">
            <span className="public-eyebrow">No account. No customer login.</span>
            <h1>Just start talking. Care finds the right context.</h1>
            <p>
              Operra Care asks for your name and one simple customer detail inside
              the conversation—just like a real support agent would.
            </p>
            <div className="public-channel-story">
              <div>
                <ChatCircleDots size={19} weight="duotone" aria-hidden="true" />
                <span>Start instantly on this page or inside the client app</span>
              </div>
              <div>
                <PhoneCall size={19} weight="duotone" aria-hidden="true" />
                <span>Chat and voice use the same NovaTech customer data</span>
              </div>
              <div>
                <Headset size={19} weight="duotone" aria-hidden="true" />
                <span>Serious issues move to a real NovaTech agent</span>
              </div>
            </div>
          </div>

          <form className="public-identify-card" onSubmit={beginSession}>
            <div className="public-form-heading">
              <span><UserCheck size={22} weight="duotone" aria-hidden="true" /></span>
              <div>
                <h2>Start without an account</h2>
                <p>Care will ask for your details naturally after you connect.</p>
              </div>
            </div>

            <fieldset className="public-channel-picker">
              <legend>How would you like to connect?</legend>
              <button
                className={channel === "chat" ? "public-channel-active" : ""}
                type="button"
                onClick={() => setChannel("chat")}
                aria-pressed={channel === "chat"}
              >
                <ChatCircleDots size={19} weight="duotone" aria-hidden="true" />
                <span><strong>Chat</strong><small>Type with Care</small></span>
              </button>
              <button
                className={channel === "voice" ? "public-channel-active" : ""}
                type="button"
                onClick={() => setChannel("voice")}
                aria-pressed={channel === "voice"}
              >
                <Microphone size={19} weight="duotone" aria-hidden="true" />
                <span><strong>Voice</strong><small>Speak with Care</small></span>
              </button>
            </fieldset>

            {error && (
              <div className="public-care-error" role="alert">
                <WarningCircle size={17} weight="fill" aria-hidden="true" />
                {error}
              </div>
            )}

            <button className="public-connect-button" type="submit" disabled={phase === "connecting"}>
              {phase === "connecting" ? "Opening Care..." : `Start ${channel}`}
              {phase !== "connecting" && <ArrowRight size={17} weight="bold" aria-hidden="true" />}
            </button>
            <p className="public-privacy-note">
              <LockKey size={14} weight="duotone" aria-hidden="true" />
              No Operra account is created. This session belongs to {tenant?.company_name}.
            </p>
          </form>
        </section>
      ) : (
        <section className="public-conversation-shell">
          <div className="public-conversation-main">
            <div className="public-session-meta">
              <div>
                <span className="public-eyebrow">
                  {isIdentified ? "Customer context connected" : "No-login Care session"}
                </span>
                <h1>
                  {session.customer_name
                    ? `Hi, ${session.customer_name.split(" ")[0]}.`
                    : "Let’s get you connected."}
                </h1>
              </div>
              <div className="verified-customer-chip">
                {isIdentified
                  ? <CheckCircle size={16} weight="fill" aria-hidden="true" />
                  : <LockKey size={16} weight="duotone" aria-hidden="true" />}
                {isIdentified ? session.customer_id : "Guest"} · {session.channel}
              </div>
            </div>

            <div className="public-message-stage" aria-live="polite">
              {messages.map((message) => (
                <article
                  className={`public-message public-message-${message.speaker}`}
                  key={message.id}
                >
                  <span>{message.speaker === "care" ? "Operra Care" : "You"}</span>
                  <p>{message.text}</p>
                </article>
              ))}
              {phase === "processing" && (
                <article className="public-message public-message-care public-message-working">
                  <span>Operra Care</span>
                  <div><i /><i /><i /></div>
                </article>
              )}
            </div>

            {error && (
              <div className="public-care-error" role="alert">
                <WarningCircle size={17} weight="fill" aria-hidden="true" />
                {error}
              </div>
            )}

            <div className="public-demo-prompts">
              <span>{isIdentified ? "Demo requests" : "Demo answer"}</span>
              {identityStep === "name" && (
                <button type="button" onClick={() => void sendMessage(tenant?.demo.customer_name ?? "")}>Use Maya Pranoto</button>
              )}
              {identityStep === "reference" && (
                <>
                  <button type="button" onClick={() => void sendMessage(tenant?.demo.customer_reference ?? "")}>Use demo email</button>
                  <button type="button" onClick={() => void sendMessage(tenant?.demo.order_reference ?? "")}>Use ORD-4821</button>
                </>
              )}
              {isIdentified && (
                <>
                  <button type="button" onClick={() => void sendMessage(tenant?.demo.resolved_prompt ?? "")}>Refund status</button>
                  <button type="button" onClick={() => void sendMessage(tenant?.demo.escalation_prompt ?? "")}>Serious issue</button>
                </>
              )}
            </div>

            {session.channel === "voice" && (
              <button
                className={`public-voice-button ${phase === "listening" ? "public-voice-listening" : ""}`}
                type="button"
                onClick={startVoice}
                disabled={phase === "processing"}
              >
                {phase === "listening" ? <Waveform size={20} weight="bold" /> : <Microphone size={20} weight="bold" />}
                {phase === "listening" ? "Listening now" : "Speak with Operra Care"}
              </button>
            )}

            <form className="public-composer" onSubmit={submitMessage}>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder={composerPlaceholder}
                disabled={phase === "processing"}
                autoFocus
              />
              <button type="submit" aria-label="Send message" disabled={!input.trim() || phase === "processing"}>
                <PaperPlaneTilt size={18} weight="fill" aria-hidden="true" />
              </button>
            </form>
          </div>

          <aside className="public-resolution-panel">
            <span className="public-eyebrow">Live case state</span>
            {!isIdentified ? (
              <div className="public-case-empty">
                <UserCheck size={31} weight="duotone" aria-hidden="true" />
                <h2>Finding your customer record</h2>
                <p>
                  Care only needs your full name and an email or order number. No
                  password and no Operra customer account.
                </p>
                <span className="handoff-live-status">
                  <ShieldCheck size={14} weight="fill" />
                  {identityStep === "name" ? "Step 1 of 2 · Name" : "Step 2 of 2 · Customer detail"}
                </span>
              </div>
            ) : !flow ? (
              <div className="public-case-empty">
                <ShieldCheck size={27} weight="duotone" aria-hidden="true" />
                <h2>Ready to help</h2>
                <p>Customer context is connected. Care can now use NovaTech’s permitted business tools.</p>
              </div>
            ) : flow.outcome === "resolved" ? (
              <div className="public-case-resolved">
                <CheckCircle size={31} weight="fill" aria-hidden="true" />
                <h2>Resolved by Care</h2>
                <p>A support case and complete tool audit were saved for NovaTech.</p>
                <div className="public-tool-list">
                  {flow.tool_results.map((tool) => (
                    <span key={tool.call_id}><CheckCircle size={14} weight="fill" />{tool.name}()</span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="public-handoff-state">
                {handoff?.status === "assigned" ? (
                  <>
                    <Headset size={31} weight="duotone" aria-hidden="true" />
                    <h2>Agent connected</h2>
                    <p>{handoff.assigned_user_name} has accepted the conversation with full context.</p>
                    <span className="handoff-live-status"><CheckCircle size={14} weight="fill" />Connected</span>
                  </>
                ) : (
                  <>
                    <ClockCountdown size={31} weight="duotone" aria-hidden="true" />
                    <h2>Real agent requested</h2>
                    <p>NovaTech’s support queue received the customer identity, transcript, and issue summary.</p>
                    <span className="handoff-wait-status"><Waveform size={14} weight="bold" />Waiting for agent</span>
                  </>
                )}
              </div>
            )}
          </aside>
        </section>
      )}
    </main>
  );
}
