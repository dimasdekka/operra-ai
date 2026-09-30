"use client";

import type { AuthUser } from "@operra/contracts";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { useAuth } from "@/features/auth/auth-provider";
import { featureRequest } from "@/lib/feature-http";
import { MemberHistory } from "./member-history";

interface Member { user: AuthUser; status: "active" | "disabled"; revision: number }
interface Change { request_id: string; status: "active" | "disabled"; expected_revision: number; note: string; confirmation: true }
const statusOf = (error: unknown) => (error as { status?: number } | null)?.status;

function MemberReview({ member, onClose, onSaved, onDenied }: {
  member: Member; onClose(): void; onSaved(): Promise<void>; onDenied(status: number): void;
}) {
  const [note, setNote] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const request = useRef<Change | null>(null);
  const lock = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const disable = member.status === "active";
  useEffect(() => { heading.current?.focus(); }, [review]);

  async function save() {
    if (lock.current || conflict || note.trim().length < 5) return;
    lock.current = true; setBusy(true); setError(""); setSubmitted(true);
    request.current ??= { request_id: crypto.randomUUID(), status: disable ? "disabled" : "active",
      expected_revision: member.revision, note: note.trim(), confirmation: true };
    try {
      await featureRequest(`/v1/auth/members/${encodeURIComponent(member.user.id)}/status`, {
        method: "POST", body: JSON.stringify(request.current),
      });
      await onSaved();
    } catch (failure) {
      const status = statusOf(failure);
      if (status === 401 || status === 403) { onDenied(status); return; }
      setConflict(status === 409 || status === 404);
      setError(status === 409 || status === 404
        ? "This membership changed or is no longer available. Close this review and refresh before taking another action."
        : "The result could not be confirmed. Retry sends the same request safely, or check the current status before starting a new review.");
    } finally { lock.current = false; setBusy(false); }
  }

  return <section aria-label={`Review access for ${member.user.name}`} className="space-y-4 border-t border-separator-border pt-5">
    <h3 ref={heading} tabIndex={-1} className="text-headline-medium">{review ? "Confirm access change" : "Review member access"}</h3>
    <p className="text-body-regular text-text-secondary">{disable
      ? "Disabling this member blocks new requests and revokes all their staff sessions. Existing voice or event connections may remain open. Their work and history are kept."
      : "Enabling this member lets them sign in again. Old sessions stay revoked; their role and saved work do not change."}</p>
    <Textarea label="Reason for access change" hint="Internal audit note. Use 5–1,000 characters; do not include passwords or private tokens."
      value={note} onChange={setNote} maxLength={1000} rows={3} isDisabled={review || submitted} />
    {review && <p className="text-body-medium">{disable ? "Disable" : "Enable"} access for {member.user.name} ({member.user.email})?</p>}
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
    <div className="flex flex-wrap gap-3">
      {!review ? <Button disabled={note.trim().length < 5} onClick={() => setReview(true)}>Review change</Button>
        : <Button variant={disable ? "danger" : "primary"} disabled={busy || conflict} onClick={() => void save()}>
          {busy ? "Saving…" : submitted ? "Retry same change" : disable ? "Confirm disable" : "Confirm enable"}
        </Button>}
      {review && !submitted && <Button variant="secondary" onClick={() => setReview(false)}>Edit reason</Button>}
      <Button variant="secondary" disabled={busy} onClick={submitted ? () => void onSaved() : onClose}>
        {submitted ? "Check current status" : "Cancel review"}
      </Button>
    </div>
  </section>;
}

