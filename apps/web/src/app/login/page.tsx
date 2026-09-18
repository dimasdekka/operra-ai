"use client";

import type { DemoAccountSummary } from "@operra/contracts";
import { ArrowLeft, ArrowRight, Eye, EyeSlash, Headset, ShieldCheck } from "@phosphor-icons/react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/base/buttons/button";
import { useAuth } from "@/features/auth/auth-provider";
import { workspaceDestination } from "@/features/auth/destination";
import { getDemoAccounts } from "@/lib/api-client";


export default function LoginPage() {
  const router = useRouter();
  const reducedMotion = useReducedMotion();
  const { login, logout, user, loading } = useAuth();
  const submitting = useRef(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [accounts, setAccounts] = useState<DemoAccountSummary[]>([]);
  const [demoPassword, setDemoPassword] = useState("");
  const [demoOpen, setDemoOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  useEffect(() => {
    if (pending && !loading && user) router.replace(workspaceDestination(user, new URLSearchParams(window.location.search).get("next")));
  }, [pending, loading, user, router]);

  async function loadDemo() {
    setDemoOpen(true); setDemoLoading(true); setDemoError(null);
    try { const data = await getDemoAccounts(); setAccounts(data.accounts); setDemoPassword(data.password); }
    catch (caught) { setDemoError(caught instanceof Error ? caught.message : "Could not load demo accounts."); }
    finally { setDemoLoading(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || loading) return;
    submitting.current = true;
    setPending(true); setError(null);
    try {
      await login(email.trim(), password);
      // The effect navigates only after the auth context has committed the user.
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Sign in failed. Please try again.");
      submitting.current = false; setPending(false);
    }
  }

  return <main className="grid min-h-dvh bg-[var(--canvas)] text-[var(--text)] lg:grid-cols-[0.9fr_1.1fr] [&_button]:cursor-pointer [&_button:disabled]:opacity-50 [&_:focus-visible]:outline-2 [&_:focus-visible]:outline-offset-4 [&_:focus-visible]:outline-[var(--text)]">
    <section className="sticky top-0 h-dvh hidden flex-col justify-between border-r border-[var(--line)] bg-[var(--surface)] p-12 lg:flex xl:p-16">
      <Link className="flex items-center gap-3 text-3xl font-semibold tracking-tight [&>span]:grid [&>span]:size-9 [&>span]:place-items-center [&>span]:rounded-xl [&>span]:border [&>span]:border-[var(--line-strong)]" href="/"><span>O</span> operra</Link>
      <div className="max-w-lg space-y-6 [&_h1]:text-5xl [&_h1]:leading-tight [&_h1]:tracking-tight [&_p]:text-base [&_p]:leading-relaxed [&_p]:text-[var(--muted)]"><span className="text-xs tracking-widest text-[var(--muted)]">YOUR COMPANY. CONNECTED.</span><h1>Good conversations.<br />Real outcomes.</h1><p>One place for your team, your AI agents, and the work that moves your company forward.</p></div>
      <div className="flex items-center gap-4 text-xs leading-relaxed text-[var(--muted)]"><ShieldCheck size={24} /><p>Your workspace follows your role.<br /><span>Your team stays in control.</span></p></div>
    </section>
    <section className="flex min-h-dvh flex-col px-6 py-8 md:px-12">
      <Link className="flex w-fit items-center gap-2 text-xs text-[var(--muted)]" href="/"><ArrowLeft size={16} /> Back to home</Link>
      <div className="mx-auto w-full max-w-md flex-1 pt-12 pb-10 lg:pt-24 [&_header]:mb-8 [&_h2]:text-3xl [&_h2]:tracking-tight [&_header_p]:mt-3 [&_header_p]:text-sm [&_header_p]:text-[var(--muted)] [&_form]:flex [&_form]:flex-col [&_label]:mb-2 [&_label]:text-xs [&_label]:font-medium [&_input]:h-12 [&_input]:w-full [&_input]:rounded-xl [&_input]:border [&_input]:border-[var(--line)] [&_input]:bg-[var(--surface)] [&_input]:px-4 [&_input]:text-sm [&_input]:text-[var(--text)] [&_input]:outline-none [&_input:focus]:border-[var(--muted)] [&_input[name=email]]:mb-5">
        <header><h2>Welcome back.</h2><p>Sign in to your company workspace.</p></header>
        {user && !pending ? <section className="flex flex-col gap-4 rounded-3xl border border-border-button-default bg-background-primary-default p-6 text-body-regular text-text-primary">
          <p>You are signed in as <strong>{user.name}</strong>.</p><p className="text-body-regular text-text-secondary">{user.company_name} · {user.role_label}</p>
          <Button onClick={() => setPending(true)}>Continue to workspace</Button>
          <Button variant="secondary" onClick={async () => { try { await logout(); } catch { setError("Could not sign out. Please try again."); } }}>Use another account</Button>
          {error && <p role="alert" className="text-body-regular text-text-error-primary">{error}</p>}
        </section> : <form onSubmit={submit} aria-busy={pending || loading}>
          <label htmlFor="email">Work email</label><input id="email" type="email" name="email" autoComplete="username" placeholder="you@company.com" required value={email} onChange={e => setEmail(e.target.value)} disabled={pending} />
          <label htmlFor="password">Password</label><div className="relative [&_input]:pr-12 [&_button]:absolute [&_button]:right-4 [&_button]:top-4 [&_button]:text-[var(--muted)]"><input id="password" name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" required value={password} onChange={e => setPassword(e.target.value)} disabled={pending} /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>{showPassword ? <EyeSlash size={19} /> : <Eye size={19} />}</button></div>
          {error && <p className="mt-4 rounded-xl border border-[var(--line-strong)] p-3 text-sm" role="alert">{error}</p>}
          <Button className="mt-6 h-12" disabled={pending || loading} type="submit">{loading ? "Checking your session…" : pending ? user ? "Opening workspace…" : "Signing in…" : "Sign in"}</Button>
          {pending && <p role="status" className="mt-3 text-body-regular text-text-secondary">Please wait. Your workspace is opening.</p>}
        </form>}
        <div className="mt-6" hidden={!!user || pending}>
          <button className="w-full text-center text-xs text-[var(--muted)] [&_strong]:text-[var(--text)]" type="button" aria-expanded={demoOpen} aria-controls="demo-accounts" onClick={() => demoOpen ? setDemoOpen(false) : void loadDemo()}>Exploring Operra? <strong>Try a demo account</strong></button>
          <AnimatePresence initial={false}>
          {demoOpen && <motion.div key="demo-accounts" initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: reducedMotion ? 0 : 0.25, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
          <div id="demo-accounts" className="mt-4 max-h-64 space-y-3 overflow-y-auto overscroll-contain rounded-xl border border-[var(--line)] p-4 text-xs text-[var(--muted)]">
            <p>NovaTech sandbox. Select an account to fill the form, then sign in. Demo data only.</p>
            {demoLoading && <p role="status">Loading accounts…</p>}
            {demoError && <div role="alert"><p>{demoError}</p><button type="button" onClick={() => void loadDemo()}>Retry</button></div>}
            {!demoLoading && accounts.map(account => <button key={account.email} className="flex w-full items-center justify-between rounded-lg bg-[var(--surface)] p-3 text-left text-[var(--text)] [&_small]:mt-1 [&_small]:block [&_small]:text-[var(--muted)]" type="button" disabled={pending} aria-pressed={email === account.email} onClick={() => { setEmail(account.email); setPassword(demoPassword); setError(null); }}><span>{account.name}<small>{account.role_label}</small></span><ArrowRight size={15} /></button>)}
          </div>
          </motion.div>}
          </AnimatePresence>
        </div>
        <Link className="mt-8 flex items-center gap-3 border-t border-[var(--line)] pt-6 text-xs text-[var(--muted)] [&_span]:flex-1 [&_strong]:mt-1 [&_strong]:block [&_strong]:font-normal [&_strong]:text-[var(--text)]" href="/care/novatech"><Headset size={19} /><span>Need help with an order?<strong>Talk to NovaTech support. No login needed.</strong></span><ArrowRight size={16} /></Link>
      </div>
      <p className="text-center text-xs text-[var(--muted)]">Operra workspace access is managed by your company.</p>
    </section>
  </main>;
}
