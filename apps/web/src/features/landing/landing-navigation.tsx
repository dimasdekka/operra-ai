"use client";

import ProximitySidebar, { type ProximitySection } from "@/components/ui/proximity-sidebar";

const SECTIONS: ProximitySection[] = [
  { id: "intro", label: "Introduction", kind: "title" },
  { id: "care", label: "Customer care", kind: "section" },
  { id: "teams", label: "Your teams", kind: "section" },
  { id: "demo-tour", label: "AI demo", kind: "section" },
  { id: "proof", label: "How it works", kind: "section" },
];

export function LandingNavigation() {
  return (
    <aside className="fixed left-4 top-1/2 z-50 hidden -translate-y-1/2 xl:block">
      <ProximitySidebar sections={SECTIONS} />
    </aside>
  );
}