export function MembersWorkspace() {
  const { user } = useAuth();
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(0);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [historyMember, setHistoryMember] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const generation = useRef(0);
  const statusHeading = useRef<HTMLParagraphElement>(null);
  const reviewTrigger = useRef<HTMLButtonElement | null>(null);
  const historyTrigger = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    if (historyMember === null) historyTrigger.current?.focus();
  }, [historyMember]);
  useEffect(() => {
    if (selected === null) reviewTrigger.current?.focus();
  }, [selected]);
  const allowed = user?.role === "executive";
  const deny = useCallback((status: number) => {
    generation.current++; setDenied(status); setMembers([]); setSelected(null); setLoading(false); setMessage("");
  }, []);

  const load = useCallback(async () => {
    if (!allowed) return;
    const version = ++generation.current;
    setLoading(true); setError("");
    try {
      const data = await featureRequest<Member[]>("/v1/auth/members");
      if (!Array.isArray(data)) throw new Error("Invalid member response");
      if (version === generation.current) { setMembers(data); setDenied(0); }
    } catch (failure) {
      if (version !== generation.current) return;
      const status = statusOf(failure);
      if (status === 401 || status === 403) deny(status);
      else { setMembers([]); setError("Couldn't load current memberships. Retry to see their latest status."); }
    } finally { if (version === generation.current) setLoading(false); }
  }, [allowed, user?.company_id, deny]);

  useEffect(() => { void load(); return () => { generation.current++; }; }, [load]);
  async function saved() {
    setSelected(null);
    setMessage("Review finished. Check the refreshed membership status below; a retry receipt may refer to an earlier change.");
    await load();
    statusHeading.current?.focus();
  }
  if (!allowed || denied) return <main className="space-y-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
    <h1 className="text-title-2-medium">{denied === 401 ? "Please sign in again" : "Executive access required"}</h1>
    <p className="text-body-regular text-text-secondary">{denied === 401 ? "Your session expired or was revoked. Member information has been cleared." : "Only an active Executive can manage members in this company."}</p>
    <Link className="text-body-medium underline" href={denied === 401 ? "/login?next=%2Fworkspace%2Fmembers" : "/workspace"}>{denied === 401 ? "Sign in" : "Return to workspace"}</Link>
  </main>;

  const visible = members.filter(member => `${member.user.name} ${member.user.email} ${member.user.role_label}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <main className="space-y-6 text-text-primary">
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div className="max-w-2xl space-y-2"><p className="text-caption-1-semibold text-text-secondary">COMPANY / ACCESS</p>
        <h1 className="text-title-1-medium">People with access.</h1>
        <p className="text-body-regular text-text-secondary">Review who can work in {user?.company_name}. Access changes keep their work intact.</p></div>
      <Button variant="secondary" disabled={loading || selected !== null} onClick={() => { setMessage(""); void load(); }}>Refresh members</Button>
    </header>
    <aside className="space-y-2 rounded-3xl border border-border-button-default bg-background-secondary-default p-5">
      <h2 className="text-headline-medium">Demo membership, with real access controls</h2>
      <p className="text-body-regular text-text-secondary">Members appear after their first successful demo login. Invitations, role editing and production sign-in are not available yet. Disabling access does not delete data.</p>
    </aside>
    {message && <p ref={statusHeading} tabIndex={-1} role="status" className="text-body-regular">{message}</p>}
    <div className="max-w-lg"><Input label="Find a member" placeholder="Name, email or role" value={query} isDisabled={selected !== null} onChange={setQuery} /></div>
    {loading ? <p role="status" className="text-body-regular text-text-secondary">Loading current memberships…</p>
      : error ? <div role="alert" className="space-y-3 rounded-3xl border border-border-button-default p-6"><p className="text-body-regular">{error}</p><Button variant="secondary" onClick={() => void load()}>Retry loading members</Button></div>
      : <section aria-label="Company members" className="space-y-4">
        <h2 className="text-headline-medium">{visible.length} {visible.length === 1 ? "member" : "members"}{query ? " found" : " registered"}</h2>
        {!visible.length && <p className="text-body-regular text-text-secondary">{members.length ? "No members match your search. Try another name, email or role." : "No registered members are available."}</p>}
        {visible.map(member => <article key={member.user.id} aria-label={member.user.name} className="operra-panel space-y-5 rounded-3xl border border-border-button-default bg-background-primary-default p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 space-y-1"><h3 className="break-words text-headline-medium">{member.user.name}{member.user.id === user?.id ? " · You" : ""}</h3>
              <p className="break-all text-body-regular text-text-secondary">{member.user.email}</p>
              <p className="text-caption-1-regular text-text-tertiary">{member.user.role_label}</p></div>
            <div className="flex flex-wrap items-center gap-3"><span className="text-caption-1-semibold">{member.status === "active" ? "Active" : "Disabled"}</span>
              <Button variant="secondary" disabled={selected !== null || historyMember === member.user.id} onClick={(event) => { historyTrigger.current = event.currentTarget; setHistoryMember(member.user.id); }} aria-label={`View access history for ${member.user.name}`}>View history</Button>
              {member.user.id === user?.id ? <span className="text-caption-1-regular text-text-secondary">Own access protected</span>
                : <Button variant="secondary" disabled={selected !== null} onClick={(event) => { reviewTrigger.current = event.currentTarget; setMessage(""); setSelected(member.user.id); }} aria-label={`Review access for ${member.user.name}`}>Review access</Button>}</div>
          </div>
          {selected === member.user.id && <MemberReview member={member} onClose={() => setSelected(null)} onSaved={saved} onDenied={deny} />}
          {historyMember === member.user.id && <MemberHistory key={`${member.user.id}-${member.revision}`} userId={member.user.id} name={member.user.name} onClose={() => setHistoryMember(null)} onDenied={deny} />}
        </article>)}
      </section>}
  </main>;
}
