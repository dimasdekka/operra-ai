"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { saveOutcome } from "./api";

export function CollectionTaskForm({
  invoiceId,
  onSaved,
}: {
  invoiceId: string;
  onSaved: () => Promise<void>;
}) {
  const [kind, setKind] = useState<"followups" | "corrections" | "escalations">(
    "followups",
  );
  const [reason, setReason] = useState("");
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const retry = useRef({ signature: "", id: "" });
  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    if (reason.trim().length < 5)
      return setError("Describe the next step in at least five characters.");
    const payload = {
      reason,
      ...(kind === "followups"
        ? { due_date: value }
        : kind === "corrections"
          ? { proposed_po: value }
          : {}),
    };
    const signature = JSON.stringify({ kind, payload });
    if (signature !== retry.current.signature)
      retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    try {
      await saveOutcome(invoiceId, kind, {
        ...payload,
        request_id: retry.current.id,
      });
      await onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Could not save the task.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={save}
      className="space-y-4 border-t border-separator-border pt-5"
    >
      <h3 className="text-headline-medium">Next action</h3>
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["followups", "Follow-up"],
            ["corrections", "PO correction"],
            ["escalations", "Finance escalation"],
          ] as const
        ).map(([id, label]) => (
          <Button
            key={id}
            variant="secondary"
            aria-pressed={kind === id}
            disabled={busy}
            onClick={() => {
              setKind(id);
              setValue("");
            }}
          >
            {label}
          </Button>
        ))}
      </div>
      {kind !== "escalations" && (
        <Input
          label={
            kind === "followups"
              ? "Follow-up date (YYYY-MM-DD)"
              : "Proposed PO number"
          }
          value={value}
          onChange={setValue}
          isRequired
          isDisabled={busy}
        />
      )}
      <Input
        label="Reason / next step"
        value={reason}
        onChange={setReason}
        maxLength={1000}
        isRequired
        isDisabled={busy}
      />
      <p className="text-caption-1-regular text-text-secondary">
        Internal task only. No reminder is sent, no invoice is changed, and no
        money is collected.
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button variant="secondary" type="submit" disabled={busy}>
        {busy ? "Saving…" : "Save internal task"}
      </Button>
    </form>
  );
}
