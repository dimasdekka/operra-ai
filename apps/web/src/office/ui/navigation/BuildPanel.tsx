"use client"
// Build mode panel: place furniture/decor, paint floors and walls, create or demolish rooms.
import { Brush, Check, Eraser, Hammer, LayoutPanelTop, Redo2, RotateCw, Search, Sofa, Trash2, Undo2, X } from "../common/icons"
import { useEffect, useState } from "react"
import { OBJECT_GROUPS, demolishOps, labelOf, rotateObj, moveOps, moveError, deleteSelectionOps, renameAreaOps } from "../../editor/operations"
import { objectThumbnail, floorThumbnail } from "../../scene/thumbnails"
import { FLOORS, FOOTPRINT, areas, type Floor, type Obj } from "../../world/map"
import { editMap, redoEdit, resetOfficeMap, undoEdit } from "../../session"
import { useOffice, type BuildTool } from "../../store"

import {AreaSettings,AREA_TYPES} from "./AreaSettings"
import { Dropdown } from "../common/Dropdown"

const objThumb = objectThumbnail
const floorThumb = floorThumbnail
const MATERIAL_LABEL: Record<Floor, string> = {
  grass: 'Rumput', path: 'Batu alam', wall: 'Tembok', hall: 'Kayu terang',
  lavender: 'Karpet ungu', slate: 'Chevron abu', rug: 'Karpet abu',
  kitchen: 'Ubin dapur', game: 'Ubin gelap', wood: 'Parket', carpet: 'Karpet teal',
  marble: 'Marmer', deck: 'Dek kayu', water: 'Air', rugWarm: 'Karpet hangat',
  rugBlue: 'Karpet biru', stripe: 'Karpet garis', huddle: 'Karpet rapat', diamond: 'Motif berlian',
}

const TOOLS: { id: BuildTool; label: string; icon: React.ReactNode; key: string }[] = [
  { id: "select", label: "Pindah", icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M12 3v18M3 12h18m-12-6 3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/></svg>, key: "V" },
  { id: "object", label: "Aset", icon: <Sofa size={18} />, key: "1" },
  { id: "floor", label: "Material", icon: <Brush size={18} />, key: "2" },
  { id: "erase", label: "Hapus", icon: <Eraser size={18} />, key: "3" },
  { id: "room", label: "Ruang", icon: <LayoutPanelTop size={18} />, key: "4" },
]

const ROOM_FLOORS: Floor[] = ["grass", "path", "deck", "water","carpet", "wood", "slate", "lavender", "marble", "kitchen", "game", "hall", "rugWarm", "rugBlue"]

export function BuildButton() {
  const office = useOffice()
  return (
    <button
      className={`mc-btn ${office.build.open ? "is-active" : ""}`}
      title="Atur kantor (B)"
      aria-label="Atur kantor"
      aria-pressed={office.build.open}
      onClick={() => { office.build.open = !office.build.open; office.emit() }}
    >
      <Hammer size={16} />
    </button>
  )
}

