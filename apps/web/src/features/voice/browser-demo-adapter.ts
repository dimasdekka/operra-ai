import type {
  VoiceAdapter,
  VoiceAdapterHandlers,
} from "./voice-adapter";

interface RecognitionAlternative {
  transcript: string;
}

interface RecognitionResult {
  isFinal: boolean;
  0: RecognitionAlternative;
}

interface RecognitionEvent extends Event {
  resultIndex: number;
  results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent extends Event {
  error: string;
}

interface RecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  start(): void;
  stop(): void;
}

type RecognitionConstructor = new () => RecognitionInstance;

declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

export class BrowserDemoVoiceAdapter implements VoiceAdapter {
  readonly id = "browser-demo";
  readonly label = "Browser voice fallback";
  private recognition: RecognitionInstance | null = null;

  isSupported(): boolean {
    if (typeof window === "undefined") return false;
    return Boolean(window.SpeechRecognition ?? window.webkitSpeechRecognition);
  }

  start(handlers: VoiceAdapterHandlers): void {
    const Recognition =
      window.SpeechRecognition ?? window.webkitSpeechRecognition;
    if (!Recognition) {
      handlers.onError(
        "Voice recognition is not available in this browser. Use the reliable demo button.",
      );
      return;
    }

    this.stop();
    const recognition = new Recognition();
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.lang = "en-US";
    recognition.onstart = () => handlers.onStatus("listening");
    recognition.onresult = (event) => {
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index];
        handlers.onTranscript(result[0].transcript.trim(), result.isFinal);
      }
    };
    recognition.onerror = (event) => {
      handlers.onError(`Microphone error: ${event.error}`);
    };
    recognition.onend = () => handlers.onStatus("idle");
    recognition.start();
    this.recognition = recognition;
  }

  stop(): void {
    this.recognition?.stop();
    this.recognition = null;
    if (typeof window !== "undefined") {
      window.speechSynthesis?.cancel();
    }
  }

  speak(text: string): Promise<void> {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(fallbackTimeout);
        resolve();
      };
      const estimatedDuration = Math.max(
        4_000,
        Math.min(10_000, text.split(/\s+/).length * 420),
      );
      const fallbackTimeout = window.setTimeout(finish, estimatedDuration);
      utterance.lang = "en-US";
      utterance.rate = 1.03;
      utterance.pitch = 0.96;
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    });
  }
}
