import { addCollection, Icon as Iconify } from "@iconify/react"
import { SOLAR, FLUENT } from "./upstream/icon-data"
addCollection(SOLAR)
addCollection(FLUENT)
interface Props { name: string; size?: number; filled?: boolean; className?: string }
export function DocIcon({ name, size = 18, filled, className }: Props) {
  const aliases: Record<string, string> = { refresh: "restart", "checklist-minimalistic": "check-square", "quote-up-square": "quote", "code-square": "code", highlighter: "pen", "minus-circle": "minus" }
  const resolved = aliases[name] || name
  const icon = resolved.startsWith("fluent:") ? resolved : `solar:${resolved}-${filled ? "bold" : "linear"}`
  return <Iconify icon={icon} width={size} height={size} aria-hidden="true" className={`td-icon ${className || ""}`} />
}
export function OperraDocsLogo() {
  return <span className="td-logo"><svg width="24" height="24" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--accent)" /><path d="M9 6.5h9l5 5v14H9z" fill="var(--on-accent)" /><path d="M18 6.5v5h5" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinejoin="round" /><path d="M12.5 16h7M12.5 19.5h7M12.5 23h5" fill="none" stroke="var(--accent)" strokeWidth="1.5" strokeLinecap="round" /></svg><span>operradocs</span></span>
}
