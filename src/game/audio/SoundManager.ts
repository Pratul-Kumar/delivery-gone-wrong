export type MemeAudioSlotId =
  | 'tea_break'
  | 'khaini_break'
  | 'petrol_stop'
  | 'pothole_patch'
  | 'final_stretch'
  | 'finish'
  | 'dnf';
const MEME_AUDIO_SLOTS: Record<MemeAudioSlotId, { defaultVolume: number }> = {
  tea_break: { defaultVolume: 0.75 },
  khaini_break: { defaultVolume: 0.75 },
  petrol_stop: { defaultVolume: 0.75 },
  pothole_patch: { defaultVolume: 0.8 },
  final_stretch: { defaultVolume: 0.85 },
  finish: { defaultVolume: 0.85 },
  dnf: { defaultVolume: 0.85 },
};
const resolveMemeAudioUrl = (_slotId: MemeAudioSlotId): string => '';

export interface AudioSettings {
  muted: boolean;
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  memeAudioEnabled?: boolean;
}

interface AudioManifest {
  slots?: Partial<Record<MemeAudioSlotId, string>>;
}

export class SoundManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicBeat = 0;
  private finalStretchActive = false;
  private settings: AudioSettings = {
    muted: false,
    sfxVolume: 0.75,
    musicVolume: 0.4,
    memeAudioEnabled: true,
  };
  private unlocked = false;
  private manifestLoaded = false;
  private availableSlots: Partial<Record<MemeAudioSlotId, string>> = {};
  private decodedBuffers = new Map<MemeAudioSlotId, AudioBuffer>();

  constructor(initialSettings?: Partial<AudioSettings>) {
    if (initialSettings) {
      this.settings = { ...this.settings, ...initialSettings };
    }
  }

  unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applyVolumes();
    this.setupEngineOscillator();
    this.startMusicLoop();
    this.unlocked = true;
    void this.loadAudioManifest();
  }

  private async loadAudioManifest(): Promise<void> {
    if (this.manifestLoaded || typeof fetch !== 'function') return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    this.manifestLoaded = true;
    try {
      const manifestUrl =
        typeof window !== 'undefined' && window.location?.pathname?.startsWith('/delivery-gone-wrong')
          ? '/delivery-gone-wrong/audio/manifest.json'
          : '/audio/manifest.json';
      const resp = await fetch(manifestUrl, { cache: 'no-cache' });
      if (!resp.ok) return;
      const data = (await resp.json()) as AudioManifest;
      if (data && data.slots) {
        this.availableSlots = data.slots;
      }
    } catch {
      // Offline or absent manifest: synth fallbacks remain active
    }
  }

  private setupEngineOscillator(): void {
    if (!this.ctx || !this.sfxGain) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 54;
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    gain.gain.value = 0.0;

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start();

    this.engineOsc = osc;
    this.engineGain = gain;
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    const bassNotes = [110, 110, 146.83, 130.81, 98, 98, 130.81, 164.81];
    const rushNotes = [146.83, 174.61, 196.0, 220.0, 196.0, 174.61, 164.81, 146.83];

    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.settings.muted || this.settings.musicVolume <= 0.01) {
        return;
      }
      if (this.ctx.state !== 'running') return;

      const notes = this.finalStretchActive ? rushNotes : bassNotes;
      const freq = notes[this.musicBeat % notes.length] ?? 110;
      this.musicBeat++;

      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = this.finalStretchActive ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, now);

      const dur = this.finalStretchActive ? 0.14 : 0.22;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(this.finalStretchActive ? 0.1 : 0.08, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }, 240);
  }

  setFinalStretchMusic(active: boolean): void {
    if (this.finalStretchActive === active) return;
    this.finalStretchActive = active;
    if (active) {
      this.playMemeCue('final_stretch');
    }
  }

  applySettings(partial: Partial<AudioSettings>): void {
    this.updateSettings(partial);
  }

  updateSettings(partial: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.applyVolumes();
  }

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.settings.muted ? 0 : 1, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, now, 0.03);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, now, 0.03);
  }

  updateEngine(driving: boolean, speedKmh: number, boosting = false): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain) return;
    const now = this.ctx.currentTime;
    if (!driving || this.settings.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const clamped = Math.min(130, Math.max(0, speedKmh));
    const freq = 52 + clamped * 1.45 + (boosting ? 24 : 0);
    const vol = 0.045 + Math.min(0.085, clamped / 900) + (boosting ? 0.025 : 0);
    this.engineOsc.frequency.setTargetAtTime(freq, now, 0.05);
    this.engineGain.gain.setTargetAtTime(vol, now, 0.08);
  }

  playUiClick(): void {
    this.playTone(620, 740, 0.06, 'sine', 0.14);
  }

  playPickup(): void {
    this.playTone(360, 580, 0.11, 'triangle', 0.22);
  }

  playDrop(): void {
    this.playTone(260, 140, 0.12, 'triangle', 0.18);
  }

  playCheckpoint(): void {
    this.playTone(587.33, 880, 0.12, 'triangle', 0.24);
  }

  playBonusGate(): void {
    this.playTone(660, 990, 0.12, 'sine', 0.25);
    window.setTimeout(() => this.playTone(990, 1320, 0.14, 'triangle', 0.24), 80);
  }

  playComboUp(combo: number): void {
    const base = 440 + Math.min(6, combo) * 65;
    this.playTone(base, base * 1.25, 0.1, 'triangle', 0.2);
  }

  playBoost(): void {
    this.playTone(180, 520, 0.18, 'sawtooth', 0.16);
  }

  playFragileHit(): void {
    this.playTone(920, 310, 0.16, 'sawtooth', 0.22);
  }

  playCollision(intensity = 0.5): void {
    const vol = Math.min(0.32, 0.08 + intensity * 0.22);
    this.playTone(150, 52, 0.14, 'square', vol);
  }

  playHorn(): void {
    this.playTone(349.23, 349.23, 0.18, 'sawtooth', 0.22);
    this.playTone(440, 440, 0.18, 'sawtooth', 0.18);
  }

  playBrake(): void {
    this.playTone(760, 520, 0.12, 'sawtooth', 0.08);
  }

  playNpcChirp(): void {
    this.playTone(720, 960, 0.09, 'sine', 0.14);
  }

  playDeliverySuccess(): void {
    this.playMemeCue('finish');
  }

  playDeliveryFailure(): void {
    this.playMemeCue('dnf');
  }

  playMemeCue(slotId: MemeAudioSlotId): void {
    if (this.settings.muted) return;
    const isMemeStop =
      slotId === 'tea_break' ||
      slotId === 'khaini_break' ||
      slotId === 'petrol_stop' ||
      slotId === 'pothole_patch';

    if (isMemeStop && this.settings.memeAudioEnabled === false) {
      return;
    }

    const customRel = this.availableSlots[slotId];
    if (customRel && this.ctx && this.sfxGain) {
      const cached = this.decodedBuffers.get(slotId);
      if (cached) {
        this.playBuffer(cached, MEME_AUDIO_SLOTS[slotId].defaultVolume);
        return;
      }
      void this.tryPlayCustomSlot(slotId, resolveMemeAudioUrl(slotId));
      return;
    }

    // Distinct Web Audio synth fallback per meme/race cue
    switch (slotId) {
      case 'tea_break':
        this.playTone(523.25, 659.25, 0.1, 'sine', 0.22);
        window.setTimeout(() => this.playTone(659.25, 783.99, 0.14, 'triangle', 0.2), 100);
        break;
      case 'khaini_break':
        this.playTone(293.66, 220, 0.14, 'sawtooth', 0.2);
        window.setTimeout(() => this.playTone(329.63, 246.94, 0.14, 'sawtooth', 0.18), 110);
        break;
      case 'petrol_stop':
        this.playTone(440, 880, 0.15, 'triangle', 0.24);
        window.setTimeout(() => this.playTone(880, 1174.66, 0.16, 'sine', 0.22), 110);
        break;
      case 'pothole_patch':
        this.playTone(125, 48, 0.18, 'square', 0.28);
        break;
      case 'final_stretch':
        this.playTone(587.33, 880, 0.14, 'sawtooth', 0.22);
        window.setTimeout(() => this.playTone(880, 1174.66, 0.2, 'sawtooth', 0.22), 120);
        break;
      case 'finish': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((n, idx) => {
          window.setTimeout(() => this.playTone(n, n, 0.14, 'triangle', 0.22), idx * 90);
        });
        break;
      }
      case 'dnf':
        this.playTone(280, 170, 0.22, 'sawtooth', 0.22);
        window.setTimeout(() => this.playTone(170, 95, 0.28, 'sawtooth', 0.24), 170);
        break;
    }
  }

  private async tryPlayCustomSlot(slotId: MemeAudioSlotId, url: string): Promise<void> {
    if (!this.ctx) return;
    try {
      const resp = await fetch(url);
      if (!resp.ok) return;
      const arr = await resp.arrayBuffer();
      const buf = await this.ctx.decodeAudioData(arr);
      this.decodedBuffers.set(slotId, buf);
      this.playBuffer(buf, MEME_AUDIO_SLOTS[slotId].defaultVolume);
    } catch {
      // Ignore decode/fetch errors silently
    }
  }

  private playBuffer(buffer: AudioBuffer, volume: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const src = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    gain.gain.value = volume;
    src.buffer = buffer;
    src.connect(gain);
    gain.connect(this.sfxGain);
    src.start();
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.ctx || !this.sfxGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
