"use client";

import { Buildings } from "@phosphor-icons/react/dist/csr/Buildings";
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight";
import { List } from "@phosphor-icons/react/dist/csr/List";
import { ShieldCheck } from "@phosphor-icons/react/dist/csr/ShieldCheck";
import { SignOut } from "@phosphor-icons/react/dist/csr/SignOut";
import { SquaresFour } from "@phosphor-icons/react/dist/csr/SquaresFour";
import { X } from "@phosphor-icons/react/dist/csr/X";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { DepartmentIcon } from "@/components/department-icon";
import { OperraBrand } from "@/components/operra-brand";
import { useAuth } from "@/features/auth/auth-provider";
import { DEPARTMENTS, getDepartmentBySlug } from "@/lib/departments";
import { cx } from "@/utils/cx";

function getPageContext(pathname: string): { section: string; page: string } {
  if (pathname.startsWith("/workspace/members")) return { section: "Company", page: "Members" };
  if (pathname.startsWith("/workspace/care-settings")) return { section: "Configuration", page: "Agent Settings" };
  if (pathname.startsWith("/workspace/care-knowledge")) return { section: "Configuration", page: "Knowledge Base" };
  if (pathname.startsWith("/workspace/email")) return { section: "Communications", page: "Email Studio" };
  if (pathname.includes("/session")) {
    return { section: "Customer Service", page: "Live Care session" };
  }
  const slug = pathname.split("/departments/")[1]?.split("/")[0];
  if (slug) {
    const department = getDepartmentBySlug(slug);
    if (department) return { section: "Departments", page: department.name };
  }
  return { section: "Workspace", page: "Company overview" };
}

