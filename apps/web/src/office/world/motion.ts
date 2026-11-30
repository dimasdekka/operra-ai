/** Evaluate motion at the current frame, even before the renderer has updated rx/ry. */
export function positionAt(a: {
    fromX: number;
    fromY: number;
    x: number;
    y: number;
    stepStart: number;
}, now: number, duration: number) {
    const t = Math.max(0, Math.min(1, (now - a.stepStart) / duration));
    const hasDistance = a.fromX !== a.x || a.fromY !== a.y;
    return { x: a.fromX + (a.x - a.fromX) * t, y: a.fromY + (a.y - a.fromY) * t, walking: hasDistance && t < 1 };
}

/** Preserve frame overshoot at tile boundaries; resume fresh after a long pause. */
export function nextStepStart(previous: number, now: number, duration: number): number | null {
    if (!Number.isFinite(previous)) return now;
    const elapsed = now - previous;
    if (elapsed + 1e-6 < duration) return null;
    return elapsed < duration * 2 ? Math.min(previous + duration, now) : now;
}
