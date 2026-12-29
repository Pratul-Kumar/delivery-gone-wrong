import * as THREE from 'three';
import { MISSIONS } from '../../data/missions';
import { getDistrictNameAt, PLAYER_SPAWN, VAN_SPAWN } from '../../data/townLayout';
import {
  computePlayerModifiers,
  computeVanStatsFromUpgrades,
  tryPurchaseUpgrade,
  type UpgradeId,
  type UpgradeLevels,
} from '../../data/upgrades';
import { SaveRepository } from '../../persistence/SaveRepository';
import { createDefaultSave, type SaveProfile } from '../../persistence/SaveSchema';
import { clamp } from '../../utils/math';
import { SoundManager, type AudioSettings } from '../audio/SoundManager';
import { ThirdPersonCamera } from '../camera/ThirdPersonCamera';
import { CargoBay } from '../cargo/CargoBay';
import { ParticleSystem } from '../engine/ParticleSystem';
import { PerformanceMonitor } from '../engine/PerformanceMonitor';
import { detectDefaultQuality } from '../engine/QualityPresets';
import { ThreeRenderer } from '../engine/ThreeRenderer';
import { ComedyEventManager } from '../events/ComedyEventManager';
import { MissionManager } from '../missions/MissionManager';
import type { DeliveryRating, DeliveryResult } from '../missions/ScoringEngine';
import { NpcManager } from '../npc/NpcManager';
import { PackageManager } from '../packages/PackageManager';
import { PhysicsWorld } from '../physics/PhysicsWorld';
import { PlayerController } from '../player/PlayerController';
import { InputManager } from '../ui/InputManager';
import { VanVehicle, type VanStats } from '../vehicle/VanVehicle';
import { ChunkStreamer } from '../world/ChunkStreamer';
import { LakeWater } from '../world/LakeWater';
import { buildOopsville, type WorldBuildResult } from '../world/OopsvilleBuilder';
import { WeatherAndGrass } from '../world/WeatherAndGrass';
import { WorldMarkers } from '../world/WorldMarkers';
import type { ControlMode, GameScreen, HudSnapshot, QualityPreset } from './GameTypes';

const FIXED_DT = 1 / 60;

export class GameEngine {
  readonly renderer: ThreeRenderer;
  readonly physics: PhysicsWorld;
  readonly input: InputManager;
  readonly cameraCtrl: ThirdPersonCamera;
  readonly player: PlayerController;
  readonly van: VanVehicle;
  readonly cargoBay: CargoBay;
  readonly packages: PackageManager;
  readonly markers: WorldMarkers;
  readonly missions: MissionManager;
  readonly npcs: NpcManager;
  readonly comedyEvents: ComedyEventManager;
  readonly sound: SoundManager;
  readonly particles: ParticleSystem;
  readonly perf: PerformanceMonitor;
  private readonly worldBuild: WorldBuildResult;
  private readonly chunkStreamer: ChunkStreamer;
  private readonly lakeWater: LakeWater;
  private readonly weatherGrass: WeatherAndGrass;
  private readonly saveRepo = new SaveRepository();

  private screen: GameScreen = 'menu';
  private mode: ControlMode = 'walking';
  private perfVisible = false;
  private showTouchControls: boolean;
  private touchMode: 'auto' | 'on' | 'off' = 'auto';
  private tiltSteerEnabled = false;
  private hasSavedGame = false;
  private profile: SaveProfile;
  private vanStats: VanStats;
  private lastResult: DeliveryResult | null = null;
  private lastPlayedMissionId = 'm1';

  private rafId = 0;
  private lastTimeMs = 0;
  private accumulator = 0;
  private hudPublishAccum = 0;
  private dropHoldSec = 0;
  private wasDropHeld = false;
  private wasHornHeld = false;
  private disposed = false;

  private readonly playerPosScratch = new THREE.Vector3();
  private readonly vanPosScratch = new THREE.Vector3();
  private readonly cargoPosScratch = new THREE.Vector3();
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
    this.vanStats = computeVanStatsFromUpgrades(initialProfile.upgrades);

    this.renderer = new ThreeRenderer(container, initialProfile.settings.quality);
    this.input = new InputManager(this.renderer.renderer.domElement);
    this.cameraCtrl = new ThirdPersonCamera();
    this.perf = new PerformanceMonitor();
    this.sound = new SoundManager();
    this.sound.applySettings(initialProfile.settings.audio);