export function BuildPanel() {
  const office = useOffice()
  const b = office.build
  const [confirmReset, setConfirmReset] = useState(false)
  const [confirmDemolish, setConfirmDemolish] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [areaSettings,setAreaSettings]=useState<string|null>(null)
  const [editingRoom,setEditingRoom]=useState<string|null>(null)
  const [roomName,setRoomName]=useState('')
  const [present, setPresent] = useState(b.open)
  useEffect(() => {
    if (b.open) { setPresent(true); return }
    const timeout = window.setTimeout(() => setPresent(false), 200)
    return () => window.clearTimeout(timeout)
  }, [b.open])

  // "B" toggles build mode from anywhere on the stage.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if(office.inviteOpen)return
      const el = document.activeElement
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT")) return
      if (e.code === "KeyB" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        office.build.open = !office.build.open
        office.emit()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [office])

  if (!present && !b.open) return null
  const set = (patch: Partial<typeof b>) => { Object.assign(office.build, patch); office.emit() }
  const q = query.trim().toLowerCase()

  return (
    <aside className={`build-panel ${b.open ? 'is-open' : 'is-closing'}`} inert={!b.open} aria-label="Atur kantor" onPointerDown={e=>e.stopPropagation()}>
      <header className="bp-head">
        <Hammer size={16} />
        <div className="bp-title"><h2>Atur kantor</h2><span>Ruang yang terasa milikmu.</span></div>
        <span className="grow" />
        <button className="icon-btn" title="Urungkan (Ctrl+Z)" aria-label="Urungkan" disabled={!office.undoDepth} onClick={undoEdit}>
          <Undo2 size={16} />
        </button>
        <button className="icon-btn" title="Ulangi (Ctrl+Y)" aria-label="Ulangi" disabled={!office.redoDepth} onClick={redoEdit}>
          <Redo2 size={16} />
        </button>
        <button className="icon-btn" title="Tutup (Esc)" aria-label="Tutup panel desain" onClick={() => set({ open: false })}>
          <X size={16} />
        </button>
      </header>

      <div className="bp-tools" role="tablist" aria-label="Alat desain" onKeyDown={e=>{
        if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return
        e.preventDefault()
        e.stopPropagation()
        const current=TOOLS.findIndex(t=>t.id===b.tool)
        const next=e.key==='Home'?0:e.key==='End'?TOOLS.length-1:(current+(e.key==='ArrowRight'?1:-1)+TOOLS.length)%TOOLS.length
        set({tool:TOOLS[next].id})
        e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next]?.focus()
      }}>
        <span className="bp-tool-indicator" aria-hidden="true" style={{transform:`translateX(${TOOLS.findIndex(t=>t.id===b.tool)*100}%)`}}/>
        {TOOLS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`build-tab-${t.id}`}
            aria-controls="build-content"
            tabIndex={b.tool===t.id?0:-1}
            aria-selected={b.tool === t.id}
            className={`bp-tool ${b.tool === t.id ? "is-active" : ""}`}
            title={`${t.label} (${t.key})`}
            onClick={() => {set({ tool: t.id });setConfirmReset(false)}}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="bp-body" role="tabpanel" id="build-content" aria-labelledby={`build-tab-${b.tool}`} tabIndex={0}>
        <div className="bp-content" key={b.tool}>
        {b.tool==='select'&&<>
          <p className="bp-hint">Pilih aset, lalu seret ke tempat barunya.</p>
          {b.selection?<><div className="bp-selected"><img src={objThumb(b.selection.o)} alt="" className="bp-selected-img"/><div><div className="bp-selected-name">{labelOf(b.selection.o)}</div><div className="bp-hint">{b.selection.w} × {b.selection.h} tile · {b.selection.x}, {b.selection.y}</div></div></div>
            <div className="bp-actions"><button className="btn btn-ghost" disabled={rotateObj(b.selection.o)===b.selection.o} onClick={()=>{const s=b.selection!,o=rotateObj(s.o),ops=moveOps(s,s.x,s.y,o);if(ops){editMap(ops);const [w,h]=FOOTPRINT[o]??[1,1];set({selection:{...s,o,w,h}})}else office.toast(moveError(s,s.x,s.y,o)??'Rotasi tidak muat')}}>Putar (R)</button>
            <button className="btn btn-ghost" onClick={()=>set({obj:b.selection!.o,stamp:[b.selection!.w,b.selection!.h],tool:'object',selection:null})}>Salin</button>
            <button className="btn btn-danger" onClick={()=>{editMap(deleteSelectionOps(b.selection!));set({selection:null})}}>Hapus</button></div>
            <button className="btn btn-ghost" onClick={()=>set({selection:null})}>Batalkan pilihan (Esc)</button>
          </>:<div className="bp-empty"><span className="bp-empty-icon"><Sofa size={32}/></span><h3>Ubah suasana kantor</h3><p>Klik furnitur atau dekorasi di kantor untuk memindahkan, memutar, atau menyalinnya.</p><button className="btn btn-ghost" onClick={()=>set({tool:'object'})}>Jelajahi aset <span aria-hidden="true">→</span></button><small><kbd>R</kbd> Putar pilihan <span>·</span> <kbd>Esc</kbd> Batalkan</small></div>}
        </>}
        {b.tool === "object" && (
          <>
            <div className="bp-selected">
              <img src={objThumb(b.obj)} alt="" className="bp-selected-img" />
              <div className="grow">
                <div className="bp-selected-name">{labelOf(b.obj)}</div>
                <div className="bp-hint">{(b.stamp??FOOTPRINT[b.obj]??[1,1]).join(' × ')} tile · Klik map atau seret dari katalog</div>
              </div>
              <button className="btn btn-ghost bp-rotate" disabled={rotateObj(b.obj)===b.obj} title="Putar / variasi (R)" onClick={() => set({ obj: rotateObj(b.obj),stamp:null })}>
                <RotateCw size={14} /> R
              </button>
            </div>
            <label className="bp-search-wrap"><Search size={16}/><input className="input bp-search" aria-label="Cari aset" placeholder="Cari furnitur, tanaman, dekorasi…" value={query} onChange={(e) => setQuery(e.target.value)} />{query&&<button className="icon-btn" aria-label="Hapus pencarian" onClick={()=>setQuery('')}><X size={14}/></button>}</label>
            {OBJECT_GROUPS.map((g) => {
              const items = g.items.filter((o) => !q || labelOf(o).toLowerCase().includes(q) || o.toLowerCase().includes(q))
              if (!items.length) return null
              return (
                <section key={g.name} className="bp-group">
                  <h3>{g.name}</h3>
                  <div className="bp-grid">
                    {items.map((o) => (
                      <button
                        key={o}
                        draggable
                        onDragStart={e=>{e.dataTransfer.setData('application/x-oppera-object',o);e.dataTransfer.effectAllowed='copy';set({obj:o,stamp:null})}}
                        className={`bp-item ${b.obj === o ? "is-selected" : ""}`}
                        title={labelOf(o)}
                        aria-label={labelOf(o)}
                        aria-pressed={b.obj === o}
                        onClick={() => set({ obj: o,stamp:null })}
                      >
                        <img src={objThumb(o)} alt="" />
                        <span className="bp-item-label">{labelOf(o)}</span>
                        {b.obj===o&&<span className="bp-item-check"><Check size={10}/></span>}
                      </button>
                    ))}
                  </div>
                </section>
              )
            })}
            {!OBJECT_GROUPS.some(g=>g.items.some(o=>!q||labelOf(o).toLowerCase().includes(q)||o.toLowerCase().includes(q)))&&<p role="status" className="bp-hint">Tidak ada aset yang cocok dengan pencarian.</p>}
          </>
        )}

        {b.tool === "floor" && (
          <>
            <div className="bp-wall-modes" role="group" aria-label="Lantai dan batas ruang">
              {([['surface','Lantai'],['wall','Tembok'],['door','Pintu'],['window','Jendela'],['removeWall','Buka batas']] as const).map(([mode,label])=><button key={mode} className="btn btn-ghost" aria-pressed={(b.floorMode??'surface')===mode} onClick={()=>set({floorMode:mode})}>{label}</button>)}
            </div>
            <p className="bp-hint">{!b.floorMode||b.floorMode==='surface'?'Pilih material, lalu seret pada lantai.':'Klik atau seret di sisi lantai untuk mengubah batas ruang.'}</p>
            {(!b.floorMode||b.floorMode==='surface')&&
            <div className="bp-grid floors">
              {FLOORS.filter(f=>f!=='wall').map((f) => (
                <button
                  key={f}
                  className={`bp-item floor ${b.floor === f ? "is-selected" : ""}`}
                  title={MATERIAL_LABEL[f]}
                  aria-pressed={b.floor === f}
                  onClick={() => set({ floor: f, floorMode:'surface' })}
                >
                  <img src={floorThumb(f)} alt="" />
                  <span>{MATERIAL_LABEL[f]}</span>
                </button>
              ))}
            </div>
            }
          </>
        )}

        {b.tool === "erase" && (
          <div className="bp-empty">
            <Eraser size={28} />
            <h3>Beri ruang untuk ide baru</h3>
            <p>Klik aset atau seret kotak untuk menghapus beberapa sekaligus.</p>
            <p className="bp-hint">Ubah lantai dan tembok lewat tab Material.</p>
          </div>
        )}

        {b.tool === "room" && (
          <>
            <div className="bp-form">
              <label className="field">
                <span className="field-label">Nama ruang / lahan</span>
                <input className="input" placeholder="Contoh: Ruang kreatif" maxLength={40} value={b.room.name}
                  onChange={(e) => set({ room: { ...b.room, name: e.target.value } })} />
              </label>
              <label className="field">Bentuk area<Dropdown label="Bentuk area baru" value={b.room.walled===false?'open':'room'} options={[{value:'room',label:'Ruang bertembok'},{value:'open',label:'Lahan terbuka'}]} onChange={value=>set({room:{...b.room,walled:value==='room'}})}/></label>
              <label className="field">Fungsi area<Dropdown label="Fungsi area baru" value={b.room.kind??'work'} options={AREA_TYPES.map(([value,label])=>({value,label}))} onChange={value=>set({room:{...b.room,kind:value as typeof b.room.kind,meeting:value==='meeting',private:value==='meeting',floor:value==='garden'?'grass':b.room.floor}})}/></label>
              <span className="field-label">Material lantai</span>
              <div className="bp-grid floors compact">
                {ROOM_FLOORS.map((f) => (
                  <button key={f} className={`bp-item floor ${b.room.floor === f ? "is-selected" : ""}`} title={MATERIAL_LABEL[f]}
                    aria-pressed={b.room.floor === f} onClick={() => set({ room: { ...b.room, floor: f } })}>
                    <img src={floorThumb(f)} alt="" />
                  </button>
                ))}
              </div>
              <label className="bp-check">
                <input type="checkbox" checked={b.room.private} onChange={(e) => set({ room: { ...b.room, private: e.target.checked } })} />
                Percakapan privat di dalam area
              </label>
              <label className="bp-check">
                <input type="checkbox" checked={b.room.meeting}
                  onChange={(e) => set({ room: { ...b.room, meeting: e.target.checked, private: e.target.checked || b.room.private } })} />
                Aktifkan tampilan rapat
              </label>
              <p className="bp-hint">Gambar kotak di map. Lahan terbuka minimal 2 × 2, ruang bertembok minimal 3 × 3. Semua perubahan mendukung Undo.</p>
            </div>
            {areaSettings&&areas.find(a=>a.name===areaSettings)&&<AreaSettings key={areaSettings} area={areas.find(a=>a.name===areaSettings)!} onClose={()=>setAreaSettings(null)}/>}
            <section className="bp-group">
              <h3>Ruang &amp; area ({areas.length})</h3>
              <ul className="bp-rooms">
                {areas.map((a) => (
                  <li key={a.name}>
                    {editingRoom===a.name?<><input className="input" aria-label="Nama ruangan" value={roomName} maxLength={40} onChange={e=>setRoomName(e.target.value)}/><button className="btn btn-blue bp-small" disabled={!roomName.trim()||areas.some(other=>other.name!==a.name&&other.name===roomName.trim())} onClick={()=>{editMap(renameAreaOps(a.name,{name:roomName.trim()}));setEditingRoom(null)}}>Simpan</button><button className="icon-btn" aria-label="Batal mengubah nama" onClick={()=>setEditingRoom(null)}><X size={14}/></button></>:<>
                    <span className="grow">
                      <span className="bp-room-name">{a.name}</span>
                      <span className="bp-room-meta">
                        {a.w}×{a.h}{a.meeting ? " · meeting" : a.private ? " · private" : ""}
                      </span>
                    </span>
                    <button className="btn btn-ghost bp-small" onClick={()=>setAreaSettings(a.name)}>Atur area</button><button className="btn btn-ghost bp-small" onClick={()=>{setEditingRoom(a.name);setRoomName(a.name)}}>Ubah nama</button>
                    {confirmDemolish === a.name ? (
                      <button className="btn btn-danger bp-small" onClick={() => { editMap(demolishOps(a.name)); setConfirmDemolish(null) }}>
                        Hapus area
                      </button>
                    ) : (
                      <button className="icon-btn" title="Hapus area beserta tembok dan furniturnya" aria-label={`Remove ${a.name}`}
                        onClick={() => setConfirmDemolish(a.name)}>
                        <Trash2 size={15} />
                      </button>
                    )}
                    </>}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}
        </div>
      </div>

      <footer className="bp-foot">
        <span className="bp-hint">
          <kbd>Ctrl Z</kbd> Urungkan
        </span>
        <button
          className={`btn ${confirmReset ? "btn-danger" : "btn-ghost"} bp-small`}
          onClick={() => {
            if (!confirmReset) { setConfirmReset(true); setTimeout(() => setConfirmReset(false), 4000); return }
            setConfirmReset(false)
            resetOfficeMap()
          }}
        >
          {confirmReset ? "Yakin? Klik lagi" : "Reset kantor"}
        </button>
      </footer>
    </aside>
  )
}
