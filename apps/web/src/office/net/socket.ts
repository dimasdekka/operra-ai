"use client"
import type { ClientMsg, ServerMsg } from "../../shared/protocol"
import { getEnv } from "../../shared/env"

type Handler = (msg: ServerMsg) => void

export class Socket {
  private ws: WebSocket | null = null
  private joinMessage: Extract<ClientMsg,{t:'join'}> | null = null
  private retry: ReturnType<typeof setTimeout> | null = null
  private attempts = 0
  private session = [...crypto.getRandomValues(new Uint8Array(32))].map(n=>n.toString(16).padStart(2,'0')).join('')
  private closedByUser = false

  constructor(
    private onMessage: Handler,
    private onStatus: (open: boolean) => void,
  ) {}

  connect() {
    if (this.closedByUser) return
    const proto = location.protocol === "https:" ? "wss" : "ws"
    const defaultUrl = `${proto}://${location.host}/ws`
    const url = new URL(getEnv("VITE_WS_URL") || getEnv("NEXT_PUBLIC_WS_URL") || defaultUrl, location.href)
    url.searchParams.set('session', this.session)
    const ws = new WebSocket(url)
    this.ws = ws
    ws.onopen = () => {
      if (this.ws !== ws || this.closedByUser) { ws.close(); return }
      this.attempts = 0
      if (this.joinMessage) ws.send(JSON.stringify(this.joinMessage))
      this.onStatus(true)
    }
    ws.onmessage = (e) => {
      if (this.ws !== ws || this.closedByUser) return
      try {
        this.onMessage(JSON.parse(e.data))
      } catch {
        // ignore malformed frames
      }
    }
    ws.onclose = () => {
      if (this.ws !== ws) return
      this.onStatus(false)
      if (!this.closedByUser) this.retry = setTimeout(() => { this.retry = null; this.connect() }, Math.min(10000, 750 * 2 ** this.attempts++))
    }
    ws.onerror = () => ws.close()
  }

  send(msg: ClientMsg) {
    const data = JSON.stringify(msg)
    if (msg.t === 'join') this.joinMessage = {...msg}
    if(this.joinMessage && msg.t==='move') Object.assign(this.joinMessage,{x:msg.x,y:msg.y})
    if(this.joinMessage && msg.t==='update') {
      for(const key of ['name','role','look'] as const) if(msg.patch[key]!==undefined) Object.assign(this.joinMessage,{[key]:msg.patch[key]})
    }
    if (this.ws?.readyState === WebSocket.OPEN) { this.ws.send(data); return true }
    // Never replay stale movement, chat, or signalling after reconnecting.
    return false
  }

  get isUserClosed() {
    return this.closedByUser
  }

  close() {
    this.closedByUser = true
    if (this.retry) clearTimeout(this.retry)
    this.retry = null
    this.ws?.close()
  }
}
