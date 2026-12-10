import * as piperTts from '@mintplex-labs/piper-tts-web';
import { NarratorVoice, VoiceEngineMode } from '../types/phenom';
import { soundFx } from './soundFx';

type SpeakingListener = (speaking: boolean) => void;
type VoiceStatusListener = (status: string | null) => void;

const VOICE_TUNING: Record<NarratorVoice, { rate: number; pitch: number }> = {
  Charon: { rate: 1.09, pitch: 0.88 },
  Kore: { rate: 1.12, pitch: 1.02 },
  Fenrir: { rate: 1.07, pitch: 0.82 },
  Puck: { rate: 1.15, pitch: 1.08 },
  Zephyr: { rate: 1.1, pitch: 0.98 },
};

const PIPER_VOICE_ID = 'en_US-lessac-low';

function sanitizeForSpeech(raw: string): string {
  return raw
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[—–·•]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
}

function splitIntoChunks(text: string, maxLen: number): string[] {
  const clean = sanitizeForSpeech(text);
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;
    if (trimmed.length <= maxLen) {
      chunks.push(trimmed);
      continue;
    }
    const words = trimmed.split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxLen) {
        current += ` ${word}`;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) chunks.push(current);
  }

  return chunks;
}

class VoiceEngine {
  private queue: Array<{
    text: string;
    voice: NarratorVoice;
    mode: VoiceEngineMode;
  }> = [];
  private isPlaying = false;
  private debounceTimer: number | null = null;
  private generationId = 0;
  private listeners = new Set<SpeakingListener>();
  private statusListeners = new Set<VoiceStatusListener>();
  private voiceStatus: string | null = null;

  private forcePiperFallback = false;
  private browserFailStreak = 0;
  private activeUtterance: SpeechSynthesisUtterance | null = null;
  private activeAudioSource: AudioBufferSourceNode | null = null;
  private piperSessionPromise: Promise<piperTts.TtsSession> | null = null;
  private lastCancelAt = 0;

  subscribeSpeaking(listener: SpeakingListener): () => void {
    this.listeners.add(listener);
    listener(this.isPlaying);
    return () => {
      this.listeners.delete(listener);
    };
  }