    this.worldBuild = buildOopsville(this.renderer.scene, this.physics);
    const q = initialProfile.settings.quality;
    this.chunkStreamer = new ChunkStreamer(this.renderer.scene, 1);
    this.lakeWater = new LakeWater(this.renderer.scene, q === 'high');
    this.weatherGrass = new WeatherAndGrass(this.renderer.scene, q);
    this.chunkStreamer.update(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
    this.player = new PlayerController(this.physics, this.renderer.scene, PLAYER_SPAWN);
    this.van = new VanVehicle(
      this.physics,
      [VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z],
      this.vanStats
    );
    this.renderer.scene.add(this.van.mesh.root);
    this.van.resetTo([VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z], VAN_SPAWN.yaw);
    this.cargoBay = new CargoBay(this.van);
    this.npcs = new NpcManager(this.renderer.scene);
    this.comedyEvents = new ComedyEventManager(this.physics, this.renderer.scene);
    this.particles = new ParticleSystem(this.renderer.scene);
    this.packages = new PackageManager(this.physics, this.renderer.scene, {
      onPickup: () => this.sound.playPickup(),
      onDrop: () => this.sound.playDrop(),
      onThrow: () => this.sound.playDrop(),
      onLoad: () => this.sound.playPickup(),
      onDamage: (pkg, damage) => {
        if (pkg.spec.type === 'fragile') {
          this.sound.playFragileHit();
        } else {
          this.sound.playCollision(damage / 35);
        }
        const t = pkg.rigidBody.translation();
        this.particles.emitBurst(t, ['#F5B942', '#F16B59', '#FFFFFF'], 8, 3.8);
        if (damage >= 10) {
          this.cameraCtrl.triggerShake(0.24);
          const pos = this.van.getPosition(this.vanPosScratch);
          this.npcs.triggerCrashReaction(pos);
        }
      },
    });
    this.applyUpgradeModifiers();

    this.markers = new WorldMarkers(this.renderer.scene);
    this.missions = new MissionManager(this.packages, this.markers);

    this.missions.onResult = (result) => {
      this.sound.setFinalStretchMusic(false);
      this.lastResult = result;
      this.npcs.setMissionCustomer(null);
      if (result.completed) {
        this.sound.playDeliverySuccess();
        this.sound.playNpcChirp();
        const pPos = this.player.getPosition(this.playerPosScratch);
        this.particles.emitBurst(pPos, ['#50C878', '#F5B942', '#4E9ED8'], 18, 5.2);
        this.profile.money += result.moneyEarned;
        this.profile.experience += result.score;
        this.profile.reputation = Math.max(0, this.profile.reputation + result.reputationEarned);
        if (!this.profile.completedMissionIds.includes(result.missionId)) {
          this.profile.completedMissionIds = [
            ...this.profile.completedMissionIds,
            result.missionId,
          ];
        }
        this.updateBestRating(result.missionId, result.rating);
        const idx = MISSIONS.findIndex((m) => m.id === result.missionId);
        const nextMission = idx >= 0 ? MISSIONS[idx + 1] : undefined;
        if (nextMission && !this.profile.unlockedMissionIds.includes(nextMission.id)) {
          this.profile.unlockedMissionIds = [
            ...this.profile.unlockedMissionIds,
            nextMission.id,
          ];
        }
      } else {
        this.sound.playDeliveryFailure();
        this.sound.playNpcChirp();
        this.profile.reputation = Math.max(0, this.profile.reputation + result.reputationEarned);
      }
      this.hasSavedGame = true;
      void this.persistProfile();
      this.setScreen('results');
    };

    this.input.onPause(() => {
      if (this.screen === 'playing') {
        this.setScreen('paused');
      } else if (this.screen === 'paused') {
        this.setScreen('playing');
      }
    });

    this.input.onTogglePerf(() => {
      this.perfVisible = !this.perfVisible;
      this.publishHud();
    });

    window.addEventListener('resize', this.onResize);
    this.lastTimeMs = performance.now();
    this.loop(this.lastTimeMs);
  }

