"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { featureRequest } from "@/lib/feature-http";

interface HistoryItem {
  request_id: string;
  actor_id: string;
  user_id: string;
  status: "active" | "disabled";
  expected_revision: number;
  resulting_revision: number;
  note: string;
  created_at: number;
}
interface HistoryPage { items: HistoryItem[]; next_before_revision: number | null }

export function MemberHistory({ userId, name, onClose, onDenied }: {
  userId: string; name: string; onClose(): void; onDenied(status: number): void;
}) {
  const [items, setItems] = useState<HistoryItem[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedCursor, setFailedCursor] = useState<number | null>(null);
  const generation = useRef(0);
  const heading = useRef<HTMLHeadingElement>(null);

  const load = useCallback(async (before: number | null = null) => {
    const version = ++generation.current;
    setLoading(true); setError(""); setFailedCursor(before);
    if (before === null) { setItems([]); setCursor(null); }
    try {
      const query = before === null ? "" : `?before_revision=${before}`;
      const page = await featureRequest<HistoryPage>(`/v1/auth/members/${encodeURIComponent(userId)}/history${query}`);
      if (version !== generation.current) return;
      setItems(previous => before === null ? page.items : [...previous, ...page.items]);
      setCursor(page.next_before_revision);
    } catch (failure) {
      if (version !== generation.current) return;
      const status = (failure as { status?: number })?.status;
      if (status === 401 || status === 403) { setItems([]); setCursor(null); onDenied(status); return; }
      setError(status === 404 ? "This member is no longer available. Close history and refresh members."
        : "Couldn't load access history. Retry to retrieve the recorded changes.");
    } finally {
      if (version === generation.current) setLoading(false);
    }
  }, [userId, onDenied]);

  useEffect(() => {
    heading.current?.focus();
    void load();
    return () => { generation.current++; };
  }, [load]);

  return <section aria-label={`Access history for ${name}`} className="space-y-4 border-t border-separator-border pt-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <h3 ref={heading} tabIndex={-1} className="text-headline-medium">Access history</h3>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" disabled={loading} onClick={() => void load()}>Refresh history</Button>
        <Button variant="secondary" onClick={onClose}>Close history</Button>
      </div>
    </div>
    <p className="text-body-regular text-text-secondary">Recorded enable/disable decisions, newest first. Times are UTC; actor IDs identify who made each decision. Initial demo registration is not an access change.</p>
    {items.length > 0 && <ol className="space-y-4" aria-label="Recorded access changes">
      {items.map(item => <li key={item.request_id} className="operra-reply-well space-y-2">
        <div className="flex flex-wrap justify-between gap-2">
          <p className="text-body-medium">Access {item.status === "active" ? "enabled" : "disabled"}</p>
          <time className="text-caption-1-regular text-text-secondary" dateTime={new Date(item.created_at * 1000).toISOString()}>
            {new Date(item.created_at * 1000).toISOString().replace("T", " ").replace(".000Z", " UTC")}
          </time>
        </div>
        <p className="break-words text-caption-1-regular text-text-secondary">Actor: {item.actor_id} · Revision {item.expected_revision} → {item.resulting_revision}</p>
        <p className="whitespace-pre-wrap break-words text-body-regular">{item.note}</p>
      </li>)}
    </ol>}
    {loading && <p role="status" className="text-body-regular text-text-secondary">Loading access history…</p>}
    {error && <div role="alert" className="space-y-3"><p className="text-body-regular text-text-error-primary">{error}</p>
      <Button variant="secondary" disabled={loading} onClick={() => void load(failedCursor)}>Retry history</Button></div>}
    {!loading && !error && items.length === 0 && <p className="text-body-regular text-text-secondary">No access changes recorded for this member.</p>}
    {cursor !== null && !error && <Button variant="secondary" disabled={loading} onClick={() => void load(cursor)}>Load older changes</Button>}
  </section>;
}
