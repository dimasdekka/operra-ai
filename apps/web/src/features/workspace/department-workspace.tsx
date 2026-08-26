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

import { DepartmentIcon } from "@/components/department-icon";
import { CareWorkspace } from "@/features/care/care-workspace";
import { useAuth } from "@/features/auth/auth-provider";
import { getDepartmentBySlug, STATUS_LABELS } from "@/lib/departments";

export function DepartmentWorkspace({ slug }: { slug: string }) {
  const { user } = useAuth();
  const department = getDepartmentBySlug(slug);

  if (slug === "customer-service") {
    return <CareWorkspace />;
  }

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

  const active = department.status === "active";

  return (
    <main className="department-page">
      <section className="department-heading">
        <div className="department-heading-icon">
          <DepartmentIcon id={department.id} size={30} />
        </div>
        <div>
          <span>{department.name} workspace</span>
          <h1>{department.agent}</h1>
          <p>{department.description}</p>
        </div>
        <div className={`department-page-status status-${department.status}`}>
          {active ? <CheckCircle size={15} weight="fill" /> : <Clock size={15} weight="bold" />}
          {STATUS_LABELS[department.status]}
        </div>
      </section>

      <section className="department-kpi-row" aria-label="Department product readiness">
        <div>
          <span>Product readiness</span>
          <strong>{department.metricValue}</strong>
          <p>{department.metricLabel}</p>
        </div>
        <div>
          <span>Workspace owner</span>
          <strong>{user.name}</strong>
          <p>{user.role_label}</p>
        </div>
        <div className="permission-summary">
          <ShieldCheck size={23} weight="duotone" aria-hidden="true" />
          <strong>Department access granted</strong>
          <p>Backend permission checks remain active.</p>
        </div>
      </section>

      <div className="department-content-grid">
        <section className="department-action-panel">
          <div>
            <h2>{active ? "Available voice workflow" : "Agent workflow status"}</h2>
            <p>
              {active
                ? "Start the tested refund status session using Operra Care."
                : `${department.agent} is visible for role and workspace validation, but its tools are not implemented yet.`}
            </p>
          </div>

          {active ? (
            <Link className="primary-button department-primary-action" href="/workspace/departments/customer-service/session">
              <Microphone size={18} weight="bold" aria-hidden="true" />
              Start Care session
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </Link>
          ) : (
            <button className="secondary-button department-primary-action" type="button" disabled>
              <Clock size={18} weight="bold" aria-hidden="true" />
              Not connected in this MVP
            </button>
          )}

          <div className="workflow-boundary">
            <span>Workspace</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span>Voice session</span>
            <ArrowRight size={14} aria-hidden="true" />
            <span>Business tools</span>
          </div>
        </section>

        <aside className="department-tools-panel">
          <div className="tools-heading">
            <Wrench size={19} weight="duotone" aria-hidden="true" />
            <h2>{active ? "Allowed tools" : "Planned tools"}</h2>
          </div>
          <div className="department-tool-list">
            {department.tools.map((tool) => (
              <div key={tool}>
                {active ? (
                  <CheckCircle size={16} weight="fill" aria-hidden="true" />
                ) : (
                  <Clock size={16} weight="bold" aria-hidden="true" />
                )}
                <code>{tool}()</code>
              </div>
            ))}
          </div>
          <p>
            {active
              ? "Every execution is validated, permission-checked, and audited."
              : "No business action is exposed until this agent becomes an approved vertical slice."}
          </p>
        </aside>
      </div>
    </main>
  );
}