  subscribeStatus(listener: VoiceStatusListener): () => void {
    this.statusListeners.add(listener);
    listener(this.voiceStatus);
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private setStatus(status: string | null) {
    this.voiceStatus = status;
    this.statusListeners.forEach((fn) => fn(status));
  }

  private notifySpeaking(state: boolean) {
    this.isPlaying = state;
    this.listeners.forEach((fn) => fn(state));
  }

  public prime() {
    void soundFx.unlock();
    if (
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof window.speechSynthesis.resume === 'function'
    ) {
      try {
        window.speechSynthesis.resume();
      } catch {
        // Ignore resume errors
      }
    }
  }

  stopSpeech() {
    this.generationId += 1;
    this.queue = [];
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.activeUtterance = null;
    if (this.activeAudioSource) {
      try {
        this.activeAudioSource.onended = null;
        this.activeAudioSource.stop();
        this.activeAudioSource.disconnect();
      } catch {
        // Ignore stop errors
      }
      this.activeAudioSource = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          this.lastCancelAt = Date.now();
        }
      } catch {
        // Ignore speechSynthesis cancel errors
      }
    }
    if (this.isPlaying) {
      this.notifySpeaking(false);
    }
  }

  enqueueSpeech(
    text: string,
    voice: NarratorVoice,
    interrupt = false,
    mode: VoiceEngineMode = 'browser'
  ) {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    this.prime();
    if (interrupt) {
      this.stopSpeech();
      this.queue.push({ text: clean, voice, mode });
      const myGen = this.generationId;
      this.debounceTimer = window.setTimeout(() => {
        this.debounceTimer = null;
        if (myGen === this.generationId) {
          void this.drainQueue();
        }
      }, 90);
      return;
    }
    this.queue.push({ text: clean, voice, mode });
    if (!this.isPlaying && this.debounceTimer === null) {
      void this.drainQueue();
    }
  }

  private async waitForVoices(): Promise<SpeechSynthesisVoice[]> {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return [];
    }
    const existing = window.speechSynthesis.getVoices();
    if (existing && existing.length > 0) return existing;

    return new Promise((resolve) => {
      let settled = false;
      const done = () => {
        if (settled) return;
        settled = true;
        window.speechSynthesis.removeEventListener?.('voiceschanged', onChanged);
        resolve(window.speechSynthesis.getVoices() || []);
      };
      const onChanged = () => done();
      window.speechSynthesis.addEventListener?.('voiceschanged', onChanged);
      window.setTimeout(done, 550);
    });
  }

  private async drainQueue() {
    const myGen = this.generationId;
    if (this.queue.length === 0) {
      this.notifySpeaking(false);
      return;
    }

    this.notifySpeaking(true);

    while (this.queue.length > 0 && myGen === this.generationId) {
      const next = this.queue.shift();
      if (!next) break;
      const chunks = splitIntoChunks(next.text, 160);
      for (const chunk of chunks) {
        if (myGen !== this.generationId) break;
        const usedBrowser =
          !this.forcePiperFallback &&
          (await this.tryPlayBrowserChunk(chunk, next.voice, myGen));
        if (!usedBrowser && myGen === this.generationId) {
          await this.playPiperNeuralChunk(chunk, next.voice, myGen);
        }
      }
    }

    if (myGen === this.generationId) {
      this.notifySpeaking(false);
    }
  }

  private pickSystemVoice(
    voices: SpeechSynthesisVoice[],
    voice: NarratorVoice
  ): SpeechSynthesisVoice | null {
    if (!voices || voices.length === 0) return null;
    const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
    const rawPool = english.length > 0 ? english : voices;
    // Prefer natural OS/cloud-grade local voices over harsh eSpeak voices
    const preferred = rawPool.filter(
      (v) =>
        /natural|neural|google|samantha|daniel|karen|serena|aria|guy|jenny|ava|allison|alex|enhanced|premium/i.test(
          v.name
        ) && !/espeak/i.test(v.name)
    );
    const nonEspeak = rawPool.filter((v) => !/espeak/i.test(v.name));
    const pool =
      preferred.length > 0
        ? preferred
        : nonEspeak.length > 0
          ? nonEspeak
          : rawPool;
    const indexMap: Record<NarratorVoice, number> = {
      Charon: 0,
      Kore: 1,
      Fenrir: 2,
      Puck: 3,
      Zephyr: 4,
    };
    return pool[indexMap[voice] % pool.length] || pool[0];
  }

  private async tryPlayBrowserChunk(
    chunk: string,
    voice: NarratorVoice,
    myGen: number
  ): Promise<boolean> {
    if (
      myGen !== this.generationId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      this.forcePiperFallback = true;
      return false;
    }

    const voices = await this.waitForVoices();
    if (myGen !== this.generationId) return true;

    const elapsedSinceCancel = Date.now() - this.lastCancelAt;
    if (elapsedSinceCancel < 75) {
      await new Promise((r) => window.setTimeout(r, 75 - elapsedSinceCancel));
    }
    if (myGen !== this.generationId) return true;

    return new Promise((resolve) => {
      if (myGen !== this.generationId) {
        resolve(true);
        return;
      }

      let started = false;
      let finished = false;
      let startWatchdog: number | null = null;
      let maxWatchdog: number | null = null;

      const cleanup = () => {
        if (startWatchdog !== null) {
          window.clearTimeout(startWatchdog);
          startWatchdog = null;
        }
        if (maxWatchdog !== null) {
          window.clearTimeout(maxWatchdog);
          maxWatchdog = null;
        }
        if (this.activeUtterance === utter) {
          this.activeUtterance = null;
        }
      };

      const finish = (ok: boolean) => {
        if (finished) return;
        finished = true;
        cleanup();
        resolve(ok);
      };

      const utter = new SpeechSynthesisUtterance(chunk);
      this.activeUtterance = utter;
      const tuning = VOICE_TUNING[voice] || VOICE_TUNING.Charon;
      utter.rate = tuning.rate;
      utter.pitch = tuning.pitch;
      const sysVoice = this.pickSystemVoice(voices, voice);
      if (sysVoice) {
        utter.voice = sysVoice;
      }

      utter.onstart = () => {
        started = true;
        this.browserFailStreak = 0;
        if (startWatchdog !== null) {
          window.clearTimeout(startWatchdog);
          startWatchdog = null;
        }
      };

      utter.onend = () => {
        finish(true);
      };

      utter.onerror = () => {
        if (myGen !== this.generationId) {
          finish(true);
          return;
        }
        if (!started) {
          this.browserFailStreak += 1;
          if (this.browserFailStreak >= 2 || voices.length === 0) {
            this.forcePiperFallback = true;
          }
          finish(false);
        } else {
          finish(true);
        }
      };

      // Give the OS/browser speech service time to initialize; fall back to neural Piper if silent
      startWatchdog = window.setTimeout(() => {
        if (!started && !finished) {
          try {
            window.speechSynthesis.cancel();
            this.lastCancelAt = Date.now();
          } catch {
            // ignore
          }
          if (myGen === this.generationId) {
            this.browserFailStreak += 1;
            if (this.browserFailStreak >= 2 || voices.length === 0) {
              this.forcePiperFallback = true;
            }
            finish(false);
          } else {
            finish(true);
          }
        }
      }, 1500);

      maxWatchdog = window.setTimeout(() => {
        if (!finished) {
          finish(true);
        }
      }, Math.max(5500, chunk.length * 140));

      try {
        window.speechSynthesis.resume();
        window.speechSynthesis.speak(utter);
      } catch {
        this.forcePiperFallback = true;
        finish(false);
      }
    });
  }

  private async getPiperSession(): Promise<piperTts.TtsSession | null> {
    if (!this.piperSessionPromise) {
      this.setStatus('Warming onboard neural voice...');
      this.piperSessionPromise = piperTts.TtsSession.create({
        voiceId: PIPER_VOICE_ID,
        progress: (prog) => {
          if (prog.total > 0 && prog.url.endsWith('.onnx')) {
            const pct = Math.min(100, Math.round((prog.loaded / prog.total) * 100));
            this.setStatus(
              pct < 100
                ? `Caching onboard neural voice (${pct}%)...`
                : null
            );
          }
        },
      })
        .then((session) => {
          this.setStatus(null);
          return session;
        })
        .catch((err) => {
          this.piperSessionPromise = null;
          this.setStatus(null);
          throw err;
        });
    }
    try {
      return await this.piperSessionPromise;
    } catch {
      return null;
    }
  }

  private async playPiperNeuralChunk(
    chunk: string,
    voice: NarratorVoice,
    myGen: number
  ): Promise<void> {
    if (myGen !== this.generationId || !chunk.trim()) return;

    const session = await this.getPiperSession();
    if (!session || myGen !== this.generationId) return;

    let wavBlob: Blob;
    try {
      wavBlob = await session.predict(chunk);
    } catch {
      return;
    }

    if (myGen !== this.generationId) return;

    const ctx = soundFx.ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }
    if (myGen !== this.generationId) return;

    let audioBuffer: AudioBuffer;
    try {
      const arr = await wavBlob.arrayBuffer();
      audioBuffer = await ctx.decodeAudioData(arr);
    } catch {
      return;
    }
    if (myGen !== this.generationId) return;

    const tuning = VOICE_TUNING[voice] || VOICE_TUNING.Charon;

    await new Promise<void>((resolve) => {
      let done = false;
      let safetyTimer: number | null = null;
      let source: AudioBufferSourceNode | null = null;

      const finish = () => {
        if (done) return;
        done = true;
        if (safetyTimer !== null) {
          window.clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        if (this.activeAudioSource === source) {
          this.activeAudioSource = null;
        }
        resolve();
      };

      try {
        source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.playbackRate.value = tuning.rate;
        this.activeAudioSource = source;

        const voiceGain = ctx.createGain();
        voiceGain.gain.setValueAtTime(0.92, ctx.currentTime);

        source.connect(voiceGain);
        voiceGain.connect(ctx.destination);

        source.onended = finish;
        const durationMs =
          Math.ceil((audioBuffer.duration / tuning.rate) * 1000) + 400;
        safetyTimer = window.setTimeout(finish, durationMs);
        source.start(0);
      } catch {
        finish();
      }
    });
  }
}

