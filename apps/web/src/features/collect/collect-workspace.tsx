"use client";

import { InvoiceStateSummary } from "./invoice-state-summary";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { featureRequest } from "@/lib/feature-http";
import { CustomerReviews, ReviewOutcome, requestLabels, type CustomerRequest } from "./customer-review";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import {
  getInvoice,
  listInvoices,
  listTasks,
  money,
  type Invoice,
  type InvoiceDetail,
  type CollectionTask,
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
  outcome_review: "Collection reopened",
  customer_review: "Customer response reviewed",
};

export function CollectWorkspace() {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [tasks, setTasks] = useState<CollectionTask[]>([]);
  const [pending, setPending] = useState<CustomerRequest[]>([]);
  const [pendingError, setPendingError] = useState("");
  const [pendingLoading, setPendingLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<InvoiceDetail | null>(null);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [section, setSection] = useState("customer");

  useEffect(() => {
    let active = true;
    setPendingLoading(true);
    const load = () => featureRequest<CustomerRequest[]>("/v1/collect/customer-requests")
      .then(data => { if (active) { setPending(data); setPendingError(""); } })
      .catch(failure => { if (active) setPendingError(failure.message); })
      .finally(() => { if (active) setPendingLoading(false); });
    void load();
    const timer = window.setInterval(() => void load(), 30000);
    return () => { active = false; window.clearInterval(timer); };
  }, [revision]);

  useEffect(() => {
    let active = true;
    setError("");
    setLoading(true);
    Promise.all([listInvoices(), listTasks()])
      .then(([invoiceData, taskData]) => {
        if (!active) return;
        setInvoices(invoiceData);
        setTasks(taskData);
        setSelected((current) => invoiceData.some(item => item.id === current) ? current : invoiceData[0]?.id || "");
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
    if (!selected) { setDetail(null); setDetailError(""); return; }
    let active = true;
    setDetail(null);
    setDetailError("");
    getInvoice(selected)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((failure) => {
        if (active) setDetailError(failure.message);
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
          <h1 className="text-title-1-medium">Every invoice. A clear next step.</h1>
          <p className="text-body-regular text-text-secondary">
            Review customer responses, follow up on commitments, and resolve invoice issues.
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
      <p className="rounded-xl bg-background-secondary-default px-4 py-3 text-caption-1-regular text-text-secondary">
        Demo company · Invoice balances are sample data · Customer portal available · Telephone calling is not connected
      </p>
      <dl className="grid gap-6 border-b border-separator-border pb-6 sm:grid-cols-3">
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Invoices to follow up
          </dt>
          <dd className="text-title-2-medium">
            {loading ? "…" : error ? "Unavailable" : invoices.filter((item) => item.status === "overdue").length}
          </dd>
        </div>
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Customer responses
          </dt>
          <dd className="text-title-2-medium">
            {pendingLoading ? "…" : pendingError ? "Unavailable" : pending.length}
          </dd>
        </div>
        <div>
          <dt className="text-caption-1-regular text-text-secondary">
            Payment blockers
          </dt>
          <dd className="text-title-2-medium">
            {loading ? "…" : error ? "Unavailable" : invoices.filter((item) => item.status === "disputed").length}
          </dd>
        </div>
      </dl>
      <section aria-label="Customer responses awaiting review" className="space-y-4">
        <div><h2 className="text-title-3-semibold">Customers waiting for a reply</h2><p className="text-body-regular text-text-secondary">New responses appear here automatically. Review them from the invoice's Customer tab.</p></div>
        {pendingError ? <p role="alert" className="text-body-regular text-text-error-primary">{pendingError}</p> : pendingLoading ? <p role="status">Loading customer responses…</p> : pending.length ? <div className="operra-panel divide-y divide-separator-border overflow-hidden rounded-3xl border border-border-button-default">{pending.map(item => <article key={item.id} className="flex flex-wrap items-center justify-between gap-4 p-5"><div className="min-w-0 space-y-1"><p className="text-body-medium">{item.customer_name ?? item.invoice_id} · {requestLabels[item.kind]}</p><p className="max-w-2xl break-words text-body-regular text-text-secondary">{item.note}</p><p className="text-caption-1-regular text-text-tertiary">{item.invoice_id} · {new Date(item.created_at).toLocaleString()}</p></div><Button variant="secondary" onClick={() => { setSelected(item.invoice_id); setSection("customer"); document.getElementById("collect-invoice-detail")?.scrollIntoView({ block: "start" }); }}>Review response</Button></article>)}</div> : <p className="operra-panel rounded-3xl border border-border-button-default p-5 text-body-regular text-text-secondary">You're up to date. Share an invoice link from the Customer tab to start a conversation.</p>}
      </section>
      <section aria-label="Open collection task queue" className="operra-panel space-y-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <h2 className="text-headline-medium">Finance work queue</h2>
            <p className="text-body-regular text-text-secondary">Open requests recorded from calls and staff review. Closing a task records handling; it does not change money or invoice values.</p>
          </div>
          {!loading && !error && <span className="text-caption-1-semibold text-text-secondary">{tasks.length} open</span>}
        </div>
        {loading ? <p role="status" className="text-body-regular text-text-secondary">Loading Finance work queue…</p> : error ? <p className="text-body-regular text-text-secondary">Work queue unavailable. Refresh to retry.</p> : tasks.length ? (
          <div className="grid gap-3 lg:grid-cols-3">
            {tasks.map(({ task, invoice }) => (
              <article key={task.id} className="operra-reply-well space-y-3">
                <p className="text-caption-1-semibold text-text-secondary">{activityLabels[task.kind]}</p>
                <p className="mt-2 text-body-medium">{invoice.customer_name}</p>
                <p className="mt-1 line-clamp-2 text-body-regular text-text-secondary">{task.payload.note ?? task.payload.reason ?? "No handling note"}</p>
                <p className="mt-3 text-caption-1-regular text-text-tertiary">{invoice.id} · recorded {new Date(task.created_at).toLocaleDateString()}</p>
                {task.payload.due_date && <p className="text-body-medium">Follow up by {task.payload.due_date}</p>}
                {task.payload.proposed_po && <p className="text-body-regular text-text-secondary">Requested PO: {task.payload.proposed_po}</p>}
                <Button variant="secondary" size="small" aria-label={`Review ${activityLabels[task.kind]} for ${invoice.id}`} onClick={() => { setSelected(invoice.id); setSection("tasks"); }}>Review task</Button>
              </article>
            ))}
          </div>
        ) : <p className="text-body-regular text-text-secondary">No open staff tasks. New follow-ups, PO corrections, and escalations will appear here.</p>}
      </section>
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
        <Input label="Find an invoice" value={search} onChange={setSearch} placeholder="Customer, invoice or PO reference" />
        <section
          aria-label="Invoices"
          className="operra-panel overflow-x-auto rounded-3xl border border-border-button-default bg-background-primary-default"
        >
          <Table
            aria-label="Invoices"
            className="min-w-[36rem]"
            selectionMode="single"
            selectionBehavior="replace"
            disallowEmptySelection
            selectedKeys={selected ? [selected] : []}
            onSelectionChange={(keys) => {
              if (keys === "all") return;
              const key = [...keys][0];
              if (key !== undefined) {
                setSelected(String(key));
              }
            }}
          >
            <TableHeader>
              <TableColumn isRowHeader>Customer / invoice</TableColumn>
              <TableColumn>Outstanding / due</TableColumn>
              <TableColumn>Status</TableColumn>
            </TableHeader>
            <TableBody
              items={invoices.filter(item => `${item.customer_name} ${item.id} ${item.po_number}`.toLowerCase().includes(search.toLowerCase()))}
              renderEmptyState={() =>
                loading ? "Loading invoices…" : error ? "Invoices unavailable. Refresh to retry." : search.trim() ? "No matching invoices. Try another customer, invoice or PO reference." : "No invoices available."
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
          id="collect-invoice-detail"
          aria-label="Invoice details"
          className="operra-panel space-y-6 rounded-3xl border border-border-button-default bg-background-primary-default p-6"
        >
          {detailError ? (
            <div className="space-y-3"><p role="alert" className="text-body-regular text-text-error-primary">{detailError}</p><Button variant="secondary" onClick={() => void refresh()}>Retry invoice details</Button></div>
          ) : !detail ? (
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
                <InvoiceStateSummary invoice={detail.invoice} />
              </header>
              <Tabs selectedKey={section} onSelectionChange={key => setSection(String(key))}>
                <div className="overflow-x-auto">
                  <TabList aria-label="Finance submenu">
                    <Tab id="customer">Customer</Tab>
                    <Tab id="outcome">Payment outcome</Tab>
                    <Tab id="voice">Voice sandbox</Tab>
                    <Tab id="tasks">Tasks</Tab>
                    <Tab id="activity">Activity</Tab>
                  </TabList>
                </div>
                <TabPanel id="customer" shouldForceMount className={section === "customer" ? "space-y-6" : "hidden"}>
                  <CustomerReviews key={`customer:${detail.invoice.id}`} invoice={detail.invoice} onSaved={refresh} />
                  <ReviewOutcome key={`customer-outcome:${detail.invoice.id}`} invoice={detail.invoice} expectedOutcomeId={[...detail.actions].reverse().find(item => ["promise", "dispute", "outcome_review"].includes(item.kind))?.id} onSaved={refresh} />
                </TabPanel>
                <TabPanel id="voice" shouldForceMount className={section === "voice" ? "space-y-6" : "hidden"}>
                  <CollectVoicePanel key={`voice:${detail.invoice.id}`} invoice={detail.invoice} onSaved={refresh} />
                </TabPanel>
                <TabPanel id="outcome" shouldForceMount className={section === "outcome" ? "space-y-6" : "hidden"}>
              <OutcomeForm
                key={detail.invoice.id}
                invoice={detail.invoice}
                onSaved={refresh}
              />
              <ReviewOutcome key={`review:${detail.invoice.id}`} invoice={detail.invoice} expectedOutcomeId={[...detail.actions].reverse().find(item => ["promise", "dispute", "outcome_review"].includes(item.kind))?.id} onSaved={refresh} />
                </TabPanel>
                <TabPanel id="tasks" shouldForceMount className={section === "tasks" ? "space-y-6" : "hidden"}>
              <CollectionTaskForm
                key={`task:${detail.invoice.id}`}
                invoiceId={detail.invoice.id}
                onSaved={refresh}
              />
                  <section className="space-y-4">
                    <h3 className="text-headline-medium">Open tasks</h3>
                    {!detail.actions.some(action => ["followup", "correction", "escalation"].includes(action.kind) && !detail.actions.some(item => item.kind === "task_resolution" && item.payload.task_id === action.id)) && <p className="text-body-regular text-text-secondary">No open tasks for this invoice.</p>}
                    {detail.actions.filter(action => ["followup", "correction", "escalation"].includes(action.kind) && !detail.actions.some(item => item.kind === "task_resolution" && item.payload.task_id === action.id)).map(action => (
                      <article key={action.id} className="space-y-3 rounded-xl border border-separator-border p-4">
                        <h4 className="text-body-medium">{activityLabels[action.kind]}</h4>
                        <p className="text-body-regular text-text-secondary">{action.payload.note ?? action.payload.reason}</p>
                        <TaskResolution invoiceId={detail.invoice.id} taskId={action.id} onSaved={refresh} />
                      </article>
                    ))}
                  </section>
                </TabPanel>
                <TabPanel id="activity" shouldForceMount className={section === "activity" ? "space-y-6" : "hidden"}>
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
                        : <Button variant="secondary" size="small" onClick={() => setSection("tasks")}>Manage in Tasks</Button>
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
                </TabPanel>
              </Tabs>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
