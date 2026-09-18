"use client";

import { useState } from "react";
import { ThinkingOrb } from "thinking-orbs";
import { useReducedMotion } from "motion/react";

/** The recording is supplied separately; never invent a video or its narration. */
export function DemoVideoStage({ source }: { source: string }) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const reducedMotion = useReducedMotion();
  return <div className="relative min-h-0 w-full max-w-6xl overflow-hidden rounded-2xl bg-background-secondary-default">
    {!failed && <video className="aspect-video max-h-[55dvh] w-full object-contain" src={source} controls playsInline preload="metadata" onLoadedMetadata={() => setReady(true)} onError={() => setFailed(true)} aria-label="Operra workspace demo recording" />}
    {!ready && !failed && <div className="pointer-events-none absolute inset-0 grid place-items-center" role="status" aria-label="Loading demo video"><ThinkingOrb size={64} state="connecting" theme="light" paused={!!reducedMotion} /></div>}
    {failed && <p role="alert" className="p-8 text-body-regular text-text-error-primary">The demo video could not load. You can still talk to the guide.</p>}
  </div>;
}
