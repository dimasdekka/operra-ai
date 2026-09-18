"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";

const scenes = [
  {
    name: "Care",
    department: "Customer service",
    status: "Demo available",
    question: "Has my refund been processed?",
    answer:
      "Your refund is processing. I can explain the next steps or ask the support team to review it.",
    outcome: "Order checked. Refund status explained.",
  },
  {
    name: "Recruit",
    department: "Human resources",
    status: "Planned concept",
    question: "I led the launch with a team of four engineers.",
    answer:
      "What was the hardest decision you made, and how did you measure the result?",
    outcome: "Interview evidence organized for a human hiring decision.",
  },
  {
    name: "Collect",
    department: "Finance",
    status: "Workspace preview",
    question: "We can pay on Friday, but the PO number needs checking.",
    answer:
      "I’ve prepared a payment commitment and a PO review request for Finance to confirm.",
    outcome: "Payment commitment and correction request prepared.",
  },
  {
    name: "Sales",
    department: "Sales",
    status: "Workspace preview",
    question: "We handle 200 inquiries a week and want to evaluate this month.",
    answer:
      "I’ve captured your volume and timing. Who else will be involved in choosing a solution?",
    outcome: "Discovery draft prepared for the Sales team to review.",
  },
  {
    name: "Procure",
    department: "Procurement",
    status: "Planned concept",
    question: "We need 12 laptops before the new team starts.",
    answer:
      "What budget and delivery date should I use when preparing the purchase request?",
    outcome: "Purchase requirements gathered for approval.",
  },
];

function SpokenText({ text, running }: { text: string; running: boolean }) {
  const words = text.split(" ");
  const [count, setCount] = useState(1);
  useEffect(() => {
    if (!running || count >= words.length) return;
    const timer = window.setTimeout(() => setCount((value) => value + 1), 120);
    return () => window.clearTimeout(timer);
  }, [running, count, words.length]);
  return (
    <p className="text-headline-medium text-text-primary">
      {words.map((word, i) => (
        <span
          key={i}
          className={cx(
            "transition-opacity duration-200",
            i < count ? "opacity-100" : "opacity-0",
          )}
        >
          {word}{" "}
        </span>
      ))}
    </p>
  );
}

