"use client";

import type { DemoAccountSummary } from "@operra/contracts";
import {
  ArrowLeft,
  ArrowRight,
  Buildings,
  CheckCircle,
  Headset,
  ShieldCheck,
  WarningCircle,
} from "@phosphor-icons/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";

import { useAuth } from "@/features/auth/auth-provider";
import { getDemoAccounts } from "@/lib/api-client";
import { getDepartmentById } from "@/lib/departments";

function initials(name: string): string {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("");
}

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [accounts, setAccounts] = useState<DemoAccountSummary[]>([]);
  const [demoPassword, setDemoPassword] = useState("operra-demo");
  const [selectedEmail, setSelectedEmail] = useState("");
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadAccounts = useCallback(async () => {
    setAccountsLoading(true);
    setError(null);
    try {
      const response = await getDemoAccounts();
      setAccounts(response.accounts);
      setDemoPassword(response.password);
      setSelectedEmail(
        (current) =>
          current ||
          response.accounts.find((account) => account.role === "care_manager")?.email ||
          response.accounts[0]?.email ||
          "",
      );
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "Could not connect to the Operra demo.",
      );
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const selectedAccount = useMemo(
    () => accounts.find((account) => account.email === selectedEmail),
    [accounts, selectedEmail],
  );

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedAccount) return;
    setSigningIn(true);
    setError(null);
    try {
      await login(selectedAccount.email, demoPassword);
      router.push("/workspace");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed.");
    } finally {
      setSigningIn(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-context">
        <Link className="back-link" href="/">
          <ArrowLeft size={17} weight="bold" aria-hidden="true" />
          Back to Operra
        </Link>
        <div className="login-context-copy">
          <div className="landing-brand">
            <span className="brand-mark" aria-hidden="true">O</span>
            <span className="brand-name">OPERRA</span>
          </div>
          <span className="login-context-kicker">NovaTech product sandbox</span>
          <h1>Try Operra from the inside.</h1>
          <p>Enter as a real company role. Operra reveals only the departments, agents, and tools that person can use.</p>
        </div>
        <div className="login-trust">
          <ShieldCheck size={20} weight="duotone" aria-hidden="true" />
          <div>
            <strong>Safe product sandbox</strong>
            <span>Seeded data. Signed sessions. No production systems connected.</span>
          </div>
        </div>
      </section>

      <section className="login-form-section">
        <form className="login-form role-login-form" onSubmit={submit}>
          <div className="login-form-heading">
            <span className="login-icon" aria-hidden="true">
              <Buildings size={23} weight="duotone" />
            </span>
            <div>
              <h2>Choose a demo role</h2>
              <p>Customer Experience Manager opens the working Care workflow.</p>
            </div>
          </div>

          {accountsLoading && (
            <div className="role-picker-loading" aria-label="Loading demo roles">
              <span />
              <span />
              <span />
            </div>
          )}

          {!accountsLoading && accounts.length > 0 && (
            <div className="role-picker" role="group" aria-label="Choose a NovaTech role">
              {accounts.map((account) => {
                const selected = account.email === selectedEmail;
                const accessLabel =
                  account.role === "care_manager"
                    ? "Care workflow · Live"
                    : account.departments.length === 5
                    ? "All departments"
                    : getDepartmentById(account.departments[0]).name;
                return (
                  <button
                    className={selected ? "role-option role-option-selected" : "role-option"}
                    type="button"
                    key={account.email}
                    aria-pressed={selected}
                    onClick={() => setSelectedEmail(account.email)}
                  >
                    <span className="role-avatar" aria-hidden="true">{initials(account.name)}</span>
                    <span className="role-option-copy">
                      <strong>{account.name}</strong>
                      <span>{account.role_label}</span>
                    </span>
                    <span className="role-access-label">{accessLabel}</span>
                    <CheckCircle size={18} weight={selected ? "fill" : "regular"} aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}

          {selectedAccount && (
            <div className="selected-role-summary" aria-live="polite">
              <div>
                <span>Signed role session</span>
                <strong>{selectedAccount.role_label}</strong>
              </div>
              <div className="access-list" aria-label="Department access">
                {selectedAccount.departments.map((departmentId) => (
                  <span key={departmentId}>
                    <CheckCircle size={14} weight="fill" aria-hidden="true" />
                    {getDepartmentById(departmentId).name}
                  </span>
                ))}
              </div>
            </div>
          )}

          {error && (
            <div className="login-error" role="alert">
              <WarningCircle size={18} weight="fill" aria-hidden="true" />
              <span>{error}</span>
              {accounts.length === 0 && (
                <button type="button" onClick={() => void loadAccounts()}>
                  Try again
                </button>
              )}
            </div>
          )}

          <button
            className="primary-button login-submit"
            type="submit"
            disabled={signingIn || !selectedAccount}
          >
            {signingIn
              ? "Opening workspace..."
              : `Continue as ${selectedAccount?.name.split(" ")[0] ?? "selected role"}`}
            {!signingIn && <ArrowRight size={18} weight="bold" aria-hidden="true" />}
          </button>

          <div className="demo-entry-note">
            <Headset size={16} weight="duotone" aria-hidden="true" />
            <span>For the live product proof, continue as Raka Pratama.</span>
          </div>
        </form>
      </section>
    </main>
  );
}
