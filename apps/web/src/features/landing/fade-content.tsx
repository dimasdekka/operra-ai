"use client";
// Adapted from React Bits FadeContent (MIT), https://reactbits.dev/animations/fade-content.
// Reduced to entrance-only; content remains visible without JS and honors reduced motion.
import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

export function FadeContent({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(ref.current, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .55, ease: "power2.out", scrollTrigger: { trigger: ref.current, start: "top 95%", once: true }, clearProps: "all" });
    });
    return () => media.revert();
  }, []);
  return <div ref={ref} className={className}>{children}</div>;
}
