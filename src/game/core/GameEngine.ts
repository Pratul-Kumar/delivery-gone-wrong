import {
  tryPurchaseUpgrade,
  type UpgradeId,
  type UpgradeLevels,
} from '../../data/upgrades';
import { SaveRepository } from '../../persistence/SaveRepository';
import { createDefaultSave, type SaveProfile } from '../../persistence/SaveSchema';
import { SoundManager, type AudioSettings } from '../audio/SoundManager';
import { PerformanceMonitor } from '../engine/PerformanceMonitor';
import { detectDefaultQuality } from '../engine/QualityPresets';
import { ThreeRenderer } from '../engine/ThreeRenderer';
import type { DeliveryResult } from '../missions/ScoringEngine';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { InputManager } from '../ui/InputManager';
import type { GameScreen, HudSnapshot, QualityPreset } from './GameTypes';

export class GameEngine {
  readonly renderer: ThreeRenderer;
  readonly physics: PhysicsWorld;
  readonly input: InputManager;
  readonly sound: SoundManager;
  readonly perf: PerformanceMonitor;
  private readonly saveRepo = new SaveRepository();

  private screen: GameScreen = 'menu';
  private perfVisible = false;
  private showTouchControls: boolean;
  private touchMode: 'auto' | 'on' | 'off' = 'auto';
  private tiltSteerEnabled = false;
  private hasSavedGame = false;
  private profile: SaveProfile;
  private lastResult: DeliveryResult | null = null;

  private rafId = 0;
  private lastTimeMs = 0;
  private disposed = false;
  private readonly hudListeners = new Set<(snap: HudSnapshot) => void>();

  private constructor(
    container: HTMLElement,
    physics: PhysicsWorld,
    initialProfile: SaveProfile,
    hasSavedGame: boolean
  ) {
    this.physics = physics;
    this.profile = initialProfile;
    this.hasSavedGame = hasSavedGame;
    this.showTouchControls = initialProfile.settings.showTouchControls;

    this.renderer = new ThreeRenderer(container, initialProfile.settings.quality);
    this.input = new InputManager(this.renderer.renderer.domElement);
    this.perf = new PerformanceMonitor();
    this.sound = new SoundManager();
    this.sound.applySettings(initialProfile.settings.audio);

    this.renderer.camera.position.set(0, 6, 12);
    this.renderer.camera.lookAt(0, 0, 0);

    (window as unknown as { __DGW_ENGINE__?: GameEngine }).__DGW_ENGINE__ = this;
  }

  static async create(container: HTMLElement): Promise<GameEngine> {
    const physics = await PhysicsWorld.create();
    const saveRepo = new SaveRepository();
    const defaultQuality = detectDefaultQuality(false);
    const { profile, hasExistingSave } = await saveRepo.load(defaultQuality, false);
    const engine = new GameEngine(container, physics, profile, hasExistingSave);
    engine.start();
    return engine;
  }

  start(): void {
    this.lastTimeMs = performance.now();
    this.emitHud();
    const loop = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
      this.lastTimeMs = now;
      this.perf.recordFrame(dt, 0, this.renderer.renderer);
      this.renderer.render();
    };
    this.rafId = requestAnimationFrame(loop);
  }

  subscribeHud(cb: (snap: HudSnapshot) => void): () => void {
    this.hudListeners.add(cb);
    cb(this.buildSnapshot());
    return () => this.hudListeners.delete(cb);
  }

  setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.emitHud();
  }

  continueGame(): void {
    this.screen = 'playing';
    this.emitHud();
  }

  startNewGame(): void {
    this.profile = createDefaultSave(this.profile.settings.quality, this.showTouchControls);
    this.hasSavedGame = false;
    void this.saveRepo.save(this.profile);
    this.screen = 'playing';
    this.emitHud();
  }

  acceptMission(_missionId: string): void {
    this.screen = 'playing';
    this.emitHud();
  }

  retryLastMission(): void {
    this.lastResult = null;
    this.screen = 'playing';
    this.emitHud();
  }

  setPerfVisible(visible: boolean): void {
    this.perfVisible = visible;
    this.emitHud();
  }

  setQuality(q: QualityPreset): void {
    this.profile.settings.quality = q;
    this.renderer.applyQuality(q);
    void this.saveRepo.save(this.profile);
    this.emitHud();
  }

  setShowTouchControls(show: boolean): void {
    this.showTouchControls = show;
    this.profile.settings.showTouchControls = show;
    void this.saveRepo.save(this.profile);
    this.emitHud();
  }

  setTouchMode(mode: 'auto' | 'on' | 'off'): void {
    this.touchMode = mode;
    if (mode === 'on') this.setShowTouchControls(true);
    else if (mode === 'off') this.setShowTouchControls(false);
    else this.emitHud();
  }

  setTiltSteerEnabled(enabled: boolean): void {
    this.tiltSteerEnabled = enabled;
    this.emitHud();
  }

  updateAudioSettings(next: Partial<AudioSettings>): void {
    const merged: AudioSettings = { ...this.profile.settings.audio, ...next };
    this.profile.settings.audio = merged;
    this.sound.applySettings(merged);
    void this.saveRepo.save(this.profile);
    this.emitHud();
  }

  buyUpgrade(id: UpgradeId): boolean {
    const res = tryPurchaseUpgrade(this.profile.money, this.profile.upgrades, id);
    if (!res.ok) return false;
    this.profile.money = res.money;
    this.profile.upgrades = res.levels as UpgradeLevels;
    void this.saveRepo.save(this.profile);
    this.emitHud();
    return true;
  }

  buildSnapshot(): HudSnapshot {
    return {
      screen: this.screen,
      mode: 'walking',
      district: 'Empty World',
      playerPos: { x: 0, y: 0, z: 0 },
      speedKmh: 0,
      isGrounded: true,
      isSprinting: false,
      vanOverturned: false,
      carriedPackage: null,
      throwCharge01: 0,
      cargoCount: 0,
      mission: null,
      missionNotice: null,
      npcReaction: null,
      comedyBanner: null,
      boostMeter: 0,
      isBoosting: false,
      isDrifting: false,
      combo: 1,
      activeMemeStopBanner: null,
      lastResult: this.lastResult,
      unlockedMissionIds: [...this.profile.unlockedMissionIds],
      completedMissionIds: [...this.profile.completedMissionIds],
      upgrades: { ...this.profile.upgrades },
      money: this.profile.money,
      experience: this.profile.experience,
      reputation: this.profile.reputation,
      hasSavedGame: this.hasSavedGame,
      tutorialSeen: this.profile.tutorialSeen,
      audio: { ...this.profile.settings.audio },
      interactionPrompt: null,
      quality: this.profile.settings.quality,
      perfVisible: this.perfVisible,
      showTouchControls: this.showTouchControls,
      touchMode: this.touchMode,
      tiltSteerEnabled: this.tiltSteerEnabled,
      vanPos: [0, 0],
      vanYaw: 0,
      perf: this.perf.getMetrics(),
    };
  }

  private emitHud(): void {
    const snap = this.buildSnapshot();
    this.hudListeners.forEach((cb) => cb(snap));
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.input.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    this.physics.dispose();
  }
}
