"use client"
import { ArrowUpRight, Hash, Radio, Search, UserPlus, Users, X } from "../common/icons"
import { useEffect, useRef, useState } from "react"
import type { ChatMsg } from "../../../shared/protocol"
import { conversationTitle, openInvite, openConversation, messagesFor, wave } from "../../session"
import { useOffice } from "../../store"
import { Composer } from "./Composer"
import { LetterAvatar } from "../avatar/LetterAvatar"
import { Markdown } from "./markdown"

function time(ts: number) {
  return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
}
function dayLabel(ts: number) {
  const d = new Date(ts)
  if (d.toDateString() === new Date().toDateString()) return "Hari ini"
  if (d.toDateString() === new Date(Date.now() - 86400000).toDateString()) return "Kemarin"
  return d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })
}

/** Collapses consecutive join lines into "A and B joined". */
function groupMessages(msgs: ChatMsg[]) {
  const out: { head: ChatMsg; items: ChatMsg[]; joins?: string[] }[] = []
  for (const m of msgs) {
    const prev = out.at(-1)
    if (m.system&&!m.from.startsWith('ai:')) {
      if (prev?.joins && m.ts - prev.head.ts < 30 * 60000) prev.joins.push(m.fromName)
      else out.push({ head: m, items: [], joins: [m.fromName] })
      continue
    }
    if (prev && !prev.joins && prev.head.from === m.from && m.ts - prev.items.at(-1)!.ts < 5 * 60000) prev.items.push(m)
    else out.push({ head: m, items: [m] })
  }
  return out
}

function joinText(names: string[]) {
  if (names.length === 1) return <><strong>{names[0]}</strong> joined</>
  if (names.length === 2) return <><strong>{names[0]}</strong> and <strong>{names[1]}</strong> joined</>
  return <><strong>{names[0]}</strong>, <strong>{names[1]}</strong> and {names.length - 2} others joined</>
}

function Welcome({ conv }: { conv: string }) {
  const office = useOffice()
  if (conv.startsWith("#")) {
    const ch = office.channels.find((c) => `#${c.name}` === conv)
    return (
      <div className="chat-welcome">
        <h3>Mulai percakapan di #{conv.slice(1)}</h3>
        {ch?.topic && <p>{ch.topic}</p>}
        {conv === "#general" && (
          <div className="welcome-cards">
            <button className="welcome-card pink" onClick={() => office.openSidebar("people")}>
              <ArrowUpRight size={14} className="corner" />
              <Users size={48} className="welcome-illustration" />
              <span>Temukan rekan di kantor</span>
            </button>
            <button className="welcome-card green" onClick={openInvite}>
              <ArrowUpRight size={14} className="corner" />
              <Radio size={48} className="welcome-illustration" />
              <span>Undang rekan ke kantor</span>
            </button>
          </div>
        )}
      </div>
    )
  }
  if (conv === "nearby") {
    return (
      <div className="chat-welcome">
        <h3>Percakapan sekitar</h3>
        <p>Pesan diterima rekan yang sedang berbicara denganmu di kantor.</p>
      </div>
    )
  }
  const name = conversationTitle(conv)
  return (
    <div className="chat-welcome">
      <LetterAvatar name={name} size={56} />
      <h3>{conv === office.meId ? "Catatan pribadi" : name}</h3>
      <p>{conv === office.meId ? "Simpan ide, catatan, dan tautan untuk dirimu sendiri." : `Mulai percakapan pribadi dengan ${name}.`}</p>
    </div>
  )
}

