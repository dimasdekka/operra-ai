"use client";

import {
  Buildings,
  CaretRight,
  List,
  ShieldCheck,
  SignOut,
  SquaresFour,
  X,
} from "@phosphor-icons/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { DepartmentIcon } from "@/components/department-icon";
import { useAuth } from "@/features/auth/auth-provider";
import { DEPARTMENTS, getDepartmentBySlug } from "@/lib/departments";

function getPageContext(pathname: string): { section: string; page: string } {
  if (pathname.includes("/session")) {
    return { section: "Customer Service", page: "Live Care session" };
  }
  const slug = pathname.split("/departments/")[1]?.split("/")[0];
  if (slug) {
    const department = getDepartmentBySlug(slug);
    if (department) return { section: "Departments", page: department.name };
  }
  return { section: "NovaTech", page: "Company overview" };
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, router, user]);

  const departments = useMemo(
    () => DEPARTMENTS.filter((department) => user?.departments.includes(department.id)),
    [user],
  );
  const context = getPageContext(pathname);

  async function signOut() {
    await logout();
    router.replace("/login");
  }

  if (loading || !user) {
    return (
      <main className="workspace-loading">
        <div className="workspace-loading-mark">O</div>
        <p>Opening your workspace...</p>
      </main>
    );
  }

  const initials = user.name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");

  return (
    <div className="workspace-shell">
      <aside className={`workspace-sidebar ${menuOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand-row">
          <Link className="workspace-brand" href="/workspace" onClick={() => setMenuOpen(false)}>
            <span className="brand-mark" aria-hidden="true">O</span>
            <div>
              <span className="brand-name">OPERRA</span>
              <small>Product sandbox</small>
            </div>
          </Link>
          <button className="mobile-close" type="button" onClick={() => setMenuOpen(false)} aria-label="Close navigation">
            <X size={20} weight="bold" />
          </button>
        </div>

        <nav className="workspace-nav" aria-label="Workspace navigation">
          <Link
            className={pathname === "/workspace" ? "nav-item nav-active" : "nav-item"}
            href="/workspace"
            onClick={() => setMenuOpen(false)}
          >
            <SquaresFour size={19} weight="duotone" aria-hidden="true" />
            Overview
          </Link>

          <p className="nav-group-label">Departments</p>
          {departments.map((department) => {
            const href = `/workspace/departments/${department.slug}`;
            const active = pathname.startsWith(href);
            return (
              <Link
                className={active ? "nav-item nav-active" : "nav-item"}
                href={href}
                key={department.id}
                onClick={() => setMenuOpen(false)}
              >
                <DepartmentIcon id={department.id} size={19} />
                <span>{department.name}</span>
                {department.status === "active" && <span className="nav-live">Live</span>}
              </Link>
            );
          })}
        </nav>

        <div className="sidebar-company">
          <Buildings size={19} weight="duotone" aria-hidden="true" />
          <div>
            <strong>{user.company_name}</strong>
            <span>Seeded demo company</span>
          </div>
        </div>

        <div className="sidebar-profile">
          <div className="profile-avatar" aria-hidden="true">{initials}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" onClick={signOut} aria-label="Sign out" title="Sign out">
            <SignOut size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </aside>

      {menuOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMenuOpen(false)} />}

      <div className="workspace-main">
        <header className="workspace-topbar">
          <button className="mobile-menu" type="button" onClick={() => setMenuOpen(true)} aria-label="Open navigation">
            <List size={21} weight="bold" />
          </button>
          <div className="workspace-breadcrumb">
            <span>{context.section}</span>
            <CaretRight size={13} weight="bold" aria-hidden="true" />
            <strong>{context.page}</strong>
          </div>
          <div className="workspace-topbar-role">
            <ShieldCheck size={15} weight="fill" aria-hidden="true" />
            <span>Governed as {user.role_label}</span>
          </div>
        </header>
        <div className="workspace-page">{children}</div>
      </div>
    </div>
  );
}
