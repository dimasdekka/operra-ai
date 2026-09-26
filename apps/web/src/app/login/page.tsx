"use client";

import type { DemoAccountSummary } from "@operra/contracts";
import {
  RiArrowLeftLine,
  RiArrowRightLine,
  RiCustomerService2Line,
  RiShieldCheckLine,
} from "@remixicon/react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AuthCard } from "@/components/application/auth/auth-card";
import { Button } from "@/components/base/buttons/button";
import { OperraBrand } from "@/components/operra-brand";
import SoftAurora from "@/components/ui/soft-aurora";
import { useAuth } from "@/features/auth/auth-provider";
import { workspaceDestination } from "@/features/auth/destination";
import { getDemoAccounts } from "@/lib/api-client";

export default function LoginPage() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { login, logout, user, loading } = useAuth();
  const submitting = useRef(false);
  const [selectedEmail, setSelectedEmail] = useState("");
  const [selectedPassword, setSelectedPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<DemoAccountSummary[]>([]);
  const [demoPassword, setDemoPassword] = useState("");
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  useEffect(() => {
    if (pending && !loading && user) {
      router.replace(
        workspaceDestination(user, new URLSearchParams(window.location.search).get("next")),
      );
    }
  }, [pending, loading, user, router]);

  async function loadDemo() {
    setDemoOpen(true);
    setDemoLoading(true);
    setDemoError(null);
    try {
      const data = await getDemoAccounts();
      setAccounts(data.accounts);
      setDemoPassword(data.password);
    } catch (caught) {
      setDemoError(caught instanceof Error ? caught.message : "Could not load demo accounts.");
    } finally {
      setDemoLoading(false);
    }
  }

  async function submit(data: FormData) {
    if (submitting.current || loading) return;
    const email = String(data.get("email") ?? "").trim();
    const password = String(data.get("password") ?? "");
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      await login(email, password);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed. Please try again.");
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <main className="operra-editorial grid min-h-dvh bg-background-primary-default text-text-primary lg:h-dvh lg:overflow-hidden lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden min-h-dvh overflow-hidden border-r border-separator-border bg-background-secondary-default p-12 lg:flex lg:flex-col lg:justify-between xl:p-16">
        <OperraBrand className="relative z-10" />

        <div className="relative z-10 max-w-xl">
          <p className="text-caption-1-semibold uppercase tracking-[0.14em] text-text-secondary">
            Your company, connected
          </p>
          <h1 className="editorial-section mt-6 max-w-lg">
            Good conversations.<br />Real outcomes.
          </h1>
          <p className="mt-6 max-w-md text-headline-regular text-text-secondary">
            Voice agents, company knowledge, and human review in one shared workspace.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-body-regular text-text-secondary">
          <RiShieldCheckLine className="size-6 shrink-0 text-foreground-icon-primary" aria-hidden="true" />
          <p>Your workspace follows your role. Your team stays in control.</p>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 opacity-75" aria-hidden="true">
          <SoftAurora
            lightMode
            color1="var(--ribbon-blue)"
            color2="var(--ribbon-gold)"
            brightness={0.54}
            scale={0.82}
            noiseFrequency={1.2}
            noiseAmplitude={2.1}
            bandSpread={0.82}
            layerOffset={4}
            speed={0.3}
            enableMouseInteraction={false}
          />
        </div>
      </section>

      <section className="flex min-h-dvh flex-col bg-background-primary-default px-5 py-6 sm:px-8 lg:h-dvh lg:overflow-y-auto lg:overscroll-contain lg:px-12 lg:py-8">
        <div className="flex items-center justify-between">
          <OperraBrand className="lg:hidden" markClassName="size-9" />
          <Link
            className="ml-auto inline-flex items-center gap-2 text-body-medium text-text-secondary transition-colors duration-150 hover:text-text-primary"
            href="/"
          >
            <RiArrowLeftLine className="size-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
          {user && !pending ? (
            <section className="flex flex-col gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-7 shadow-xs">
              <OperraBrand compact markClassName="size-12" />
              <div className="flex flex-col gap-2">
                <h1 className="text-title-1-medium">Welcome back, {user.name}.</h1>
                <p className="text-body-regular text-text-secondary">
                  {user.company_name} · {user.role_label}
                </p>
              </div>
              <Button className="h-12 rounded-full" onClick={() => setPending(true)}>
                Continue to workspace
              </Button>
              <Button
                variant="secondary"
                className="h-12 rounded-full"
                onClick={async () => {
                  try {
                    await logout();
                  } catch {
                    setError("Could not sign out. Please try again.");
                  }
                }}
              >
                Use another account
              </Button>
              {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
            </section>
          ) : (
            <>
              <AuthCard
                key={`${selectedEmail}:${selectedPassword}`}
                title="Welcome back."
                description="Sign in to your company workspace."
                logo={<OperraBrand compact markClassName="size-12" />}
                providers={[]}
                showRemember={false}
                showSwitch={false}
                defaultEmail={selectedEmail}
                defaultPassword={selectedPassword}
                onSubmit={(data) => void submit(data)}
                isSubmitting={pending || loading}
                submitLabel={loading ? "Checking your session..." : pending ? "Opening workspace..." : "Sign in"}
                error={error}
                className="max-w-md border-separator-border shadow-sm"
              />

              <div className="mt-6" hidden={pending}>
                <button
                  className="w-full text-center text-body-regular text-text-secondary transition-colors duration-150 hover:text-text-primary"
                  type="button"
                  aria-expanded={demoOpen}
                  aria-controls="demo-accounts"
                  onClick={() => demoOpen ? setDemoOpen(false) : void loadDemo()}
                >
                  Exploring Operra? <strong className="text-body-medium text-text-primary">Try a demo account</strong>
                </button>

                <AnimatePresence initial={false}>
                  {demoOpen && (
                    <motion.div
                      key="demo-accounts"
                      initial={reducedMotion ? false : { height: 0, opacity: 0, y: -8 }}
                      animate={{ height: "auto", opacity: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, y: -6 }}
                      transition={{ duration: reducedMotion ? 0 : 0.28, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div id="demo-accounts" className="mt-4 max-h-72 space-y-3 overflow-y-auto overscroll-contain rounded-3xl border border-border-button-default bg-background-secondary-default p-4">
                        <p className="text-caption-1-regular text-text-secondary">
                          NovaTech sandbox. Select an account, then sign in. Demo data only.
                        </p>
                        {demoLoading && <p role="status" className="text-body-regular text-text-secondary">Loading accounts...</p>}
                        {demoError && (
                          <div className="flex items-center justify-between gap-3" role="alert">
                            <p className="text-body-regular text-text-error-primary">{demoError}</p>
                            <Button size="small" variant="secondary" type="button" onClick={() => void loadDemo()}>Retry</Button>
                          </div>
                        )}
                        {!demoLoading && accounts.map((account) => (
                          <button
                            key={account.email}
                            className="flex w-full items-center justify-between gap-4 rounded-2xl bg-background-primary-default p-4 text-left transition-colors duration-150 hover:bg-background-tertiary-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring"
                            type="button"
                            disabled={pending}
                            aria-pressed={selectedEmail === account.email}
                            onClick={() => {
                              setSelectedEmail(account.email);
                              setSelectedPassword(demoPassword);
                              setDemoOpen(false);
                              setError(null);
                            }}
                          >
                            <span className="min-w-0">
                              <strong className="block truncate text-body-medium text-text-primary">{account.name}</strong>
                              <small className="mt-1 block truncate text-caption-1-regular text-text-secondary">{account.role_label}</small>
                              <small className="mt-1 block truncate text-caption-1-regular text-text-tertiary">{account.email}</small>
                            </span>
                            <RiArrowRightLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <Link
                className="mt-8 flex items-center gap-4 border-t border-separator-border pt-6 text-body-regular text-text-secondary transition-colors duration-150 hover:text-text-primary"
                href="/care/novatech"
              >
                <RiCustomerService2Line className="size-5 shrink-0" aria-hidden="true" />
                <span className="flex-1">
                  Need help with an order?
                  <strong className="mt-1 block text-body-medium text-text-primary">Talk to NovaTech support. No login needed.</strong>
                </span>
                <RiArrowRightLine className="size-4 shrink-0" aria-hidden="true" />
              </Link>
            </>
          )}
        </div>

        <p className="text-center text-caption-1-regular text-text-tertiary">
          Operra workspace access is managed by your company.
        </p>
      </section>
    </main>
  );
}
