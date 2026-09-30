"use client";

import {
  ArrowRight,
  CheckCircle,
  Clock,
  LockKey,
  Microphone,
  ShieldCheck,
  Wrench,
} from "@phosphor-icons/react";
import Link from "next/link";
import dynamic from "next/dynamic";

import { DepartmentIcon } from "@/components/department-icon";
import { CareWorkspace } from "@/features/care/care-workspace";
import { useAuth } from "@/features/auth/auth-provider";
import { getDepartmentBySlug, STATUS_LABELS } from "@/lib/departments";

const workspaceLoading = () => <p role="status" className="p-6 text-body-regular text-text-secondary">Loading your department…</p>;
const CollectWorkspace = dynamic(() => import("@/features/collect/collect-workspace").then(module => module.CollectWorkspace), { loading: workspaceLoading });
const SalesWorkspace = dynamic(() => import("@/features/sales/sales-workspace").then(module => module.SalesWorkspace), { loading: workspaceLoading });

export function DepartmentWorkspace({ slug }: { slug: string }) {
  const { user } = useAuth();
  const department = getDepartmentBySlug(slug);

  if (!department) {
    return (
      <main className="access-denied">
        <LockKey size={28} weight="duotone" aria-hidden="true" />
        <h1>Department not found</h1>
        <Link href="/workspace">Return to overview</Link>
      </main>
    );
  }

  if (!user?.departments.includes(department.id)) {
    return (
      <main className="access-denied">
        <LockKey size={28} weight="duotone" aria-hidden="true" />
        <h1>This workspace is not assigned to your role.</h1>
        <p>{user?.role_label} cannot access {department.name}.</p>
        <Link href="/workspace">Return to your workspace</Link>
      </main>
    );
  }

  if (slug === "customer-service") return <CareWorkspace />;
  if (slug === "finance") return <CollectWorkspace />;
  if (slug === "sales") return <SalesWorkspace />;

  return (
    <main className="mx-auto max-w-4xl space-y-8">
      <header className="flex items-start gap-4 border-b border-[var(--line)] pb-8">
        <div className="grid size-12 shrink-0 place-items-center rounded-2xl border border-[var(--line)] bg-[var(--surface)]">
          <DepartmentIcon id={department.id} size={24} />
        </div>
        <div className="space-y-2">
          <p className="text-xs text-[var(--muted)]">{department.name}</p>
          <h1 className="text-3xl tracking-tight md:text-4xl">{department.agent}</h1>
          <p className="max-w-xl text-sm leading-relaxed text-[var(--muted)]">{department.description}</p>
        </div>
        <span className="ml-auto rounded-full border border-[var(--line)] px-3 py-1 text-xs text-[var(--muted)]">Planned</span>
      </header>
      <section className="operra-panel rounded-3xl border border-border-button-default bg-background-primary-default p-6 md:p-8">
        <Clock size={28} aria-hidden="true" />
        <h2 className="mt-5 text-xl">This workspace is on the roadmap.</h2>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[var(--muted)]">We're completing customer support with Operra Care first. {department.agent} does not run conversations or business actions yet.</p>
        <Link href="/workspace" className="mt-6 inline-flex items-center gap-2 rounded-xl border border-[var(--line-strong)] px-4 py-3 text-sm">Back to overview <ArrowRight size={16} /></Link>
      </section>
      <dl className="grid gap-6 text-sm sm:grid-cols-2">
        <div><dt className="text-xs text-[var(--muted)]">Workspace owner</dt><dd className="mt-2">{user.name}</dd></div>
        <div><dt className="text-xs text-[var(--muted)]">Your role</dt><dd className="mt-2">{user.role_label}</dd></div>
      </dl>
    </main>
  );
}
