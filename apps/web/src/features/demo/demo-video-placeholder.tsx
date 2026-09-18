"use client";

import { ThinkingOrb } from "thinking-orbs";
import { useReducedMotion } from "motion/react";
import { topics, type Topic } from "./topics";

export function DemoVideoPlaceholder({ topic, speaking }: { topic: Topic; speaking: boolean }) {
  const reducedMotion = useReducedMotion();
  const content = topics[topic];
  return <div className="relative flex aspect-video max-h-[55dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-border-button-default bg-background-secondary-default" aria-label="Demo video placeholder">
    <header className="flex items-center justify-between gap-4 px-5 py-4 text-caption-1-regular text-text-secondary">
      <span>Operra workspace</span><span>Video placeholder</span>
    </header>
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto px-8 text-center">
      <p className="text-caption-1-semibold text-text-secondary">{content.label}</p>
      <h2 className="whitespace-pre-line text-title-1-medium">{content.title}</h2>
      <p className="max-w-lg text-body-regular text-text-secondary">{content.description}</p>
    </div>
    <footer className="flex shrink-0 items-center gap-3 px-5 py-4">
      <ThinkingOrb size={20} state={speaking ? "composing" : "listening"} theme="light" paused={!!reducedMotion} aria-hidden="true" />
      <p className="text-caption-1-regular text-text-secondary">{speaking ? "Operra is explaining" : "Ask a question any time"} · Recording coming later</p>
    </footer>
  </div>;
}