export const voiceEngine = new VoiceEngine();

export interface MicCaptureController {
  stop: () => void;
}

export interface MicDiagnosticResult {
  ok: boolean;
  blockedByFramePolicy: boolean;
  message: string;
}

function isMicAllowedByFramePolicy(): boolean {
  try {
    const doc = document as unknown as {
      permissionsPolicy?: { allowsFeature?: (f: string) => boolean };
      featurePolicy?: { allowsFeature?: (f: string) => boolean };
    };
    if (doc.permissionsPolicy?.allowsFeature) {
      return doc.permissionsPolicy.allowsFeature('microphone');
    }
    if (doc.featurePolicy?.allowsFeature) {
      return doc.featurePolicy.allowsFeature('microphone');
    }
  } catch {
    // Ignore unsupported policy inspection APIs
  }
  return true;
}

function formatMicError(err: unknown): MicDiagnosticResult {
  const errName =
    err instanceof DOMException || err instanceof Error ? err.name : '';
  const errMsg =
    err instanceof Error ? err.message : String(err ?? '');
  const lower = errMsg.toLowerCase();
  const inIframe = (() => {
    try {
      return window.self !== window.top;
    } catch {
      return true;
    }
  })();

  const frameBlocked =
    !isMicAllowedByFramePolicy() ||
    lower.includes('policy') ||
    lower.includes('permissions policy') ||
    lower.includes('feature policy') ||
    (inIframe && errName === 'NotAllowedError' && !lower.includes('user denied'));

  if (frameBlocked) {
    return {
      ok: false,
      blockedByFramePolicy: true,
      message:
        'This viewing frame blocks microphone access. Open the chronicle in a full browser tab or type directly into the command bar.',
    };
  }

  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'Microphone access was denied by your browser. Allow Microphone in site settings or type commands directly.',
    };
  }

  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'No active microphone input was found on this device. Connect a mic or type commands directly.',
    };
  }

  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'Another application is currently using the microphone. Close it and tap Mic again.',
    };
  }

  return {
    ok: false,
    blockedByFramePolicy: inIframe,
    message:
      'Could not open local microphone recognition here. Check site permissions or type directly below.',
  };
}

