import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react"
import { generateJSON } from "@tiptap/core"
import { useNavigate, useParams } from "react-router-dom"
import { request, documentText, type DocContent, type DocPage } from "./api"
import { DocumentEditor, type EditorHandle } from "./DocumentEditor"
import { extensions } from "./extensions"
import { templates } from "./templates"
import { registerDocumentationFlush } from "./navigation"
import { DocIcon, OperraDocsLogo } from "./Icons"
import { DocModal } from "./Modal"
import { readProfile } from "../../office/services/profile"

type Filter = "all" | "favorites" | "trash"
export default function Documentation({ onBack }: { onBack?: () => void }) {
  const params = useParams(), navigate = useNavigate()
  const [pages, setPages] = useState<DocPage[]>([])
  const [selected, setSelected] = useState<string | null>(params.id || null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState<Filter>("all")
  const [treeOpen, setTreeOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [collapsed, setCollapsed] = useState<string[]>([])
  const [dialog, setDialog] = useState<"templates" | "search" | "shortcuts" | "share" | null>(null)
  const [saveStatus, setSaveStatus] = useState("Saved")
  const [notice, setNotice] = useState("")
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem("trackdocs-theme") || "system" } catch { return "system" } })
  const [systemDark, setSystemDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches)
  const [noise, setNoise] = useState(() => { try { return localStorage.getItem("trackdocs-noise") === "on" } catch { return false } })
  const name = readProfile().name || "Guest"
  useEffect(() => { const previous = document.title; document.title = "OperraDocs · OPPERA"; return () => { document.title = previous } }, [])
  const resolvedTheme = theme === "system" ? systemDark ? "dark" : "light" : theme
  useEffect(() => { const media = window.matchMedia("(prefers-color-scheme: dark)"); const change = () => setSystemDark(media.matches); media.addEventListener("change", change); return () => media.removeEventListener("change", change) }, [])
  useEffect(() => { try { localStorage.setItem("trackdocs-theme", theme); localStorage.setItem("trackdocs-noise", noise ? "on" : "off") } catch {} }, [theme, noise])
  useEffect(() => {
    if (!treeOpen) return
    const previous = document.activeElement as HTMLElement | null
    const sidebar = document.querySelector<HTMLElement>(".td-sidebar")
    const controls = () => [...sidebar?.querySelectorAll<HTMLElement>('button:not(:disabled),summary,[href],input') || []].filter(el => el.getClientRects().length && el.tabIndex !== -1)
    controls()[0]?.focus()
    const trap = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return
      const items = controls(), first = items[0], last = items.at(-1)
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    const resize = () => { if (innerWidth >= 768) setTreeOpen(false) }
    sidebar?.addEventListener("keydown", trap); window.addEventListener("resize", resize)
    return () => { sidebar?.removeEventListener("keydown", trap); window.removeEventListener("resize", resize); previous?.focus() }
  }, [treeOpen])
  const [favoriteIds, setFavoriteIds] = useState<string[]>(() => {
    try { const value: unknown = JSON.parse(localStorage.getItem("oppera.docs.favorites") || "[]"); return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [] } catch { return [] }
  })
  const toggleFavorite = (id: string) => {
    const next = favoriteIds.includes(id) ? favoriteIds.filter(value => value !== id) : [...favoriteIds, id]
    setFavoriteIds(next)
    try { localStorage.setItem("oppera.docs.favorites", JSON.stringify(next)) } catch { setError("Your browser could not remember favorites. They will last for this visit.") }
  }
  const editor = useRef<EditorHandle>(null), importer = useRef<HTMLInputElement>(null)
  const current = pages.find(p => p.id === selected)
  const flush = useCallback(() => editor.current?.save() || Promise.resolve(true), [])
  useEffect(() => registerDocumentationFlush(flush), [flush])
  const refresh = useCallback(async () => {
    setLoading(true); setError("")
    try { setPages((await request<{ pages: DocPage[] }>("/api/docs/pages")).pages) }
    catch (e) { setError((e as Error).message) }
    finally { setLoading(false) }
  }, [])
  useEffect(() => { void refresh() }, [refresh])
  const updatePage = (page: DocPage) => setPages(old => old.map(p => p.id === page.id ? page : p))
  const select = async (page: DocPage) => {
    if (busy || !await flush()) return
    setSelected(page.id); setTreeOpen(false); setError("")
    if (!onBack) navigate(`/docs/${page.id}`, { replace: true })
  }
  const create = async (parentId: string | null = null, imported?: { title: string; content: DocContent }, templateId = "blank") => {
    if (busy || !await flush()) return
    setBusy(true); setError("")
    try {
      const chosen = templates.find(t => t.id === templateId) || templates[0]
      const page = await request<DocPage>("/api/docs/pages", "POST", { parentId, title: imported?.title || chosen.title, content: imported?.content || generateJSON(chosen.html, extensions), icon: ({ meeting: "🗓️", prd: "📐", sop: "🧾" } as Record<string, string>)[templateId] || null })
      setPages(old => [...old, page]); setSelected(page.id); setFilter("all"); setSearch(""); setTreeOpen(false)
      if (!onBack) navigate(`/docs/${page.id}`, { replace: true })
      setDialog(null)
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  const patch = async (changes: Record<string, unknown>) => {
    if (!current || busy || !await flush()) return
    setBusy(true); setError("")
    try {
      // Autosave can advance the revision while this action waits for it.
      const latest = (await request<{ pages: DocPage[] }>("/api/docs/pages")).pages.find(p => p.id === current.id)
      if (!latest) throw new Error("This page is no longer available.")
      await request<DocPage>(`/api/docs/pages/${current.id}`, "PATCH", { ...changes, revision: latest.revision })
      if (changes.deleted !== undefined) setSelected(null)
      await refresh()
    } catch (e) { setError((e as Error).message) }
    finally { setBusy(false) }
  }
  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]; event.target.value = ""; if (!file) return
    try {
      if (file.size > 500_000) throw new Error("Import a JSON document under 500 KB.")
      const parsed = JSON.parse(await file.text())
      const content = parsed.type === "doc" ? parsed : parsed.content ?? parsed.document
      if (!content || content.type !== "doc") throw new Error("Choose Trackdocs editor JSON or an OPPERA JSON export.")
      const validate = (node: DocContent, depth = 0): void => {
        if (depth > 40 || !node || typeof node.type !== "string") throw new Error("The document structure is invalid.")
        const known = new Set(extensions.flatMap(e => [e.name]))
        const common = new Set(["doc", "text", "paragraph", "heading", "bulletList", "orderedList", "listItem", "blockquote", "codeBlock", "hardBreak", "horizontalRule", "taskList", "taskItem", "table", "tableRow", "tableCell", "tableHeader", "image", "callout", "details", "detailsSummary", "detailsContent"])
        if (!known.has(node.type) && !common.has(node.type)) throw new Error(`The block “${node.type}” is not supported yet. Import cancelled to preserve your content.`)
        for (const mark of node.marks || []) if (!["bold", "italic", "strike", "code", "link", "underline", "highlight"].includes(mark.type)) throw new Error(`The format “${mark.type}” is not supported yet. Import cancelled.`)
        if (node.content && !Array.isArray(node.content)) throw new Error("Invalid document content.")
        node.content?.forEach(child => validate(child, depth + 1))
      }
      validate(content)
      await create(null, { title: typeof parsed.title === "string" ? parsed.title : file.name.replace(/\.json$/i, ""), content })
    } catch (e) { setError((e as Error).message) }
  }
  const needle = search.trim().toLowerCase()
  const visible = pages.filter(p => (filter === "trash" ? !!p.deletedAt : !p.deletedAt) && (filter !== "favorites" || favoriteIds.includes(p.id)) && (!needle || `${p.title}\n${documentText(p.content)}`.toLowerCase().includes(needle)))
  const visibleIds = new Set(visible.map(p => p.id))
  const roots = visible.filter(p => !p.parentId || !visibleIds.has(p.parentId))
  const tree = (items: DocPage[], depth = 0) => items.map(page => {
    const children = visible.filter(p => p.parentId === page.id), open = !collapsed.includes(page.id)
    return <div key={page.id} className="td-tree-item"><div className={`td-tree-row ${selected === page.id ? "is-selected" : ""}`} style={{ paddingLeft: 4 + depth * 14 }}>
      <button className={`td-tree-caret ${children.length ? "" : "is-invisible"}`} aria-label={`${open ? "Collapse" : "Expand"} ${page.title}`} tabIndex={children.length ? 0 : -1} onClick={() => setCollapsed(old => open ? [...old, page.id] : old.filter(id => id !== page.id))}><DocIcon name="fluent:caret-right-16-filled" size={12} className={open ? "is-expanded" : ""} /></button>
      <button className="td-tree-link" aria-current={selected === page.id ? "page" : undefined} onClick={() => void select(page)}><span className="td-page-icon">{page.icon || <DocIcon name="document-text" size={16} />}</span><span>{page.title}</span></button>
      {!page.deletedAt && <button className="td-tree-add" aria-label={`Add page inside ${page.title}`} onClick={() => void create(page.id)}><DocIcon name="fluent:add-20-regular" size={14} /></button>}
    </div>{open && depth < 30 && tree(children, depth + 1)}</div>
  })
  const leave = async () => { if (await flush()) { if (onBack) onBack(); else navigate("/app") } }
  const home = async (nextFilter: Filter = "all") => { if (!await flush()) return; setSelected(null); setFilter(nextFilter); setTreeOpen(false); if (!onBack) navigate("/docs", { replace: true }) }
  const closeMenus = () => document.querySelectorAll<HTMLDetailsElement>(".documentation details.td-menu[open]").forEach(el => { el.open = false })
  const recent = pages.filter(p => !p.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 12)
  const favorites = pages.filter(p => !p.deletedAt && favoriteIds.includes(p.id))
  const timeAgo = (at: number) => { const minutes = Math.max(0, Math.floor((Date.now() - at) / 60_000)); return minutes < 1 ? "just now" : minutes < 60 ? `${minutes}m ago` : minutes < 1440 ? `${Math.floor(minutes / 60)}h ago` : `${Math.floor(minutes / 1440)}d ago` }
  const share = async () => { if (!current) return; try { await navigator.clipboard.writeText(`${location.origin}/docs/${current.id}`); setNotice("Page link copied") } catch { setNotice("Copy the address from the field above.") } }
  const feed = (items: DocPage[]) => <ul className="td-feed">{items.map(page => <li key={page.id}><button onClick={() => void select(page)}><span className="td-feed-icon">{page.icon || <DocIcon name="document-text" size={22} />}</span><span className="td-feed-body"><span><strong>{page.title}</strong><small>{timeAgo(page.updatedAt)}</small></span>{page.parentId && <small>{pages.find(p => p.id === page.parentId)?.title}</small>}<p>{documentText(page.content).slice(0, 220) || "Nothing written yet."}</p></span></button></li>)}</ul>
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); event.stopImmediatePropagation(); setDialog("search") }
      if ((event.ctrlKey || event.metaKey) && event.key === "\\") { event.preventDefault(); setSidebarOpen(value => !value) }
      if ((event.ctrlKey || event.metaKey) && event.key === "/") { event.preventDefault(); setDialog("shortcuts") }
      if (event.altKey && event.key.toLowerCase() === "n") { event.preventDefault(); void create() }
      if (event.altKey && event.key.toLowerCase() === "t") { event.preventDefault(); setTheme(value => value === "dark" ? "light" : "dark") }
      if (event.key === "Escape") { closeMenus(); setTreeOpen(false) }
    }
    window.addEventListener("keydown", key, true); return () => window.removeEventListener("keydown", key, true)
  })
  return <div className={`documentation ${onBack ? "is-embedded" : "is-standalone"} ${sidebarOpen ? "" : "is-sidebar-collapsed"}`} data-theme={resolvedTheme} data-noise={noise ? "on" : "off"}>
    {treeOpen && <button className="td-drawer-scrim" aria-label="Close navigation" onClick={() => setTreeOpen(false)} />}
    <aside className={`td-sidebar ${treeOpen ? "is-open" : ""}`} aria-label="Documentation pages">
      <div className="td-sidebar-brand"><button onClick={() => void home()} aria-label="OperraDocs home"><OperraDocsLogo /></button><button className="td-icon-button td-small" aria-label="Close sidebar" title="Close sidebar (Ctrl/⌘ \\)" onClick={() => { setSidebarOpen(false); setTreeOpen(false) }}><DocIcon name="panel-left-close" /></button></div>
      <div className="td-workspace"><details className="td-menu"><summary aria-label="Switch workspace"><span className="td-workspace-icon"><DocIcon name="buildings-2" size={15} /></span><strong>OPPERA Workspace</strong><DocIcon name="fluent:caret-down-16-filled" size={12} /></summary><div className="td-menu-panel"><small>Workspaces</small><button onClick={() => { closeMenus(); void home() }}><DocIcon name="check" size={16} />OPPERA Workspace</button><hr /><button onClick={() => { closeMenus(); void leave() }}><DocIcon name="arrow-left" size={16} />Back to office</button><button onClick={() => { closeMenus(); importer.current?.click() }}><DocIcon name="upload-minimalistic" size={16} />Import Trackdocs JSON</button><button onClick={async () => { closeMenus(); if (await flush()) await refresh() }}><DocIcon name="refresh" size={16} />Refresh pages</button></div></details></div>
      <div className="td-sidebar-actions"><button onClick={() => { setSearch(""); setDialog("search") }}><DocIcon name="magnifier" size={17} /><span>Search</span><kbd>Ctrl K</kbd></button><button className={filter === "favorites" && !current ? "is-selected" : ""} onClick={() => void home("favorites")}><DocIcon name="star" size={17} /><span>Favorites</span></button><button className="td-button td-primary td-new-page" disabled={busy || loading} onClick={() => void create()}><DocIcon name="fluent:add-20-regular" size={15} />New page</button></div>
      <nav className="td-tree" aria-label="Pages">
        {!!favorites.length && <section><h2>Favorites</h2>{favorites.map(page => <button key={page.id} className="td-favorite-row" onClick={() => void select(page)}><span>{page.icon || <DocIcon name="star" size={15} filled />}</span><span>{page.title}</span></button>)}</section>}
        <section><div className="td-section-heading"><h2><DocIcon name="users-group-rounded" size={13} />Workspace</h2><button className="td-icon-button td-small" aria-label="New page shared with the workspace" disabled={busy} onClick={() => void create()}><DocIcon name="fluent:add-20-regular" size={14} /></button></div>{loading ? <p className="td-tree-empty" role="status">Loading pages...</p> : !roots.length ? <div className="td-tree-empty"><DocIcon name="document-text" size={18} /><span>{filter === "trash" ? "Trash is empty." : "Pages everyone in the workspace can open."}</span></div> : tree(roots)}</section>
      </nav>
      <footer className="td-sidebar-footer"><div className="td-profile-row"><button className="td-profile" onClick={() => void leave()} title="Back to office"><span className="td-avatar" aria-hidden>{name.slice(0, 1).toUpperCase()}</span><span>{name}</span></button><button className="td-icon-button td-small" aria-label="Trash" title="Trash" onClick={() => void home("trash")}><DocIcon name="trash-bin-minimalistic" size={17} />{pages.some(p => p.deletedAt) && <span className="td-count">{pages.filter(p => p.deletedAt).length}</span>}</button><button className="td-icon-button td-small" aria-label="Keyboard shortcuts" onClick={() => setDialog("shortcuts")}><DocIcon name="keyboard" size={17} /></button></div><div className="td-theme-row"><button className="td-texture" role="switch" aria-checked={noise} aria-label="Background texture" onClick={() => setNoise(!noise)}><span className={noise ? "is-on" : ""} />Texture</button><div className="td-theme" role="radiogroup" aria-label="Theme">{[{ value: "light", label: "Light", icon: "sun" }, { value: "dark", label: "Dark", icon: "moon" }, { value: "system", label: "Match device", icon: "monitor" }].map(option => <button key={option.value} role="radio" aria-label={option.label} aria-checked={theme === option.value} onClick={() => setTheme(option.value)}><DocIcon name={option.icon} size={15} filled={theme === option.value} /></button>)}</div></div></footer>
    </aside>
    <div className="td-scroll" id="tb-scroll"><header className="td-topbar"><button className="td-button td-ghost td-mobile-menu" onClick={() => setTreeOpen(true)}><DocIcon name="hamburger-menu" />Menu</button>{!sidebarOpen && <button className="td-icon-button td-open-sidebar" aria-label="Open sidebar" onClick={() => setSidebarOpen(true)}><DocIcon name="panel-left-open" /></button>}
      {current ? <><nav className="td-breadcrumb" aria-label="Breadcrumb">{current.parentId && <button onClick={() => { const parent = pages.find(p => p.id === current.parentId); if (parent) void select(parent) }}>{pages.find(p => p.id === current.parentId)?.title}<span>/</span></button>}<span>{current.icon || <DocIcon name="document-text" size={15} />}</span><strong>{current.title}</strong></nav><div className="td-page-top-actions"><span className="td-sync" role="status"><DocIcon name={saveStatus === "Saved" ? "cloud-check" : saveStatus === "Not saved" ? "cloud-cross" : "cloud-upload"} size={15} />{saveStatus}</span><button className="td-button td-glass" onClick={() => { setNotice(""); setDialog("share") }}><DocIcon name="user-plus" size={16} />Share</button><button className="td-icon-button" aria-label={favoriteIds.includes(current.id) ? "Remove from favorites" : "Add to favorites"} aria-pressed={favoriteIds.includes(current.id)} onClick={() => toggleFavorite(current.id)}><DocIcon name="star" size={19} filled={favoriteIds.includes(current.id)} /></button><details className="td-menu td-page-menu"><summary className="td-icon-button" aria-label="Page options"><DocIcon name="menu-dots" /></summary><div className="td-menu-panel"><button onClick={() => { closeMenus(); editor.current?.focusTitle() }}><DocIcon name="pen" size={16} />Rename</button><button disabled={busy || !!current.deletedAt} onClick={() => { closeMenus(); void create(current.id) }}><DocIcon name="fluent:add-20-regular" size={16} />Add page inside</button><button disabled={busy} onClick={() => { closeMenus(); void create(null, { title: `${current.title} (copy)`, content: current.content }) }}><DocIcon name="copy" size={16} />Duplicate</button><button onClick={() => { closeMenus(); void editor.current?.openHistory() }}><DocIcon name="history" size={16} />Version history</button><button onClick={() => { closeMenus(); editor.current?.exportJSON() }}><DocIcon name="download-minimalistic" size={16} />Export JSON</button><hr /><small>Page width</small>{["normal", "center", "full"].map(width => <button key={width} onClick={() => { closeMenus(); void patch({ pageWidth: width }) }}><DocIcon name={current.pageWidth === width ? "check" : "full-screen"} size={16} />{width === "normal" ? "Normal" : width === "center" ? "Centered" : "Full width"}</button>)}<hr /><button className="td-danger" onClick={() => { closeMenus(); if (current.deletedAt || window.confirm("Move this page and its subpages to trash? You can restore them later.")) void patch({ deleted: !current.deletedAt }) }}><DocIcon name="trash-bin-minimalistic" size={16} />{current.deletedAt ? "Restore page" : "Move to trash"}</button></div></details></div></> : <button className="td-home-search" onClick={() => { setSearch(""); setDialog("search") }}><DocIcon name="magnifier" /><span>Search pages and commands</span><small>Ctrl K</small></button>}
    </header>
      {error && <div className="docs-error" role="alert"><strong>Couldn't load documentation</strong><p>{error}</p><button className="td-button td-glass" onClick={() => void refresh()}>Retry</button><button className="td-button td-ghost" onClick={() => setError("")}>Dismiss</button></div>}
      {current ? <DocumentEditor key={`${current.id}:${current.deletedAt || "active"}`} ref={editor} page={current} onSaved={updatePage} onStatus={setSaveStatus} onMetadata={patch} /> : <main className="td-home">
        {filter === "trash" ? <><h1>Trash</h1><p className="td-subtitle">Pages stay here until you restore them.</p>{visible.length ? feed(visible) : <div className="td-empty"><DocIcon name="trash-bin-minimalistic" size={32} /><h2>Trash is empty</h2><p>Pages you move to trash appear here.</p></div>}</> : <><h1>{filter === "favorites" ? "Favorites" : `Hi, ${name.split(" ")[0]}`}</h1>{filter === "all" && <section className="td-start"><p>Start here</p><div>Write a new page, or start from a meeting, spec, or procedure template.</div><div className="td-start-actions"><button className="td-button td-glass" onClick={() => setDialog("templates")}>Use a template</button><button className="td-button td-primary" disabled={busy || loading} onClick={() => void create()}><DocIcon name="document-add" size={16} />New page</button></div></section>}
          {!!favorites.length && <section className="td-feed-section"><h2><DocIcon name="star" size={15} filled />Favorites</h2>{feed(favorites)}</section>}
          {filter === "all" && <section className="td-feed-section"><h2>Recently edited</h2>{recent.length ? feed(recent) : <div className="td-empty"><h2>No pages yet</h2><p>Pages you create or edit show up here, newest first.</p></div>}</section>}
          {filter === "favorites" && !favorites.length && <div className="td-empty"><DocIcon name="star" size={32} /><h2>No favorites yet</h2><p>Favorite a page to keep it here.</p></div>}</>}
      </main>}
    </div>
    <input ref={importer} hidden type="file" accept=".json,application/json" onChange={importFile} />
    {dialog === "templates" && <DocModal title="New page from a template" description="Goes at the top level" onClose={() => setDialog(null)}><div className="td-template-list">{templates.map(item => <button key={item.id} disabled={busy} onClick={() => void create(null, undefined, item.id)}><span>{({ meeting: "🗓️", prd: "📐", sop: "🧾" } as Record<string, string>)[item.id] || <DocIcon name="document-add" size={20} />}</span><span><strong>{item.name}</strong><small>{({ blank: "Start from scratch", meeting: "Agenda, decisions, and follow-ups", prd: "Problem, goals, requirements, open questions", sop: "Prerequisites, steps, and recovery" } as Record<string, string>)[item.id]}</small></span></button>)}</div></DocModal>}
    {dialog === "search" && <DocModal title="Search pages and commands" onClose={() => setDialog(null)}><div className="td-search-field"><DocIcon name="magnifier" /><input autoFocus aria-label="Search pages and commands" placeholder="Search pages and commands" value={search} onChange={e => setSearch(e.target.value)} /></div><div className="td-search-results">{!needle && <><button onClick={() => { setDialog(null); void create() }}><DocIcon name="document-add" />New page</button><button onClick={() => setDialog("templates")}><DocIcon name="widget-2" />Use a template</button></>}{visible.map(page => <button key={page.id} onClick={() => { setDialog(null); setSearch(""); void select(page) }}>{page.icon || <DocIcon name="document-text" />}<span>{page.title}</span><small>{timeAgo(page.updatedAt)}</small></button>)}{needle && !visible.length && <p>No matching pages.</p>}</div></DocModal>}
    {dialog === "shortcuts" && <DocModal title="Keyboard shortcuts" onClose={() => setDialog(null)}><dl className="td-shortcuts">{[["Search pages", "Ctrl / ⌘ K"], ["Save page", "Ctrl / ⌘ S"], ["Toggle sidebar", "Ctrl / ⌘ \\"], ["New page", "Alt N"], ["Toggle theme", "Alt T"], ["Bold / italic", "Ctrl / ⌘ B / I"], ["Insert a block", "/"], ["Close dialog", "Escape"]].map(([action, key]) => <div key={action}><dt>{action}</dt><dd><kbd>{key}</kbd></dd></div>)}</dl></DocModal>}
    {dialog === "share" && current && <DocModal title="Share page" description="Anyone who can access this office can read and edit this page." onClose={() => setDialog(null)}><div className="td-share"><label>Page link<input readOnly value={`${location.origin}/docs/${current.id}`} onFocus={e => e.target.select()} /></label><button className="td-button td-primary" onClick={() => void share()}>Copy link</button>{notice && <p role="status">{notice}</p>}</div></DocModal>}
  </div>
}
