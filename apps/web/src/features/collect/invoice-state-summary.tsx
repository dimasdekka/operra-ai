import type { Invoice } from "./api";

// These are current recorded states, not proof of payment or resolved disputes.
export function InvoiceStateSummary({ invoice }: { invoice: Invoice }) {
  const facts = [
    ["Balance", invoice.balance_status === "outstanding" ? "Outstanding" : "Needs verification"],
    ["Payment promise", invoice.promise_status === "recorded" ? "Recorded · not a payment" : invoice.promise_status === "none" ? "None active" : "Needs verification"],
    ["Invoice dispute", invoice.dispute_status === "under_review" ? "Under review" : invoice.dispute_status === "none" ? "None active" : "Needs verification"],
  ];
  return <dl aria-label="Current invoice status" className="grid gap-3 border-t border-separator-border pt-4">
    {facts.map(([label, value]) => <div key={label} className="flex flex-wrap justify-between gap-x-4 gap-y-1">
      <dt className="text-caption-1-medium text-text-secondary">{label}</dt>
      <dd className="text-caption-1-semibold text-text-primary">{value}</dd>
    </div>)}
  </dl>;
}
