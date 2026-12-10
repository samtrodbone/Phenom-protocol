import { NarratorVoice, VoiceEngineMode } from '../types/phenom';
import { getApiEndpoint } from './apiConfig';

type SpeakingListener = (speaking: boolean) => void;

class VoiceEngine {
  private queue: Array<{
    text: string;
    voice: NarratorVoice;
    mode: VoiceEngineMode;
  }> = [];
  private isPlaying = false;
  private currentAudio: HTMLAudioElement | null = null;
  private currentAbort: AbortController | null = null;
  private debounceTimer: number | null = null;
  private generationId = 0;
  private listeners = new Set<SpeakingListener>();
  private clipCache = new Map<string, { base64: string; mimeType: string }>();
  private geminiCooldownUntil = 0;

  subscribeSpeaking(listener: SpeakingListener): () => void {
    this.listeners.add(listener);
    listener(this.isPlaying);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifySpeaking(state: boolean) {
    this.isPlaying = state;
    this.listeners.forEach((fn) => fn(state));
  }

  stopSpeech() {
    this.generationId += 1;
    this.queue = [];
    if (this.debounceTimer !== null) {
      window.clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    if (this.currentAbort) {
      this.currentAbort.abort();
      this.currentAbort = null;
    }
    if (this.currentAudio) {
      this.currentAudio.pause();
      this.currentAudio.src = '';
      this.currentAudio = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.isPlaying) {
      this.notifySpeaking(false);
    }
  }

  enqueueSpeech(
    text: string,
    voice: NarratorVoice,
    interrupt = false,
    mode: VoiceEngineMode = 'gemini'
  ) {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return;
    if (interrupt) {
      this.stopSpeech();
      this.queue.push({ text: clean, voice, mode });
      const myGen = this.generationId;
      // Brief debounce avoids firing TTS requests on rapid key-taps across corridors
      this.debounceTimer = window.setTimeout(() => {
        this.debounceTimer = null;
        if (myGen === this.generationId) {
          void this.drainQueue();
        }
      }, 220);
      return;
    }
    this.queue.push({ text: clean, voice, mode });
    if (!this.isPlaying && this.debounceTimer === null) {
      void this.drainQueue();
    }
  }

  private cacheClip(key: string, base64: string, mimeType: string) {
    if (this.clipCache.has(key)) this.clipCache.delete(key);
    this.clipCache.set(key, { base64, mimeType });
    if (this.clipCache.size > 40) {
      const oldest = this.clipCache.keys().next().value;
      if (oldest !== undefined) this.clipCache.delete(oldest);
    }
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

      if (next.mode === 'browser' || Date.now() < this.geminiCooldownUntil) {
        await this.playBrowserSpeech(next.text, myGen);
        continue;
      }

      const cacheKey = `${next.voice}:${next.text}`;
      const cached = this.clipCache.get(cacheKey);
      if (cached) {
        await this.playWavBase64(cached.base64, cached.mimeType, myGen);
        continue;
      }

      try {
        const controller = new AbortController();
        this.currentAbort = controller;

        const response = await fetch(getApiEndpoint('/api/phenom/speak'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            text: next.text,
            voiceName: next.voice,
          }),
        });

        if (myGen !== this.generationId) break;
        if (response.status === 429) {
          this.geminiCooldownUntil = Date.now() + 60_000;
          await this.playBrowserSpeech(next.text, myGen);
          continue;
        }
        if (!response.ok) {
          await this.playBrowserSpeech(next.text, myGen);
          continue;
        }

        const data = (await response.json()) as {
          audioBase64?: string | null;
          mimeType?: string;
          fallbackToBrowser?: boolean;
          cooldownMs?: number;
        };

        if (data.fallbackToBrowser || !data.audioBase64) {
          if (data.cooldownMs) {
            this.geminiCooldownUntil = Date.now() + data.cooldownMs;
          }
          await this.playBrowserSpeech(next.text, myGen);
          continue;
        }

        if (myGen !== this.generationId) continue;

        const mimeType = data.mimeType || 'audio/wav';
        this.cacheClip(cacheKey, data.audioBase64, mimeType);
        await this.playWavBase64(data.audioBase64, mimeType, myGen);
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') break;
        await this.playBrowserSpeech(next.text, myGen);
      } finally {
        this.currentAbort = null;
      }
    }

    if (myGen === this.generationId) {
      this.notifySpeaking(false);
    }
  }

  private playBrowserSpeech(text: string, myGen: number): Promise<void> {
    return new Promise((resolve) => {
      if (
        myGen !== this.generationId ||
        typeof window === 'undefined' ||
        !('speechSynthesis' in window)
      ) {
        resolve();
        return;
      }
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = 1.12;
        utter.pitch = 0.92;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }

  private playWavBase64(
    base64: string,
    mimeType: string,
    myGen: number
  ): Promise<void> {
    return new Promise((resolve) => {
      if (myGen !== this.generationId) {
        resolve();
        return;
      }
      const audio = new Audio(`data:${mimeType};base64,${base64}`);
      audio.playbackRate = 1.09;
      (audio as unknown as { preservesPitch?: boolean }).preservesPitch = true;
      this.currentAudio = audio;

      const finish = () => {
        if (this.currentAudio === audio) {
          this.currentAudio = null;
        }
        resolve();
      };

      audio.onended = finish;
      audio.onerror = finish;
      void audio.play().catch(finish);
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
        'This embedded viewing frame is still blocking the microphone seal. Refresh the preview page once—or open the vault in a full browser tab using the link below.',
    };
  }

  if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'Microphone access was denied by your browser. Click the site-settings icon in the address bar, set Microphone to Allow, and try again.',
    };
  }

  if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'No active microphone input was found on this terminal. Connect a microphone or headset and try again.',
    };
  }

  if (errName === 'NotReadableError' || errName === 'TrackStartError') {
    return {
      ok: false,
      blockedByFramePolicy: false,
      message:
        'Another application is currently holding the microphone channel open. Close it and tap Mic again.',
    };
  }

  return {
    ok: false,
    blockedByFramePolicy: inIframe,
    message:
      'Could not open the microphone channel here. Check your browser site permissions or open the vault in a full browser tab.',
  };
}

