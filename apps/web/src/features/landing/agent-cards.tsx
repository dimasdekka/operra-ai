"use client";
import CardSwap, { Card } from "./card-swap";
import styles from "../../app/landing.module.css";
const agents = [
  [
    "Care",
    "Customer service",
    "Order updates, refund answers, and a handoff to your support team.",
    "Demo available",
  ],
  [
    "Recruit",
    "Human resources",
    "Structured first-round interviews and candidate summaries for your hiring team to review.",
    "Planned",
  ],
  [
    "Collect",
    "Finance",
    "Review overdue invoices, record payment commitments, and request Finance follow-up.",
    "Workspace preview",
  ],
  [
    "Procure",
    "Procurement",
    "Organize purchase requests and vendor quotes for review.",
    "Planned",
  ],
  [
    "Sales",
    "Sales",
    "Turn discovery notes into reviewed lead qualifications and an internal follow-up request.",
    "Workspace preview",
  ],
];
export function AgentCards() {
  return (
    <section
      className={styles.roadmap}
      id="departments"
      aria-labelledby="roadmap-title"
    >
      <div>
        <h2 id="roadmap-title">
          Built around
          <br />
          your departments.
        </h2>
        <p>
          Not a single workflow everyone has to follow. Five specialist agents,
          each with a distinct job and a workspace for its team.
        </p>
        <ul>
          {agents.map(([name, department, description, status]) => (
            <li key={name}>
              <span>
                {name} <small>{department}</small>
                <span className="mt-2 block max-w-md text-body-2-regular text-text-secondary">
                  {description}
                </span>
              </span>
              <small className="shrink-0">{status}</small>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.cardStage} aria-hidden="true">
        <div className="select-none pointer-events-none">
          <CardSwap
            width={340}
            height={260}
            cardDistance={28}
            verticalDistance={34}
            delay={4000}
            easing="linear"
            skewAmount={3}
          >
            {agents.map(([name, department, description, status]) => (
              <Card key={name}>
                <small>{department}</small>
                <div>
                  <h3>Operra {name}</h3>
                  <p>{description}</p>
                </div>
                <footer>
                  <span>{status}</span>
                  <span>
                    0{agents.findIndex((agent) => agent[0] === name) + 1} / 05
                  </span>
                </footer>
              </Card>
            ))}
          </CardSwap>
        </div>
      </div>
    </section>
  );
}
