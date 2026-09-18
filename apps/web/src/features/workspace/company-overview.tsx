"use client";

import { ArrowRight, CheckCircle, LockKey, Pulse } from "@phosphor-icons/react";
import Link from "next/link";

import { DepartmentIcon } from "@/components/department-icon";
import { useAuth } from "@/features/auth/auth-provider";
import { CareWorkspace } from "@/features/care/care-workspace";
import { DEPARTMENTS, STATUS_LABELS } from "@/lib/departments";

export function CompanyOverview() {
  const { user } = useAuth();
  if (!user) return null;
  if (user.departments.includes("customer_service")) return <CareWorkspace />;

  const visibleDepartments = DEPARTMENTS.filter((department) =>
    user.departments.includes(department.id),
  );
  const isExecutive = user.role === "executive";
  const canUseCare = user.departments.includes("customer_service");

  return (
    <main className="company-overview">
      <section className="overview-heading">
        <p>{isExecutive ? "Company operating view" : `${user.role_label} workspace`}</p>
        <h1>{isExecutive ? "Operations, organized by department." : "Your operating workspace."}</h1>
        <span>
          {isExecutive
            ? "See every team from one governed company layer, while each department keeps its own specialist agent."
            : `Welcome, ${user.name.split(" ")[0]}. Your signed role controls the workspace, tools, and company data you can access.`}
        </span>
      </section>

      <section className="overview-facts" aria-label="MVP status">
        <div>
          <strong>{visibleDepartments.length}</strong>
          <span>accessible departments</span>
        </div>
        <div>
          <strong>{visibleDepartments.filter((department) => ["customer_service", "finance", "sales"].includes(department.id)).length}</strong>
          <span>implemented workspaces</span>
        </div>
        <div className="overview-governed">
          <LockKey size={20} weight="duotone" aria-hidden="true" />
          <strong>Role access enforced</strong>
          <span>Signed session and backend checks</span>
        </div>
      </section>

      <section className="overview-departments" aria-labelledby="department-heading">
        <div className="overview-section-heading">
          <h2 id="department-heading">Department workspaces</h2>
          <span>Live proof and controlled roadmap</span>
        </div>
        <div className={`department-workspace-grid count-${visibleDepartments.length}`}>
          {visibleDepartments.map((department) => (
            <Link
              className={`department-workspace-card department-${department.status}`}
              href={`/workspace/departments/${department.slug}`}
              key={department.id}
            >
              <div className="department-card-top">
                <span className="department-card-icon">
                  <DepartmentIcon id={department.id} size={22} />
                </span>
                <span className={`department-status status-${department.status}`}>
                  {department.status === "active" ? (
                    <CheckCircle size={14} weight="fill" aria-hidden="true" />
                  ) : (
                    <Pulse size={14} weight="bold" aria-hidden="true" />
                  )}
                  {STATUS_LABELS[department.status]}
                </span>
              </div>
              <div className="department-card-copy">
                <span>{department.name}</span>
                <h3>{department.agent}</h3>
                <p>{department.description}</p>
              </div>
              {department.status === "active" ? (
                <div className="department-card-proof">
                  <span>Validated workflow</span>
                  <code>Speech → get_order() → get_refund_status()</code>
                </div>
              ) : (
                <div className="department-card-readiness">
                  <span>Product readiness</span>
                  <strong>{STATUS_LABELS[department.status]}</strong>
                  <p>{department.id === "finance" ? "Invoice review, payment promises, correction requests, and Finance escalation. AI calling is not connected." : department.id === "sales" ? "AI-assisted discovery drafts, human-reviewed qualification, and internal follow-up requests. Live calls are not connected." : "No business tools exposed in this MVP."}</p>
                </div>
              )}
              <div className="department-card-action">
                Open workspace
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
