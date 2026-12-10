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
  private droneOscC: OscillatorNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private sequencerTimer: number | null = null;
  private seqStep = 0;

  // D Phrygian / dark minor ostinato motif (frequencies in Hz)
  private readonly ostinatoPattern = [
    146.83, // D3
    155.56, // Eb3 (ominous minor second)
    220.0,  // A3
    146.83, // D3
    174.61, // F3
    155.56, // Eb3
    130.81, // C3
    110.0,  // A2
  ];

  public ensureAudioContext(): AudioContext | null {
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
      void this.ctx.resume().then(() => {
        this.updateMusicVolume();
      }).catch(() => {});
    }
    return this.ctx;
  }

  public async unlock(): Promise<boolean> {
    const ctx = this.ensureAudioContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    this.updateMusicVolume();
    return ctx.state === 'running';
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal = 0.08) {
    if (this.muted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration);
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
          ? 0.075
          : 0.22;
    try {
      const now = this.ctx.currentTime;
      this.musicMasterGain.gain.cancelScheduledValues(now);
      this.musicMasterGain.gain.setTargetAtTime(target, now, 0.14);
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
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      void ctx.resume().then(() => {
        this.updateMusicVolume();
      }).catch(() => {});
    }
    if (this.muted || !this.musicEnabled) {
      this.updateMusicVolume();
      return;
    }
    if (this.musicPlaying) {
      this.updateMusicVolume();
      return;
    }

    try {
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, now);
      master.connect(ctx.destination);
      this.musicMasterGain = master;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(480, now);
      filter.Q.setValueAtTime(1.8, now);
      filter.connect(master);
      this.droneFilter = filter;

      // Deep sub-octave anchor (D2)
      const droneA = ctx.createOscillator();
      droneA.type = 'sawtooth';
      droneA.frequency.setValueAtTime(73.42, now);
      const droneAGain = ctx.createGain();
      droneAGain.gain.setValueAtTime(0.32, now);
      droneA.connect(droneAGain);
      droneAGain.connect(filter);
      droneA.start(now);
      this.droneOscA = droneA;

      // Audible midrange root (D3) so phone speakers reproduce the bed clearly
      const droneB = ctx.createOscillator();
      droneB.type = 'triangle';
      droneB.frequency.setValueAtTime(146.83, now);
      const droneBGain = ctx.createGain();
      droneBGain.gain.setValueAtTime(0.32, now);
      droneB.connect(droneBGain);
      droneBGain.connect(filter);
      droneB.start(now);
      this.droneOscB = droneB;

      // Subtle detuned fifth tension shimmer (A3)
      const droneC = ctx.createOscillator();
      droneC.type = 'sine';
      droneC.frequency.setValueAtTime(219.2, now);
      const droneCGain = ctx.createGain();
      droneCGain.gain.setValueAtTime(0.22, now);
      droneC.connect(droneCGain);
      droneCGain.connect(filter);
      droneC.start(now);
      this.droneOscC = droneC;

      this.musicPlaying = true;
      this.seqStep = 0;
      this.updateMusicVolume();

      const triggerPulse = () => {
        if (!this.musicPlaying || !this.ctx || !this.musicMasterGain) return;
        if (this.muted || !this.musicEnabled) return;
        if (this.ctx.state === 'suspended') return;
        try {
          const noteFreq =
            this.ostinatoPattern[this.seqStep % this.ostinatoPattern.length];
          this.seqStep += 1;

          const stepNow = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const overtone = this.ctx.createOscillator();
          const noteFilter = this.ctx.createBiquadFilter();
          const noteGain = this.ctx.createGain();

          osc.type = 'triangle';
          osc.frequency.setValueAtTime(noteFreq, stepNow);

          overtone.type = 'sine';
          overtone.frequency.setValueAtTime(noteFreq * 2, stepNow);

          noteFilter.type = 'lowpass';
          noteFilter.frequency.setValueAtTime(980, stepNow);
          noteFilter.frequency.exponentialRampToValueAtTime(320, stepNow + 0.62);

          noteGain.gain.setValueAtTime(0.0001, stepNow);
          noteGain.gain.linearRampToValueAtTime(0.55, stepNow + 0.035);
          noteGain.gain.exponentialRampToValueAtTime(0.0001, stepNow + 0.66);

          osc.connect(noteFilter);
          overtone.connect(noteFilter);
          noteFilter.connect(noteGain);
          noteGain.connect(this.musicMasterGain);

          osc.start(stepNow);
          overtone.start(stepNow);
          osc.stop(stepNow + 0.69);
          overtone.stop(stepNow + 0.69);
        } catch {
          // Ignore sequencer note errors
        }
      };

      triggerPulse();
      this.sequencerTimer = window.setInterval(triggerPulse, 700);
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
    for (const osc of [this.droneOscA, this.droneOscB, this.droneOscC]) {
      try {
        osc?.stop();
        osc?.disconnect();
      } catch {
        // ignore
      }
    }
    try {
      this.droneFilter?.disconnect();
      this.musicMasterGain?.disconnect();
    } catch {
      // ignore
    }
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneOscC = null;
    this.droneFilter = null;
    this.musicMasterGain = null;
  }

  playStep() {
    this.tone(260, 0.06, 'triangle', 0.065);
  }

  playUnlock() {
    this.tone(440, 0.11, 'sine', 0.09);
    setTimeout(() => this.tone(659.25, 0.16, 'sine', 0.09), 75);
  }

  playHit() {
    this.tone(150, 0.13, 'sawtooth', 0.08);
  }

  playVictory() {
    this.tone(523.25, 0.12, 'sine', 0.095);
    setTimeout(() => this.tone(659.25, 0.12, 'sine', 0.095), 90);
    setTimeout(() => this.tone(783.99, 0.22, 'sine', 0.1), 180);
  }
}

export const soundFx = new SoundEffects();
