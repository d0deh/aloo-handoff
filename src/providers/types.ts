// Portable contracts: no DOM, React, Node or Next.js types.
export type ProviderId = 'openai' | 'gemini' | 'gpt-live';
export type Language = 'ar' | 'en' | 'zh' | 'ur' | 'hi' | 'id' | 'tr' | 'fr' | 'es' | 'bn';
export type Mode = 'hold' | 'auto';
export type Side = 'a' | 'b';
export type AudioFrame = { samples: Float32Array; sampleRate: number };
export type TextEvent = { text: string; language?: string };
export type SessionCredential = { token: string; expiresAt: number; target: Language };
export interface TranslationProvider {
  start(credential: SessionCredential): Promise<void>;
  sendAudio(frame: AudioFrame): void;
  endInput(): void;
  /** Discard pending local turn data without closing the connection. */
  finishTurn?(): void;
  /** Cumulative successfully sent PCM duration, including provider input tails. */
  getInputSecondsSent?(): number;
  onSourceText(callback: (event: TextEvent) => void): void;
  onTranslatedText(callback: (event: TextEvent) => void): void;
  onTranslatedAudio(callback: (frame: AudioFrame) => void): void;
  onError(callback: (code: string) => void): void;
  onTurnEnd(callback: () => void): void;
  stop(): void;
}
export interface RealtimeTransport {
  connect(token: string, handlers: {message: (data: unknown) => void; audio: (frame: AudioFrame) => void; error: (code: string) => void}): Promise<void>;
  sendAudio(frame: AudioFrame): void;
  sendEvent(event: unknown): void;
  close(): void;
}
export interface SocketTransport {
  connect(url: string, handlers: {message: (data: unknown) => void; error: (code: string) => void}, options?: { headers: Record<string, string> }): Promise<void>;
  send(data: unknown): void;
  close(): void;
}
