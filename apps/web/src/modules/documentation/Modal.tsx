import { useEffect, useRef, type ReactNode } from "react"
import { DocIcon } from "./Icons"
export function DocModal({ title, description, onClose, children }: { title: string; description?: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal(); return () => ref.current?.close() }, [])
  return <dialog ref={ref} className="td-dialog" onCancel={event => { event.preventDefault(); onClose() }} onClick={event => { if (event.target === event.currentTarget) onClose() }} aria-label={title}>
    <header><div><h2>{title}</h2>{description && <p>{description}</p>}</div><button className="td-icon-button" aria-label="Close dialog" onClick={onClose}><DocIcon name="fluent:dismiss-20-regular" /></button></header>{children}
  </dialog>
}
