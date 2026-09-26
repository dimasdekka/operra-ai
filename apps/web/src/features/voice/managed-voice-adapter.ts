export type ManagedVoiceEvent = { type: string; text?: string; delta?: string; reply_id?: string; item_id?: string; name?: string; result?: Record<string, unknown> };
export interface ManagedVoiceHandlers {
  onState(state: "connecting" | "listening" | "speaking" | "ended"): void;
  onEvent(event: ManagedVoiceEvent): void;
  onError(message: string): void;
}

/** Audio transport only. Identity, business tools and API credentials stay on the server. */
export class ManagedVoiceAdapter {
  private socket?: WebSocket;
  private context?: AudioContext;
  private stream?: MediaStream;
  private worklet?: AudioWorkletNode;
  private sources = new Set<AudioBufferSourceNode>();
  private nextPlayback = 0;
  private disposed = false;
  private ending = false;
  private replyComplete = true;
  private closeTimer?: ReturnType<typeof setTimeout>;
  private readyTimer?: ReturnType<typeof setTimeout>;
  private microphoneMuted = false;
  private output?: GainNode;
  private ready = false;

  sendText(text: string): boolean {
    if (!this.ready || this.disposed || this.ending || this.socket?.readyState !== WebSocket.OPEN) return false;
    const content = text.trim();
    if (!content || content.length > 600) return false;
    this.socket.send(JSON.stringify({ type: "input.text", text: content }));
    return true;
  }

  setMicrophoneMuted(muted: boolean) {
    this.microphoneMuted = muted;
    this.stream?.getAudioTracks().forEach(track => { track.enabled = !muted; });
  }

  setSpeakerMuted(muted: boolean) {
    if (this.output) this.output.gain.value = muted ? 0 : 1;
  }

