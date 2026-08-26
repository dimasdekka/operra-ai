import Image from "next/image";
import Link from "next/link";
import * as motion from "motion/react-client";
import {
  ArrowRight,
  ArrowsClockwise,
  Briefcase,
  Check,
  CheckCircle,
  ChatCircleDots,
  CurrencyDollar,
  Headphones,
  LockKey,
  Package,
  ShieldCheck,
  ShoppingCart,
  UsersThree,
  Waveform,
  Wrench,
} from "@phosphor-icons/react/dist/ssr";

import { DEPARTMENTS, STATUS_LABELS } from "@/lib/departments";
import { HeroOrbScene } from "@/features/landing/hero-orb-scene";
import { LandingMotionProvider } from "@/features/landing/landing-motion-provider";
import { LandingRail } from "@/features/landing/landing-rail";

const pricingPlans = [
  {
    name: "Pilot",
    eyebrow: "PROVE ONE WORKFLOW",
    price: "$500",
    suffix: "/month",
    description: "For one team validating Operra against a real operational use case.",
    features: [
      "1 department agent",
      "1 governed workflow",
      "Seeded integration sandbox",
      "Execution logs and activity feed",
    ],
    action: "Start a pilot",
  },
  {
    name: "Scale",
    eyebrow: "EXPAND WITH CONTROL",
    price: "$1,500",
    suffix: "/month",
    description: "For companies rolling proven workflows into multiple departments.",
    features: [
      "Up to 3 department agents",
      "Client system integrations",
      "Human handoff workflows",
      "Role-based workspaces",
      "Priority implementation support",
    ],
    action: "Choose Scale",
    featured: true,
  },
  {
    name: "Enterprise",
    eyebrow: "COMPANY-WIDE OPERATIONS",
    price: "Custom",
    suffix: "",
    description: "For regulated or high-volume operations requiring tailored controls.",
    features: [
      "Company-wide rollout",
      "SSO and advanced RBAC",
      "Custom deployment and SLA",
      "Advanced approvals and audit",
    ],
    action: "Talk to Operra",
  },
] as const;

const revealProps = {
  initial: { opacity: 0, y: 26 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: false, amount: 0.22 },
  transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] },
} as const;

function DepartmentIcon({ id, size = 20 }: { id: string; size?: number }) {
  const props = { size, weight: "duotone" as const, "aria-hidden": true };

  switch (id) {
    case "customer_service":
      return <Headphones {...props} />;
    case "recruitment":
      return <UsersThree {...props} />;
    case "finance":
      return <CurrencyDollar {...props} />;
    case "procurement":
      return <ShoppingCart {...props} />;
    default:
      return <Briefcase {...props} />;
  }
}

const care = DEPARTMENTS.find((department) => department.id === "customer_service")!;
const roadmapDepartments = DEPARTMENTS.filter(
  (department) => department.id !== "customer_service",
);

