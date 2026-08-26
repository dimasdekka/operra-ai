"use client";

import type { CareDashboard, CareHandoff } from "@operra/contracts";
import {
  ArrowRight,
  Broadcast,
  ChatCircleDots,
  CheckCircle,
  ClockCountdown,
  Code,
  Headset,
  LinkSimple,
  LockKey,
  Microphone,
  PhoneCall,
  ShieldCheck,
  UsersThree,
  Waveform,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { useAuth } from "@/features/auth/auth-provider";
import {
  acceptCareHandoff,
  getCareDashboard,
  resolveCareHandoff,
  subscribeToCareDashboard,
} from "@/lib/api-client";

function formatRelative(timestamp: string): string {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(timestamp).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

function HandoffAction({
  handoff,
  busy,
  onAccept,
  onResolve,
}: {
  handoff: CareHandoff;
  busy: boolean;
  onAccept(): void;
  onResolve(): void;
}) {
  if (handoff.status === "waiting") {
    return (
      <button type="button" disabled={busy} onClick={onAccept}>
        <Headset size={15} weight="bold" aria-hidden="true" />
        {busy ? "Connecting..." : "Accept conversation"}
      </button>
    );
  }
  if (handoff.status === "assigned") {
    return (
      <button className="handoff-resolve-button" type="button" disabled={busy} onClick={onResolve}>
        <CheckCircle size={15} weight="bold" aria-hidden="true" />
        {busy ? "Saving..." : "Mark resolved"}
      </button>
    );
  }
  return <span className="handoff-done"><CheckCircle size={14} weight="fill" />Resolved</span>;
}

export function CareWorkspace() {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState<CareDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyHandoff, setBusyHandoff] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    try {
      const next = await getCareDashboard();
      setDashboard(next);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load Care operations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
    let refreshTimer: number | null = null;
    const unsubscribe = subscribeToCareDashboard(
      () => {
        if (refreshTimer) window.clearTimeout(refreshTimer);
        refreshTimer = window.setTimeout(() => void loadDashboard(), 180);
      },
      setLive,
    );
    // Next.js development rewrites can occasionally buffer the first SSE event.
    // Keep a small polling fallback so the hackathon dashboard remains visibly live.
    const fallbackPoll = window.setInterval(() => void loadDashboard(), 1_500);
    return () => {
      if (refreshTimer) window.clearTimeout(refreshTimer);
      window.clearInterval(fallbackPoll);
      unsubscribe();
    };
  }, [loadDashboard]);

  async function accept(handoffId: string) {
    setBusyHandoff(handoffId);
    try {
      await acceptCareHandoff(handoffId);
      await loadDashboard();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not accept handoff.");
    } finally {
      setBusyHandoff(null);
    }
  }

  async function resolve(handoffId: string) {
    setBusyHandoff(handoffId);
    try {
      await resolveCareHandoff(handoffId);
      await loadDashboard();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not resolve handoff.");
    } finally {
      setBusyHandoff(null);
    }
  }

  if (!user) return null;
  if (!user.departments.includes("customer_service")) {
    return (
      <main className="access-denied">
        <LockKey size={28} weight="duotone" aria-hidden="true" />
        <h1>This workspace is not assigned to your role.</h1>
        <Link href="/workspace">Return to your workspace</Link>
      </main>
    );
  }

  return (
    <main className="care-operations">
      <section className="care-operations-heading">
        <div>
          <span>Customer Service workspace</span>
          <h1>Operra Care</h1>
          <p>
            One customer-facing agent across standalone, embedded, chat, and voice channels.
            Serious issues arrive here with matched customer context and a full transcript.
          </p>
        </div>
        <div className="care-heading-actions">
          <Link className="secondary-button" href="/care/novatech" target="_blank">
            <LinkSimple size={17} weight="bold" aria-hidden="true" />
            Open customer portal
          </Link>
          <Link className="primary-button" href="/workspace/departments/customer-service/session">
            <Microphone size={17} weight="bold" aria-hidden="true" />
            Operator demo
            <ArrowRight size={16} weight="bold" aria-hidden="true" />
          </Link>
        </div>
      </section>

      {error && <div className="care-dashboard-error" role="alert">{error}</div>}

      <section className="care-operation-kpis" aria-label="Customer Service status">
        <div>
          <strong>{loading ? "…" : dashboard?.conversations_total ?? 0}</strong>
          <span>customer conversations</span>
        </div>
        <div>
          <strong>{loading ? "…" : dashboard?.ai_resolved ?? 0}</strong>
          <span>resolved by Care</span>
        </div>
        <div className={(dashboard?.waiting_handoffs ?? 0) > 0 ? "care-kpi-alert" : ""}>
          <strong>{loading ? "…" : dashboard?.waiting_handoffs ?? 0}</strong>
          <span>waiting for a real agent</span>
        </div>
        <div>
          <strong>{loading ? "…" : dashboard?.audited_tool_executions ?? 0}</strong>
          <span>audited tool executions</span>
        </div>
      </section>

      <div className="care-operations-grid">
        <section className="handoff-queue" aria-labelledby="handoff-title">
          <div className="care-panel-heading">
            <div>
              <span>Human handoff queue</span>
              <h2 id="handoff-title">Real agents take over serious issues.</h2>
            </div>
            <div className={live || dashboard ? "care-live-indicator" : "care-wait-indicator"}>
              <Broadcast size={15} weight="bold" aria-hidden="true" />
              {live || dashboard ? "Live" : "Connecting"}
            </div>
          </div>

          {!dashboard?.handoffs.length ? (
            <div className="empty-handoff-queue">
              <Headset size={28} weight="duotone" aria-hidden="true" />
              <h3>No customer is waiting.</h3>
              <p>Use the Serious issue prompt in the public Care portal to test a handoff.</p>
              <Link href="/care/novatech" target="_blank">Open public Care <ArrowRight size={14} weight="bold" /></Link>
            </div>
          ) : (
            <div className="handoff-list">
              {dashboard.handoffs.map((handoff) => (
                <article className={`handoff-card handoff-${handoff.status}`} key={handoff.id}>
                  <div className="handoff-card-top">
                    <span className={`handoff-priority priority-${handoff.priority}`}>{handoff.priority}</span>
                    <span>{formatRelative(handoff.created_at)}</span>
                  </div>
                  <div className="handoff-customer-row">
                    <span className="handoff-avatar">{handoff.customer_name.split(" ").map((part) => part[0]).slice(0, 2).join("")}</span>
                    <div>
                      <strong>{handoff.customer_name}</strong>
                      <span>{handoff.customer_id} · {handoff.channel}</span>
                    </div>
                  </div>
                  <p>{handoff.reason}</p>
                  {handoff.assigned_user_name && <small>Assigned to {handoff.assigned_user_name}</small>}
                  <HandoffAction
                    handoff={handoff}
                    busy={busyHandoff === handoff.id}
                    onAccept={() => void accept(handoff.id)}
                    onResolve={() => void resolve(handoff.id)}
                  />
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="care-channel-panel">
          <div className="care-panel-heading">
            <div>
              <span>Deployment surfaces</span>
              <h2>Meet customers where they already are.</h2>
            </div>
          </div>
          <div className="care-channel-list">
            <div>
              <ChatCircleDots size={18} weight="duotone" aria-hidden="true" />
              <span><strong>Standalone Care</strong><small>/care/novatech</small></span>
              <i>Ready</i>
            </div>
            <div>
              <Code size={18} weight="duotone" aria-hidden="true" />
              <span><strong>Embedded Care</strong><small>/embed/care/novatech</small></span>
              <i>Ready</i>
            </div>
            <div>
              <Waveform size={18} weight="duotone" aria-hidden="true" />
              <span><strong>Browser voice</strong><small>Voice adapter fallback</small></span>
              <i>Active</i>
            </div>
            <div className="care-channel-pending">
              <PhoneCall size={18} weight="duotone" aria-hidden="true" />
              <span><strong>Phone number</strong><small>Provider adapter boundary</small></span>
              <i>Pending API</i>
            </div>
          </div>
          <div className="embed-code-block">
            <span>Embed inside a client application</span>
            <code>{'<iframe src="/embed/care/novatech" title="NovaTech Care" />'}</code>
          </div>
        </aside>
      </div>

      <section className="care-conversation-table" aria-labelledby="conversation-list-title">
        <div className="care-panel-heading">
          <div>
            <span>Tenant-owned customer data</span>
            <h2 id="conversation-list-title">Recent conversations</h2>
          </div>
          <div className="customer-count-chip"><UsersThree size={15} weight="duotone" />{dashboard?.customers_total ?? 0} seeded customers</div>
        </div>

        {!dashboard?.conversations.length ? (
          <div className="empty-conversation-table">
            <ShieldCheck size={25} weight="duotone" aria-hidden="true" />
            <p>End-customer conversations will appear here under NovaTech only.</p>
          </div>
        ) : (
          <div className="conversation-rows">
            {dashboard.conversations.map((conversation) => (
              <article key={conversation.id}>
                <div className="conversation-customer-cell">
                  <strong>{conversation.customer_name}</strong>
                  <span>{conversation.customer_id}</span>
                </div>
                <span className="conversation-channel-cell">
                  {conversation.channel === "voice" ? <Microphone size={15} weight="duotone" /> : <ChatCircleDots size={15} weight="duotone" />}
                  {conversation.channel}
                </span>
                <p>{conversation.summary}</p>
                <span className={`conversation-state state-${conversation.status}`}>{conversation.status}</span>
                <time>{formatRelative(conversation.updated_at)}</time>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