export async function diagnoseMicPermission(): Promise<MicDiagnosticResult> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      ok: false,
      blockedByFramePolicy: true,
      message:
        'Microphone capture is unavailable in this embedded view. Open in a full browser tab or type directly.',
    };
  }
  if (!isMicAllowedByFramePolicy()) {
    return {
      ok: false,
      blockedByFramePolicy: true,
      message:
        'This viewing frame restricts microphone access. Open in a full browser tab to enable voice.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    const hasSpeechRec = Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
        .SpeechRecognition ||
        (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown })
          .webkitSpeechRecognition
    );
    return {
      ok: true,
      blockedByFramePolicy: false,
      message: hasSpeechRec
        ? 'Local microphone & onboard speech recognition ready (zero cloud APIs).'
        : 'Microphone unlocked, though this browser lacks local Web SpeechRecognition. Type commands cleanly in the chronicle bar.',
    };
  } catch (err) {
    return formatMicError(err);
  }
}

interface BrowserSpeechRecognitionEvent {
  results: ArrayLike<{
    isFinal?: boolean;
    0: { transcript: string };
  }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((ev: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export async function startOnboardSpeechRecognition(options: {
  autoStopOnSilence: boolean;
  onTranscript: (text: string) => void;
  onError: (message: string, blockedByFramePolicy?: boolean) => void;
  onLevel?: (level: number) => void;
}): Promise<MicCaptureController | null> {
  const win = window as unknown as {
    SpeechRecognition?: new () => BrowserSpeechRecognition;
    webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
  };
  const SpeechRecCtor = win.SpeechRecognition || win.webkitSpeechRecognition;

  if (!SpeechRecCtor) {
    options.onError(
      'Local browser speech recognition is unavailable in this browser/frame. Type your directive directly into the chronicle bar.',
      false
    );
    return null;
  }

  let recognition: BrowserSpeechRecognition;
  try {
    recognition = new SpeechRecCtor();
  } catch {
    options.onError(
      'Could not initialize local speech recognition. Type your directive directly below.',
      false
    );
    return null;
  }

  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.continuous = !options.autoStopOnSilence;
  recognition.maxAlternatives = 1;

  let stopped = false;
  let delivered = false;
  let pulseTimer: number | null = window.setInterval(() => {
    options.onLevel?.(0.25 + Math.random() * 0.45);
  }, 160);

  const cleanup = () => {
    if (pulseTimer !== null) {
      window.clearInterval(pulseTimer);
      pulseTimer = null;
    }
    options.onLevel?.(0);
  };

  recognition.onresult = (ev) => {
    const chunks: string[] = [];
    for (let i = 0; i < ev.results.length; i++) {
      const item = ev.results[i];
      if (item && item[0]?.transcript) {
        chunks.push(item[0].transcript.trim());
      }
    }
    const transcript = chunks.join(' ').trim();
    if (transcript && !delivered) {
      delivered = true;
      stopped = true;
      cleanup();
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
      options.onTranscript(transcript);
    }
  };

  recognition.onerror = (ev) => {
    if (stopped) return;
    stopped = true;
    cleanup();
    const errCode = ev?.error || '';
    if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
      const diag = formatMicError(new DOMException('Microphone blocked', 'NotAllowedError'));
      options.onError(diag.message, diag.blockedByFramePolicy);
    } else if (errCode === 'no-speech') {
      options.onError('No spoken words heard by local recognition. Tap Mic and try again.', false);
    } else {
      options.onError('Local speech recognition could not capture a phrase. Try typing below.', false);
    }
  };

  recognition.onend = () => {
    cleanup();
    if (!stopped && !delivered) {
      stopped = true;
      options.onError('No spoken words heard. Tap Mic or type into the chronicle.', false);
    }
  };

  try {
    recognition.start();
  } catch (err) {
    cleanup();
    const diag = formatMicError(err);
    options.onError(diag.message, diag.blockedByFramePolicy);
    return null;
  }

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      cleanup();
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors
      }
    },
  };
}