export async function diagnoseMicPermission(): Promise<MicDiagnosticResult> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    return {
      ok: false,
      blockedByFramePolicy: true,
      message:
        'This acoustic terminal cannot access microphone hardware inside the current frame. Open the vault in a full browser tab.',
    };
  }
  if (!isMicAllowedByFramePolicy()) {
    return {
      ok: false,
      blockedByFramePolicy: true,
      message:
        'This embedded viewing frame has not unlocked microphone permissions yet. Refresh the preview page or open the vault in a full browser tab.',
    };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
    return {
      ok: true,
      blockedByFramePolicy: false,
      message: 'Microphone channel unsealed and ready to hear your commands.',
    };
  } catch (err) {
    return formatMicError(err);
  }
}

export async function startMicCapture(options: {
  autoStopOnSilence: boolean;
  onAudioCaptured: (base64: string, mimeType: string) => void;
  onError: (message: string, blockedByFramePolicy?: boolean) => void;
  onLevel?: (level: number) => void;
}): Promise<MicCaptureController | null> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    options.onError(
      'This acoustic terminal cannot open a microphone channel inside the current frame. Open the vault in a full browser tab.',
      true
    );
    return null;
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  } catch (err) {
    const diag = formatMicError(err);
    options.onError(diag.message, diag.blockedByFramePolicy);
    return null;
  }

  const preferredMimes = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  const chosenMime =
    preferredMimes.find((m) =>
      typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)
    ) || '';

  let recorder: MediaRecorder;
  try {
    recorder = chosenMime
      ? new MediaRecorder(stream, { mimeType: chosenMime })
      : new MediaRecorder(stream);
  } catch {
    try {
      recorder = new MediaRecorder(stream);
    } catch {
      stream.getTracks().forEach((track) => track.stop());
      options.onError(
        'This browser cannot record microphone audio here. Try opening the vault in Chrome or Edge in a full tab.',
        false
      );
      return null;
    }
  }

  const chunks: BlobPart[] = [];
  let stopped = false;
  let rafId = 0;
  let audioCtx: AudioContext | null = null;

  const cleanup = () => {
    if (rafId) cancelAnimationFrame(rafId);
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    stream.getTracks().forEach((track) => track.stop());
  };

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) {
      chunks.push(ev.data);
    }
  };

  recorder.onstop = () => {
    cleanup();
    const mime = recorder.mimeType || chosenMime || 'audio/webm';
    const blob = new Blob(chunks, { type: mime });
    if (blob.size < 250) {
      options.onError('No clear voice reached the vault relay.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : '';
      if (!base64) {
        options.onError('Could not encode your spoken directive.');
        return;
      }
      options.onAudioCaptured(base64, mime);
    };
    reader.readAsDataURL(blob);
  };

  const stopRecording = () => {
    if (stopped) return;
    stopped = true;
    if (recorder.state !== 'inactive') {
      recorder.stop();
    } else {
      cleanup();
    }
  };

  // Monitor volume for level meter & optional automatic silence cut-off
  try {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume().catch(() => {});
      }
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 512;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.fftSize);
      const startedAt = performance.now();
      let heardSpeech = false;
      let silenceStart = 0;

      const tick = () => {
        if (stopped) return;
        analyser.getByteTimeDomainData(dataArray);
        let sumSq = 0;
        for (let i = 0; i < dataArray.length; i++) {
          const norm = (dataArray[i] - 128) / 128;
          sumSq += norm * norm;
        }
        const rms = Math.sqrt(sumSq / dataArray.length);
        options.onLevel?.(Math.min(1, rms * 8));

        const now = performance.now();
        if (rms > 0.012) {
          heardSpeech = true;
          silenceStart = 0;
        } else if (
          options.autoStopOnSilence &&
          heardSpeech &&
          now - startedAt > 650
        ) {
          if (!silenceStart) {
            silenceStart = now;
          } else if (now - silenceStart > 1100) {
            stopRecording();
            return;
          }
        } else if (
          options.autoStopOnSilence &&
          !heardSpeech &&
          now - startedAt > 9500
        ) {
          stopRecording();
          return;
        }

        rafId = requestAnimationFrame(tick);
      };

      rafId = requestAnimationFrame(tick);
    }
  } catch {
    // Recording still works via manual stop even if analyser fails
  }

  recorder.start(200);
  return { stop: stopRecording };
}
