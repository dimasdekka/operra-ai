"use client";

import type {
  ActivityEvent,
  AuditEntry,
  CareFlowResponse,
  CareSession,
} from "@operra/contracts";
import {
  ArrowClockwise,
  CheckCircle,
  ClockCountdown,
  Database,
  Microphone,
  Play,
  ShieldCheck,
  Waveform,
  XCircle,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";

import {
  createCareSession,
  getAuditLog,
  resetCareDemo,
  runCareFlow,
  subscribeToActivity,
} from "@/lib/api-client";
import { BrowserDemoVoiceAdapter } from "@/features/voice/browser-demo-adapter";

type Phase =
  | "idle"
  | "connecting"
  | "ready"
  | "listening"
  | "processing"
  | "speaking"
  | "complete"
  | "error";

const PHASE_LABELS: Record<Phase, string> = {
  idle: "Ready for a customer",
  connecting: "Opening Care session",
  ready: "Session ready",
  listening: "Listening",
  processing: "Checking company systems",
  speaking: "Responding",
  complete: "Resolved by Care",
  error: "Needs attention",
};

const TOOL_LABELS: Record<string, string> = {
  verify_customer: "Customer matched",
  get_customer: "Customer profile retrieved",
  get_order: "Order retrieved",
  get_refund_status: "Refund status retrieved",
  create_ticket: "Support case saved",
  escalate_to_human: "Real agent requested",
};

function formatTime(timestamp: string): string {
  return new Intl.DateTimeFormat("en", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).format(new Date(timestamp));
}

function eventLabel(event: ActivityEvent): string {
  const tool = typeof event.data.tool === "string" ? event.data.tool : "";
  switch (event.type) {
    case "conversation.started":
      return "Customer session opened";
    case "customer.identified":
      return "Customer context connected";
    case "transcript.final":
      return "Customer intent captured";
    case "tool.started":
      return `Running ${tool}()`;
    case "tool.executed":
      return TOOL_LABELS[tool] ?? `${tool} completed`;
    case "tool.failed":
      return `${tool} failed`;
    case "assistant.response":
      return "Care prepared a response";
    case "conversation.completed":
      return "Conversation resolved";
    case "conversation.escalated":
      return "Conversation escalated to a real agent";
    case "handoff.assigned":
      return "Real agent accepted the conversation";
    case "handoff.resolved":
      return "Human handoff resolved";
  }
}

export function CareConsole() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [session, setSession] = useState<CareSession | null>(null);
  const [transcript, setTranscript] = useState("");
  const [responseText, setResponseText] = useState("");
  const [flow, setFlow] = useState<CareFlowResponse | null>(null);
  const [events, setEvents] = useState<ActivityEvent[]>([]);
  const [audit, setAudit] = useState<AuditEntry[]>([]);
  const [streamConnected, setStreamConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const adapterRef = useRef(new BrowserDemoVoiceAdapter());
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const processingRef = useRef(false);

  useEffect(() => {
    return () => {
      adapterRef.current.stop();
      unsubscribeRef.current?.();
    };
  }, []);

  function clearLocalState() {
    setTranscript("");
    setResponseText("");
    setFlow(null);
    setEvents([]);
    setAudit([]);
    setError(null);
    processingRef.current = false;
  }

  function connectActivity(sessionId: string) {
    unsubscribeRef.current?.();
    unsubscribeRef.current = subscribeToActivity(
      sessionId,
      (event) => {
        setEvents((current) => {
          if (current.some((item) => item.id === event.id)) return current;
          return [...current, event].slice(-12);
        });
      },
      setStreamConnected,
    );
  }

  async function prepareSession(): Promise<CareSession> {
    setPhase("connecting");
    clearLocalState();
    adapterRef.current.stop();
    unsubscribeRef.current?.();
    const nextSession = await createCareSession();
    setSession(nextSession);
    connectActivity(nextSession.session_id);
    setPhase("ready");
    return nextSession;
  }

  async function processTranscript(sessionId: string, text: string) {
    if (processingRef.current) return;
    processingRef.current = true;
    setTranscript(text);
    setPhase("processing");
    try {
      const result = await runCareFlow(sessionId, text);
      setFlow(result);
      setResponseText(result.response_text);
      setAudit(await getAuditLog(sessionId));
      setPhase("speaking");
      await adapterRef.current.speak(result.response_text);
      setPhase("complete");
    } catch (caught) {
      const message =
        caught instanceof Error ? caught.message : "The Care flow failed.";
      setError(message);
      setPhase("error");
    } finally {
      processingRef.current = false;
    }
  }

  async function startVoice() {
    try {
      const nextSession = await prepareSession();
      if (!adapterRef.current.isSupported()) {
        setError(
          "This browser does not support speech recognition. Use Run reliable demo.",
        );
        setPhase("ready");
        return;
      }
      adapterRef.current.start({
        onStatus: (status) => {
          if (status === "listening") setPhase("listening");
        },
        onTranscript: (text, isFinal) => {
          setTranscript(text);
          if (isFinal) {
            adapterRef.current.stop();
            void processTranscript(nextSession.session_id, text);
          }
        },
        onError: (message) => {
          setError(message);
          setPhase("error");
        },
      });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not start Care.");
      setPhase("error");
    }
  }

  async function runReliableDemo() {
    try {
      const nextSession = await prepareSession();
      setPhase("listening");
      setTranscript(nextSession.suggested_utterance);
      await processTranscript(
        nextSession.session_id,
        nextSession.suggested_utterance,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not run demo.");
      setPhase("error");
    }
  }

  async function resetDemo() {
    try {
      adapterRef.current.stop();
      unsubscribeRef.current?.();
      unsubscribeRef.current = null;
      await resetCareDemo();
      clearLocalState();
      setSession(null);
      setStreamConnected(false);
      setPhase("idle");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not reset demo.");
      setPhase("error");
    }
  }

  const orderResult = flow?.tool_results.find(
    (result) => result.name === "get_order",
  )?.result;
  const refundResult = flow?.tool_results.find(
    (result) => result.name === "get_refund_status",
  )?.result;

  return (
    <main className="care-console">
      <section className="mission-strip" aria-label="Current workflow">
        <div>
          <span className="mission-label">Active workflow</span>
          <strong>Refund status resolution</strong>
        </div>
        <div className="workflow-path" aria-label="Workflow sequence">
          <span>Speech</span>
          <span>Care</span>
          <span>Order</span>
          <span>Refund</span>
          <span>Response</span>
        </div>
        <div className="governance-note">
          <ShieldCheck size={18} weight="bold" aria-hidden="true" />
          Permissioned and audited
        </div>
      </section>

      <div className="workspace-grid">
        <section className="conversation-panel" aria-labelledby="conversation-title">
          <div className="section-heading">
            <div>
              <p className="section-kicker">Customer conversation</p>
              <h1 id="conversation-title">Care resolves the refund question</h1>
            </div>
            <div className={`phase-badge phase-${phase}`} aria-live="polite">
              <Waveform size={16} weight="bold" aria-hidden="true" />
              {PHASE_LABELS[phase]}
            </div>
          </div>

          <div className="conversation-stage">
            {phase === "idle" && (
              <div className="empty-conversation">
                <div className="voice-orb" aria-hidden="true">
                  <Microphone size={34} weight="bold" />
                </div>
                <h2>Start with one customer sentence</h2>
                <p>Say: “I haven&apos;t received my refund.”</p>
              </div>
            )}

            {phase !== "idle" && (
              <div className="transcript-stack" aria-live="polite">
                <div className="speaker-row customer-row">
                  <div className="speaker-meta">
                    <span>Customer</span>
                    <span>{session?.customer_name ?? "Maya Pranoto"}</span>
                  </div>
                  <p className={transcript ? "" : "listening-copy"}>
                    {transcript || "Listening for the customer..."}
                  </p>
                </div>

                {(phase === "processing" || phase === "speaking") && !responseText && (
                  <div className="speaker-row care-row processing-row">
                    <div className="speaker-meta">
                      <span>Operra Care</span>
                      <span>Working</span>
                    </div>
                    <div className="skeleton-lines" aria-label="Preparing response">
                      <span />
                      <span />
                    </div>
                  </div>
                )}

                {responseText && (
                  <div className="speaker-row care-row">
                    <div className="speaker-meta">
                      <span>Operra Care</span>
                      <span>AI response</span>
                    </div>
                    <p>{responseText}</p>
                  </div>
                )}
              </div>
            )}
          </div>

          {error && (
            <div className="error-banner" role="alert">
              <XCircle size={19} weight="fill" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="controls">
            <button
              className="primary-button"
              type="button"
              onClick={startVoice}
              disabled={["connecting", "listening", "processing", "speaking"].includes(
                phase,
              )}
            >
              <Microphone size={19} weight="bold" aria-hidden="true" />
              Start voice session
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={runReliableDemo}
              disabled={["connecting", "listening", "processing", "speaking"].includes(
                phase,
              )}
            >
              <Play size={18} weight="fill" aria-hidden="true" />
              Run reliable demo
            </button>
            <button
              className="icon-button"
              type="button"
              aria-label="Reset demo data"
              title="Reset demo data"
              onClick={resetDemo}
            >
              <ArrowClockwise size={19} weight="bold" aria-hidden="true" />
            </button>
          </div>
          <p className="adapter-note">
            Browser voice fallback is active. AssemblyAI connects through the same
            adapter boundary when access is enabled.
          </p>
        </section>

        <aside className="activity-panel" aria-labelledby="activity-title">
          <div className="activity-heading">
            <div>
              <p className="section-kicker">Live operations</p>
              <h2 id="activity-title">Business activity</h2>
            </div>
            <span className={streamConnected ? "stream-live" : "stream-waiting"}>
              {streamConnected ? "Live" : "Waiting"}
            </span>
          </div>

          <div className="activity-feed" aria-live="polite">
            {events.length === 0 ? (
              <div className="empty-activity">
                <ClockCountdown size={25} weight="duotone" aria-hidden="true" />
                <p>Tool execution will appear here in real time.</p>
              </div>
            ) : (
              events.map((event) => (
                <div className={`activity-item activity-${event.type}`} key={event.id}>
                  <div className="activity-icon" aria-hidden="true">
                    {event.type === "tool.executed" ? (
                      <CheckCircle size={18} weight="fill" />
                    ) : event.type === "tool.started" ? (
                      <Database size={18} weight="duotone" />
                    ) : (
                      <Waveform size={18} weight="bold" />
                    )}
                  </div>
                  <div>
                    <strong>{eventLabel(event)}</strong>
                    <span>{formatTime(event.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="audit-summary">
            <ShieldCheck size={20} weight="duotone" aria-hidden="true" />
            <div>
              <strong>{audit.length} tool executions logged</strong>
              <span>Agent, inputs, results, status, and duration</span>
            </div>
          </div>
        </aside>
      </div>

      <section className="results-panel" aria-labelledby="results-title">
        <div className="results-heading">
          <div>
            <p className="section-kicker">Structured tool results</p>
            <h2 id="results-title">Company context returned to Care</h2>
          </div>
          <span className="cross-department-label">
            Care permission <strong>refunds:read</strong>
          </span>
        </div>

        {!orderResult || !refundResult ? (
          <div className="empty-results">
            <Database size={24} weight="duotone" aria-hidden="true" />
            <p>Run the conversation to retrieve seeded company data.</p>
          </div>
        ) : (
          <div className="result-grid">
            <article className="result-block">
              <div className="result-title">
                <span>get_order()</span>
                <CheckCircle size={18} weight="fill" aria-label="Succeeded" />
              </div>
              <dl>
                <div>
                  <dt>Order</dt>
                  <dd>{String(orderResult.order_id)}</dd>
                </div>
                <div>
                  <dt>Item</dt>
                  <dd>{String(orderResult.item_summary)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{String(orderResult.status)}</dd>
                </div>
                <div>
                  <dt>Customer</dt>
                  <dd>{String(orderResult.customer_id)}</dd>
                </div>
              </dl>
            </article>

            <article className="result-block finance-result">
              <div className="result-title">
                <span>get_refund_status()</span>
                <CheckCircle size={18} weight="fill" aria-label="Succeeded" />
              </div>
              <dl>
                <div>
                  <dt>Refund</dt>
                  <dd>{String(refundResult.refund_id)}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>{String(refundResult.status)}</dd>
                </div>
                <div>
                  <dt>Expected</dt>
                  <dd>{String(refundResult.expected_by)}</dd>
                </div>
                <div>
                  <dt>Destination</dt>
                  <dd>{String(refundResult.destination)}</dd>
                </div>
              </dl>
            </article>
          </div>
        )}
      </section>
    </main>
  );
}
