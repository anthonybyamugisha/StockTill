/**
 * Speech recognition port + Web Speech API adapter.
 * The rest of the voice feature depends only on SpeechRecognizerPort.
 */

export interface SpeechHandlers {
  /** Partial text while the cashier is still speaking. */
  onInterim?: (text: string) => void;
  /** A finished phrase. */
  onFinal: (text: string) => void;
  /** A human-readable error message. */
  onError: (message: string) => void;
  /** Recognition stopped (silence, stop(), or error). */
  onEnd?: () => void;
}

export interface SpeechRecognizerPort {
  readonly isSupported: boolean;
  start(handlers: SpeechHandlers): void;
  stop(): void;
}

// Minimal typings: the Web Speech API is not in every TypeScript DOM lib.
interface RecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  readonly [index: number]: { readonly transcript: string };
}
interface RecognitionEvent {
  readonly resultIndex: number;
  readonly results: ArrayLike<RecognitionResult>;
}
interface RecognitionErrorEvent {
  readonly error: string;
}
interface RecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
type RecognitionCtor = new () => RecognitionInstance;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionCtor;
    webkitSpeechRecognition?: RecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const ERROR_MESSAGES: Record<string, string> = {
  'not-allowed': 'Microphone access was blocked. Allow the microphone in the browser and try again.',
  'service-not-allowed': 'Speech recognition is not allowed in this browser.',
  'no-speech': "I didn't hear anything. Tap the microphone and try again.",
  'audio-capture': 'No microphone was found.',
  network: 'Speech recognition needs an internet connection.',
  'language-not-supported': 'This language is not supported by the browser.',
};

export class WebSpeechRecognizer implements SpeechRecognizerPort {
  private recognition: RecognitionInstance | null = null;

  /** @param lang BCP-47 language tag, e.g. "en-GB" or "en-US". */
  constructor(private readonly lang: string = 'en-GB') {}

  get isSupported(): boolean {
    return getRecognitionCtor() !== null;
  }

  start(handlers: SpeechHandlers): void {
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      handlers.onError('Voice input is not supported in this browser. Use Chrome or Edge, or type instead.');
      handlers.onEnd?.();
      return;
    }
    this.stop();

    const recognition = new Ctor();
    recognition.lang = this.lang;
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const result = event.results[i];
        const text = result?.[0]?.transcript?.trim() ?? '';
        if (!result || !text) continue;
        if (result.isFinal) handlers.onFinal(text);
        else interim += `${text} `;
      }
      handlers.onInterim?.(interim.trim());
    };

    recognition.onerror = (event) => {
      // "aborted" happens when we call stop() ourselves; not an error for the user.
      if (event.error === 'aborted') return;
      handlers.onError(ERROR_MESSAGES[event.error] ?? `Voice input failed (${event.error}).`);
    };

    recognition.onend = () => {
      if (this.recognition === recognition) this.recognition = null;
      handlers.onEnd?.();
    };

    this.recognition = recognition;
    try {
      recognition.start();
    } catch {
      this.recognition = null;
      handlers.onError('Could not start voice input. Try again.');
      handlers.onEnd?.();
    }
  }

  stop(): void {
    this.recognition?.stop();
  }
}
