"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Textarea } from "@/components/base/textarea/textarea";
import { resolveFollowup } from "./api";
import type { SalesDetail } from "./types";

export function ResolveFollowupForm({
  detail,
  onSaved,
}: {
  detail: SalesDetail;
  onSaved: () => void;
}) {
  const [outcome, setOutcome] = useState<"completed" | "cancelled">(
    "completed",
  );
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const retry = useRef({ signature: "", id: "" });
  const resolved = new Set(
    detail.actions
      .filter((action) => action.kind === "followup_resolution")
      .map((action) => action.payload.followup_id),
  );
  const pending = detail.actions.find(
    (action) => action.kind === "followup" && !resolved.has(action.id),
  );
  if (detail.lead.status !== "followup_requested" || !pending) return null;
  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current || !pending) return;
    if (note.trim().length < 5)
      return setError("Add a short outcome or cancellation reason.");
    const signature = JSON.stringify({ outcome, note, id: pending.id });
    if (retry.current.signature !== signature)
      retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await resolveFollowup(
        detail.lead,
        pending.id,
        outcome,
        note.trim(),
        retry.current.id,
      );
      onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save the outcome.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={save}
      className="space-y-4 rounded-3xl border border-border-button-default bg-background-secondary-default p-5"
    >
      <h3 className="text-headline-medium">Finish the pending follow-up</h3>
      <p className="text-body-regular text-text-secondary">
        Requested for {String(pending.payload.due_date)}:{" "}
        {String(pending.payload.note)}
      </p>
      <div
        role="group"
        aria-label="Follow-up outcome"
        className="flex flex-wrap gap-2"
      >
        {(["completed", "cancelled"] as const).map((value) => (
          <Button
            key={value}
            variant="secondary"
            size="small"
            aria-pressed={outcome === value}
            disabled={busy}
            className="aria-pressed:ring-2 aria-pressed:ring-border-focus-ring"
            onClick={() => setOutcome(value)}
          >
            {value === "completed" ? "Completed" : "Cancelled"}
          </Button>
        ))}
      </div>
      <Textarea
        label={
          outcome === "completed" ? "What happened?" : "Why was it cancelled?"
        }
        rows={3}
        value={note}
        onChange={setNote}
        maxLength={1000}
        isRequired
        isDisabled={busy}
      />
      <p className="text-caption-1-regular text-text-secondary">
        Records your team's outcome only. It does not send messages or cancel an
        external calendar booking.
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy}>
        {busy ? "Saving outcome…" : "Confirm outcome"}
      </Button>
    </form>
  );
}
