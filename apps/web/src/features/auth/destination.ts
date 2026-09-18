import type { AuthUser } from "@operra/contracts";
import { getDepartmentById, getDepartmentBySlug } from "@/lib/departments";

export function workspaceDestination(user: AuthUser, requested?: string | null): string {
  if (requested === "/workspace/email" && user.departments.some(id => ["customer_service", "finance", "sales"].includes(id))) return requested;
  if (requested === "/workspace" && user.role === "executive") return requested;
  if (requested && /^\/workspace\/departments\/[a-z-]+(?:\/session)?$/.test(requested)) {
    const department = getDepartmentBySlug(requested.split("/")[3]);
    if (department && user.departments.includes(department.id)) return requested;
  }
  if (user.role === "executive" || !user.departments.length) return "/workspace";
  return `/workspace/departments/${getDepartmentById(user.departments[0]).slug}`;
}
