import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react"
import { EditorContent, useEditor } from "@tiptap/react"
import { BubbleMenu, type BubbleMenuProps } from "@tiptap/react/menus"
import type { JSONContent } from "@tiptap/core"
import { extensions } from "./extensions"
import { ApiError, request, type DocContent, type DocPage, type DocVersion } from "./api"
import { DocIcon } from "./Icons"
import { COVERS, coverBackground } from "./upstream/covers"
import { DocModal } from "./Modal"
import { readProfile } from "../../office/services/profile"

const bubbleOptions = { strategy: "fixed", placement: "top", offset: 10 } as const
const bubbleParent = () => document.querySelector(".documentation") as HTMLElement
const showBubble: NonNullable<BubbleMenuProps["shouldShow"]> = ({ state, editor }) => !state.selection.empty && editor.isEditable && !editor.isActive("codeBlock")

export interface EditorHandle { save: () => Promise<boolean>; replace: (title: string, content: DocContent) => void; exportJSON: () => void; openHistory: () => Promise<void>; focusTitle: () => void }
export const DocumentEditor = forwardRef<EditorHandle, { page: DocPage; onSaved: (page: DocPage) => void; onStatus: (status: string) => void; onMetadata: (changes: Record<string, unknown>) => Promise<void> }>(function DocumentEditor({ page, onSaved, onStatus, onMetadata }, ref) {
  const [title, setTitle] = useState(page.title)
  const [status, setStatus] = useState("Saved")
  const [error, setError] = useState("")
  const [conflict, setConflict] = useState(false)
  const [history, setHistory] = useState<DocVersion[] | null>(null)
  const [link, setLink] = useState<string | null>(null)
  const [picker, setPicker] = useState<"icon" | "cover" | null>(null)
  const [slash, setSlash] = useState<{ from: number; to: number; query: string; top: number; left: number } | null>(null)
  const [slashIndex, setSlashIndex] = useState(0)
  const slashRef = useRef<typeof slash>(null)
  const slashKey = useRef<(event: KeyboardEvent) => boolean>(() => false)
  const titleInput = useRef<HTMLTextAreaElement>(null)
  const latest = useRef({ title: page.title, content: page.content, revision: page.revision, changed: 0, saved: 0 })
  const inFlight = useRef<Promise<boolean> | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const saveRef = useRef<() => Promise<boolean>>(async () => true)
  const blocked = useRef(false)
  const draftKey = `oppera.docs.draft.${page.id}`
  const backup = () => { try { sessionStorage.setItem(draftKey, JSON.stringify(latest.current)) } catch {} }
  const changed = () => { latest.current.changed++; backup(); setStatus("Unsaved changes"); clearTimeout(timer.current); timer.current = setTimeout(() => void saveRef.current(), 900) }
  const editor = useEditor({ extensions, content: page.content as JSONContent, editable: !page.deletedAt, immediatelyRender: false, shouldRerenderOnTransaction: true,
    editorProps: { attributes: { "aria-label": "Page content", class: "tb-prose", spellcheck: "true" }, handleKeyDown: (_view, event) => slashKey.current(event) },
    onUpdate: ({ editor }) => { latest.current.content = editor.getJSON() as DocContent; changed() },
    onSelectionUpdate: ({ editor }) => {
      const { $from, empty } = editor.state.selection
      const text = $from.parent.textBetween(0, $from.parentOffset)
      const match = empty && /^\/([\w ]*)$/.exec(text)
      if (match) { const coords = editor.view.coordsAtPos($from.pos); const next = { from: $from.start(), to: $from.pos, query: match[1], top: coords.bottom + 8, left: coords.left }; slashRef.current = next; setSlash(next); setSlashIndex(0) }
      else { slashRef.current = null; setSlash(null) }
    },
  }, [page.id])
  const save = async (): Promise<boolean> => {
    clearTimeout(timer.current)
    if (inFlight.current) { const ok = await inFlight.current; return ok ? save() : false }
    if (blocked.current) return false
    if (latest.current.changed === latest.current.saved) return true
    const snapshot = { ...latest.current }
    if (!snapshot.title.trim()) { setError("Enter a page title before saving."); return false }
    setStatus("Saving..."); setError("")
    const run = async () => {
      try {
        const result = await request<DocPage>(`/api/docs/pages/${page.id}`, "PATCH", { revision: snapshot.revision, title: snapshot.title, content: snapshot.content })
        latest.current.revision = result.revision; latest.current.saved = snapshot.changed
        onSaved(result)
        if (latest.current.changed === snapshot.changed) { setStatus("Saved"); try { sessionStorage.removeItem(draftKey) } catch {} }
        else { backup(); setStatus("Unsaved changes") }
        return true
      } catch (e) {
        if (e instanceof ApiError && e.status === 409) { blocked.current = true; setConflict(true) }
        setStatus("Not saved"); setError((e as Error).message); backup(); return false
      }
    }
    inFlight.current = run()
    const ok = await inFlight.current; inFlight.current = null
    if (ok && latest.current.changed !== latest.current.saved) return save()
    return ok
  }
  saveRef.current = save
  useEffect(() => onStatus(page.deletedAt ? "In trash" : status), [status, page.deletedAt])
  useEffect(() => { const input = titleInput.current; if (input) { input.style.height = "auto"; input.style.height = `${input.scrollHeight}px` } }, [title, editor])
  useEffect(() => {
    if (!editor || page.revision <= latest.current.revision) return
    if (latest.current.changed !== latest.current.saved) {
      blocked.current = true; setConflict(true); setError("This page changed on the server. Export your draft before reloading."); return
    }
    latest.current = { title: page.title, content: page.content, revision: page.revision, changed: 0, saved: 0 }
    setTitle(page.title); editor.commands.setContent(page.content as JSONContent, { emitUpdate: false })
  }, [page.revision, editor])
  useImperativeHandle(ref, () => ({ save, exportJSON: exportDraft, openHistory: loadHistory, focusTitle: () => titleInput.current?.focus(), replace: (nextTitle, content) => {
    setTitle(nextTitle); latest.current.title = nextTitle
    editor?.commands.setContent(content as JSONContent, { emitUpdate: false }); latest.current.content = content; changed()
  } }))
  useEffect(() => {
    if (!editor || page.deletedAt) return
    try {
      const raw = sessionStorage.getItem(draftKey)
      if (raw) {
        const draft = JSON.parse(raw)
        if (draft.content?.type === "doc" && typeof draft.title === "string") {
          latest.current.content = draft.content; latest.current.title = draft.title; latest.current.changed = 1
          setTitle(draft.title); editor.commands.setContent(draft.content, { emitUpdate: false })
          if (draft.revision !== page.revision) { blocked.current = true; setConflict(true); setError("A recovered draft differs from the server version. Export your draft before reloading.") }
          else { setStatus("Recovered unsaved draft"); timer.current = setTimeout(() => void saveRef.current(), 900) }
        }
      }
    } catch { setError("Could not recover this tab's draft.") }
    return () => clearTimeout(timer.current)
  }, [editor, draftKey])
  useEffect(() => {
    const unload = (event: BeforeUnloadEvent) => { if (latest.current.changed !== latest.current.saved) { backup(); event.preventDefault(); event.returnValue = "" } }
    const key = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); void saveRef.current() } }
    window.addEventListener("beforeunload", unload); window.addEventListener("keydown", key)
    return () => { window.removeEventListener("beforeunload", unload); window.removeEventListener("keydown", key); clearTimeout(timer.current) }
  }, [draftKey])
  const exportDraft = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({ title: latest.current.title, content: latest.current.content }, null, 2)], { type: "application/json" }))
    const a = document.createElement("a"); a.href = url; a.download = `${latest.current.title.replace(/[^a-z0-9 _-]/gi, "_") || "document"}.json`; a.click(); URL.revokeObjectURL(url)
  }
  const loadHistory = async () => { if (!await save()) return; try { setHistory((await request<{ versions: DocVersion[] }>(`/api/docs/pages/${page.id}/history`)).versions.reverse()) } catch (e) { setError((e as Error).message) } }
  if (!editor) return <p role="status">Opening editor...</p>
  const tools = [
    { label: "Bold", text: "B", icon: "text-bold", active: editor.isActive("bold"), run: () => editor.chain().focus().toggleBold().run() },
    { label: "Italic", text: "I", icon: "text-italic", active: editor.isActive("italic"), run: () => editor.chain().focus().toggleItalic().run() },
    { label: "Heading", text: "H2", active: editor.isActive("heading", { level: 2 }), run: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: "Bullet list", text: "List", icon: "list", active: editor.isActive("bulletList"), run: () => editor.chain().focus().toggleBulletList().run() },
    { label: "Task list", text: "Tasks", icon: "checklist-minimalistic", active: editor.isActive("taskList"), run: () => editor.chain().focus().toggleTaskList().run() },
    { label: "Blockquote", text: "Quote", icon: "quote-up-square", active: editor.isActive("blockquote"), run: () => editor.chain().focus().toggleBlockquote().run() },
    { label: "Code block", text: "Code", icon: "code-square", active: editor.isActive("codeBlock"), run: () => editor.chain().focus().toggleCodeBlock().run() },
    { label: "Highlight", text: "Mark", icon: "highlighter", active: editor.isActive("highlight"), run: () => editor.chain().focus().toggleHighlight().run() },
    { label: "Insert table", text: "Table", icon: "widget-2", active: false, run: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  ]
  const slashOptions: { label: string; description: string; icon?: string; text?: string; run: () => boolean }[] = [
    { label: "Text", description: "Plain text paragraph", icon: "text-square", run: () => editor.chain().focus().setParagraph().run() },
    { label: "Heading 1", description: "Large section heading", text: "H1", run: () => editor.chain().focus().setHeading({ level: 1 }).run() },
    { label: "Heading 2", description: "Medium section heading", text: "H2", run: () => editor.chain().focus().setHeading({ level: 2 }).run() },
    { label: "Heading 3", description: "Small section heading", text: "H3", run: () => editor.chain().focus().setHeading({ level: 3 }).run() },
    ...tools.filter(tool => !["Bold", "Italic", "Heading", "Highlight"].includes(tool.label)).map(tool => ({ label: tool.label, description: `Insert ${tool.label.toLowerCase()}`, icon: tool.icon, run: tool.run })),
    { label: "Callout", description: "Make a note stand out", icon: "info-circle", run: () => editor.chain().focus().insertContent({ type: "callout", content: [{ type: "paragraph" }] }).run() },
    { label: "Divider", description: "Separate sections", icon: "minus-circle", run: () => editor.chain().focus().setHorizontalRule().run() },
  ].filter(option => !slash?.query || option.label.toLowerCase().includes(slash.query.toLowerCase()))
  const pickBlock = (index: number) => {
    const option = slashOptions[index], range = slashRef.current
    if (!option || !range) return
    slashRef.current = null; setSlash(null)
    editor.chain().focus().deleteRange({ from: range.from, to: range.to }).run(); option.run()
  }
  slashKey.current = event => {
    if (!slashRef.current) return false
    if (event.key === "Escape") { slashRef.current = null; setSlash(null); return true }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") { setSlashIndex(value => (value + (event.key === "ArrowDown" ? 1 : -1) + slashOptions.length) % Math.max(slashOptions.length, 1)); return true }
    if (event.key === "Enter" || event.key === "Tab") { pickBlock(slashIndex); return true }
    return false
  }
  return <section className="td-document">
    {page.deletedAt && <div className="td-trash-banner" role="status">This page is in the trash.<button className="td-button td-glass" onClick={() => void onMetadata({ deleted: false })}>Restore</button></div>}
    {error && <div className="docs-error" role="alert">{error} {conflict ? <button className="td-button td-glass" onClick={() => { exportDraft(); try { sessionStorage.removeItem(draftKey) } catch {} window.location.reload() }}>Export draft and reload</button> : <button className="td-button td-glass" onClick={() => void save()}>Retry save</button>}</div>}
    {page.cover ? <div className="td-page-cover" style={{ background: coverBackground(page.cover) }}><div><button className="td-button td-glass" onClick={() => setPicker("cover")}>Change cover</button><button className="td-icon-button td-glass" aria-label="Remove cover" onClick={() => void onMetadata({ cover: "" })}><DocIcon name="fluent:dismiss-20-regular" size={16} /></button></div></div> : <div className="td-cover-spacer" />}
    <div className={`td-document-columns td-width-${page.pageWidth || "normal"}`}><article className="td-article">
      <div className="td-title-block">{page.icon && <button className="td-document-icon" aria-label="Change page icon" disabled={!!page.deletedAt} onClick={() => setPicker("icon")}>{page.icon}</button>}
        {!page.deletedAt && <div className="td-title-options">{!page.icon && <button className="td-button td-ghost" onClick={() => setPicker("icon")}><DocIcon name="smile-circle" size={16} />Add icon</button>}{!page.cover && <button className="td-button td-ghost" onClick={() => setPicker("cover")}><DocIcon name="gallery-wide" size={16} />Add cover</button>}</div>}
        <textarea ref={titleInput} rows={1} className="td-title" aria-label="Page title" placeholder="Untitled" value={title} readOnly={!!page.deletedAt} maxLength={300} onChange={event => { setTitle(event.target.value); latest.current.title = event.target.value; changed() }} onKeyDown={event => { if (event.key === "Enter") { event.preventDefault(); editor.commands.focus("start") } }} onBlur={() => { if (latest.current.title.trim()) void save() }} />
        <div className="td-document-meta"><span className="td-avatar td-avatar-small" aria-hidden>{(readProfile().name || "Guest").slice(0, 1)}</span><span>{readProfile().name || "Guest"}</span><span aria-hidden>•</span><span>Last updated {new Date(page.updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div>
      </div>
      <div className={`td-content ${editor.isEmpty ? "is-empty" : ""}`}><EditorContent editor={editor} /></div>
    </article>{(page.pageWidth || "normal") === "normal" && ((editor.getJSON() as DocContent).content || []).filter(node => node.type === "heading").length > 1 && <aside className="td-toc"><p>On this page</p>{((editor.getJSON() as DocContent).content || []).filter(node => node.type === "heading").map((node, index) => <button key={index} style={{ paddingLeft: (Number(node.attrs?.level || 1) - 1) * 12 }} onClick={() => editor.view.dom.querySelectorAll("h1,h2,h3")[index]?.scrollIntoView({ behavior: "smooth", block: "start" })}>{(node.content || []).map(child => child.text || "").join("") || "Untitled heading"}</button>)}</aside>}</div>
    {!page.deletedAt && <BubbleMenu editor={editor} appendTo={bubbleParent} options={bubbleOptions} className="td-floating td-format" shouldShow={showBubble}>
      {tools.map(tool => <button key={tool.label} title={tool.label} aria-label={tool.label} aria-pressed={tool.active} onMouseDown={event => event.preventDefault()} onClick={tool.run}>{tool.icon ? <DocIcon name={tool.icon} size={17} /> : tool.text}</button>)}<span className="td-tool-separator" /><button aria-label="Edit link" onMouseDown={event => event.preventDefault()} onClick={() => setLink(editor.getAttributes("link").href || "")}><DocIcon name="link" size={17} /></button>
      {editor.isActive("table") && <><button onClick={() => editor.chain().focus().addRowAfter().run()}>Add row</button><button onClick={() => editor.chain().focus().deleteTable().run()}>Remove table</button></>}
    </BubbleMenu>}
    {slash && <div className="td-floating td-slash" role="listbox" aria-label="Insert a block" style={{ top: Math.min(slash.top, innerHeight - 300), left: Math.min(slash.left, innerWidth - 350) }}><p>Basic blocks</p>{slashOptions.map((option, index) => <button key={option.label} role="option" aria-selected={index === slashIndex} onMouseDown={event => event.preventDefault()} onMouseEnter={() => setSlashIndex(index)} onClick={() => pickBlock(index)}><span>{option.icon ? <DocIcon name={option.icon} size={22} /> : "text" in option ? option.text : ""}</span><span><strong>{option.label}</strong><small>{option.description}</small></span></button>)}{!slashOptions.length && <p>No matching blocks.</p>}</div>}
    {link !== null && <DocModal title="Edit link" onClose={() => setLink(null)}><form className="td-link-form" onSubmit={event => { event.preventDefault(); if (!link.trim()) editor.chain().focus().unsetLink().run(); else { try { const url = new URL(link); if (!["http:", "https:", "mailto:"].includes(url.protocol)) throw new Error(); editor.chain().focus().extendMarkRange("link").setLink({ href: url.href }).run() } catch { setError("Enter an http, https, or mailto link."); return } } setLink(null) }}><label>Link URL<input autoFocus value={link} onChange={e => setLink(e.target.value)} placeholder="https://" /></label><button className="td-button td-primary">Apply link</button><button className="td-button td-ghost" type="button" onClick={() => setLink(null)}>Cancel</button></form></DocModal>}
    {picker === "icon" && <DocModal title="Page icon" onClose={() => setPicker(null)}><div className="td-emoji-grid">{["📄", "📚", "📝", "🗓️", "📐", "🧾", "💡", "🎯", "🧭", "📌", "✅", "🚀", "🛠️", "💬", "🏡", "📋"].map(icon => <button key={icon} aria-label={`Use ${icon} icon`} onClick={() => { void onMetadata({ icon }); setPicker(null) }}>{icon}</button>)}</div><button className="td-button td-ghost" onClick={() => { void onMetadata({ icon: "" }); setPicker(null) }}>Remove icon</button></DocModal>}
    {picker === "cover" && <DocModal title="Page cover" onClose={() => setPicker(null)}><div className="td-cover-grid">{COVERS.map(cover => <button key={cover.id} style={{ background: cover.css }} onClick={() => { void onMetadata({ cover: cover.id }); setPicker(null) }}>{cover.label}</button>)}</div><button className="td-button td-ghost" onClick={() => { void onMetadata({ cover: "" }); setPicker(null) }}>Remove cover</button></DocModal>}
    {history !== null && <aside className="td-history" aria-label="Version history"><header><h2>Version history</h2><button className="td-icon-button" aria-label="Close history" onClick={() => setHistory(null)}><DocIcon name="fluent:dismiss-20-regular" /></button></header>{!history.length && <p>Earlier versions appear after the first saved edit.</p>}{history.map(version => <div key={version.id}><strong>{version.title}</strong><p>{new Date(version.at).toLocaleString()} · {version.author}</p><button className="td-button td-glass" disabled={!!page.deletedAt} onClick={() => { if (!window.confirm("Replace the current content with this version? The current version stays in history.")) return; setTitle(version.title); latest.current.title = version.title; editor.commands.setContent(version.content as JSONContent, { emitUpdate: false }); latest.current.content = version.content; changed(); setHistory(null) }}>Restore version</button></div>)}</aside>}
  </section>
})
