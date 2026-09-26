import type { DepartmentId } from "@operra/contracts";

export interface DepartmentDefinition {
  id: DepartmentId;
  slug: string;
  name: string;
  shortName: string;
  agent: string;
  description: string;
  status: "active" | "next" | "planned";
  metricValue: string;
  metricLabel: string;
  tools: string[];
}

export const DEPARTMENTS: DepartmentDefinition[] = [
  {
    id: "customer_service",
    slug: "customer-service",
    name: "Customer Service",
    shortName: "Care",
    agent: "Operra Care",
    description: "Resolve customer questions with governed access to orders and refunds.",
    status: "active",
    metricValue: "Testing",
    metricLabel: "Live AI verification still required",
    tools: [
      "verify_customer",
      "get_customer",
      "get_order",
      "get_refund_status",
      "create_ticket",
      "escalate_to_human",
    ],
  },
  {
    id: "recruitment",
    slug: "recruitment",
    name: "Recruitment",
    shortName: "Recruit",
    agent: "Operra Recruit",
    description: "Run structured first-round interviews while humans make hiring decisions.",
    status: "next",
    metricValue: "Next",
    metricLabel: "workflow not implemented",
    tools: ["get_candidate", "get_job_description", "save_interview_summary"],
  },
  {
    id: "finance",
    slug: "finance",
    name: "Finance",
    shortName: "Collect",
    agent: "Operra Collect",
    description: "Discover payment blockers and turn collection calls into finance actions.",
    status: "active",
    metricValue: "Working",
    metricLabel: "Staff-reviewed invoice workflow",
    tools: ["get_invoice", "create_invoice_dispute", "record_payment_promise"],
  },
  {
    id: "procurement",
    slug: "procurement",
    name: "Procurement",
    shortName: "Procure",
    agent: "Operra Procure",
    description: "Convert spoken requests into structured purchases and approvals.",
    status: "planned",
    metricValue: "Planned",
    metricLabel: "workflow not implemented",
    tools: ["create_purchase_request", "get_vendor_quotes", "request_manager_approval"],
  },
  {
    id: "sales",
    slug: "sales",
    name: "Sales",
    shortName: "Sales",
    agent: "Operra Sales",
    description: "Capture discovery context and qualify leads for the human sales team.",
    status: "active",
    metricValue: "Working",
    metricLabel: "Human-reviewed discovery workflow",
    tools: ["get_lead", "record_discovery", "schedule_sales_call"],
  },
];

export function getDepartmentById(id: DepartmentId): DepartmentDefinition {
  const department = DEPARTMENTS.find((item) => item.id === id);
  if (!department) throw new Error(`Unknown department: ${id}`);
  return department;
}

export function getDepartmentBySlug(slug: string): DepartmentDefinition | undefined {
  return DEPARTMENTS.find((item) => item.slug === slug);
}

export const STATUS_LABELS: Record<DepartmentDefinition["status"], string> = {
  active: "Available",
  next: "Next build",
  planned: "Planned",
};