export default function LandingPage() {
  return (
    <LandingMotionProvider>
    <main className="lab-landing">
      <LandingRail />

      <div className="lab-site">
        <section className="lab-hero" id="home" aria-labelledby="lab-hero-title">
          <div className="lab-frame">
            <motion.header
              className="lab-header"
              initial={{ opacity: 0, y: -12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={{ duration: 0.7, delay: 0.08 }}
            >
              <p>
                OPERRA
                <span>AI OPERATING COMPANY</span>
              </p>
              <span className="lab-header-track" aria-hidden="true" />
              <p>
                ONE AI WORKFORCE
                <span>EVERY DEPARTMENT</span>
              </p>
            </motion.header>

            <div className="lab-canvas">
              <HeroOrbScene />

              <motion.p
                className="lab-hero-note"
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.3 }}
                transition={{ duration: 0.65, delay: 0.28 }}
              >
                CONVERSATIONS
                <span>BECOME COMPANY ACTIONS</span>
              </motion.p>

              <motion.h1
                id="lab-hero-title"
                initial={{ opacity: 0, x: 42 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{ duration: 0.9, delay: 0.34 }}
              >
                OPERRA
              </motion.h1>
            </div>

            <motion.footer
              className="lab-hero-footer"
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, amount: 0.3 }}
              transition={{ duration: 0.65, delay: 0.5 }}
            >
              <p>
                BREAK THE SILOS
                <span aria-hidden="true" />
              </p>
              <Link href="/login?v=role-picker">
                Product demo
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </Link>
              <p>VOICE TO ACTION</p>
            </motion.footer>
          </div>
        </section>

        <section className="lab-manifesto">
          <motion.p {...revealProps}>THE OPERATING LAYER</motion.p>
          <motion.h2 {...revealProps} transition={{ ...revealProps.transition, delay: 0.08 }}>
            Every team speaks a different language.
            <span>Operra moves them as one company.</span>
          </motion.h2>
          <motion.div
            className="lab-manifesto-orb"
            aria-hidden="true"
            initial={{ opacity: 0, scale: 0.92 }}
            whileInView={{
              opacity: 0.48,
              scale: 1,
              x: [0, -14, 8, 0],
              y: [0, -20, 7, 0],
              rotate: [0, -2, 1, 0],
            }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{
              opacity: { duration: 0.7 },
              scale: { duration: 0.8 },
              x: { duration: 16, ease: "easeInOut", repeat: Infinity },
              y: { duration: 16, ease: "easeInOut", repeat: Infinity },
              rotate: { duration: 16, ease: "easeInOut", repeat: Infinity },
            }}
          >
            <Image src="/images/operra-lab-sphere.png" alt="" width={768} height={768} />
          </motion.div>
        </section>

        <section className="lab-platform" id="platform">
          <motion.header className="lab-section-header" {...revealProps}>
            <p>OPERRA CORE</p>
            <span>FROM CONVERSATION TO CONTROLLED EXECUTION</span>
          </motion.header>

          <motion.h2 {...revealProps} transition={{ ...revealProps.transition, delay: 0.06 }}>
            INTENT BECOMES ACTION
          </motion.h2>

          <div className="lab-action-system">
            <motion.article {...revealProps} transition={{ ...revealProps.transition, delay: 0 }}>
              <Waveform size={25} weight="duotone" aria-hidden="true" />
              <p>UNDERSTAND</p>
              <h3>Natural conversation</h3>
              <span>Voice and chat meet the same company context.</span>
            </motion.article>
            <motion.article {...revealProps} transition={{ ...revealProps.transition, delay: 0.08 }}>
              <Wrench size={25} weight="duotone" aria-hidden="true" />
              <p>EXECUTE</p>
              <h3>Permissioned tools</h3>
              <span>Each department controls what its agent can do.</span>
            </motion.article>
            <motion.article {...revealProps} transition={{ ...revealProps.transition, delay: 0.16 }}>
              <ShieldCheck size={25} weight="duotone" aria-hidden="true" />
              <p>PROVE</p>
              <h3>Audited outcomes</h3>
              <span>Every execution is visible in the live workspace.</span>
            </motion.article>
          </div>
        </section>

        <section className="lab-care" id="care-proof">
          <motion.header className="lab-section-header lab-section-header-light" {...revealProps}>
            <p>VALIDATED VERTICAL SLICE</p>
            <span>LIVE AND TESTED</span>
          </motion.header>

          <div className="lab-care-layout">
            <motion.div className="lab-care-copy" {...revealProps}>
              <span className="lab-care-status">
                <CheckCircle size={16} weight="fill" aria-hidden="true" />
                Customer Service
              </span>
              <h2>OPERRA CARE</h2>
              <p>{care.description}</p>
              <Link href="/care/novatech">
                Open public Care
                <ArrowRight size={17} weight="bold" aria-hidden="true" />
              </Link>
            </motion.div>

            <motion.div
              className="lab-care-trace"
              aria-label="Validated Operra Care workflow"
              {...revealProps}
              transition={{ ...revealProps.transition, delay: 0.1 }}
            >
              <div className="lab-care-step">
                <span className="lab-care-step-index">01</span>
                <span className="lab-care-step-icon" aria-hidden="true">
                  <ChatCircleDots size={21} weight="duotone" />
                </span>
                <div className="lab-care-step-copy">
                  <small>Customer intent</small>
                  <strong>“Where is my refund?”</strong>
                </div>
                <span className="lab-care-step-state">Voice input</span>
              </div>
              <div className="lab-care-step">
                <span className="lab-care-step-index">02</span>
                <span className="lab-care-step-icon" aria-hidden="true">
                  <Package size={21} weight="duotone" />
                </span>
                <div className="lab-care-step-copy">
                  <small>Order lookup</small>
                  <code>get_order()</code>
                </div>
                <span className="lab-care-step-state">Order verified</span>
              </div>
              <div className="lab-care-step">
                <span className="lab-care-step-index">03</span>
                <span className="lab-care-step-icon" aria-hidden="true">
                  <ArrowsClockwise size={21} weight="duotone" />
                </span>
                <div className="lab-care-step-copy">
                  <small>Refund lookup</small>
                  <code>get_refund_status()</code>
                </div>
                <span className="lab-care-step-state">Status retrieved</span>
              </div>
              <div className="lab-care-step lab-care-step-result">
                <span className="lab-care-step-index">04</span>
                <span className="lab-care-step-icon" aria-hidden="true">
                  <CheckCircle size={21} weight="fill" />
                </span>
                <div className="lab-care-step-copy">
                  <small>Resolved response</small>
                  <strong>Answer delivered</strong>
                </div>
                <span className="lab-care-step-state">Logged live</span>
              </div>
            </motion.div>
          </div>
        </section>

        <section className="lab-departments" id="departments">
          <motion.header className="lab-section-header lab-section-header-dark" {...revealProps}>
            <p>DEPARTMENT AGENTS</p>
            <span>CONTROLLED ROLLOUT</span>
          </motion.header>

          <motion.div className="lab-department-heading" {...revealProps}>
            <h2>ONE CORE.<br />FOCUSED AGENTS.</h2>
            <p>Operra expands only after each department workflow is reliable and approved.</p>
          </motion.div>

          <div className="lab-department-list">
            {roadmapDepartments.map((department, index) => (
              <motion.article
                key={department.id}
                {...revealProps}
                transition={{ ...revealProps.transition, delay: index * 0.07 }}
              >
                <span className="lab-department-icon">
                  <DepartmentIcon id={department.id} size={23} />
                </span>
                <strong>{department.name}</strong>
                <span>{department.agent}</span>
                <small>{STATUS_LABELS[department.status]}</small>
              </motion.article>
            ))}
          </div>
        </section>

        <section className="lab-pricing" id="pricing">
          <motion.header className="lab-section-header" {...revealProps}>
            <p>COMMERCIAL PLANS</p>
            <span>START WITH ONE WORKFLOW. EXPAND AFTER IT WORKS.</span>
          </motion.header>

          <motion.div className="lab-pricing-heading" {...revealProps}>
            <p>PRICING / 2026</p>
            <h2>BUY THE OUTCOME.<br />NOT ANOTHER BOT.</h2>
            <span>
              Launch pricing for early Operra partners. One-time implementation is scoped separately
              after the system review.
            </span>
          </motion.div>

          <div className="lab-pricing-grid">
            {pricingPlans.map((plan, index) => {
              const featured = "featured" in plan && plan.featured;

              return (
                <motion.article
                  className={featured ? "lab-price-card lab-price-card-featured" : "lab-price-card"}
                  key={plan.name}
                  {...revealProps}
                  transition={{ ...revealProps.transition, delay: index * 0.09 }}
                  whileHover={{ y: -7 }}
                >
                  <div className="lab-price-card-topline">
                    <span>{plan.eyebrow}</span>
                    <small>0{index + 1}</small>
                  </div>
                  <h3>{plan.name}</h3>
                  <p>{plan.description}</p>
                  <div className="lab-price">
                    {plan.price !== "Custom" ? <small>Starting at</small> : <small>Tailored contract</small>}
                    <strong>{plan.price}</strong>
                    {plan.suffix ? <span>{plan.suffix}</span> : null}
                  </div>
                  <ul>
                    {plan.features.map((feature) => (
                      <li key={feature}>
                        <Check size={15} weight="bold" aria-hidden="true" />
                        {feature}
                      </li>
                    ))}
                  </ul>
                  <Link href="/login?v=role-picker">
                    {plan.action}
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  </Link>
                </motion.article>
              );
            })}
          </div>

          <motion.p className="lab-pricing-note" {...revealProps}>
            USD · billed monthly · pilot terms are finalized during onboarding
          </motion.p>
        </section>

        <section className="lab-governance" id="governance">
          <motion.header className="lab-section-header" {...revealProps}>
            <p>COMMERCIAL TRUST</p>
            <span>BUILT FOR REAL COMPANY WORK</span>
          </motion.header>

          <div className="lab-governance-grid">
            <motion.div {...revealProps}>
              <LockKey size={34} weight="duotone" aria-hidden="true" />
              <h2>INTELLIGENCE WITH ACCOUNTABILITY.</h2>
            </motion.div>
            <motion.ol {...revealProps} transition={{ ...revealProps.transition, delay: 0.1 }}>
              <li>
                <span>ACCESS</span>
                <strong>Role based workspaces</strong>
                <p>Employees see only the departments and data their account can access.</p>
              </li>
              <li>
                <span>EXECUTION</span>
                <strong>Permissioned tools</strong>
                <p>Agents call only capabilities approved for their department.</p>
              </li>
              <li>
                <span>EVIDENCE</span>
                <strong>Complete audit logs</strong>
                <p>Inputs, results, status, and duration are captured for every tool execution.</p>
              </li>
            </motion.ol>
          </div>
        </section>

        <section className="lab-final-cta">
          <motion.div {...revealProps}>
            <p>WORKING PRODUCT DEMO</p>
            <h2>SEE THE COMPANY MOVE.</h2>
          </motion.div>
          <motion.div {...revealProps} transition={{ ...revealProps.transition, delay: 0.12 }}>
            <Link href="/login?v=role-picker">
              Product demo
              <ArrowRight size={18} weight="bold" aria-hidden="true" />
            </Link>
          </motion.div>
        </section>

        <motion.footer className="lab-footer" {...revealProps}>
          <span>OPERRA AI</span>
          <p>One AI workforce. Every department.</p>
          <span>2026</span>
        </motion.footer>
      </div>
    </main>
    </LandingMotionProvider>
  );
}
