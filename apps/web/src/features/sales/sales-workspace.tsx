"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { Tab, TabList, TabPanel, Tabs } from "@/components/base/tabs/tabs";
import {
  Table,
  TableHeader,
  TableColumn,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/base/table/table";
import { getLead, listLeads } from "./api";
import type { SalesDetail, SalesLead } from "./types";
import { DiscoveryForm } from "./discovery-form";
import { SalesVoicePanel } from "./voice-panel";
import { SalesFollowupForm } from "./followup-form";
import { ResolveFollowupForm } from "./resolve-followup-form";

export function SalesWorkspace() {
  const [leads, setLeads] = useState<SalesLead[]>([]);
  const [selected, setSelected] = useState("");
  const [detail, setDetail] = useState<SalesDetail | null>(null);
  const [version, setVersion] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [detailError, setDetailError] = useState("");
  const [section, setSection] = useState("discovery");
  const refresh = () => setVersion((value) => value + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    listLeads()
      .then((data) => {
        if (active) {
          setLeads(data);
          setSelected((current) => data.some(item => item.id === current) ? current : data[0]?.id || "");
        }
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
  }, [version]);

  useEffect(() => {
    if (!selected) { setDetail(null); setDetailError(""); return; }
    let active = true;
    setDetail(null);
    setDetailError("");
    getLead(selected)
      .then((data) => {
        if (active) setDetail(data);
      })
      .catch((failure) => {
        if (active) setDetailError(failure.message);
      });
    return () => {
      active = false;
    };
  }, [selected, version]);

  return (
    <main className="mx-auto max-w-7xl space-y-8 text-text-primary">
      <header className="flex flex-wrap justify-between gap-4 border-b border-separator-border pb-6">
        <div className="space-y-2">
          <p className="text-caption-1-semibold text-text-secondary">
            SALES / LEAD QUALIFICATION
          </p>
          <h1 className="text-title-1-medium">Operra Sales</h1>
          <p className="text-body-regular text-text-secondary">
            Turn discovery into a clear next step for your Sales team.
          </p>
        </div>
        <Button variant="secondary" disabled={loading} onClick={refresh}>
          Refresh leads
        </Button>
      </header>
      <p className="text-body-regular text-text-secondary">
        Seeded leads · Browser voice and AI-assisted notes with staff review.
        Outgoing phone calls and CRM delivery are not connected.
      </p>
      {error && (
        <p role="alert" className="text-body-medium text-text-error-primary">
          {error} Refresh to retry.
        </p>
      )}
      {loading && (
        <p role="status" className="text-body-regular">
          Loading leads…
        </p>
      )}
      {!loading && !leads.length && !error && (
        <p className="text-body-regular">No leads for your company yet.</p>
      )}
      <div className="grid items-start gap-6">
        <section
          aria-label="Leads"
          className="operra-panel overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default"
        >
          <Table
            aria-label="Leads"
            className="min-w-[32rem]"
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
              <TableColumn isRowHeader>Company / contact</TableColumn>
              <TableColumn>Status</TableColumn>
            </TableHeader>
            <TableBody
              items={leads}
              renderEmptyState={() =>
                loading ? "Loading leads…" : "No leads available."
              }
            >
              {(lead) => (
                <TableRow id={lead.id} textValue={lead.company_name}>
                  <TableCell>
                    {lead.company_name}
                    <p className="text-caption-1-regular text-text-secondary">
                      {lead.contact_name} · {lead.source}
                    </p>
                  </TableCell>
                  <TableCell>
                    {lead.status === "new"
                      ? "Discovery needed"
                      : lead.status === "followup_requested"
                        ? "Follow-up requested"
                        : lead.recommendation}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </section>
        <section
          aria-label="Lead workspace"
          className="operra-panel space-y-6 rounded-3xl border border-border-button-default bg-background-primary-default p-6"
        >
          {detailError ? (
            <div className="space-y-3"><p role="alert" className="text-body-regular text-text-error-primary">{detailError}</p><Button variant="secondary" onClick={refresh}>Retry lead details</Button></div>
          ) : !detail ? (
            <p role="status" className="text-body-regular text-text-secondary">
              {selected ? "Loading lead…" : "Choose a lead."}
            </p>
          ) : (
            <>
              <header className="space-y-2 border-b border-separator-border pb-5">
                <p className="text-caption-1-regular text-text-secondary">
                  {detail.lead.id} · Revision {detail.lead.revision}
                </p>
                <h2 className="text-title-2-medium">
                  {detail.lead.company_name}
                </h2>
                <p className="text-body-regular text-text-secondary">
                  {detail.lead.contact_name}
                </p>
                {detail.lead.discovery && (
                  <>
                    <p className="text-headline-medium">
                      {detail.lead.score}/100 qualification signals ·{" "}
                      {detail.lead.recommendation}
                    </p>
                    <p className="text-caption-1-regular text-text-secondary">
                      Routing heuristic, not a conversion prediction. Pain point
                      20, company size 10, volume 10, budget 20, buying role up
                      to 15, timeline 10, intent 15.
                    </p>
                  </>
                )}
              </header>
              <p className="text-body-medium text-text-secondary">
                {detail.lead.status === "followup_requested"
                  ? "Next: record the result of your pending follow-up below."
                  : detail.lead.discovery?.buying_intent === "not_interested"
                    ? "Do not contact this lead. They have indicated no interest."
                    : detail.lead.discovery
                      ? "Next: review discovery, then request a follow-up if appropriate."
                      : "Next: capture the conversation and review the discovery details."}
              </p>
              <Tabs selectedKey={section} onSelectionChange={key => setSection(String(key))}>
                <div className="overflow-x-auto">
                  <TabList aria-label="Sales submenu">
                    <Tab id="discovery">Discovery</Tab>
                    <Tab id="voice">Voice</Tab>
                    <Tab id="followup">Follow-up</Tab>
                    <Tab id="activity">Activity</Tab>
                  </TabList>
                </div>
                <TabPanel id="followup" shouldForceMount className={section === "followup" ? "space-y-6" : "hidden"}>
                  {!detail.lead.discovery && <div className="space-y-3"><h3 className="text-headline-medium">Review discovery first</h3><p className="text-body-regular text-text-secondary">Save the conversation details before requesting a follow-up for this lead.</p><Button variant="secondary" onClick={() => setSection("discovery")}>Open Discovery</Button></div>}
                  {detail.lead.discovery?.buying_intent === "not_interested" && <p className="text-body-regular text-text-secondary">Follow-up is unavailable because this lead has indicated no interest.</p>}
              <ResolveFollowupForm
                key={`resolve:${detail.lead.id}:${detail.lead.revision}`}
                detail={detail}
                onSaved={refresh}
              />
              <SalesFollowupForm
                key={`followup:${detail.lead.id}:${detail.lead.revision}`}
                lead={detail.lead}
                onSaved={refresh}
              />
                </TabPanel>
                <TabPanel id="voice" shouldForceMount className={section === "voice" ? "space-y-6" : "hidden"}>
                  <SalesVoicePanel key={`voice:${detail.lead.id}`} lead={detail.lead} onSaved={async () => refresh()} />
                </TabPanel>
                <TabPanel id="discovery" shouldForceMount className={section === "discovery" ? "space-y-6" : "hidden"}>
              <DiscoveryForm
                key={`${detail.lead.id}:${detail.lead.revision}`}
                lead={detail.lead}
                onSaved={refresh}
              />
                </TabPanel>
                <TabPanel id="activity" shouldForceMount className={section === "activity" ? "space-y-6" : "hidden"}>
              <section className="space-y-3 border-t border-separator-border pt-5">
                <h3 className="text-headline-medium">Activity</h3>
                {!detail.actions.length && (
                  <p className="text-body-regular text-text-secondary">
                    No discovery recorded yet.
                  </p>
                )}
                {detail.actions.map((action) => (
                  <article
                    key={action.id}
                    className="space-y-1 border-l-2 border-border-button-active pl-4"
                  >
                    <p className="text-body-medium">
                      {action.kind === "discovery"
                        ? "Discovery reviewed and saved"
                        : action.kind === "followup_resolution"
                          ? `Follow-up ${String(action.payload.outcome)}`
                          : "Human follow-up requested"}
                    </p>
                    {action.kind === "followup_resolution" && (
                      <p className="text-body-regular text-text-secondary">
                        {String(action.payload.note)}
                      </p>
                    )}
                    {action.kind === "followup" && (
                      <p className="text-body-regular text-text-secondary">
                        {String(action.payload.due_date)} ·{" "}
                        {String(action.payload.note)}
                      </p>
                    )}
                    <p className="text-caption-1-regular text-text-tertiary">
                      {new Date(action.created_at).toLocaleString()} ·{" "}
                      {action.actor_id}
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
