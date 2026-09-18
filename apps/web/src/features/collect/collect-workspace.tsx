"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import {
  getInvoice,
  listInvoices,
  money,
  type Invoice,
  type InvoiceDetail,
} from "./api";
import { OutcomeForm } from "./outcome-form";
import { CollectionTaskForm } from "./task-form";
import { CollectVoicePanel } from "./voice-panel";
import { TaskResolution } from "./task-resolution";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/base/table/table";

const labels = {
  overdue: "Needs follow-up",
  promised: "Payment promised",
  disputed: "Needs Finance review",
};
const activityLabels = {
  promise: "Customer payment promise",
  dispute: "Payment blocker recorded",
  followup: "Follow-up task",
  correction: "PO correction requested",
  escalation: "Finance review requested",
  task_resolution: "Internal task closed",
};

export function CollectWorkspace() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    setError("");
    setLoading(true);
    listInvoices()
      .then((data) => {
        if (!active) return;
        setInvoices(data);
        setSelected((current) => current || data[0]?.id || "");
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  useEffect(() => {
    if (!selected) return;
    let active = true;
    setDetail(null);
    getInvoice(selected)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((failure) => {
        if (active) setError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [selected, revision]);

  const refresh = useCallback(async () => {
    setRevision((value) => value + 1);
  }, []);
  return (
    <main className="mx-auto max-w-7xl space-y-8 text-text-primary">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-separator-border pb-6">
        <div className="space-y-2">
          <p className="text-caption-1-semibold text-text-secondary">
            FINANCE / ACCOUNTS RECEIVABLE
          </p>
          <h1 className="text-title-1-medium">Operra Collect</h1>
          <p className="text-body-regular text-text-secondary">
            Understand the blocker. Record the next commitment.
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={() => void refresh()}
          disabled={loading}
        >
          Refresh invoices
        </Button>
      </header>
      <p className="text-body-regular text-text-secondary">
        Seeded company data · Staff-assisted workspace with browser voice sandbox.
        Outgoing telephone calls are not connected.
      </p>
      <dl className="grid gap-6 border-b border-separator-border pb-6 sm:grid-cols-3">
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Invoices to follow up
          </dt>
          <dd className="text-title-2-medium">
            {invoices.filter((item) => item.status === "overdue").length}
          </dd>
        </div>
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Promises recorded
          </dt>
          <dd className="text-title-2-medium">
            {invoices.filter((item) => item.status === "promised").length}
          </dd>
        </div>
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Payment blockers
          </dt>
          <dd className="text-title-2-medium">
            {invoices.filter((item) => item.status === "disputed").length}
          </dd>
        </div>
      </dl>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error} Use Refresh invoices to retry.
        </p>
      )}
      {loading && (
        <p role="status" className="text-body-regular text-text-secondary">
          Loading invoices…
        </p>
      )}
      {!loading && !error && !invoices.length && (
        <p className="text-body-regular">No invoices for your company yet.</p>
      )}
      <div className="grid items-start gap-6">
        <section
          aria-label="Invoices"
          className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
        >
          <Table
            aria-label="Invoices"
            selectionMode="single"
            selectionBehavior="replace"
            disallowEmptySelection
            selectedKeys={selected ? [selected] : []}
            onSelectionChange={(keys) => {
              if (keys === "all") return;
              const key = [...keys][0];
              if (key !== undefined) {
                setSelected(String(key));
                setError("");
              }
            }}
          >
            <TableHeader>
              <TableColumn isRowHeader>Customer / invoice</TableColumn>
              <TableColumn>Outstanding / due</TableColumn>
              <TableColumn>Status</TableColumn>
            </TableHeader>
            <TableBody
              items={invoices}
              renderEmptyState={() =>
                loading ? "Loading invoices…" : "No invoices available."
              }
            >
              {(invoice) => (
                <TableRow id={invoice.id} textValue={invoice.customer_name}>
                  <TableCell>
                    {invoice.customer_name}
                    <p className="text-caption-1-regular text-text-secondary">
                      {invoice.id}
                    </p>
                  </TableCell>
                  <TableCell>
                    {money(invoice.amount_cents, invoice.currency)}
                    <p className="text-caption-1-regular text-text-secondary">
                      Due {invoice.due_date}
                    </p>
                  </TableCell>
                  <TableCell>{labels[invoice.status]}</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </section>
        <section
          aria-label="Invoice details"
          className="space-y-6 rounded-3xl border border-border-button-default bg-background-primary-default p-6"
        >
          {!detail ? (
            <p role="status" className="text-body-regular text-text-secondary">
              {selected
                ? "Loading invoice details…"
                : "Choose an invoice to get started."}
            </p>
          ) : (
            <>
              <header className="space-y-2 border-b border-separator-border pb-5">
                <p className="text-caption-1-semibold text-text-secondary">
                  {detail.invoice.id} · {labels[detail.invoice.status]}
                </p>
                <h2 className="text-title-2-medium">
                  {detail.invoice.customer_name}
                </h2>
                <p className="text-body-regular text-text-secondary">
                  {detail.invoice.description}
                </p>
                <p className="text-body-medium">
                  {money(detail.invoice.amount_cents, detail.invoice.currency)}{" "}
                  outstanding · {detail.invoice.po_number}
                </p>
              </header>
              <CollectVoicePanel key={`voice:${detail.invoice.id}`} invoice={detail.invoice} onSaved={refresh} />
              <OutcomeForm
                key={detail.invoice.id}
                invoice={detail.invoice}
                onSaved={refresh}
              />
              <CollectionTaskForm
                key={`task:${detail.invoice.id}`}
                invoiceId={detail.invoice.id}
                onSaved={refresh}
              />
              <section className="space-y-4 border-t border-separator-border pt-5">
                <h3 className="text-headline-medium">Recorded activity</h3>
                {!detail.actions.length && (
                  <p className="text-body-regular text-text-secondary">
                    No outcome recorded yet. Invoice lookups and all action
                    attempts are audited on the server.
                  </p>
                )}
                {detail.actions.map((action) => (
                  <article
                    key={action.id}
                    className="space-y-2 border-l-2 border-border-button-active pl-4"
                  >
                    <h4 className="text-body-medium">
                      {activityLabels[action.kind]}
                    </h4>
                    {action.kind === "task_resolution" && <p className="text-body-medium">{action.payload.status === "completed" ? "Completed" : "Cancelled"} · {activityLabels[detail.actions.find(item => item.id === action.payload.task_id)?.kind ?? "followup"]}</p>}
                    {["followup", "correction", "escalation"].includes(action.kind) && (
                      detail.actions.some(item => item.kind === "task_resolution" && item.payload.task_id === action.id)
                        ? <p className="text-caption-1-semibold text-text-secondary">Closed · see handling note in activity</p>
                        : <TaskResolution invoiceId={detail.invoice.id} taskId={action.id} onSaved={refresh} />
                    )}
                    <p className="text-body-regular text-text-secondary">
                      {action.payload.note ?? action.payload.reason}
                      {action.payload.due_date &&
                        ` · Due ${action.payload.due_date}`}
                      {action.payload.proposed_po &&
                        ` · Requested PO: ${action.payload.proposed_po}`}
                    </p>
                    {action.kind === "promise" && (
                      <p className="text-body-medium">
                        {money(
                          action.payload.amount_cents!,
                          detail.invoice.currency,
                        )}{" "}
                        · promised by {action.payload.promised_date}
                      </p>
                    )}
                    <p className="text-caption-1-regular text-text-tertiary">
                      {new Date(action.created_at).toLocaleString()} · recorded
                      by {action.actor_id}
                    </p>
                  </article>
                ))}
              </section>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
