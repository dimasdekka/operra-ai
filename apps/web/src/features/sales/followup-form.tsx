"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { requestFollowup } from "./api";
import type { SalesLead } from "./types";

export function SalesFollowupForm({
  lead,
  onSaved,
}: {
  lead: SalesLead;
  onSaved: () => void;
}) {
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const retry = useRef({ signature: "", id: "" });
  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    if (!date || note.trim().length < 5)
      return setError("Enter a date and a brief next step.");
    const signature = JSON.stringify({ date, note });
    if (retry.current.signature !== signature)
      retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await requestFollowup(lead, date, note, retry.current.id);
      onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not request follow-up.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (
    !lead.discovery ||
    lead.status === "followup_requested" ||
    lead.discovery.buying_intent === "not_interested"
  )
    return null;
  return (
    <form
      onSubmit={save}
      className="space-y-4 border-t border-separator-border pt-6"
    >
      <h3 className="text-headline-medium">Request a Sales follow-up</h3>
      <Input
        label="Requested date (YYYY-MM-DD)"
        value={date}
        onChange={setDate}
        isRequired
        isDisabled={busy}
      />
      <Input
        label="Next step for the Sales team"
        value={note}
        onChange={setNote}
        maxLength={1000}
        isRequired
        isDisabled={busy}
      />
      <p className="text-caption-1-regular text-text-secondary">
        Creates an internal request. No calendar booking, email, or phone call
        is sent.
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={busy}>
        Confirm follow-up request
      </Button>
    </form>
  );
}
