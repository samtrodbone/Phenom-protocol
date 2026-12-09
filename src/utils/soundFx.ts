class SoundEffects {
  private ctx: AudioContext | null = null;
  public muted = false;

  // Ominous repetitive ambient music state
  private musicEnabled = true;
  private musicPlaying = false;
  private musicDucked = false;
  private musicMasterGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private sequencerTimer: number | null = null;
  private seqStep = 0;

  // D Phrygian / dark minor ostinato motif (frequencies in Hz)
  private readonly ostinatoPattern = [
    146.83, // D3
    155.56, // Eb3 (ominous minor second)
    110.0,  // A2
    146.83, // D3
    174.61, // F3
    155.56, // Eb3
    130.81, // C3
    110.0,  // A2
  ];

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal = 0.04) {
    if (this.muted) return;
    const ctx = this.getContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(gainVal, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {
      // Ignore Web Audio errors
    }
  }

  private updateMusicVolume() {
    if (!this.ctx || !this.musicMasterGain) return;
    const target =
      this.muted || !this.musicEnabled || !this.musicPlaying
        ? 0.0001
        : this.musicDucked
          ? 0.015
          : 0.055;
    try {
      this.musicMasterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicMasterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.18);
    } catch {
      // Ignore gain ramp errors
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    this.updateMusicVolume();
  }

  public setMusicEnabled(enabled: boolean) {
    this.musicEnabled = enabled;
    if (!enabled) {
      this.stopAmbientMusic();
    } else {
      this.updateMusicVolume();
    }
  }

  public setMusicDucked(ducked: boolean) {
    this.musicDucked = ducked;
    this.updateMusicVolume();
  }

  public startAmbientMusic() {
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.muted || !this.musicEnabled || this.musicPlaying) {
      this.updateMusicVolume();
      return;
    }
    const ctx = this.getContext();
    if (!ctx) return;

    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.connect(ctx.destination);
      this.musicMasterGain = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(240, ctx.currentTime);
      filter.Q.setValueAtTime(2.2, ctx.currentTime);
      filter.connect(master);
      this.droneFilter = filter;

      // Deep sub-octave steel drone
      const droneA = ctx.createOscillator();
      droneA.type = 'sawtooth';
      droneA.frequency.setValueAtTime(73.42, ctx.currentTime); // D2
      const droneAGain = ctx.createGain();
      droneAGain.gain.setValueAtTime(0.35, ctx.currentTime);
      droneA.connect(droneAGain);
      droneAGain.connect(filter);
      droneA.start();
      this.droneOscA = droneA;

      // Fifth / tritone tension shimmer
      const droneB = ctx.createOscillator();
      droneB.type = 'triangle';
      droneB.frequency.setValueAtTime(109.7, ctx.currentTime); // slightly detuned A2
      const droneBGain = ctx.createGain();
      droneBGain.gain.setValueAtTime(0.28, ctx.currentTime);
      droneB.connect(droneBGain);
      droneBGain.connect(filter);
      droneB.start();
      this.droneOscB = droneB;

      this.musicPlaying = true;
      this.seqStep = 0;
      this.updateMusicVolume();

      const triggerPulse = () => {
        if (!this.musicPlaying || !this.ctx || !this.musicMasterGain) return;
        if (this.muted || !this.musicEnabled) return;
        if (this.ctx.state === 'suspended') {
          void this.ctx.resume().catch(() => {});
        }
        try {
          const noteFreq =
            this.ostinatoPattern[this.seqStep % this.ostinatoPattern.length];
          this.seqStep += 1;

          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const noteFilter = this.ctx.createBiquadFilter();
          const noteGain = this.ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(noteFreq, now);

          noteFilter.type = 'lowpass';
          noteFilter.frequency.setValueAtTime(520, now);
          noteFilter.frequency.exponentialRampToValueAtTime(180, now + 0.68);

          noteGain.gain.setValueAtTime(0.0001, now);
          noteGain.gain.linearRampToValueAtTime(0.45, now + 0.04);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);

          osc.connect(noteFilter);
          noteFilter.connect(noteGain);
          noteGain.connect(this.musicMasterGain);

          osc.start(now);
          osc.stop(now + 0.75);
        } catch {
          // Ignore sequencer note errors
        }
      };

      triggerPulse();
      this.sequencerTimer = window.setInterval(triggerPulse, 760);
    } catch {
      this.stopAmbientMusic();
    }
  }

  public stopAmbientMusic() {
    this.musicPlaying = false;
    if (this.sequencerTimer !== null) {
      window.clearInterval(this.sequencerTimer);
      this.sequencerTimer = null;
    }
    try {
      this.droneOscA?.stop();
      this.droneOscA?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.droneOscB?.stop();
      this.droneOscB?.disconnect();
    } catch {
      // ignore
    }
    try {
      this.droneFilter?.disconnect();
      this.musicMasterGain?.disconnect();
    } catch {
      // ignore
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneFilter = null;
    this.musicMasterGain = null;
  }

  playStep() {
    this.tone(240, 0.05, 'triangle', 0.025);
  }

  playUnlock() {
    this.tone(440, 0.09, 'sine', 0.04);
    setTimeout(() => this.tone(660, 0.14, 'sine', 0.04), 75);
  }

  playHit() {
    this.tone(140, 0.11, 'sawtooth', 0.035);
  }

  playVictory() {
    this.tone(523.25, 0.1, 'sine', 0.04);
    setTimeout(() => this.tone(659.25, 0.1, 'sine', 0.04), 90);
    setTimeout(() => this.tone(783.99, 0.2, 'sine', 0.045), 180);
  }
}

export const soundFx = new SoundEffects();
