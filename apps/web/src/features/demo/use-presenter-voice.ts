"use client";

import { useEffect, useRef, useState } from "react";
import { ManagedVoiceAdapter, type ManagedVoiceEvent } from "@/features/voice/managed-voice-adapter";
import { featureRequest } from "@/lib/feature-http";

export function usePresenterVoice(onEvent: (event: ManagedVoiceEvent) => void) {
  const [state, setState] = useState("ended");
  const [error, setError] = useState("");
  const [microphoneMuted, setMicrophoneMuted] = useState(false);
  const [speakerMuted, setSpeakerMuted] = useState(false);
  const adapter = useRef<ManagedVoiceAdapter | null>(null);
  const generation = useRef(0);
  const callback = useRef(onEvent);
  callback.current = onEvent;
  function end() {
    generation.current += 1;
    adapter.current?.dispose();
    adapter.current = null;
    setState("ended");
    setMicrophoneMuted(false); setSpeakerMuted(false);
  }
  useEffect(() => () => { generation.current += 1; adapter.current?.dispose(); }, []);
  async function start() {
    if (adapter.current) return;
    const current = ++generation.current;
    const transport = new ManagedVoiceAdapter();
    adapter.current = transport;
    setState("connecting"); setError("");
    try {
      const session = await featureRequest<{ session_id: string; access_token: string }>("/v1/public/demo/voice-sessions", { method: "POST", body: JSON.stringify({ consent: true }) });
      if (current !== generation.current) return;
      const url = new URL(`${process.env.NEXT_PUBLIC_API_URL ?? "/api"}/v1/public/demo/voice-sessions/${session.session_id}`, window.location.origin);
      url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
      await transport.start(url.toString(), session.access_token, {
        onState: next => { if (current === generation.current) { setState(next); if (next === "ended") end(); } },
        onEvent: event => { if (current === generation.current) callback.current(event); },
        onError: message => { if (current === generation.current) { setError(message); end(); } },
      });
    } catch (caught) {
      if (current === generation.current) { setError(caught instanceof Error ? caught.message : "Voice unavailable. Please use text."); end(); }
    }
  }
  function toggleMicrophone() {
    const next = !microphoneMuted;
    adapter.current?.setMicrophoneMuted(next); setMicrophoneMuted(next);
  }
  function toggleSpeaker() {
    const next = !speakerMuted;
    adapter.current?.setSpeakerMuted(next); setSpeakerMuted(next);
  }
  function sendText(text: string) { return adapter.current?.sendText(text) ?? false; }
  return { state, error, active: state !== "ended", start, end, sendText, microphoneMuted, speakerMuted, toggleMicrophone, toggleSpeaker };
}
