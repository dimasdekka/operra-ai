"use client";

import { CareWorkspace } from "@/features/care/care-workspace";
import { CareContextEditor } from "@/features/care/care-context-editor";
import { Button } from "@/components/base/buttons/button";
import type { Topic } from "./topics";


/** Public preview reuses production views, with API reads/writes disabled. */
export function WorkspacePreview({ topic, onNavigate }: { topic: Topic; onNavigate(topic: Topic): void }) {
  return <div className="demo-workspace grid min-h-[600px] min-w-[850px] grid-cols-[190px_minmax(0,1fr)] bg-background-secondary-default text-text-primary">
    <aside className="flex flex-col gap-6 border-r border-separator-border p-5">
      <div className="flex items-center gap-3"><span className="rounded-xl border border-border-button-default px-3 py-2">O</span><div><strong className="text-title-3-semibold">operra</strong><p className="text-caption-1-regular text-text-secondary">Product sandbox</p></div></div>
      <nav className="flex flex-col items-stretch gap-2" aria-label="Demo workspace navigation">
        <Button variant={topic === "overview" ? "secondary" : "ghost"} onClick={() => onNavigate("overview")}>Overview</Button>
        <Button variant={topic === "knowledge" ? "secondary" : "ghost"} onClick={() => onNavigate("knowledge")}>Knowledge Base</Button>
        <p className="pt-5 text-caption-1-regular text-text-secondary">Departments</p>
        <Button variant={topic === "care" ? "secondary" : "ghost"} onClick={() => onNavigate("care")}>Customer Service</Button>
        <Button variant={topic === "teams" ? "secondary" : "ghost"} onClick={() => onNavigate("teams")}>Agent Settings</Button>
      </nav>
      <p className="mt-auto text-caption-1-regular text-text-secondary">Public workspace tour<br />No signed-in company data</p>
    </aside>
    <div className="min-w-0"><header className="flex h-16 items-center border-b border-separator-border px-6 text-caption-1-regular text-text-secondary">Workspace / {topic === "knowledge" ? "Knowledge Base" : topic === "teams" ? "Agent Settings" : "Care inbox"}</header>
      <div className="p-6">{topic === "knowledge" || topic === "teams" ? <CareContextEditor key={topic} section={topic === "knowledge" ? "knowledge" : "settings"} preview /> : <CareWorkspace preview />}</div>
    </div>
  </div>;
}
