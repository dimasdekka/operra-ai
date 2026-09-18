"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { money, parseCents, saveOutcome, type Invoice } from "./api";

export function OutcomeForm({
  invoice,
  onSaved,
}: {
  invoice: Invoice;
  onSaved: () => Promise<void>;
}) {
  const [kind, setKind] = useState<"promises" | "disputes">("promises");
  const [amount, setAmount] = useState((invoice.amount_cents / 100).toFixed(2));
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);
  const retry = useRef<{ signature: string; id: string } | null>(null);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    setError("");
    const cents = parseCents(amount);
    if (note.trim().length < 5)
      return setError("Add a short note explaining what the customer said.");
    if (
      kind === "promises" &&
      (!cents ||
        cents > invoice.amount_cents ||
        !/^\d{4}-\d{2}-\d{2}$/.test(date))
    ) {
      return setError(
        "Enter a valid amount within the invoice balance and a date in YYYY-MM-DD format.",
      );
    }
    const payload =
      kind === "promises"
        ? {
            amount_cents: cents,
            promised_date: date,
            confirmation: true,
            note: note.trim(),
          }
        : { reason: note.trim() };
    const signature = JSON.stringify({ kind, payload });
    if (retry.current?.signature !== signature)
      retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    try {
      await saveOutcome(invoice.id, kind, {
        ...payload,
        request_id: retry.current.id,
      });
      await onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn't save. Retry with the same details.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  if (invoice.status !== "overdue")
    return (
      <p className="text-body-regular text-text-secondary">
        Outcome recorded. This does not mark the invoice paid or change its
        amount. Any further changes need Finance review.
      </p>
    );

  return (
    <form onSubmit={submit} className="space-y-5">
      <div className="flex flex-wrap gap-2" aria-label="Collection outcome">
        <Button
          variant="secondary"
          aria-pressed={kind === "promises"}
          disabled={busy}
          onClick={() => {
            setKind("promises");
            setError("");
          }}
        >
          Payment promise
        </Button>
        <Button
          variant="secondary"
          aria-pressed={kind === "disputes"}
          disabled={busy}
          onClick={() => {
            setKind("disputes");
            setError("");
          }}
        >
          Payment blocker
        </Button>
      </div>
      {kind === "promises" && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label={`Amount (${invoice.currency})`}
            value={amount}
            onChange={setAmount}
            isDisabled={busy}
            isRequired
            hint={`Outstanding: ${money(invoice.amount_cents, invoice.currency)}`}
          />
          <Input
            label="Promised payment date"
            value={date}
            onChange={setDate}
            placeholder="YYYY-MM-DD"
            isDisabled={busy}
            isRequired
          />
        </div>
      )}
      <Input
        label={
          kind === "promises"
            ? "Customer's commitment"
            : "What's blocking payment?"
        }
        value={note}
        onChange={setNote}
        maxLength={1000}
        isDisabled={busy}
        isRequired
        placeholder={
          kind === "promises"
            ? "Customer confirmed the amount and payment date…"
            : "Example: the PO number on the invoice is incorrect"
        }
      />
      <p className="text-caption-1-regular text-text-secondary">
        {kind === "promises"
          ? "Only confirm a promise the customer explicitly agreed to. No payment is collected."
          : "The blocker is recorded for review. The original invoice and PO number remain unchanged."}
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={busy}>
        {busy
          ? "Saving…"
          : kind === "promises"
            ? "Confirm customer's promise"
            : "Record blocker for Finance"}
      </Button>
    </form>
  );
}
