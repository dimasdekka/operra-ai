"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  Cube,
  CurrencyDollar,
  Headphones,
  House,
  ShieldCheck,
} from "@phosphor-icons/react";

const NAV_ITEMS = [
  { id: "home", label: "Home", index: "01", Icon: House },
  { id: "platform", label: "Core", index: "02", Icon: Cube },
  { id: "care-proof", label: "Care", index: "03", Icon: Headphones },
  { id: "pricing", label: "Pricing", index: "04", Icon: CurrencyDollar },
  { id: "governance", label: "Trust", index: "05", Icon: ShieldCheck },
] as const;

export function LandingRail() {
  const [activeSection, setActiveSection] = useState<string>("home");

  useEffect(() => {
    const sections = NAV_ITEMS.map(({ id }) => document.getElementById(id)).filter(
      (section): section is HTMLElement => Boolean(section),
    );

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        if (visible?.target.id) setActiveSection(visible.target.id);
      },
      { rootMargin: "-32% 0px -52% 0px", threshold: [0, 0.05, 0.2, 0.45] },
    );

    sections.forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);

  return (
    <motion.aside
      className="lab-rail"
      aria-label="Landing page navigation"
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
    >
      <Link className="lab-rail-brand" href="#home" aria-label="Operra home">
        <span>OP</span>
        <i aria-hidden="true" />
      </Link>

      <nav className="lab-rail-nav">
        {NAV_ITEMS.map(({ id, label, index, Icon }) => {
          const active = activeSection === id;

          return (
            <a
              className={active ? "lab-rail-link lab-rail-link-active" : "lab-rail-link"}
              href={`#${id}`}
              aria-label={`${index} ${label}`}
              aria-current={active ? "page" : undefined}
              key={id}
            >
              {active ? <motion.span className="lab-rail-active-mark" layoutId="rail-active" /> : null}
              <span className="lab-rail-icon" aria-hidden="true">
                <Icon size={18} weight={active ? "fill" : "duotone"} />
              </span>
              <span className="lab-rail-copy">
                <small>{index}</small>
                <strong>{label}</strong>
              </span>
            </a>
          );
        })}
      </nav>

      <div className="lab-rail-foot">
        <span className="lab-rail-status">
          <i aria-hidden="true" />
          System live
        </span>
        <Link className="lab-rail-demo" href="/login?v=role-picker">
          Demo
        </Link>
      </div>
    </motion.aside>
  );
}