  async start(url: string, token: string, handlers: ManagedVoiceHandlers) {
    if (this.disposed || this.ending) return;
    handlers.onState("connecting");
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Microphone access requires HTTPS or localhost.");
      this.context = new AudioContext();
      this.output = this.context.createGain();
      this.output.connect(this.context.destination);
      await this.context.resume();
      if (this.disposed || this.ending) return;
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, channelCount: 1 } });
      if (this.disposed) { this.stream.getTracks().forEach(track => track.stop()); return; }
      await this.context.audioWorklet.addModule("/audio/pcm-capture.js");
      if (this.disposed) return;
      this.worklet = new AudioWorkletNode(this.context, "operra-pcm");
      this.context.createMediaStreamSource(this.stream).connect(this.worklet);
      // The processor outputs silence; connecting keeps capture active across browsers.
      this.worklet.connect(this.context.destination);
      this.socket = new WebSocket(url);
      let ready = false;
      this.readyTimer = setTimeout(() => {
        handlers.onError("Voice connection timed out. Please try again or use chat.");
        this.dispose();
      }, 25000);
      this.worklet.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        if (!ready || this.microphoneMuted || this.ending || this.socket?.readyState !== WebSocket.OPEN) return;
        if (this.socket.bufferedAmount > 128000) {
          handlers.onError("Your connection is too slow for live voice. Please reconnect or use chat.");
          this.end();
          return;
        }
        const bytes = new Uint8Array(event.data);
        let binary = "";
        for (const byte of bytes) binary += String.fromCharCode(byte);
        this.socket.send(JSON.stringify({ type: "input.audio", audio: btoa(binary) }));
      };
      this.socket.onopen = () => this.socket?.send(JSON.stringify({ token }));
      this.socket.onmessage = event => {
        if (this.disposed) return;
        let message;
        try { message = JSON.parse(event.data); } catch { return; }
        if (!message || typeof message !== "object" || typeof message.type !== "string") return;
        if (this.ending && message.type !== "session.ended") return;
        if (message.type === "session.ready") {
          clearTimeout(this.readyTimer); ready = true; this.ready = true; handlers.onState("listening");
        } else if (message.type === "reply.started") {
          this.replyComplete = false;
        } else if (message.type === "reply.audio" && !this.ending) {
          try {
            this.play(message.data); handlers.onState("speaking");
          } catch {
            handlers.onError("Voice audio could not be played. Please start a new call.");
            this.end();
          }
        } else if (message.type === "input.speech.started" || (message.type === "reply.done" && message.status === "interrupted")) {
          this.replyComplete = true;
          this.clearPlayback(); handlers.onState("listening");
        } else if (message.type === "reply.done") {
          this.replyComplete = true;
          if (this.sources.size === 0) handlers.onState("listening");
        } else if (message.type === "session.ended") {
          this.dispose(); handlers.onState("ended");
        } else if (message.type === "session.error" || message.type === "error") {
          handlers.onError(message.message ?? "Voice is unavailable. Please use chat."); this.dispose();
        }
        handlers.onEvent(message);
      };
      this.socket.onerror = () => { handlers.onError("Could not connect to voice. Please use chat or try again."); this.dispose(); };
      this.socket.onclose = () => { if (!this.disposed && !this.ending) handlers.onError("Voice connection closed. Start a new call to reconnect."); this.dispose(); handlers.onState("ended"); };
      this.onPlaybackEnd = () => { if (this.replyComplete && !this.ending && !this.disposed) handlers.onState("listening"); };
    } catch (error) {
      if (this.disposed || this.ending) return;
      const name = error instanceof Error ? error.name : "";
      const microphoneErrors: Record<string, string> = {
        NotAllowedError: "Microphone permission was denied. Allow microphone access in your browser, then start a new call.",
        NotFoundError: "No microphone was found. Connect a microphone, then start a new call.",
        NotReadableError: "Your microphone is unavailable or in use by another app. Check your audio device and try again.",
      };
      handlers.onError(microphoneErrors[name] ?? (error instanceof Error ? error.message : "Could not open the microphone."));
      this.dispose();
    }
  }

  private onPlaybackEnd = () => {};
  private play(encoded: string) {
    if (!this.context || this.disposed) return;
    const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
    if (!bytes.length || bytes.length % 2) throw new Error("Invalid PCM16 audio");
    const pcm = new DataView(bytes.buffer);
    const buffer = this.context.createBuffer(1, bytes.length / 2, 24000);
    const floats = buffer.getChannelData(0);
    for (let i = 0; i < floats.length; i++) floats[i] = pcm.getInt16(i * 2, true) / 32768;
    const source = this.context.createBufferSource();
    source.buffer = buffer; source.connect(this.output ?? this.context.destination);
    this.nextPlayback = Math.max(this.context.currentTime + .025, this.nextPlayback);
    source.start(this.nextPlayback); this.nextPlayback += buffer.duration;
    this.sources.add(source);
    source.onended = () => { this.sources.delete(source); source.disconnect(); if (!this.sources.size) this.onPlaybackEnd(); };
  }

  private clearPlayback() {
    for (const source of this.sources) { source.onended = null; source.stop(); source.disconnect(); }
    this.sources.clear(); this.nextPlayback = 0;
  }

  end() {
    if (this.ending || this.disposed) return;
    this.ending = true;
    clearTimeout(this.readyTimer);
    this.stream?.getTracks().forEach(track => track.stop());
    this.clearPlayback();
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify({ type: "session.end" }));
      this.closeTimer = setTimeout(() => this.dispose(), 2500);
    } else this.dispose();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    clearTimeout(this.closeTimer); clearTimeout(this.readyTimer);
    this.stream?.getTracks().forEach(track => track.stop());
    this.worklet?.disconnect();
    if (this.worklet) this.worklet.port.onmessage = null;
    this.clearPlayback();
    this.socket?.close();
    this.output?.disconnect();
    if (this.context && this.context.state !== "closed") void this.context.close().catch(() => {});
  }
}
