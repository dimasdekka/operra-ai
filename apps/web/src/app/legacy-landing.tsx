import Link from "next/link";
import { cx } from "@/utils/cx";
import {
  ArrowUpRight,
  Headset,
  PlugsConnected,
  ShieldCheck,
} from "@phosphor-icons/react/dist/ssr";
import GradientWaves from "@/features/landing/gradient-waves";
import DotField from "@/features/landing/dot-field";
import { ConversationPreview } from "@/features/landing/conversation-preview";
import { AgentCards } from "@/features/landing/agent-cards";
import { FadeContent } from "@/features/landing/fade-content";
import styles from "./landing.module.css";

export default function LegacyLandingPage() {
  return (
    <main className={styles.page} id="home">
      <div className={styles.heroBackdrop}>
        <div className={styles.pageDots} aria-hidden="true">
          <DotField
            dotRadius={2}
            dotSpacing={16}
            gradientFrom="rgba(200,228,215,0.45)"
            gradientTo="rgba(110,155,135,0.25)"
            glowColor="#182923"
            bulgeStrength={30}
          />
        </div>
        <a className={styles.skip} href="#product">
          Skip to product
        </a>
        <header className={styles.header}>
          <Link className={styles.wordmark} href="/" aria-label="Operra home">
            <span className={styles.logo}>o</span>operra
          </Link>
          <nav aria-label="Main navigation">
            <a href="#departments">Five agents</a>
            <a href="#proof">How it works</a>
          </nav>
          <Link className={styles.login} href="/login">
            Workspace
            <ArrowUpRight size={17} />
          </Link>
        </header>
        <section className={cx(styles.hero, "before:opacity-45!")}>
          <div className={styles.waves} aria-hidden="true">
            <GradientWaves
              horizonColor="#182923"
              waveColor="#6e9b87"
              crestColor="#d7e9df"
              speed={0.22}
              brightness={1.05}
              fogDepth={24}
              mouseInteraction={false}
              grainIntensity={0.025}
            />
          </div>
          <FadeContent className={styles.heroCopy}>
            <p className={styles.eyebrow}>OPERRA</p>
            <h1>
              One company.
              <br />
              <span>Five AI agents.</span>
            </h1>
            <p className={styles.description}>
              A shared AI workspace for customer service, recruitment, finance,
              sales, and procurement. Each team works on its own terms.
            </p>
            <div className={styles.actions}>
              <Link className={styles.primary} href="/demo">
                Try voice demo
                <ArrowUpRight size={18} />
              </Link>
              <a href="#departments">Explore the agents</a>
            </div>
          </FadeContent>
        </section>
      </div>
      <AgentCards />
      <section className={styles.product} id="product">
        <div className={styles.productCopy}>
          <h2>
            Five conversations.
            <br />
            Different jobs.
          </h2>
          <p className={styles.sectionCopy}>
            Explore voice scenarios for customers, candidates, buyers, and your
            team. Choose an agent or watch the examples rotate automatically.
          </p>
          <div className={styles.workflow}>
            <article>
              <Headset size={24} />
              <div>
                <h3>Start with a conversation</h3>
                <p>
                  A customer, candidate, or teammate brings a question. Each
                  agent follows its department’s purpose.
                </p>
              </div>
            </article>
            <article>
              <PlugsConnected size={24} />
              <div>
                <h3>Context for the right team</h3>
                <p>
                  Company knowledge and department records guide the work,
                  instead of one generic script for every team.
                </p>
              </div>
            </article>
            <article>
              <ShieldCheck size={24} />
              <div>
                <h3>People make the decisions</h3>
                <p>
                  Support escalations, hiring decisions, payment commitments,
                  and purchase approvals stay with the responsible team.
                </p>
              </div>
            </article>
          </div>
        </div>
        <ConversationPreview />
      </section>
      <section className={styles.proof} id="proof">
        <h2>
          Different teams.
          <br />
          <span>Shared company context.</span>
        </h2>
        <div className={styles.proofBody}>
          <p>
            The platform brings department-specific work into one company
            workspace. Employees see the areas their role allows, while
            customers can reach Care without signing in.
          </p>
          <div>
            <h3>Choose the workspace for your team</h3>
            <p>
              Explore Care support, Collect invoice follow-up, and Sales
              discovery with seeded company data. Recruit and Procure are
              planned. AI availability depends on server configuration; live
              calls for Collect and Sales run in the browser with staff review,
              not through outbound phone calls.
            </p>
            <Link href="/login">
              Open workspace
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
      </section>
      <footer className={styles.footer}>
        <Link className={styles.wordmark} href="#home">
          <span className={styles.logo}>o</span>operra
        </Link>
        <p>Built for the AssemblyAI Voice Agent Hackathon.</p>
        <a href="#home">Back to top</a>
      </footer>
    </main>
  );
}
