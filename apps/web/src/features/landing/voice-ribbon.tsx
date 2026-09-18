"use client";
import { useEffect, useRef } from "react";

/** Original animated particle ribbon; no third-party artwork. */
export function VoiceRibbon() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, width = 1, height = 1, visible = true;
    const resize = new ResizeObserver(([entry]) => {
      width = entry.contentRect.width; height = entry.contentRect.height;
      const ratio = Math.min(devicePixelRatio, 2);
      element.width = width * ratio; element.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    });
    resize.observe(element);
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
    observer.observe(element);
    const draw = (time: number) => {
      if (visible) {
        context.clearRect(0, 0, width, height);
        const t = reduce.matches ? 0 : time * 0.00015;
        for (let row = 0; row < 64; row++) {
          const v = row / 63;
          context.fillStyle = v < 0.3 ? "rgba(54,151,244,0.30)" : "rgba(243,198,79,0.24)";
          for (let col = 0; col < 540; col++) {
            const u = col / 539;
            const center = height * (0.45 + 0.19 * Math.sin(u * 7 + t));
            const twist = Math.sin(u * 19 - t) * (v - 0.5) * height * 0.6;
            const jitter = Math.sin(col * 127.1 + row * 311.7) * 2;
            context.fillRect(u * width + jitter, center + twist + jitter, 1.2, 1.2);
          }
        }
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); observer.disconnect(); };
  }, []);
  return <canvas ref={canvas} className="h-full w-full" aria-hidden="true" />;
}