  static async create(container: HTMLElement): Promise<GameEngine> {
    const physics = await PhysicsWorld.create();
    const isTouch =
      'ontouchstart' in window || (navigator.maxTouchPoints ?? 0) > 0;
    const defaultQuality = detectDefaultQuality(isTouch);
    const repo = new SaveRepository();
    const { profile, hasExistingSave } = await repo.load(defaultQuality, isTouch);
    const engine = new GameEngine(container, physics, profile, hasExistingSave);
    (window as unknown as { __DGW_ENGINE__?: GameEngine }).__DGW_ENGINE__ = engine;
    return engine;
  }

  private updateBestRating(missionId: string, rating: DeliveryRating): void {
    const order: Record<DeliveryRating, number> = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
    const prev = this.profile.bestRatings[missionId];
    if (!prev || order[rating] > order[prev]) {
      this.profile.bestRatings[missionId] = rating;
    }
  }

  private applyUpgradeModifiers(): void {
    this.vanStats = computeVanStatsFromUpgrades(this.profile.upgrades);
    this.van.applyStats(this.vanStats);
    const mods = computePlayerModifiers(this.profile.upgrades);
    this.packages.setStrapsEnabled(mods.hasStraps);
    this.packages.setImpactDamping(mods.cargoImpactDamping);
  }

  private async persistProfile(): Promise<void> {
    this.profile.settings = {
      quality: this.renderer.getQuality(),
      showTouchControls: this.showTouchControls,
      audio: this.sound.getSettings(),
    };
    await this.saveRepo.save(this.profile);
  }

  subscribeHud(listener: (snap: HudSnapshot) => void): () => void {
    this.hudListeners.add(listener);
    listener(this.buildSnapshot());
    return () => {
      this.hudListeners.delete(listener);
    };
  }

  setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen !== 'playing') {
      this.sound.updateEngine(false, 0);
    }
    this.publishHud();
  }

  startNewGame(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    const currentSettings = {
      quality: this.renderer.getQuality(),
      showTouchControls: this.showTouchControls,
      audio: this.sound.getSettings(),
    };
    this.profile = createDefaultSave(currentSettings.quality, currentSettings.showTouchControls);
    this.profile.settings = currentSettings;
    this.hasSavedGame = true;
    this.applyUpgradeModifiers();
    void this.persistProfile();

    this.mode = 'walking';
    this.lastResult = null;
    this.packages.clearAll();
    this.comedyEvents.resetRunState();
    this.sound.setFinalStretchMusic(false);
    this.npcs.setMissionCustomer(null);
    this.dropHoldSec = 0;
    this.wasDropHeld = false;
    this.acceptMission('m1');
  }

  continueGame(): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.packages.clearAll();
    this.comedyEvents.resetRunState();
    this.sound.setFinalStretchMusic(false);
    this.npcs.setMissionCustomer(null);
    this.acceptMission(this.lastPlayedMissionId || 'm1');
  }

  dismissTutorial(): void {
    this.profile.tutorialSeen = true;
    void this.persistProfile();
    this.publishHud();
  }

  buyUpgrade(id: UpgradeId): boolean {
    this.sound.unlock();
    const res = tryPurchaseUpgrade(this.profile.money, this.profile.upgrades, id);
    if (!res.ok) return false;
    this.sound.playPickup();
    this.profile.money = res.money;
    this.profile.upgrades = res.levels;
    this.hasSavedGame = true;
    this.applyUpgradeModifiers();
    void this.persistProfile();
    this.publishHud();
    return true;
  }

  acceptMission(missionId: string): void {
    this.sound.unlock();
    this.sound.playUiClick();
    this.lastPlayedMissionId = missionId;
    this.comedyEvents.resetRunState();
    this.sound.setFinalStretchMusic(false);
    const started = this.missions.startMission(missionId);
    if (started) {
      this.packages.clearAll();
      this.van.resetTo([VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z], VAN_SPAWN.yaw);
      const slotPose = this.cargoBay.getSlotWorldPose(0);
      const pkg = this.packages.spawnPackage(
        started.mission.packageType,
        {
          x: slotPose.pos.x,
          y: slotPose.pos.y,
          z: slotPose.pos.z,
        },
        started.mission.id
      );
      pkg.state = 'loaded';
      pkg.collider.setEnabled(false);
      pkg.rigidBody.setBodyType(
        this.physics.rapier.RigidBodyType.KinematicPositionBased,
        true
      );
      this.missions.setActivePackageId(pkg.id);
      this.mode = 'driving';
      this.player.setActive(false);
      this.cameraCtrl.snapTo(
        this.renderer.camera,
        this.van.getInterpolatedPosition(this.vanPosScratch),
        this.van.getHeadingYaw(),
        'driving'
      );
      this.npcs.setMissionCustomer(started.destination.id, started.mission.customerPersonality);
    }
    this.setScreen('playing');
    this.publishHud();
  }

  retryLastMission(): void {
    this.van.resetTo([VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z], VAN_SPAWN.yaw);
    this.acceptMission(this.lastPlayedMissionId);
  }

  setQuality(quality: QualityPreset): void {
    this.renderer.applyQuality(quality);
    this.chunkStreamer.setRadius(quality === 'low' ? 1 : 2);
    this.lakeWater.setPlanarEnabled(quality === 'high');
    this.weatherGrass.applyQuality(quality);
    void this.persistProfile();
    this.publishHud();
  }

  setPerfVisible(visible: boolean): void {
    this.perfVisible = visible;
    this.publishHud();
  }

  setShowTouchControls(show: boolean): void {
    this.touchMode = show ? 'on' : 'off';
    this.showTouchControls = show;
    void this.persistProfile();
    this.publishHud();
  }

  setTouchMode(mode: 'auto' | 'on' | 'off'): void {
    this.touchMode = mode;
    if (mode === 'on') {
      this.showTouchControls = true;
    } else if (mode === 'off') {
      this.showTouchControls = false;
    } else {
      this.showTouchControls =
        typeof window !== 'undefined' &&
        (window.matchMedia?.('(pointer: coarse)').matches ||
          navigator.maxTouchPoints > 0 ||
          'ontouchstart' in window);
    }
    void this.persistProfile();
    this.publishHud();
  }

  setTiltSteerEnabled(enabled: boolean): void {
    this.tiltSteerEnabled = enabled;
    this.publishHud();
  }

  updateAudioSettings(next: Partial<AudioSettings>): void {
    this.sound.unlock();
    this.sound.applySettings(next);
    void this.persistProfile();
    this.publishHud();
  }

  private getInteractionPrompt(): string | null {
    const touch = this.showTouchControls;
    if (this.mode === 'driving') {
      return this.van.isOverturned()
        ? touch
          ? 'Tap RESET to Flip Van'
          : 'Press R to Recover Van · E to Exit'
        : null;
    }

    const pPos = this.player.getPosition(this.playerPosScratch);
    const carried = this.packages.getCarriedPackage();
    const rearPos = this.cargoBay.getRearTailgateWorldPos(this.cargoPosScratch);
    const distToCargo = pPos.distanceTo(rearPos);
    const distToVan = pPos.distanceTo(this.van.getPosition(this.vanPosScratch));

    if (carried && this.missions.isPlayerInDeliveryZone(pPos)) {
      return touch ? 'Tap USE to Deliver Package!' : 'Press E to Deliver Package!';
    }

    if (carried) {
      if (distToCargo <= 3.2 || distToVan <= 3.5) {
        return touch
          ? 'Tap USE to Load into Van · DROP to Drop'
          : 'Press E to Load into Van Cargo · G to Drop / Hold G to Throw';
      }
      return touch ? 'Tap DROP to Drop / Hold to Throw' : 'Press G to Drop · Hold G to Throw';
    }

    const loadedPkg = this.packages.findLoadedPackageInCargo(this.cargoBay);
    const cabPos = this.cargoBay.getCabDoorWorldPos(this.vanPosScratch);
    const distToCab = pPos.distanceTo(cabPos);
    if (loadedPkg && distToCargo <= 3.4 && distToCargo < distToCab) {
      return touch
        ? `Tap USE to Unload ${loadedPkg.spec.name}`
        : `Press E to Unload ${loadedPkg.spec.name}`;
    }

    const nearPkg = this.packages.findNearestPickupable(pPos, 2.5);
    if (nearPkg) {
      return touch
        ? `Tap USE to Pick Up ${nearPkg.spec.name}`
        : `Press E to Pick Up ${nearPkg.spec.name}`;
    }

    if (distToVan <= 4.0) {
      return touch ? 'Tap USE to Drive Oops Van' : 'Press E to Drive Oops Van';
    }
    return null;
  }

  private handleInteract(): void {
    if (this.mode === 'driving') {
      const exitPos = this.van.getExitPosition();
      this.player.teleport(exitPos.x, exitPos.y, exitPos.z);
      this.player.setActive(true);
      this.mode = 'walking';
      this.sound.updateEngine(false, 0);
      this.publishHud();
      return;
    }

    const pPos = this.player.getPosition(this.playerPosScratch);
    const carried = this.packages.getCarriedPackage();

    if (carried && this.missions.tryDeliverCarried(pPos)) {
      this.publishHud();
      return;
    }

    const rearPos = this.cargoBay.getRearTailgateWorldPos(this.cargoPosScratch);
    const distToCargo = pPos.distanceTo(rearPos);
    const distToVan = pPos.distanceTo(this.van.getPosition(this.vanPosScratch));

    if (carried) {
      if (distToCargo <= 3.2 || distToVan <= 3.5) {
        this.packages.loadCarriedIntoCargo(this.cargoBay);
        this.publishHud();
      }
      return;
    }

    const loadedPkg = this.packages.findLoadedPackageInCargo(this.cargoBay);
    const cabPos = this.cargoBay.getCabDoorWorldPos(this.vanPosScratch);
    const distToCab = pPos.distanceTo(cabPos);
    if (loadedPkg && distToCargo <= 3.4 && distToCargo < distToCab) {
      this.packages.pickupPackage(loadedPkg);
      this.publishHud();
      return;
    }

    const nearPkg = this.packages.findNearestPickupable(pPos, 2.5);
    if (nearPkg) {
      this.packages.pickupPackage(nearPkg);
      this.publishHud();
      return;
    }

    if (distToVan <= 4.0) {
      this.mode = 'driving';
      this.player.setActive(false);
      this.sound.unlock();
      this.publishHud();
    }
  }

  private handleDropThrow(dt: number, dropHeld: boolean, throwBonus: number): void {
    const carried = this.packages.getCarriedPackage();
    if (!carried) {
      this.dropHoldSec = 0;
      this.wasDropHeld = false;
      return;
    }

    if (dropHeld) {
      this.dropHoldSec += dt;
      this.wasDropHeld = true;
    } else if (this.wasDropHeld) {
      const throwPower =
        this.dropHoldSec >= 0.25
          ? clamp(((this.dropHoldSec - 0.25) / 0.85) * throwBonus, 0.2, 1.25)
          : 0;
      this.packages.dropCarried(this.player, throwPower);
      this.dropHoldSec = 0;
      this.wasDropHeld = false;
      this.publishHud();
    }
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(0.05, Math.max(0.001, (nowMs - this.lastTimeMs) / 1000));
    this.lastTimeMs = nowMs;

    let physicsMs = 0;

    if (this.screen === 'playing') {
      const inputState = this.input.consumeState();
      this.cameraCtrl.addLookDelta(inputState.lookDeltaX, inputState.lookDeltaY);

      const mods = computePlayerModifiers(this.profile.upgrades);

      if (inputState.interactPressed) {
        this.handleInteract();
      }
      if (this.mode === 'walking') {
        this.handleDropThrow(rawDt, inputState.dropHeld, mods.throwBonus);
      } else {
        if (inputState.recoverPressed) {
          this.van.recoverUpright();
          this.cameraCtrl.snapTo(
            this.renderer.camera,
            this.van.getInterpolatedPosition(this.vanPosScratch),
            this.van.getHeadingYaw(),
            'driving'
          );
        }
        if (inputState.hornHeld && !this.wasHornHeld) {
          this.sound.playHorn();
          this.npcs.triggerHornReaction(this.van.getPosition(this.vanPosScratch));
        }
        this.wasHornHeld = inputState.hornHeld;
      }

      const carried = this.packages.getCarriedPackage();

      if (this.comedyEvents.isSlipperyActive()) {
        this.van.applyStats({ ...this.vanStats, sideFriction: 1.3 });
      } else {
        this.van.applyStats(this.vanStats);
      }

      const carryWeightFactor = carried
        ? Math.min(1, carried.spec.carrySpeedFactor * mods.carryWeightBonus)
        : 1;

      const activePkgId = this.missions.getActivePackageId();
      const activePkg =
        this.packages.getAllPackages().find((p) => p.id === activePkgId) ??
        this.packages.getAllPackages()[0];

      this.accumulator += rawDt;
      let subSteps = 0;
      while (this.accumulator >= FIXED_DT && subSteps < 6) {
        this.player.capturePrevTransform();
        this.van.capturePrevTransform();
        this.npcs.capturePrevTransforms();
        this.comedyEvents.capturePrevTransforms();

        if (this.mode === 'walking') {
          this.player.step(FIXED_DT, {
            moveX: inputState.moveX,
            moveY: inputState.moveY,
            cameraYaw: this.cameraCtrl.getYaw(),
            sprint: inputState.sprint,
            jumpPressed: inputState.jumpPressed,
            carrying: Boolean(carried),
            carryWeightFactor,
            speedBonusMultiplier: mods.walkSpeedMultiplier,
          });
          this.van.step(FIXED_DT, null);
        } else {
          const effects = this.comedyEvents.getActiveEffects();
          if (inputState.hornHeld) {
            this.comedyEvents.onHornPressed(this.van, this.npcs);
          }
          this.van.step(
            FIXED_DT,
            {
              throttle: inputState.moveY,
              steer: inputState.moveX,
              handbrake: inputState.handbrake,
              boost: inputState.sprint,
              drift: inputState.handbrake,
              horn: inputState.hornHeld,
            },
            {
              speedMultiplier: effects.speedMultiplier,
              steeringWobble: effects.steeringWobble,
              onWallHit: (impactSpeed) => {
                this.sound.playCollision(Math.min(1, impactSpeed / 22));
                this.cameraCtrl.triggerShake(0.28);
                this.missions.recordMajorImpact();
              },
              onHardLanding: (impactSpeed) => {
                this.sound.playCollision(Math.min(1, impactSpeed / 24));
                this.cameraCtrl.triggerShake(0.22);
              },
            }
          );
          const trafficPush = this.npcs.resolveVanCollision(this.van.getPosition(this.vanPosScratch));
          if (trafficPush) {
            this.van.pushOut(trafficPush.dx, trafficPush.dz);
            this.sound.playCollision(0.45);
          }
        }
        inputState.jumpPressed = false;
        physicsMs += this.physics.step();
        this.packages.step(FIXED_DT, nowMs, this.player, this.van, this.cargoBay);

        const stepFocus =
          this.mode === 'driving'
            ? this.van.getPosition(this.vanPosScratch)
            : this.player.getPosition(this.playerPosScratch);
        this.npcs.step(FIXED_DT, stepFocus);
        this.comedyEvents.step(
          FIXED_DT,
          nowMs / 1000,
          this.missions.getActiveMission()?.id ?? null,
          this.mode === 'driving',
          this.van,
          this.packages,
          this.npcs,
          {
            onMemeStop: (stop) => {
              this.sound.playMemeCue(stop.type);
              if (stop.timeBonusSec > 0) {
                this.missions.addBonusTime(stop.timeBonusSec, `+${stop.timeBonusSec}s PETROL`);
              }
            },
            onComboEvent: (combo) => {
              this.sound.playComboUp(combo);
              this.missions.recordCombo(combo);
            },
            onObstacleHit: (damage) => {
              if (activePkg) {
                activePkg.hp = Math.max(0, activePkg.hp - damage);
              }
              this.sound.playFragileHit();
            },
          }
        );

        this.player.captureCurrTransform();
        this.van.captureCurrTransform();
        this.npcs.captureCurrTransforms();
        this.comedyEvents.captureCurrTransforms();

        this.accumulator -= FIXED_DT;
        subSteps += 1;
      }

      const alpha = clamp(this.accumulator / FIXED_DT, 0, 1);
      this.player.applyInterpolatedPose(alpha);
      this.van.applyInterpolatedPose(alpha);
      this.npcs.applyInterpolatedPose(alpha);
      this.comedyEvents.applyInterpolatedPose(alpha);

      const activeFocus =
        this.mode === 'driving'
          ? this.van.getInterpolatedPosition(this.vanPosScratch)
          : this.player.getInterpolatedPosition(this.playerPosScratch);

      const pkgHp = activePkg ? activePkg.hp : 100;
      const pkgMaxHp = activePkg ? activePkg.maxHp : 100;

      const prevTarget = this.missions.getCurrentTargetSpot()?.label ?? null;
      const missionEvents = this.missions.step(
        rawDt,
        [activeFocus.x, activeFocus.y, activeFocus.z],
        pkgHp,
        pkgMaxHp
      );
      if (missionEvents.checkpointReached) this.sound.playCheckpoint();
      if (missionEvents.bonusGateReached) {
        this.sound.playBonusGate();
        this.van.addBoost(15);
      }
      if (missionEvents.finalStretchEntered) this.sound.setFinalStretchMusic(true);
      if (missionEvents.timedOut) {
        this.missions.onResult?.(missionEvents.timedOut);
      } else if (activePkg && activePkg.hp <= 0) {
        const dnf = this.missions.failByDestroyed(activePkg.maxHp);
        if (dnf) this.missions.onResult?.(dnf);
      } else if (
        this.missions.isReadyForFinishGate() &&
        this.missions.isPlayerInDeliveryZone(activeFocus)
      ) {
        const res = this.missions.handleArrivalAtDestination(true, pkgHp, pkgMaxHp);
        if (res.result) this.missions.onResult?.(res.result);
      }

      const targetSpot = this.missions.getCurrentTargetSpot();
      const isFinishGate = this.missions.isReadyForFinishGate();
      this.markers.setTarget(
        targetSpot ? { x: targetSpot.pos[0], y: targetSpot.pos[1], z: targetSpot.pos[2] } : null,
        isFinishGate ? '#22C55E' : '#F5B942'
      );
      this.markers.setRoute(
        this.missions.getActiveMission() ? activeFocus : null,
        this.missions.getRemainingRoutePoints()
      );
      const nextBonus = this.missions.getNextBonusGate();
      this.markers.setBonusTarget(
        nextBonus
          ? { x: nextBonus.position[0], y: nextBonus.position[1], z: nextBonus.position[2] }
          : null
      );

      if (targetSpot && targetSpot.label !== prevTarget && this.missions.getStage() === 'to_destination') {
        const def = this.missions.getActiveMission();
        if (def) this.npcs.setMissionCustomer(def.destinationId, def.customerPersonality);
      }

      this.markers.update(rawDt);
      if (this.mode === 'driving') {
        const vanSpeed = Math.abs(this.van.getSpeedMs());
        const isDrifting = this.van.isDrifting();
        if ((vanSpeed > 2.5 && Math.random() < 0.35) || (isDrifting && Math.random() < 0.85)) {
          const rear = this.cargoBay.getRearTailgateWorldPos(this.cargoPosScratch);
          this.particles.emitSmoke(
            {
              x: rear.x + (isDrifting ? (Math.random() - 0.5) * 1.4 : 0),
              y: rear.y - 0.2,
              z: rear.z,
            },
            0,
            isDrifting ? 1.4 : 0.85,
            0,
            isDrifting ? 1.15 : vanSpeed > 12 ? 0.72 : 0.48
          );
        }
        this.renderer.setMotionBlur(clamp((vanSpeed - 16) / 28, 0, 0.35));
      } else {
        this.renderer.setMotionBlur(0);
      }
      this.particles.update(rawDt, this.renderer.camera.position);
      this.sound.updateEngine(this.mode === 'driving', this.van.getSpeedKmh(), this.van.isBoosting());
    } else {
      this.input.consumeState();
      this.accumulator = 0;
      this.player.applyInterpolatedPose(1);
      this.van.applyInterpolatedPose(1);
      this.npcs.applyInterpolatedPose(1);
      this.comedyEvents.applyInterpolatedPose(1);
    }

    const focusPos =
      this.mode === 'driving'
        ? this.van.getInterpolatedPosition(this.vanPosScratch)
        : this.player.getInterpolatedPosition(this.playerPosScratch);

    this.cameraCtrl.update(
      this.renderer.camera,
      rawDt,
      focusPos,
      this.mode === 'driving' ? this.van.getHeadingYaw() : 0,
      this.mode === 'driving' ? 'driving' : 'on_foot',
      this.van.getSpeedKmh(),
      this.physics,
      this.van.isBoosting()
    );

    this.chunkStreamer.update(focusPos.x, focusPos.z);
    this.weatherGrass.setRainActive(this.comedyEvents.isSlipperyActive());
    this.weatherGrass.update(rawDt, focusPos.x, focusPos.z, this.renderer.camera.position);
    this.lakeWater.update(
      rawDt,
      this.renderer.renderer,
      this.renderer.scene,
      this.renderer.camera,
      focusPos.x,
      focusPos.z
    );
    this.renderer.updateShadowFocus(focusPos.x, focusPos.z, rawDt);
    this.worldBuild.update(nowMs * 0.001);
    this.renderer.render();
    this.perf.recordFrame(rawDt, physicsMs, this.renderer.renderer);

    this.hudPublishAccum += rawDt;
    if (this.hudPublishAccum >= 0.08) {
      this.hudPublishAccum = 0;
      this.publishHud();
    }
  };

  buildSnapshot(): HudSnapshot {
    const focusPos =
      this.mode === 'driving'
        ? this.van.getPosition(this.vanPosScratch)
        : this.player.getPosition(this.playerPosScratch);
    const carried = this.packages.getCarriedPackage();
    const cargoCount = this.packages
      .getAllPackages()
      .filter((p) => p.state === 'loaded').length;

    return {
      screen: this.screen,
      mode: this.mode,
      district: getDistrictNameAt(focusPos.x, focusPos.z),
      playerPos: {
        x: Number(focusPos.x.toFixed(1)),
        y: Number(focusPos.y.toFixed(1)),
        z: Number(focusPos.z.toFixed(1)),
      },
      speedKmh: Math.round(
        (this.mode === 'driving'
          ? Math.abs(this.van.getSpeedMs())
          : this.player.getSpeed()) * 3.6
      ),
      isGrounded: this.player.isGrounded(),
      isSprinting: this.player.isSprinting(),
      vanOverturned: this.van.isOverturned(),
      carriedPackage: carried
        ? {
            id: carried.id,
            name: carried.spec.name,
            hp: Math.round(carried.hp),
            maxHp: carried.maxHp,
          }
        : null,
      throwCharge01:
        this.wasDropHeld && this.dropHoldSec >= 0.25
          ? clamp((this.dropHoldSec - 0.25) / 0.85, 0, 1)
          : 0,
      cargoCount,
      mission: this.missions.getHudState(
        carried ? carried.hp : 100,
        carried ? carried.maxHp : 100,
        carried ? carried.spec.name : 'Cargo',
        [focusPos.x, focusPos.y, focusPos.z]
      ),
      missionNotice: this.missions.getNoticeBanner(),
      npcReaction: this.npcs.getReactionBanner(),
      comedyBanner: this.comedyEvents.getEventBanner(),
      boostMeter: Math.round(this.van.getBoostMeter()),
      isBoosting: this.van.isBoosting(),
      isDrifting: this.van.isDrifting(),
      combo: this.comedyEvents.getCombo(),
      activeMemeStopBanner: this.comedyEvents.getActiveMemeStopBanner(),
      lastResult: this.lastResult,
      unlockedMissionIds: this.profile.unlockedMissionIds,
      completedMissionIds: this.profile.completedMissionIds,
      upgrades: this.profile.upgrades as UpgradeLevels,
      money: this.profile.money,
      experience: this.profile.experience,
      reputation: this.profile.reputation,
      hasSavedGame: this.hasSavedGame,
      tutorialSeen: this.profile.tutorialSeen,
      audio: this.sound.getSettings(),
      interactionPrompt: this.getInteractionPrompt(),
      quality: this.renderer.getQuality(),
      perfVisible: this.perfVisible,
      showTouchControls: this.showTouchControls,
      touchMode: this.touchMode,
      tiltSteerEnabled: this.tiltSteerEnabled,
      vanPos: [focusPos.x, focusPos.z],
      vanYaw: this.van.getHeadingYaw(),
      perf: this.perf.getMetrics(),
    };
  }

  private publishHud(): void {
    const snap = this.buildSnapshot();
    for (const listener of this.hudListeners) {
      listener(snap);
    }
  }

  private onResize = (): void => {
    const parent = this.renderer.renderer.domElement.parentElement;
    if (!parent) return;
    this.renderer.resize(parent.clientWidth, parent.clientHeight);
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    this.input.dispose();
    this.sound.dispose();
    this.particles.dispose(this.renderer.scene);
    this.comedyEvents.dispose();
    this.npcs.dispose();
    this.markers.dispose(this.renderer.scene);
    this.packages.dispose();
    this.renderer.scene.remove(this.van.mesh.root);
    this.van.dispose();
    this.player.dispose(this.renderer.scene);
    this.worldBuild.dispose();
    this.chunkStreamer.dispose();
    this.lakeWater.dispose(this.renderer.scene);
    this.weatherGrass.dispose(this.renderer.scene);
    this.physics.dispose();
    this.renderer.dispose();
  }
}
