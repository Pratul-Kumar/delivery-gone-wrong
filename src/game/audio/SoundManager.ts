import { clamp } from '../../utils/math';

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number;
  musicVolume: number;
}

export class SoundManager {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private settings: AudioSettings = {
    muted: false,
    sfxVolume: 0.7,
    musicVolume: 0.35,
  };

  unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyGains();
      this.startMusicLoop();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  applySettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    this.applyGains();
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  private applyGains(): void {
    if (!this.ctx || !this.sfxGain || !this.musicGain) return;
    const sfx = this.settings.muted ? 0 : clamp(this.settings.sfxVolume, 0, 1);
    const mus = this.settings.muted ? 0 : clamp(this.settings.musicVolume, 0, 1);
    this.sfxGain.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.03);
    this.musicGain.gain.setTargetAtTime(mus, this.ctx.currentTime, 0.05);
  }

  updateEngine(driving: boolean, speedMs: number): void {
    if (!this.ctx || !this.sfxGain) return;
    if (!driving) {
      if (this.engineGain) {
        this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      }
      return;
    }

    if (!this.engineOsc || !this.engineGain) {
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'triangle';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();
    }

    const freq = 52 + Math.min(95, Math.abs(speedMs) * 3.8);
    this.engineOsc.frequency.setTargetAtTime(freq, this.ctx.currentTime, 0.06);
    this.engineGain.gain.setTargetAtTime(0.08, this.ctx.currentTime, 0.08);
  }

  playUiClick(): void {
    this.playTone(540, 680, 0.06, 'sine', 0.14);
  }

  playPickup(): void {
    this.playTone(340, 560, 0.1, 'triangle', 0.22);
  }

  playDrop(): void {
    this.playTone(190, 95, 0.11, 'sine', 0.25);
  }

  playFragileHit(): void {
    this.playTone(1450, 820, 0.16, 'triangle', 0.25);
    this.playTone(2100, 1180, 0.14, 'sine', 0.18);
  }

  playCollision(intensity01 = 0.5): void {
    const vol = clamp(0.12 + intensity01 * 0.25, 0.1, 0.4);
    this.playTone(125, 45, 0.16, 'sawtooth', vol);
  }

  playHorn(): void {
    this.playTone(370, 368, 0.18, 'sawtooth', 0.16);
    this.playTone(466, 464, 0.18, 'sawtooth', 0.14);
  }

  playBrake(): void {
    this.playTone(720, 560, 0.12, 'sawtooth', 0.07);
  }

  playNpcChirp(happy: boolean): void {
    if (happy) {
      this.playTone(520, 740, 0.12, 'sine', 0.18);
    } else {
      this.playTone(380, 240, 0.16, 'square', 0.12);
    }
  }

  playDeliverySuccess(): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.playToneDelayed(f, f, 0.14, 'triangle', 0.22, idx * 0.09);
    });
  }

  playDeliveryFailure(): void {
    if (!this.ctx || !this.sfxGain) return;
    const notes = [330, 311, 293, 246];
    notes.forEach((f, idx) => {
      this.playToneDelayed(f, f * 0.94, 0.18, 'sawtooth', 0.16, idx * 0.14);
    });
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    this.playToneDelayed(startFreq, endFreq, durationSec, type, volume, 0);
  }

  private playToneDelayed(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec: number
  ): void {
    if (!this.ctx || !this.sfxGain) return;
    const t0 = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + durationSec);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const melody = [261.6, 329.6, 392.0, 329.6, 293.7, 349.2, 440.0, 392.0];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.ctx.state !== 'running') return;
      if (this.settings.muted || this.settings.musicVolume <= 0.01) return;

      const freq = melody[this.musicStep % melody.length]!;
      this.musicStep += 1;
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.08, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.38);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    }, 450);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    this.engineOsc?.stop();
    void this.ctx?.close();
    this.ctx = null;
  }
}
