"use client";

import { Select, SelectItem } from "@/components/base/select/select";

const DAYS = ["Mon–Fri", "Mon–Sat", "Every day", "24/7"];
const ZONES = ["Asia/Jakarta", "Asia/Makassar", "Asia/Jayapura", "Asia/Singapore", "Asia/Tokyo", "Europe/London", "America/New_York", "America/Los_Angeles", "UTC"];
const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, "0")}:${i % 2 ? "30" : "00"}`);

export function SupportSchedule({ value, onChange, disabled }: { value: string; onChange(value: string): void; disabled: boolean }) {
  const match = /^(Mon–Fri|Mon–Sat|Every day|24\/7), (\d{2}:\d{2})–(\d{2}:\d{2}) \(([^)]+)\)$/.exec(value);
  const days = match?.[1] ?? "Mon–Fri";
  const start = match?.[2] ?? "09:00";
  const end = match?.[3] ?? "17:00";
  const zone = match?.[4] ?? "Asia/Jakarta";
  function update(key: string, next: string) {
    const state = { days, start, end, zone, [key]: next };
    onChange(`${state.days}, ${state.start}–${state.end} (${state.zone})`);
  }
  return <section className="space-y-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
    <h2 className="text-title-3-semibold">Support schedule</h2>
    <p className="text-body-regular text-text-secondary">Human support availability, used as context for Care. This does not disable the AI outside office hours.</p>
    {value && !match && <p className="text-body-regular text-text-secondary">Existing schedule: {value}. It is preserved until you choose a new schedule.</p>}
    {!value && <p className="text-caption-1-regular text-text-tertiary">No schedule saved. Choose an option to apply the suggested schedule.</p>}
    <div className="grid gap-4 sm:grid-cols-2">
      {([{ key: "days", label: "Support days", value: days, options: DAYS }, { key: "zone", label: "Timezone", value: zone, options: Array.from(new Set([...ZONES, zone])) }, { key: "start", label: "Opens at", value: start, options: TIMES }, { key: "end", label: "Closes at", value: end, options: TIMES }]).map(field => <div key={field.key} className="space-y-2">
        <p id={`schedule-${field.key}`} className="text-body-medium">{field.label}</p>
        <Select aria-labelledby={`schedule-${field.key}`} selectedKey={field.value} onSelectionChange={key => key && update(field.key, String(key))} isDisabled={disabled || (days === "24/7" && ["start", "end"].includes(field.key))}>
          {field.options.map(option => <SelectItem key={option} id={option} textValue={option}>{option}</SelectItem>)}
        </Select>
      </div>)}
    </div>
    {match && <p className="text-caption-1-regular text-text-secondary">{days === "24/7" ? `Available around the clock (${zone}).` : `${days}, ${start}–${end} (${zone})${end <= start ? " · closes the following day" : ""}`}</p>}
  </section>;
}
