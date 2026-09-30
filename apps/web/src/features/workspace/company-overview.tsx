"use client";

import type { CareDashboard } from "@operra/contracts";
import {
  RiArrowRightLine,
  RiCustomerService2Line,
  RiErrorWarningLine,
  RiFileList3Line,
  RiLineChartLine,
  RiRefreshLine,
  RiShieldCheckLine,
} from "@remixicon/react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button, ButtonLink } from "@/components/base/buttons/button";
import {
  Table,
  TableBody,
  TableCell,
  TableColumn,
  TableHeader,
  TableRow,
} from "@/components/base/table/table";
import { DepartmentIcon } from "@/components/department-icon";
import { useAuth } from "@/features/auth/auth-provider";
import {
  getInvoice,
  listInvoices,
  money,
  type CollectionAction,
  type Invoice,
} from "@/features/collect/api";
import { getLead, listLeads } from "@/features/sales/api";
import type { SalesDetail, SalesLead } from "@/features/sales/types";
import { getCareDashboard } from "@/lib/api-client";

type FeatureState = "ready" | "loading" | "unavailable" | "restricted";

interface AttentionItem {
  id: string;
  department: "Care" | "Collect" | "Sales";
  title: string;
  detail: string;
  urgency: "Now" | "Review" | "Next step";
  href: string;
}

interface ActivityItem {
  id: string;
  department: "Care" | "Collect" | "Sales";
  label: string;
  detail: string;
  timestamp: string;
}

interface OverviewData {
  care: CareDashboard | null;
  invoices: Invoice[];
  collectionActions: Array<CollectionAction & { invoice: Invoice }>;
  leads: SalesLead[];
  salesDetails: SalesDetail[];
}

const EMPTY_DATA: OverviewData = {
  care: null,
  invoices: [],
  collectionActions: [],
  leads: [],
  salesDetails: [],
};

const departmentHref = {
  Care: "/workspace/departments/customer-service",
  Collect: "/workspace/departments/finance",
  Sales: "/workspace/departments/sales",
} as const;

function isOpenCollectionTask(action: CollectionAction, actions: CollectionAction[]) {
  if (!["followup", "correction", "escalation"].includes(action.kind)) return false;
  return !actions.some(
    (candidate) =>
      candidate.kind === "task_resolution" && candidate.payload.task_id === action.id,
  );
}

