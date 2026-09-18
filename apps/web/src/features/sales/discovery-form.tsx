"use client";

import { useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Textarea } from "@/components/base/textarea/textarea";
import { analyzeNotes, saveDiscovery } from "./api";
import { emptyDiscovery, type Discovery, type SalesLead } from "./types";

function Choice<T extends string>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  disabled: boolean;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="space-y-2" disabled={disabled}>
      <legend className="text-body-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <Button
            key={option}
            variant="secondary"
            size="small"
            aria-pressed={option === value}
            className="aria-pressed:border-border-focus-ring aria-pressed:bg-background-tertiary-default"
            disabled={disabled}
            onClick={() => onChange(option)}
          >
            {option.replaceAll("_", " ")}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}

export function DiscoveryForm({
  lead,
  onSaved,
  initialDraft,
}: {
  lead: SalesLead;
  onSaved: () => void;
  initialDraft?: Discovery;
}) {
  const [draft, setDraft] = useState<Discovery>(
    initialDraft ?? lead.discovery ?? emptyDiscovery,
  );
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const lock = useRef(false);
  const retry = useRef({ signature: "", id: "" });
  const update = <K extends keyof Discovery>(key: K, value: Discovery[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function analyze() {
    if (lock.current) return;
    if (notes.trim().length < 20)
      return setError("Add at least 20 characters of discovery notes.");
    lock.current = true;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await analyzeNotes(lead.id, notes);
      setDraft(result.discovery);
      setMessage(
        "AI draft ready. Check every field against the conversation before saving.",
      );
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "AI analysis failed. You can still fill in the details below.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (lock.current) return;
    const signature = JSON.stringify(draft);
    if (retry.current.signature !== signature)
      retry.current = { signature, id: crypto.randomUUID() };
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await saveDiscovery(lead, draft, retry.current.id);
      onSaved();
    } catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save discovery.",
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-6">
      {initialDraft && <p role="status" className="text-body-medium">Voice draft loaded. Correct any field before confirming. Nothing has been saved yet.</p>}
      {!initialDraft && <section className="space-y-3 rounded-xl border border-border-button-default p-4">
        <h3 className="text-headline-medium">From conversation to discovery</h3>
        <Textarea
          label="Discovery notes"
          rows={4}
          showCount
          value={notes}
          onChange={setNotes}
          maxLength={5000}
          isDisabled={busy}
          placeholder="Paste what the lead said about their needs, budget and timeline…"
        />
        <p className="text-caption-1-regular text-text-secondary">
          Analyze sends these notes to AssemblyAI. Use synthetic demo data; omit
          secrets and sensitive personal information. Nothing is saved
          automatically.
        </p>
        <Button
          variant="secondary"
          disabled={busy || notes.trim().length < 20}
          onClick={() => void analyze()}
        >
          {busy ? "Working…" : "Analyze notes with AI"}
        </Button>
      </section>}
      {message && (
        <p role="status" className="text-body-medium">
          {message}
        </p>
      )}
      <Input
        label="Pain point"
        value={draft.pain_point}
        onChange={(value) => update("pain_point", value)}
        maxLength={1000}
        isDisabled={busy}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Company size (people)"
          value={draft.company_size?.toString() ?? ""}
          onChange={(value) => {
            if (/^\d*$/.test(value))
              update("company_size", value ? Number(value) : null);
          }}
          isDisabled={busy}
          placeholder="Unknown"
        />
        <Input
          label="Monthly volume (units discussed)"
          value={draft.monthly_volume?.toString() ?? ""}
          onChange={(value) => {
            if (/^\d*$/.test(value))
              update("monthly_volume", value ? Number(value) : null);
          }}
          isDisabled={busy}
          placeholder="Unknown"
        />
      </div>
      <Choice
        label="Budget"
        value={draft.budget_signal}
        options={["unknown", "not_set", "allocated"] as const}
        disabled={busy}
        onChange={(value) => update("budget_signal", value)}
      />
      <Choice
        label="Contact's buying role"
        value={draft.decision_role}
        options={["unknown", "recommender", "decision_maker"] as const}
        disabled={busy}
        onChange={(value) => update("decision_role", value)}
      />
      <Choice
        label="Timeline"
        value={draft.timeline}
        options={["unknown", "later", "this_quarter", "this_month"] as const}
        disabled={busy}
        onChange={(value) => update("timeline", value)}
      />
      <Choice
        label="Buying intent"
        value={draft.buying_intent}
        options={
          [
            "unknown",
            "exploring",
            "evaluating",
            "ready",
            "not_interested",
          ] as const
        }
        disabled={busy}
        onChange={(value) => update("buying_intent", value)}
      />
      <Input
        label="Supporting evidence / quote"
        value={draft.evidence_note}
        onChange={(value) => update("evidence_note", value)}
        maxLength={1200}
        isDisabled={busy}
      />
      <p className="text-caption-1-regular text-text-secondary">
        By confirming, you verify these details against the conversation.
        Unknown information should remain unknown. This does not qualify or
        contact a lead automatically.
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error}
        </p>
      )}
      <Button type="submit" variant="secondary" disabled={busy}>
        Confirm reviewed discovery
      </Button>
    </form>
  );
}
