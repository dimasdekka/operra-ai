import StarterKit from "@tiptap/starter-kit"
import { TableKit } from "@tiptap/extension-table"
import { TaskList, TaskItem } from "@tiptap/extension-list"
import Image from "@tiptap/extension-image"
import Highlight from "@tiptap/extension-highlight"
import { Details, DetailsContent, DetailsSummary } from "@tiptap/extension-details"
import { Node, mergeAttributes } from "@tiptap/core"

// Preserve Trackdocs callouts when importing its templates or exported editor JSON.
const Callout = Node.create({
  name: "callout", group: "block", content: "block+", defining: true,
  addAttributes: () => ({ tone: { default: "info", parseHTML: el => el.getAttribute("data-tone"), renderHTML: attrs => ({ "data-tone": attrs.tone }) } }),
  parseHTML: () => [{ tag: 'div[data-type="callout"]' }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-type": "callout" }), 0],
})
export const extensions = [StarterKit.configure({ link: { openOnClick: false, protocols: ["https", "http", "mailto"] } }), TableKit.configure({ table: { resizable: false } }), TaskList, TaskItem.configure({ nested: true }), Image, Highlight, Callout, Details.configure({ persist: true }), DetailsContent, DetailsSummary]
