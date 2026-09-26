import type { Metadata } from "next";
import { CustomerPortal } from "@/features/collect/customer-portal";

export const metadata: Metadata = {
  title: "Your invoice | Operra Collect",
  description: "Review your invoice and contact Finance.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function CollectPage() {
  return <CustomerPortal />;
}
