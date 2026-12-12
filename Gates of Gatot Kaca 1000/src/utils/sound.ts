class SoundEngine {
  private ctx: AudioContext | null = null;
  private lastHoverAt = 0;

  public enabled = true;
  public sfxEnabled = true;
  public musicEnabled = true;
  public volume = 0.5; // 0.0 to 1.0

  private ensureCtx(force = false): AudioContext | null {
    if (!force && (!this.enabled || !this.sfxEnabled || this.volume <= 0.001)) {
      return null;
    }
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolume(percent: number) {
    const clamped = Math.max(0, Math.min(100, percent));
    this.volume = clamped / 100;
    this.enabled = clamped > 0 && this.sfxEnabled;
  }

  public setSfxEnabled(next: boolean) {
    this.sfxEnabled = next;
    this.enabled = next && this.volume > 0.001;
  }

  public setMusicEnabled(next: boolean) {
    this.musicEnabled = next;
  }

  private playTone(
    freq: number,
    type: OscillatorType,
    duration: number,
    baseVolume = 0.08,
    delay = 0,
    endFreq?: number,
    force = false
  ) {
    const ctx = this.ensureCtx(force);
    if (!ctx) return;

    const effectiveVol = force
      ? Math.max(0.015, baseVolume * (this.volume > 0.05 ? this.volume : 0.45))
      : baseVolume * this.volume;

    if (effectiveVol <= 0.0005) return;

    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(effectiveVol, start + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.02);
  }

  /**
   * Distinct sound toggle cue when enabling or muting game audio.
   */
  playSoundToggle(isTurningOn: boolean) {
    if (isTurningOn) {
      this.playTone(460, 'sine', 0.075, 0.08, 0, 690, true);
      this.playTone(690, 'triangle', 0.11, 0.075, 0.045, 920, true);
    } else {
      this.playTone(580, 'sine', 0.08, 0.07, 0, 310, true);
      this.playTone(310, 'triangle', 0.09, 0.05, 0.045, 190, true);
    }
  }

  /**
   * Subtle tactile micro-click when hovering over spin or betting controls.
   */
  playHoverClick() {
    if (!this.enabled || !this.sfxEnabled || this.volume <= 0.001) return;
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastHoverAt < 50) return;
    this.lastHoverAt = now;

    this.playTone(960, 'triangle', 0.024, 0.028, 0, 620);
  }

  playSpinStart() {
    this.playTone(180, 'triangle', 0.12, 0.09, 0, 340);
    this.playTone(320, 'sine', 0.1, 0.06, 0.05, 520);
  }

  playReelLand(colIndex: number) {
    const base = 115 + colIndex * 14;
    this.playTone(base, 'triangle', 0.09, 0.11, 0, 55);
  }

  playScatterLand(scatterCount: number) {
    const pitch = 523.25 + scatterCount * 110;
    this.playTone(pitch, 'sine', 0.25, 0.14, 0);
    this.playTone(pitch * 1.5, 'triangle', 0.3, 0.08, 0.04);
  }

  playTumbleWin(cascadeStep: number) {
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const root = scale[Math.min(cascadeStep, scale.length - 1)];
    this.playTone(root, 'sine', 0.16, 0.1, 0);
    this.playTone(root * 1.25, 'triangle', 0.2, 0.09, 0.06);
  }

  playOrbStrike() {
    this.playTone(220, 'sawtooth', 0.18, 0.07, 0, 880);
    this.playTone(880, 'sine', 0.28, 0.11, 0.08, 1320);
  }

  playBigWinFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((n, idx) => {
      this.playTone(n, 'triangle', 0.28, 0.12, idx * 0.09);
      this.playTone(n * 0.5, 'sine', 0.3, 0.08, idx * 0.09);
    });
  }

  playButtonClick() {
    this.playTone(440, 'sine', 0.045, 0.055, 0, 560);
  }
}

export const soundEngine = new SoundEngine();
