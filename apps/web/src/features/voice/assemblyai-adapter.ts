import type { VoiceAdapter, VoiceAdapterHandlers } from "./voice-adapter";

/**
 * Integration boundary for the hackathon API. The dashboard and business tools
 * depend on VoiceAdapter, so this class can replace the browser fallback without
 * changing the Care flow when AssemblyAI access becomes available.
 */
export class AssemblyAIVoiceAdapter implements VoiceAdapter {
  readonly id = "assemblyai";
  readonly label = "AssemblyAI Voice Agent";

  isSupported(): boolean {
    return false;
  }

  start(handlers: VoiceAdapterHandlers): void {
    handlers.onError("AssemblyAI Voice Agent access is not enabled yet.");
  }

  stop(): void {}

  speak(): Promise<void> {
    return Promise.resolve();
  }
}