export function ConversationPreview() {
  const waveform = useRef<HTMLDivElement>(null);
  const [manual, setManual] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const [tick, setTick] = useState(0);
  const [paused, setPaused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [foreground, setForeground] = useState(true);

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(preference.matches);
    const visibility = () => setForeground(!document.hidden);
    sync();
    visibility();
    preference.addEventListener("change", sync);
    document.addEventListener("visibilitychange", visibility);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.25 },
    );
    if (ref.current) observer.observe(ref.current);
    return () => {
      observer.disconnect();
      preference.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  useEffect(() => {
    if (paused || reduced || !visible || !foreground) return;
    const timer = window.setInterval(
      () =>
        setTick((value) =>
          manual
            ? Math.floor(value / 12) * 12 + ((value + 1) % 12)
            : (value + 1) % 60,
        ),
      1000,
    );
    return () => window.clearInterval(timer);
  }, [paused, reduced, visible, foreground, manual]);

  const index = Math.floor(tick / 12);
  const phase = tick % 12;
  const scene = scenes[index];

  const listening = phase < 4;
  const speaking = phase >= 4 && phase < 9;
  const persona = [
    "Customer",
    "Candidate",
    "Invoice contact",
    "Prospective buyer",
    "Employee",
  ][index];
  const handling = [
    "Inbound support · Check records, explain, escalate",
    "Candidate interview · Ask for evidence, summarize for HR",
    "Payment follow-up · Understand blockers, confirm commitments",
    "Lead discovery · Ask qualifying questions, prepare follow-up",
    "Purchase intake · Clarify requirements, request approval",
  ][index];
  const moving = visible && foreground && !paused && !reduced && phase < 9;
  useEffect(() => {
    if (!moving || !waveform.current) return;
    const animations = [...waveform.current.children].map((bar, i) =>
      bar.animate(
        [
          { transform: "scaleY(0.18)", opacity: 0.4 },
          { transform: "scaleY(1)", opacity: 1 },
          { transform: "scaleY(0.3)", opacity: 0.6 },
        ],
        {
          duration: 600 + (i % 5) * 140,
          delay: -(i * 83),
          iterations: Infinity,
          easing: "ease-in-out",
        },
      ),
    );
    return () => animations.forEach((animation) => animation.cancel());
  }, [moving, index, listening]);

  return (
    <div ref={ref} className="min-w-0 space-y-4 text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-2 text-caption-1-regular text-text-secondary">
        <span>Voice scenarios / silent illustration</span>
        <div className="flex gap-2">
          {manual && (
            <Button
              size="small"
              variant="ghost"
              onClick={() => {
                setManual(false);
                setPaused(false);
              }}
            >
              Play all agents
            </Button>
          )}
          {!reduced && (
            <Button
              size="small"
              variant="ghost"
              aria-pressed={paused}
              onClick={() => setPaused((value) => !value)}
            >
              {paused ? "Resume" : "Pause"}
            </Button>
          )}
        </div>
      </div>
      <div className="overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default">
        <div
          role="group"
          aria-label="Choose a voice scenario"
          className="flex flex-wrap gap-2 border-b border-separator-border p-4"
        >
          {scenes.map((item, i) => (
            <Button
              key={item.name}
              size="small"
              variant="ghost"
              aria-pressed={index === i}
              aria-controls="voice-scenario"
              className="aria-pressed:bg-background-tertiary-default aria-pressed:ring-1 aria-pressed:ring-border-focus-ring"
              onClick={() => {
                setTick(i * 12);
                setManual(true);
                setPaused(false);
              }}
            >
              {item.name}
            </Button>
          ))}
        </div>
        <section
          id="voice-scenario"
          aria-label={`Operra ${scene.name} voice scenario`}
          className="space-y-5 p-6"
        >
          <header className="flex flex-wrap justify-between gap-3">
            <div>
              <h3 className="text-headline-medium">Operra {scene.name}</h3>
              <p className="text-caption-1-regular text-text-secondary">
                {scene.department}
              </p>
            </div>
            <span className="text-caption-1-regular text-text-secondary">
              {scene.status}
            </span>
          </header>
          <p className="min-h-10 text-caption-1-regular text-text-secondary">
            {handling}
          </p>
          <div
            aria-hidden="true"
            className="flex flex-col items-center gap-4 py-4"
          >
            <div className="flex w-full items-center justify-between text-caption-1-regular text-text-secondary">
              <span>
                {reduced
                  ? "Voice conversation example"
                  : listening
                    ? `Listening to ${persona.toLowerCase()}`
                    : speaking
                      ? `Operra ${scene.name} speaking`
                      : "Preparing the next step"}
              </span>
              <span className="tabular-nums">
                00:{String(phase).padStart(2, "0")}
              </span>
            </div>
            <div
              ref={waveform}
              className="flex h-16 w-full items-center justify-center gap-1"
            >
              {Array.from({ length: 35 }, (_, i) => (
                <span
                  key={i}
                  className={cx(
                    "w-1 rounded-full bg-current text-text-primary",
                    i % 5 === 0 ? "h-5" : i % 3 === 0 ? "h-14" : "h-9",
                  )}
                />
              ))}
            </div>
          </div>
          <div className="min-h-36 border-t border-separator-border pt-5">
            {reduced ? (
              <div className="space-y-3 text-headline-medium">
                <p>
                  {persona}: {scene.question}
                </p>
                <p>
                  Operra {scene.name}: {scene.answer}
                </p>
              </div>
            ) : (
              <div aria-hidden="true">
                <p className="mb-3 text-title-3-semibold text-text-primary">
                  {listening ? persona : `Operra ${scene.name}`}
                </p>
                <SpokenText
                  key={`${index}:${listening}`}
                  text={listening ? scene.question : scene.answer}
                  running={visible && foreground && !paused}
                />
              </div>
            )}
          </div>
          <div className="min-h-16 border-t border-separator-border pt-4 text-caption-1-regular text-text-secondary">
            {reduced || phase >= 9
              ? scene.outcome
              : "Example session in progress"}
          </div>
          {!reduced && (
            <p className="sr-only">
              {persona}: {scene.question} Operra {scene.name}: {scene.answer}{" "}
              Next step: {scene.outcome}
            </p>
          )}
        </section>
      </div>
      <p className="text-caption-1-regular text-text-secondary">
        Animated voice concept, not a live call. No microphone or audio is
        activated. Recruit and Procure are planned; Collect and Sales calling is
        not connected.
      </p>
    </div>
  );
}
