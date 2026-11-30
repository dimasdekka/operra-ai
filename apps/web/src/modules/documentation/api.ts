export interface DocContent { type: string; content?: DocContent[]; text?: string; attrs?: Record<string, unknown>; marks?: { type: string; attrs?: Record<string, unknown> }[] }
export interface DocPage {
  id: string; parentId: string | null; title: string; content: DocContent;
  createdAt: number; updatedAt: number; deletedAt: number | null; revision: number
  icon: string | null; cover: string | null; pageWidth: "normal" | "center" | "full"
}
export interface DocVersion { id: string; title: string; content: DocContent; at: number; author: string }
export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}
export async function request<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  let response: Response
  try {
    let author = "Guest"
    try { const name: unknown = JSON.parse(localStorage.getItem("oppera.profile") || "null")?.name; if (typeof name === "string" && name.trim()) author = name.slice(0, 100) } catch {}
    response = await fetch(path, { method, credentials: "same-origin", headers: body === undefined ? undefined : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify({ ...(body as Record<string, unknown>), author }) })
  } catch { throw new ApiError("Could not reach OPPERA. Check your connection and retry.", 0) }
  const result = await response.json().catch(() => null)
  if (!response.ok) {
    if (response.status === 404 && path.startsWith("/api/docs/") && !result?.error) throw new ApiError("The OperraDocs API is unavailable. Restart the OPPERA server, then retry.", 404)
    throw new ApiError(result?.error || `Request failed (${response.status})`, response.status)
  }
  return result as T
}
export const blankContent: DocContent = { type: "doc", content: [{ type: "paragraph" }] }
export function documentText(node: DocContent): string {
  if (node.type === "text") return node.text || ""
  return (node.content || []).map(documentText).join(["paragraph", "heading"].includes(node.type) ? "" : "\n")
}
