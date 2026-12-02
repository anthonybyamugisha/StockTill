import type { SpeechHandlers, SpeechRecognizerPort } from './speechRecognizer';

/** Test double: no microphone needed. Call say("two bread") to simulate speech. */
export class FakeSpeechRecognizer implements SpeechRecognizerPort {
  isSupported = true;
  private handlers: SpeechHandlers | null = null;

  start(handlers: SpeechHandlers): void {
    this.handlers = handlers;
  }

  stop(): void {
    this.handlers?.onEnd?.();
    this.handlers = null;
  }

  say(text: string): void {
    this.handlers?.onFinal(text);
  }

  fail(message: string): void {
    this.handlers?.onError(message);
  }
}