export function WorkspaceShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, error, refresh, logout } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  const menuClose = useRef<HTMLButtonElement>(null);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    if (menuOpen) menuClose.current?.focus();
  }, [menuOpen]);

  function closeNavigation() {
    setMenuOpen(false);
    menuToggle.current?.focus();
  }

  useEffect(() => {
    if (!loading && !user && !error && !signingOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, router, user, error, pathname, signingOut]);

  const departments = useMemo(
    () => DEPARTMENTS.filter((department) => user?.departments.includes(department.id)),
    [user],
  );
  const context = getPageContext(pathname);
  const requestedDepartment = getDepartmentBySlug(pathname.split("/departments/")[1]?.split("/")[0] ?? "");

  async function signOut() {
    setSigningOut(true);
    setSignOutError(null);
    try { await logout(); router.replace("/login"); }
    catch { setSignOutError("Couldn't sign out. Please try again."); setSigningOut(false); }
  }

  if (error && !user) return <main className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-[var(--canvas)] text-[var(--text)]"><h1>Connection interrupted</h1><p role="alert">{error}</p><button className="rounded-xl bg-[var(--text)] px-4 py-3 text-[var(--canvas)]" onClick={() => void refresh()}>Retry connection</button><Link href="/login">Back to sign in</Link></main>;

  if (loading || !user) {
    return (
      <main className="operra-editorial flex min-h-dvh flex-col items-center justify-center gap-5 bg-background-full text-text-primary">
        <OperraBrand compact markClassName="size-12" />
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
    <div className="operra-editorial min-h-dvh bg-[var(--canvas)] text-[var(--text)] lg:grid lg:grid-cols-[240px_minmax(0,1fr)] [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-[var(--text)]">
      <aside id="workspace-navigation" onKeyDown={(event) => { if (event.key === "Escape" && menuOpen) { event.preventDefault(); closeNavigation(); } }} className={cx("fixed inset-y-0 left-0 z-40 flex w-60 flex-col gap-6 overflow-y-auto border-r border-border-button-default bg-background-full p-5 lg:visible lg:sticky lg:top-0 lg:h-dvh lg:translate-x-0", menuOpen ? "visible translate-x-0" : "invisible -translate-x-full")}>
        <div className="flex items-center justify-between">
          <div>
            <OperraBrand href="/workspace" markClassName="size-9" />
            <small className="mt-1 block pl-12 text-caption-1-regular text-text-secondary">Product sandbox</small>
          </div>
          <button ref={menuClose} className="p-2 lg:hidden" type="button" onClick={closeNavigation} aria-label="Close navigation">
            <X size={20} weight="bold" />
          </button>
        </div>

        <nav className="flex flex-col gap-2" aria-label="Workspace navigation">
          <Link
            className={pathname === "/workspace" ? "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-[var(--surface-raised)] bg-[var(--surface-raised)] text-[var(--text)]" : "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-[var(--surface-raised)] text-[var(--muted)]"}
            href="/workspace"
            onClick={() => setMenuOpen(false)}
          >
            <SquaresFour size={19} weight="duotone" aria-hidden="true" />
            Overview
          </Link>

          {(user.role === "executive" || user.role === "care_manager") && <>
            <Link href="/workspace/care-settings" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-sm text-[var(--muted)] hover:bg-[var(--surface-raised)]">Agent Settings</Link>
            <Link href="/workspace/care-knowledge" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-sm text-[var(--muted)] hover:bg-[var(--surface-raised)]">Knowledge Base</Link>
          </>}
          {user.departments.some(department => ["customer_service", "finance", "sales"].includes(department)) && <Link href="/workspace/email" onClick={() => setMenuOpen(false)} className="rounded-xl px-3 py-3 text-body-medium text-text-secondary hover:bg-background-tertiary-default">Email Studio</Link>}
          {user.role === "executive" && <Link href="/workspace/members" aria-current={pathname === "/workspace/members" ? "page" : undefined} onClick={() => setMenuOpen(false)} className={cx("rounded-xl px-3 py-3 text-body-medium hover:bg-background-secondary-hover", pathname === "/workspace/members" ? "bg-background-secondary-default text-text-primary" : "text-text-secondary")}>Members</Link>}
          <p className="mt-5 px-3 text-xs text-[var(--muted)]">Departments</p>
          {departments.filter(department => department.status === "active" || department.id === "finance" || department.id === "sales").map((department) => {
            const href = `/workspace/departments/${department.slug}`;
            const active = pathname.startsWith(href);
            return (
              <Link
                className={active ? "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-[var(--surface-raised)] bg-[var(--surface-raised)] text-[var(--text)]" : "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm transition-colors hover:bg-[var(--surface-raised)] text-[var(--muted)]"}
                href={href}
                key={department.id}
                onClick={() => setMenuOpen(false)}
              >
                <DepartmentIcon id={department.id} size={19} />
                <span>{department.name}</span>
              </Link>
            );
          })}
          <div className="mt-4 rounded-xl border border-[var(--line)] p-3 text-xs leading-relaxed text-[var(--muted)] [&_strong]:mb-1 [&_strong]:block [&_strong]:text-[var(--text)]"><strong>Three working agents.</strong>Care, Collect, and Sales save governed work with human review where it matters.</div>
        </nav>

        <div className="mt-auto flex items-center gap-3 text-sm [&_span]:mt-1 [&_span]:block [&_span]:text-xs [&_span]:text-[var(--muted)]">
          <Buildings size={19} weight="duotone" aria-hidden="true" />
          <div>
            <strong>{user.company_name}</strong>
            <span>Seeded demo company</span>
          </div>
        </div>

        <div className="grid grid-cols-[32px_minmax(0,1fr)_24px] items-center gap-2 border-t border-[var(--line)] pt-5 [&_strong]:block [&_strong]:truncate [&_strong]:text-xs [&_span]:block [&_span]:truncate [&_span]:text-[10px] [&_span]:text-[var(--muted)]">
          <div className="grid size-8 place-items-center rounded-lg bg-[var(--surface-raised)] text-xs" aria-hidden="true">{initials}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.email}</span>
          </div>
          <button type="button" disabled={signingOut} onClick={signOut} aria-label="Sign out" title="Sign out">
            <SignOut size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
        {signOutError && <p role="alert">{signOutError}</p>}
      </aside>

      {menuOpen && <button className="fixed inset-0 z-30 bg-background-full/80 lg:hidden" tabIndex={-1} aria-hidden="true" onClick={closeNavigation} />}

      <div className="min-w-0">
        <header className="flex h-16 items-center gap-4 border-b border-[var(--line)] px-5 md:px-8">
          <button ref={menuToggle} className="p-2 lg:hidden" type="button" onClick={() => setMenuOpen(true)} aria-label="Open navigation" aria-expanded={menuOpen} aria-controls="workspace-navigation">
            <List size={21} weight="bold" />
          </button>
          <div className="flex items-center gap-3 text-xs text-[var(--muted)] [&_strong]:font-medium [&_strong]:text-[var(--text)]">
            <span>{context.section}</span>
            <CaretRight size={13} weight="bold" aria-hidden="true" />
            <strong>{context.page}</strong>
          </div>
          <div className="ml-auto hidden items-center gap-2 text-xs text-[var(--muted)] md:flex">
            <ShieldCheck size={15} weight="fill" aria-hidden="true" />
            <span>Governed as {user.role_label}</span>
          </div>
        </header>
        <div className="mx-auto max-w-7xl p-5 md:p-8">{requestedDepartment && !user.departments.includes(requestedDepartment.id) ? <main className="flex flex-col items-start gap-4 rounded-2xl border border-[var(--line)] p-8"><ShieldCheck size={28} /><h1>This department isn't available to your role.</h1><p>Your account can access {departments.map(item => item.name).join(", ")}.</p><Link href="/workspace">Return to your workspace</Link></main> : children}</div>
      </div>
    </div>
  );
}
