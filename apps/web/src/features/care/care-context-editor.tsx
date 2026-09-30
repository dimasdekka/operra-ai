"use client";

import { useEffect, useState } from "react";
import { SupportSchedule } from "./support-schedule";
import { useAuth } from "@/features/auth/auth-provider";
import { getCareContext, saveCareContext, saveCareSection, type CareContextDraft } from "@/lib/api-client";

const empty: CareContextDraft = {
  company_description: "",
  tone: "Friendly, concise, and professional.",
  support_hours: "",
  knowledge: "",
};
const allFields = [
  ["company_description", "About your company", 2000],
  ["tone", "Voice and tone", 300],
  ["support_hours", "Support hours and timezone", 300],
  ["knowledge", "Support knowledge and policies", 12000],
] as const;

export function CareContextEditor({ section, preview = false }: { section: "settings" | "knowledge"; preview?: boolean }) {
  const { user } = useAuth();
  const fields = allFields.filter(([key]) => section === "knowledge" ? key === "knowledge" : key !== "knowledge" && key !== "support_hours");
  const [draft, setDraft] = useState(empty);
  const [ready, setReady] = useState(preview);
  const [busy, setBusy] = useState(false);
  const [published, setPublished] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    if (preview) return;
    setError("");
    try {
      const data = await getCareContext();
      setDraft({ ...empty, ...data.draft?.payload });
      setPublished(data.published?.id ?? null);
      setReady(true);
    } catch (error) { setError(error instanceof Error ? error.message : "Could not load settings."); }
  }
  useEffect(() => { void load(); }, []);

  async function save(publish: boolean) {
    if (preview || busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      let result;
      if (publish) {
        const latest = await getCareContext();
        const saved = { ...empty, ...latest.draft?.payload };
        if (!window.confirm("Publish all saved Agent Settings and Knowledge drafts to new voice calls? Unsaved edits on this page are not included.")) return;
        result = await saveCareContext(saved, true);
      } else {
        result = await saveCareSection(draft, section);
      }
      if (publish) setPublished(result.revision);
      setMessage(publish ? "Published. New voice calls will use this version." : "Draft saved. Live voice is unchanged.");
    } catch (error) { setError(error instanceof Error ? error.message : "Could not save."); }
    finally { setBusy(false); }
  }

  return <main className="mx-auto max-w-3xl space-y-6">
    <p className="text-sm text-[var(--muted)]">{preview ? "Read-only product preview. No company knowledge loaded." : `Company: ${user?.company_name ?? "Loading…"}. Changes apply only to this company.`}</p>
    <header className="space-y-3"><h1 className="text-3xl tracking-tight">{section === "knowledge" ? "Knowledge Base" : "Agent Settings"}</h1><p className="text-sm text-[var(--muted)]">{section === "knowledge" ? "Add approved FAQ, refund policies, delivery information, and support procedures for your company." : "Configure your company profile, voice tone, and support hours."} Never paste passwords, API keys, or customer records.</p></header>
    <p className="text-xs text-[var(--muted)]">{published ? `Live version: ${published}` : "No published company context yet."} · Applies to AI chat and new voice sessions.</p>
    {error && <div role="alert" className="rounded-xl border border-[var(--line)] p-4">{error}{!ready && <button onClick={()=>void load()} className="ml-3 underline">Retry</button>}</div>}
    {!ready && !error && <p role="status">Loading settings…</p>}
    {ready && <form onSubmit={event=>{event.preventDefault();void save(false);}} className="operra-panel space-y-5 p-5 sm:p-6"><fieldset disabled={preview} className="space-y-5">
      {section === "settings" && <SupportSchedule value={draft.support_hours} onChange={support_hours => setDraft(current => ({ ...current, support_hours }))} disabled={busy || preview} />}
      {fields.map(([key,label,max])=><div key={key} className="space-y-2"><label htmlFor={key} className="block text-sm">{label}</label><textarea id={key} disabled={busy} maxLength={max} rows={key==="knowledge"?10:3} value={draft[key]} onChange={event=>setDraft({...draft,[key]:event.target.value})} className="w-full rounded-xl border border-[var(--line)] bg-[var(--surface)] p-4 text-sm outline-offset-4"/><p className="text-xs text-[var(--muted)]">{draft[key].length} / {max}</p></div>)}
      <div className="flex gap-3"><button disabled={busy} className="rounded-xl border border-[var(--line)] px-4 py-3 disabled:opacity-50">Save draft</button><button type="button" disabled={busy} onClick={()=>void save(true)} className="rounded-xl bg-[var(--text)] px-4 py-3 text-[var(--canvas)] disabled:opacity-50">{busy?"Saving…":"Publish saved context"}</button></div>
    </fieldset></form>}
    {message && <p role="status" className="text-sm">{message}</p>}
  </main>;
}
