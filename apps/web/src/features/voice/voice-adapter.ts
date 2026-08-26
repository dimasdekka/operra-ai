export type VoiceStatus = "idle" | "listening" | "speaking";

export interface VoiceAdapterHandlers {
  onStatus(status: VoiceStatus): void;
  onTranscript(text: string, isFinal: boolean): void;
  onError(message: string): void;
}

export interface VoiceAdapter {
  readonly id: string;
  readonly label: string;
  isSupported(): boolean;
  start(handlers: VoiceAdapterHandlers): void;
  stop(): void;
  speak(text: string): Promise<void>;
}

