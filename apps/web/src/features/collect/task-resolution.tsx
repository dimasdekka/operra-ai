"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { resolveTask } from "./api";

export function TaskResolution({ invoiceId, taskId, onSaved }: {
  invoiceId: string; taskId: string; onSaved(): Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const retry = useRef({ signature: "", id: "" });

  async function save(status: "completed" | "cancelled") {
    if (lock.current) return;
    if (note.trim().length < 5) {
      setError("Add a handling note of at least five characters.");
      return;
    }
    const signature = JSON.stringify({ status, note: note.trim() });
    if (signature !== retry.current.signature) retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await resolveTask(invoiceId, { task_id: taskId, status, note: note.trim(), confirmation: true, request_id: retry.current.id });
      await onSaved();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not close the task.");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}>Review / close task</Button>;
  return <section aria-label="Close internal task" className="flex flex-col gap-3 rounded-xl border border-border-button-default p-4">
    <Input label="What was done, or why is this cancelled?" value={note} onChange={setNote} isRequired isDisabled={busy} maxLength={1000} />
    <p className="text-caption-1-regular text-text-secondary">Confirm the work your team handled. Closing this task does not change the invoice, collect payment, or contact the customer.</p>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy} onClick={() => void save("completed")}>{busy ? "Saving…" : "Confirm completed"}</Button>
      <Button variant="secondary" disabled={busy} onClick={() => void save("cancelled")}>Confirm cancelled</Button>
      <Button variant="ghost" disabled={busy} onClick={() => setOpen(false)}>Keep open</Button>
    </div>
    {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
  </section>;
}