function collectionTaskLabel(action: CollectionAction) {
  if (action.kind === "correction") return "Invoice correction";
  if (action.kind === "escalation") return "Finance review";
  if (action.kind === "task_resolution") return "Internal task closed";
  if (action.kind === "promise") return "Payment promise recorded";
  if (action.kind === "dispute") return "Payment blocker recorded";
  return "Customer follow-up";
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function CompanyOverview() {
  const { user } = useAuth();
  const [data, setData] = useState<OverviewData>(EMPTY_DATA);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [featureState, setFeatureState] = useState<Record<string, FeatureState>>({});

  const canCare = Boolean(user?.departments.includes("customer_service"));
  const canCollect = Boolean(user?.departments.includes("finance"));
  const canSales = Boolean(user?.departments.includes("sales"));

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError("");
    setFeatureState({
      Care: canCare ? "loading" : "restricted",
      Collect: canCollect ? "loading" : "restricted",
      Sales: canSales ? "loading" : "restricted",
    });

    const [careResult, collectResult, salesResult] = await Promise.allSettled([
      canCare ? getCareDashboard() : Promise.resolve(null),
      canCollect
        ? listInvoices().then(async (invoices) => {
            const details = await Promise.all(invoices.map((invoice) => getInvoice(invoice.id)));
            return {
              invoices,
              actions: details.flatMap((detail) =>
                detail.actions.map((action) => ({ ...action, invoice: detail.invoice })),
              ),
            };
          })
        : Promise.resolve(null),
      canSales
        ? listLeads().then(async (leads) => ({
            leads,
            details: await Promise.all(leads.map((lead) => getLead(lead.id))),
          }))
        : Promise.resolve(null),
    ]);

    const failed: string[] = [];
    setData({
      care: careResult.status === "fulfilled" ? careResult.value : null,
      invoices:
        collectResult.status === "fulfilled" && collectResult.value
          ? collectResult.value.invoices
          : [],
      collectionActions:
        collectResult.status === "fulfilled" && collectResult.value
          ? collectResult.value.actions
          : [],
      leads:
        salesResult.status === "fulfilled" && salesResult.value
          ? salesResult.value.leads
          : [],
      salesDetails:
        salesResult.status === "fulfilled" && salesResult.value
          ? salesResult.value.details
          : [],
    });

    if (canCare && careResult.status === "rejected") failed.push("Care");
    if (canCollect && collectResult.status === "rejected") failed.push("Collect");
    if (canSales && salesResult.status === "rejected") failed.push("Sales");
    setFeatureState({
      Care: !canCare ? "restricted" : careResult.status === "fulfilled" ? "ready" : "unavailable",
      Collect: !canCollect ? "restricted" : collectResult.status === "fulfilled" ? "ready" : "unavailable",
      Sales: !canSales ? "restricted" : salesResult.status === "fulfilled" ? "ready" : "unavailable",
    });
    if (failed.length) {
      setError(`${failed.join(", ")} data could not be refreshed. The other workspaces are still available.`);
    }
    setLoading(false);
  }, [canCare, canCollect, canSales, user]);

  useEffect(() => {
    void load();
  }, [load]);

  const collectionActionsByInvoice = useMemo(() => {
    const grouped = new Map<string, CollectionAction[]>();
    for (const action of data.collectionActions) {
      const current = grouped.get(action.invoice.id) ?? [];
      current.push(action);
      grouped.set(action.invoice.id, current);
    }
    return grouped;
  }, [data.collectionActions]);

  const attention = useMemo<AttentionItem[]>(() => {
    const items: AttentionItem[] = [];
    for (const handoff of data.care?.handoffs ?? []) {
      if (handoff.status === "resolved") continue;
      items.push({
        id: `care:${handoff.id}`,
        department: "Care",
        title: handoff.customer_name,
        detail: handoff.reason,
        urgency: handoff.status === "waiting" ? "Now" : "Review",
        href: departmentHref.Care,
      });
    }
    for (const action of data.collectionActions) {
      const siblings = collectionActionsByInvoice.get(action.invoice.id) ?? [];
      if (!isOpenCollectionTask(action, siblings)) continue;
      items.push({
        id: `collect:${action.id}`,
        department: "Collect",
        title: `${collectionTaskLabel(action)} for ${action.invoice.customer_name}`,
        detail: `${action.invoice.id} • ${money(action.invoice.amount_cents, action.invoice.currency)} outstanding`,
        urgency: action.kind === "escalation" ? "Review" : "Next step",
        href: departmentHref.Collect,
      });
    }
    for (const lead of data.leads) {
      if (lead.status !== "followup_requested") continue;
      items.push({
        id: `sales:${lead.id}`,
        department: "Sales",
        title: `Follow up with ${lead.contact_name}`,
        detail: `${lead.company_name} • ${lead.recommendation}`,
        urgency: "Next step",
        href: departmentHref.Sales,
      });
    }
    return items;
  }, [collectionActionsByInvoice, data.care, data.collectionActions, data.leads]);

  const activities = useMemo<ActivityItem[]>(() => {
    const items: ActivityItem[] = [];
    for (const conversation of data.care?.conversations ?? []) {
      items.push({
        id: `care:${conversation.id}`,
        department: "Care",
        label: conversation.status === "resolved" ? "Conversation resolved" : "Conversation updated",
        detail: `${conversation.customer_name} • ${conversation.summary || "Support request in progress"}`,
        timestamp: conversation.updated_at,
      });
    }
    for (const action of data.collectionActions) {
      items.push({
        id: `collect:${action.id}`,
        department: "Collect",
        label: collectionTaskLabel(action),
        detail: `${action.invoice.customer_name} • ${action.invoice.id}`,
        timestamp: action.created_at,
      });
    }
    for (const detail of data.salesDetails) {
      for (const action of detail.actions) {
        items.push({
          id: `sales:${action.id}`,
          department: "Sales",
          label:
            action.kind === "discovery"
              ? "Discovery reviewed"
              : action.kind === "followup_resolution"
                ? "Follow-up closed"
                : "Follow-up requested",
          detail: `${detail.lead.company_name} • ${detail.lead.contact_name}`,
          timestamp: action.created_at,
        });
      }
    }
    return items
      .filter((item) => !Number.isNaN(Date.parse(item.timestamp)))
      .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
      .slice(0, 6);
  }, [data]);

  if (!user) return null;

  const implementedDepartments = [canCare, canCollect, canSales].filter(Boolean).length;
  const outstandingCents = data.invoices
    .filter((invoice) => invoice.status === "overdue")
    .reduce((sum, invoice) => sum + invoice.amount_cents, 0);
  const reviewedLeads = data.leads.filter((lead) => lead.status !== "new").length;

  const departmentCards = [
    {
      name: "Care" as const,
      id: "customer_service" as const,
      available: canCare,
      metric: data.care ? `${data.care.waiting_handoffs} waiting` : "Customer support",
      description: "Customer conversations, verified answers, and human handoffs.",
    },
    {
      name: "Collect" as const,
      id: "finance" as const,
      available: canCollect,
      metric: canCollect ? `${data.invoices.filter((item) => item.status === "overdue").length} overdue` : "Accounts receivable",
      description: "Invoice blockers, promises, and staff-owned collection tasks.",
    },
    {
      name: "Sales" as const,
      id: "sales" as const,
      available: canSales,
      metric: canSales ? `${data.leads.filter((lead) => lead.status === "new").length} need discovery` : "Lead qualification",
      description: "Reviewed discovery, qualification signals, and follow-up requests.",
    },
  ];

  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-8 text-text-primary">
      <header className="flex flex-wrap items-start justify-between gap-5 border-b border-separator-border pb-7">
        <div className="max-w-2xl space-y-2">
          <p className="text-caption-1-semibold text-text-secondary">{user.company_name.toUpperCase()} / OPERATIONS</p>
          <h1 className="text-title-1-medium">Your operations, {user.name.split(" ")[0]}.</h1>
          <p className="text-body-regular text-text-secondary">
            One place to see where Operra finished the work and where your team needs to step in.
          </p>
        </div>
        <Button variant="secondary" leadingIcon={RiRefreshLine} disabled={loading} onClick={() => void load()}>
          {loading ? "Refreshing" : "Refresh overview"}
        </Button>
      </header>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-border-error-default p-4 text-body-regular text-text-error-primary" role="alert">
          <RiErrorWarningLine className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>{error}</p>
        </div>
      )}

      <section className="grid gap-px overflow-hidden rounded-3xl border border-border-button-default bg-separator-border sm:grid-cols-2 xl:grid-cols-4" aria-label="Company summary">
        <article className="space-y-3 bg-background-primary-default p-6">
          <RiCustomerService2Line className="size-5 text-text-secondary" aria-hidden />
          <p className="text-caption-1-regular text-text-secondary">Needs a person</p>
          <p className="text-title-2-medium">{loading ? "Loading…" : error ? `${attention.length}+` : attention.length}</p>
          <p className="text-body-regular text-text-secondary">Open work across your accessible teams</p>
        </article>
        <article className="space-y-3 bg-background-primary-default p-6">
          <RiFileList3Line className="size-5 text-text-secondary" aria-hidden />
          <p className="text-caption-1-regular text-text-secondary">Overdue receivables</p>
          <p className="text-title-2-medium">{!canCollect ? "Restricted" : featureState.Collect === "loading" ? "Loading…" : featureState.Collect === "unavailable" ? "Unavailable" : money(outstandingCents, "USD")}</p>
          <p className="text-body-regular text-text-secondary">Amount still awaiting an outcome</p>
        </article>
        <article className="space-y-3 bg-background-primary-default p-6">
          <RiLineChartLine className="size-5 text-text-secondary" aria-hidden />
          <p className="text-caption-1-regular text-text-secondary">Sales discovery reviewed</p>
          <p className="text-title-2-medium">{!canSales ? "Restricted" : featureState.Sales === "loading" ? "Loading…" : featureState.Sales === "unavailable" ? "Unavailable" : `${reviewedLeads}/${data.leads.length}`}</p>
          <p className="text-body-regular text-text-secondary">Leads with staff-reviewed context</p>
        </article>
        <article className="space-y-3 bg-background-primary-default p-6">
          <RiShieldCheckLine className="size-5 text-text-secondary" aria-hidden />
          <p className="text-caption-1-regular text-text-secondary">Governed workspaces</p>
          <p className="text-title-2-medium">{implementedDepartments}</p>
          <p className="text-body-regular text-text-secondary">Care, Collect, and Sales use role-scoped data</p>
        </article>
      </section>

      <section className="space-y-4" aria-labelledby="attention-heading">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <h2 id="attention-heading" className="text-title-2-medium">Needs your team</h2>
            <p className="text-body-regular text-text-secondary">Only work that still requires a human decision or action.</p>
          </div>
          <span className="text-caption-1-semibold text-text-secondary">{attention.length} open</span>
        </div>
        <div className="operra-panel overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default">
          <Table aria-label="Work requiring attention" size="sm" className="min-w-[46rem]">
            <TableHeader>
              <TableColumn isRowHeader className="w-[58%]">Work item</TableColumn>
              <TableColumn className="w-[12%]">Team</TableColumn>
              <TableColumn className="w-[14%]">Priority</TableColumn>
              <TableColumn className="w-[16%]">Action</TableColumn>
            </TableHeader>
            <TableBody items={attention} renderEmptyState={() => loading ? "Checking your workspaces…" : error ? "Some workspaces are unavailable. Refresh to check outstanding work." : "Nothing needs your team right now."}>
              {(item) => (
                <TableRow id={item.id} textValue={item.title}>
                  <TableCell>
                    <p className="text-body-medium">{item.title}</p>
                    <p className="max-w-xl truncate text-caption-1-regular text-text-secondary">{item.detail}</p>
                  </TableCell>
                  <TableCell>{item.department}</TableCell>
                  <TableCell>{item.urgency}</TableCell>
                  <TableCell>
                    <ButtonLink size="small" variant="ghost" href={item.href} trailingIcon={RiArrowRightLine}>Open</ButtonLink>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </section>

      <section className="grid items-stretch gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(19rem,0.65fr)]">
        <div className="space-y-4">
          <div className="space-y-1">
            <h2 className="text-title-2-medium">Specialist workspaces</h2>
            <p className="text-body-regular text-text-secondary">Each agent keeps a focused workflow and a clear human boundary.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {departmentCards.map((department) => (
              <article key={department.name} className="operra-panel flex min-h-64 flex-col rounded-3xl border border-border-button-default bg-background-primary-default p-5">
                <div className="flex items-start justify-between gap-3">
                  <span className="grid size-10 place-items-center rounded-xl bg-background-secondary-default">
                    <DepartmentIcon id={department.id} size={20} />
                  </span>
                  <span className="text-caption-1-semibold text-text-secondary">
                    {featureState[department.name] === "unavailable" ? "Unavailable" : !department.available ? "No access" : featureState[department.name] === "loading" ? "Loading…" : "Data loaded"}
                  </span>
                </div>
                <div className="mt-6 space-y-2">
                  <h3 className="text-title-3-semibold">Operra {department.name}</h3>
                  <p className="text-headline-medium">{featureState[department.name] === "loading" ? "Loading records…" : featureState[department.name] === "unavailable" ? "Refresh to retry" : department.metric}</p>
                  <p className="text-body-regular text-text-secondary">{department.description}</p>
                </div>
                {department.available ? (
                  <ButtonLink
                    className="mt-auto self-start pt-4"
                    variant="ghost"
                    href={departmentHref[department.name]}
                    trailingIcon={RiArrowRightLine}
                  >
                    Open workspace
                  </ButtonLink>
                ) : (
                  <span className="mt-auto pt-4 text-body-medium text-text-tertiary">Not assigned to your role</span>
                )}
              </article>
            ))}
          </div>
        </div>

        <aside className="flex flex-col gap-4" aria-labelledby="activity-heading">
          <div className="space-y-1">
            <h2 id="activity-heading" className="text-title-2-medium">Recent activity</h2>
            <p className="text-body-regular text-text-secondary">Latest saved changes from the three workspaces.</p>
          </div>
          <div className="operra-panel flex-1 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
            {!loading && !activities.length && <p className="py-5 text-body-regular text-text-secondary">No saved activity yet.</p>}
            {loading && !activities.length && <p className="py-5 text-body-regular text-text-secondary" role="status">Loading recent activity…</p>}
            {activities.map((activity) => (
              <article className="border-b border-separator-border py-4 last:border-b-0" key={activity.id}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-body-medium">{activity.label}</p>
                  <span className="text-caption-1-semibold text-text-tertiary">{activity.department}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-body-regular text-text-secondary">{activity.detail}</p>
                <time className="mt-2 block text-caption-1-regular text-text-tertiary" dateTime={activity.timestamp}>{formatDate(activity.timestamp)}</time>
              </article>
            ))}
          </div>
        </aside>
      </section>

      <p className="text-caption-1-regular text-text-tertiary">
        Sandbox company data. Counts come from the current Care, Collect, and Sales records. External calling, CRM delivery, and payment movement are not implied.
      </p>
    </main>
  );
}