/** Full-width chat view shown in place of the map. */
export function ChatMain() {
  const office = useOffice()
  const conv = office.conversation
  const msgs = messagesFor(conv)
  const listRef = useRef<HTMLDivElement>(null)
  const [members, setMembers] = useState(false)
  const [searching, setSearching] = useState(false)
  const [query, setQuery] = useState('')
  const [newMessages,setNewMessages] = useState(false)
  const atBottom = useRef(true)
  const previousCount = useRef(msgs.length)
  const online = [...office.players.values()].filter(p=>conv.startsWith('#') || (conv==='nearby' ? p.id===office.meId || office.nearby.has(p.id) : p.id===office.meId || p.id===conv))
  const names = online.map((p) => p.name)
  const isChannel = conv.startsWith("#")
  const title = conversationTitle(conv)

  useEffect(() => {
    if (office.unread[conv] && document.visibilityState !== 'hidden') {
      office.unread = { ...office.unread, [conv]: 0 }
      office.emit()
    }
  }, [conv, msgs.length, office])

  useEffect(() => {
    atBottom.current=true
    previousCount.current=0
    setNewMessages(false); setQuery(''); setSearching(false)
  }, [conv])

  useEffect(() => {
    const el = listRef.current
    const last=msgs.at(-1)
    if (el && (atBottom.current || last?.from===office.meId)) { el.scrollTop = el.scrollHeight; setNewMessages(false) }
    else if(msgs.length>previousCount.current) setNewMessages(true)
    previousCount.current=msgs.length
  }, [msgs.length, conv])

  useEffect(()=>{
    const read=()=>{if(document.visibilityState==='visible' && office.conversation===conv){office.unread={...office.unread,[conv]:0};office.emit()}}
    document.addEventListener('visibilitychange',read)
    return()=>document.removeEventListener('visibilitychange',read)
  },[conv,office])

  const filtered = msgs.filter(m=>!query.trim() || `${m.fromName} ${m.text}`.toLowerCase().includes(query.trim().toLowerCase()))
  const groups = groupMessages(filtered)
  let lastDay = ""

  return (
    <section className="chat-main" aria-label={`Chat: ${title}`}>
      <header className="chat-main-head">
        <h2>
          {isChannel ? <Hash size={18} /> : conv === "nearby" ? <Radio size={18} /> : <LetterAvatar name={title} size={24} />}
          {title}
          {conv.startsWith('ai:')&&<span className="ai-badge">AI employee</span>}
        </h2>
        <div className="chat-main-actions">
          <div className="presence-pill" title={`${online.length} online`}>
            <span className="avatar-stack tight">
              {online.slice(0, 3).map((p) => <LetterAvatar key={p.id} name={p.name} size={20} ring />)}
            </span>
            <span>{online.length}</span>
            <span className="dot-online" />
          </div>
          <button className="pill-btn" aria-label="Lihat peserta percakapan" onClick={() => setMembers(!members)} aria-pressed={members}>
            <Users size={14} /> {online.length}
          </button>
          <button className="icon-btn" title="Cari pesan" aria-label="Cari pesan" aria-pressed={searching} onClick={()=>{setSearching(!searching);setQuery('')}}><Search size={18}/></button>
          <button className="icon-btn" title="Undang rekan" aria-label="Undang rekan" onClick={openInvite}><UserPlus size={18}/></button>
        </div>
      </header>
      {searching&&<div className="chat-search-row"><Search size={16}/><input className="input" aria-label="Cari di percakapan" placeholder="Cari pesan atau nama…" autoFocus value={query} onChange={e=>setQuery(e.target.value)}/><span>{filtered.length} pesan</span><button className="icon-btn" aria-label="Tutup pencarian pesan" onClick={()=>{setSearching(false);setQuery('')}}><X size={16}/></button></div>}

      <div className="chat-main-body">
        <div className="chat-scroll" ref={listRef} onScroll={e=>{const el=e.currentTarget;atBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<80;if(atBottom.current)setNewMessages(false)}}>
          <div className="chat-scroll-inner">
            {!query&&<Welcome conv={conv} />}
            {query&&!filtered.length&&<p className="chat-no-results">Tidak ada pesan yang cocok dengan “{query}”.</p>}
            {groups.map((g) => {
              const day = dayLabel(g.head.ts)
              const divider = day !== lastDay ? day : null
              lastDay = day
              return (
                <div key={g.head.id}>
                  {divider && msgs.length > 3 && <div className="day-divider"><span>{divider}</span></div>}
                  <div className="msg">
                      <LetterAvatar name={g.head.fromName} size={36} />
                    <div className="msg-main">
                      <div className="msg-head">
                        <strong>{g.head.from === office.meId ? g.head.fromName : g.head.fromName}</strong>
                        {g.head.from.startsWith('ai:')&&<span className="ai-badge">AI</span>}
                        <time>{time(g.head.ts)}</time>
                      </div>
                      {g.joins ? (
                        <div className="msg-system">{joinText(g.joins)}</div>
                      ) : (
                        g.items.map((m) => (
                          <div key={m.id} className="msg-body">
                            {m.text && <Markdown text={m.text} mentionNames={names} />}
                            {m.image && (
                              <a href={m.image} target="_blank" rel="noreferrer">
                                <img className="msg-image" src={m.image} alt="Shared image" onLoad={()=>{if(atBottom.current&&listRef.current)listRef.current.scrollTop=listRef.current.scrollHeight}} />
                              </a>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
            {conv.startsWith('ai:')&&office.players.get(conv)?.status==='busy'&&<div className="ai-thinking" role="status">{title} sedang menyiapkan jawaban…</div>}
          </div>
        </div>
        {members && (
          <aside className="members-panel" aria-label="Members">
            <div className="members-head">Members · {online.length}</div>
            <ul>
              {online.map((p) => (
                <li key={p.id}>
                  <LetterAvatar name={p.name} size={28} status={p.status} />
                  <span>{p.name}{p.id === office.meId && <span className="muted"> (you)</span>}</span>
                  {p.id!==office.meId&&<span className="chat-member-actions"><button className="icon-btn" title={`Sapa ${p.name}`} aria-label={`Sapa ${p.name}`} onClick={()=>wave(p.id)}>👋</button><button className="btn btn-ghost" onClick={()=>{openConversation(p.id);setMembers(false)}}>Pesan</button></span>}
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
      {newMessages&&!query&&<button className="chat-jump btn btn-blue" onClick={()=>{const el=listRef.current;if(el)el.scrollTo({top:el.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});atBottom.current=true;setNewMessages(false)}}>Pesan baru ↓</button>}

      <div className="chat-main-composer">
        <Composer key={conv} conv={conv} placeholder={`Tulis pesan ${isChannel ? `ke #${title}` : `untuk ${title}`}…`} />
      </div>
    </section>
  )
}
