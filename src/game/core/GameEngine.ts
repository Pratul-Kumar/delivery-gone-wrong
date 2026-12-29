import * as THREE from 'three';
import { MISSIONS } from '../../data/missions';
import { getDistrictNameAt, PLAYER_SPAWN, VAN_SPAWN, VAN_SPAWN_YAW } from '../../data/townLayout';
import {
  computePlayerModifiers,
  computeVanStatsFromUpgrades,
  tryPurchaseUpgrade,
  type UpgradeId,
  type UpgradeLevels,
} from '../../data/upgrades';
import { SaveRepository } from '../../persistence/SaveRepository';
import { createDefaultSave, type SaveProfile } from '../../persistence/SaveSchema';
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
import { buildOopsville, type WorldBuildResult } from '../world/OopsvilleBuilder';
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
  private readonly saveRepo = new SaveRepository();

  private screen: GameScreen = 'menu';
  private mode: ControlMode = 'driving';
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
  private elapsedSec = 0;
  private hudPublishAccum = 0;
  private dropHoldSec = 0;
  private wasDropHeld = false;
  private wasHornHeld = false;
  private wasDrifting = false;
  private activeEventBanner: string | null = null;
  private activeMemeStopBanner: string | null = null;
  private npcReaction: string | null = null;
  private npcReactionTimer = 0;
  private disposed = false;

  private readonly playerPosScratch = new THREE.Vector3();
  private readonly vanPosScratch = new THREE.Vector3();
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
    this.player = new PlayerController(this.physics, this.renderer.scene, PLAYER_SPAWN);
    this.van = new VanVehicle(
      this.physics,
      [VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z],
      this.vanStats
    );
    this.renderer.scene.add(this.van.mesh.root);
    this.van.resetTo([VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z], VAN_SPAWN_YAW);

    this.cargoBay = new CargoBay(this.van);
    this.packages = new PackageManager(this.renderer.scene, this.physics);
    this.markers = new WorldMarkers(this.renderer.scene);
    this.missions = new MissionManager();
    this.missions.setOnResult((res) => this.finishWithResult(res));
    this.npcs = new NpcManager(this.renderer.scene);
    this.comedyEvents = new ComedyEventManager(this.renderer.scene);
    this.particles = new ParticleSystem(this.renderer.scene);

    this.applyUpgradeEffects();

    this.input.onPause(() => {
      if (this.screen === 'playing') this.setScreen('paused');
      else if (this.screen === 'paused') this.setScreen('playing');
    });
    this.input.onTogglePerf(() => this.setPerfVisible(!this.perfVisible));

    this.enterDrivingMode(true);
    (window as unknown as { __DGW_ENGINE__?: GameEngine }).__DGW_ENGINE__ = this;
  }

  static async create(container: HTMLElement): Promise<GameEngine> {
    const physics = await PhysicsWorld.create();
    const saveRepo = new SaveRepository();
    const isCoarseTouch =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints ?? 0) > 0);
    const defaultQuality = detectDefaultQuality(isCoarseTouch);
    const { profile, hasExistingSave } = await saveRepo.load(defaultQuality, isCoarseTouch);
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
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const frameDt = Math.min(0.05, Math.max(0.001, rawDt));

      let physMs = 0;
      if (this.screen === 'playing') {
        this.accumulator += frameDt;
        let steps = 0;
        while (this.accumulator >= FIXED_DT && steps < 4) {
          physMs += this.stepSimulation(FIXED_DT);
          this.accumulator -= FIXED_DT;
          steps++;
        }
        const alpha = Math.max(0, Math.min(1, this.accumulator / FIXED_DT));
        this.van.applyInterpolatedPose(alpha);
        this.player.applyInterpolatedPose(alpha);
        this.npcs.applyInterpolatedPose(alpha);
        this.comedyEvents.applyInterpolatedPose(alpha);

        this.van.getInterpolatedPosition(this.vanPosScratch);
        this.player.getInterpolatedPosition(this.playerPosScratch);
        const vp = this.van.mesh.root.position;
        this.packages.syncToVisuals(
          frameDt,
          this.playerPosScratch,
          this.player.getYaw(),
          vp,
          this.van.mesh.root.quaternion
        );
        this.van.mesh.setCargoLoaded(this.packages.getCargoPackages().length > 0);

        const targetPos = this.mode === 'driving' ? this.vanPosScratch : this.playerPosScratch;
        const targetYaw = this.mode === 'driving' ? this.van.getHeadingYaw() : this.cameraCtrl.getYaw();
        this.cameraCtrl.update(
          this.renderer.camera,
          frameDt,
          targetPos,
          targetYaw,
          this.mode === 'driving' ? 'driving' : 'on_foot',
          this.mode === 'driving' ? this.van.getSpeedKmh() : 0,
          this.physics,
          this.van.isBoosting()
        );
      }

      this.worldBuild.update(this.elapsedSec);
      this.markers.update(frameDt);
      this.particles.update(frameDt, this.renderer.camera.position);
      const focusPos = this.mode === 'driving' ? this.van.mesh.root.position : this.player.mesh.root.position;
      this.renderer.updateShadowFocus(focusPos.x, focusPos.z, frameDt);
      this.renderer.setMotionBlur(0);
      this.perf.recordFrame(frameDt, physMs, this.renderer.renderer);
      this.renderer.render();

      this.hudPublishAccum += frameDt;
      if (this.hudPublishAccum >= 0.08) {
        this.hudPublishAccum = 0;
        this.emitHud();
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private stepSimulation(dt: number): number {
    this.elapsedSec += dt;
    if (this.npcReactionTimer > 0) {
      this.npcReactionTimer = Math.max(0, this.npcReactionTimer - dt);
      if (this.npcReactionTimer === 0) this.npcReaction = null;
    }

    const input = this.input.consumeState();
    this.cameraCtrl.addLookDelta(input.lookDeltaX, input.lookDeltaY);

    this.van.capturePrevTransform();
    this.player.capturePrevTransform();
    this.npcs.capturePrevTransforms();
    this.comedyEvents.capturePrevTransforms();

    const activeMission = this.missions.getActiveMission();
    const activePkg = this.findMissionPackage();

    if (this.mode === 'driving') {
      if (input.interactPressed) {
        const exitPos = this.van.getExitPosition('left');
        this.player.teleport(exitPos.x, exitPos.y, exitPos.z);
        this.enterWalkingMode();
      } else {
        if (input.recoverPressed) {
          this.van.recoverUpright();
        }
        const evOut = this.comedyEvents.step(dt, this.van);
        this.activeEventBanner = evOut.banner;
        this.activeMemeStopBanner = evOut.activeMemeStopBanner;

        if (evOut.triggeredMemeStop) {
          this.sound.playMemeCue(evOut.triggeredMemeStop.type);
          if (evOut.triggeredMemeStop.timeBonusSec > 0) {
            this.missions.addBonusTime(evOut.triggeredMemeStop.timeBonusSec, evOut.triggeredMemeStop.label);
          }
        }
        if (evOut.impactDamage > 0 && activePkg) {
          this.packages.damagePackage(activePkg, evOut.impactDamage);
          this.sound.playCollision(0.45);
        }
        if (evOut.nearMissBoost > 0) {
          this.van.addBoost(evOut.nearMissBoost);
          this.sound.playComboUp(evOut.combo);
          this.missions.updateBestCombo(evOut.combo);
        }

        if (input.hornHeld && !this.wasHornHeld) {
          this.sound.playHorn();
          const reaction = this.npcs.reactToHorn(this.van.getPosition());
          if (reaction) {
            this.npcReaction = reaction;
            this.npcReactionTimer = 2.2;
            this.sound.playNpcChirp();
          }
        }
        this.wasHornHeld = input.hornHeld;

        this.van.step(
          dt,
          {
            throttle: input.moveY,
            steer: input.moveX,
            brake: input.handbrake && Math.abs(this.van.getSpeedKmh()) < 10,
            handbrake: input.handbrake,
            boost: input.sprint,
            drift: input.handbrake,
            horn: input.hornHeld,
          },
          {
            speedMultiplier: evOut.speedMultiplier,
            steeringWobble: evOut.steeringWobble,
            onWallHit: (impactSpeed) => {
              this.cameraCtrl.triggerShake(Math.min(0.45, impactSpeed / 26));
              this.sound.playCollision(Math.min(1, impactSpeed / 24));
              if (activePkg) {
                this.packages.damagePackage(activePkg, impactSpeed * 0.65);
                if (impactSpeed > 12) this.missions.recordMajorImpact();
              }
            },
            onHardLanding: (impactSpeed) => {
              this.cameraCtrl.triggerShake(0.32);
              this.sound.playCollision(0.6);
              if (activePkg) this.packages.damagePackage(activePkg, impactSpeed * 0.55);
            },
          }
        );

        const driftingNow = this.van.isDrifting();
        if (this.wasDrifting && !driftingNow && this.van.getDriftChargeSec() > 0.4) {
          this.van.addBoost(12);
          this.sound.playBoost();
        }
        this.wasDrifting = driftingNow;
        this.sound.updateEngine(true, this.van.getSpeedKmh(), this.van.isBoosting());
      }
    } else {
      const carried = this.packages.getCarried();
      this.player.step(dt, input, this.cameraCtrl.getYaw(), carried ? carried.carrySpeedFactor : 1.0);
      this.sound.updateEngine(false, 0, false);

      if (input.interactPressed) {
        this.handleFootInteract();
      }
      if (carried) {
        if (input.dropHeld) {
          this.dropHoldSec = Math.min(1.0, this.dropHoldSec + dt * 1.4);
        } else if (this.wasDropHeld || input.dropPressed) {
          const yaw = this.player.getYaw();
          const power = (6.5 + this.dropHoldSec * 10.5) * carried.throwPowerFactor;
          this.packages.drop(
            carried,
            new THREE.Vector3(Math.sin(yaw) * power, 4.2 + this.dropHoldSec * 3.5, Math.cos(yaw) * power)
          );
          this.dropHoldSec = 0;
          this.sound.playDrop();
        }
        this.wasDropHeld = input.dropHeld;
      } else {
        this.dropHoldSec = 0;
        this.wasDropHeld = false;
      }
    }

    const npcStep = this.npcs.step(dt, this.van.getPosition());
    if (npcStep.pushOut) {
      this.van.pushOut(npcStep.pushOut[0], npcStep.pushOut[1]);
      if (activePkg) this.packages.damagePackage(activePkg, 6);
    }

    const physMs = this.physics.step();
    this.van.captureCurrTransform();
    this.player.captureCurrTransform();

    if (activeMission) {
      const vp = this.van.getPosition();
      const hp = activePkg ? activePkg.hp : 100;
      const maxHp = activePkg ? activePkg.maxHp : 100;

      if (activePkg && activePkg.hp <= 0) {
        const failRes = this.missions.failByDestroyed(maxHp);
        if (failRes) this.finishWithResult(failRes);
      } else {
        const mEvents = this.missions.step(dt, [vp.x, vp.y, vp.z], hp, maxHp);
        if (mEvents.checkpointReached) this.sound.playCheckpoint();
        if (mEvents.bonusGateReached) this.sound.playBonusGate();
        if (mEvents.finalStretchEntered) this.sound.setFinalStretchMusic(true);
        if (mEvents.timedOut) {
          this.finishWithResult(mEvents.timedOut);
        } else if (this.missions.isReadyForFinishGate()) {
          const dest = this.missions.getCurrentDestination();
          if (dest) {
            const d = Math.hypot(vp.x - dest.x, vp.z - dest.z);
            if (d <= 15) {
              const arrived = this.missions.handleArrivalAtDestination(true, hp, maxHp);
              if (arrived.result) this.finishWithResult(arrived.result);
            }
          }
        }
      }
    }

    this.updateMarkers();
    return physMs;
  }

  private handleFootInteract(): void {
    const pp = this.player.getPosition();
    const carried = this.packages.getCarried();

    if (carried && this.cargoBay.isNearRearTailgate(pp)) {
      this.packages.stowInCargo(carried);
      this.sound.playPickup();
      return;
    }

    if (!carried && this.cargoBay.isNearRearTailgate(pp)) {
      const cargo = this.packages.getCargoPackages()[0];
      if (cargo) {
        this.packages.pickup(cargo);
        this.sound.playPickup();
        return;
      }
    }

    if (!carried) {
      for (const pkg of this.packages.getAll()) {
        if (pkg.state === 'world' && pkg.mesh.position.distanceTo(pp) < 3.0) {
          this.packages.pickup(pkg);
          this.sound.playPickup();
          return;
        }
      }
    }

    if (this.cargoBay.isNearCabDoor(pp)) {
      this.enterDrivingMode(false);
    }
  }

  private computeInteractionPrompt(): string | null {
    if (this.mode === 'driving') return null;
    const pp = this.player.getPosition();
    const carried = this.packages.getCarried();
    if (carried && this.cargoBay.isNearRearTailgate(pp)) {
      return 'Press E: Load into Van Cargo';
    }
    if (!carried && this.cargoBay.isNearRearTailgate(pp) && this.packages.getCargoPackages().length > 0) {
      return 'Press E: Unload from Van Cargo';
    }
    if (this.cargoBay.isNearCabDoor(pp)) {
      return 'Press E: Enter Van';
    }
    for (const pkg of this.packages.getAll()) {
      if (pkg.state === 'world' && pkg.mesh.position.distanceTo(pp) < 3.0) {
        return `Press E: Pick Up ${pkg.name}`;
      }
    }
    return null;
  }

  private enterDrivingMode(snapCam: boolean): void {
    this.mode = 'driving';
    this.player.setVisible(false);
    const vp = this.van.getPosition();
    if (snapCam) {
      this.cameraCtrl.snapTo(this.renderer.camera, vp, this.van.getHeadingYaw(), 'driving');
    }
  }

  private enterWalkingMode(): void {
    this.mode = 'walking';
    this.player.setVisible(true);
    this.sound.updateEngine(false, 0, false);
  }

  private updateMarkers(): void {
    const active = this.missions.getActiveMission();
    if (!active) {
      this.markers.setTarget(null);
      return;
    }
    const vp = this.van.getPosition();
    const cp = this.missions.getCurrentCheckpointSpec();
    const bg = this.missions.getNextBonusGate();
    const dest = this.missions.getCurrentDestination();
    const pos: [number, number, number] | null = cp
      ? cp.position
      : dest
        ? [dest.x, dest.y, dest.z]
        : null;
    this.markers.setTarget(
      pos,
      cp ? 'checkpoint' : 'destination',
      [vp.x, vp.y, vp.z],
      bg ? bg.position : null
    );
  }

  private findMissionPackage() {
    const id = this.missions.getActivePackageId();
    if (id) {
      const found = this.packages.getAll().find((p) => p.id === id);
      if (found) return found;
    }
    return this.packages.getAll()[0] ?? null;
  }

  private finishWithResult(result: DeliveryResult): void {
    this.lastResult = result;
    this.sound.setFinalStretchMusic(false);
    if (result.completed) {
      this.sound.playDeliverySuccess();
      this.sound.playMemeCue('finish');
      this.profile.money += result.moneyEarned;
      this.profile.experience += result.score;
      this.profile.reputation += result.reputationEarned;
      if (!this.profile.completedMissionIds.includes(result.missionId)) {
        this.profile.completedMissionIds.push(result.missionId);
      }
      const prevRank = this.profile.bestRatings[result.missionId] as DeliveryRating | undefined;
      if (!prevRank || result.rating < prevRank) {
        this.profile.bestRatings[result.missionId] = result.rating;
      }
      const curIdx = MISSIONS.findIndex((m) => m.id === result.missionId);
      const next = MISSIONS[curIdx + 1];
      if (next && !this.profile.unlockedMissionIds.includes(next.id)) {
        this.profile.unlockedMissionIds.push(next.id);
      }
      this.hasSavedGame = true;
      void this.saveRepo.save(this.profile);
    } else {
      this.sound.playDeliveryFailure();
      this.sound.playMemeCue('dnf');
    }
    this.screen = 'results';
    this.emitHud();
  }

  private applyUpgradeEffects(): void {
    this.vanStats = computeVanStatsFromUpgrades(this.profile.upgrades);
    this.van.applyStats(this.vanStats);
    const pMods = computePlayerModifiers(this.profile.upgrades);
    this.player.applyStats({
      walkSpeed: 6.4 * pMods.walkSpeedMultiplier,
      sprintMultiplier: 1.5,
      jumpSpeed: 8.4,
    });
    this.cargoBay.setStrapStrength(1 + (this.profile.upgrades.straps ?? 0) * 0.4);
    this.packages.setGloveDurabilityScale(pMods.cargoImpactDamping);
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
    this.acceptMission(this.lastPlayedMissionId);
  }

  startNewGame(): void {
    this.profile = createDefaultSave(this.profile.settings.quality, this.showTouchControls);
    this.hasSavedGame = false;
    this.applyUpgradeEffects();
    void this.saveRepo.save(this.profile);
    this.acceptMission('m1');
  }

  acceptMission(missionId: string): void {
    this.sound.unlock();
    this.lastPlayedMissionId = missionId;
    this.lastResult = null;
    this.comedyEvents.resetRun();
    this.packages.clearAll();
    this.van.resetTo([VAN_SPAWN.x, VAN_SPAWN.y, VAN_SPAWN.z], VAN_SPAWN_YAW);
    this.enterDrivingMode(true);

    const started = this.missions.startMission(missionId);
    if (started) {
      const pkg = this.packages.spawnPackage(started.mission.packageType, [VAN_SPAWN.x, VAN_SPAWN.y + 1.3, VAN_SPAWN.z]);
      this.packages.stowInCargo(pkg);
      this.missions.setActivePackageId(pkg.id);
    }
    this.updateMarkers();
    this.screen = 'playing';
    this.emitHud();
  }

  retryLastMission(): void {
    this.acceptMission(this.lastPlayedMissionId);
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
    this.applyUpgradeEffects();
    void this.saveRepo.save(this.profile);
    this.emitHud();
    return true;
  }

  buildSnapshot(): HudSnapshot {
    const vp = this.van.getPosition();
    const pp = this.player.getPosition();
    const activePos = this.mode === 'driving' ? vp : pp;
    const pkg = this.findMissionPackage();
    const missionHud = this.missions.getHud(
      pkg ? pkg.hp : 100,
      pkg ? pkg.maxHp : 100,
      pkg ? pkg.name : 'Cargo',
      [vp.x, vp.y, vp.z]
    );

    return {
      screen: this.screen,
      mode: this.mode,
      district: getDistrictNameAt(activePos.x, activePos.z),
      playerPos: { x: activePos.x, y: activePos.y, z: activePos.z },
      speedKmh: this.mode === 'driving' ? Math.round(this.van.getSpeedKmh()) : 0,
      isGrounded: this.mode === 'driving' ? !this.van.isAirborne() : this.player.isGrounded(),
      isSprinting: this.mode === 'walking' ? this.player.isSprinting() : this.van.isBoosting(),
      vanOverturned: this.van.isOverturned(),
      carriedPackage: this.packages.getCarried()
        ? {
            id: this.packages.getCarried()!.id,
            name: this.packages.getCarried()!.name,
            hp: this.packages.getCarried()!.hp,
            maxHp: this.packages.getCarried()!.maxHp,
          }
        : null,
      throwCharge01: this.dropHoldSec,
      cargoCount: this.packages.getCargoPackages().length,
      mission: missionHud,
      missionNotice: this.missions.getNoticeBanner(),
      npcReaction: this.npcReaction,
      comedyBanner: this.activeEventBanner,
      boostMeter: Math.round(this.van.getBoostMeter()),
      isBoosting: this.van.isBoosting(),
      isDrifting: this.van.isDrifting(),
      combo: this.comedyEvents.getCombo(),
      activeMemeStopBanner: this.activeMemeStopBanner,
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
      interactionPrompt: this.computeInteractionPrompt(),
      quality: this.profile.settings.quality,
      perfVisible: this.perfVisible,
      showTouchControls: this.showTouchControls,
      touchMode: this.touchMode,
      tiltSteerEnabled: this.tiltSteerEnabled,
      vanPos: [vp.x, vp.z],
      vanYaw: this.van.getHeadingYaw(),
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
    this.worldBuild.dispose();
    this.markers.dispose(this.renderer.scene);
    this.particles.dispose(this.renderer.scene);
    this.npcs.dispose();
    this.comedyEvents.dispose();
    this.packages.clearAll();
    this.player.dispose(this.renderer.scene);
    this.van.dispose();
    this.input.dispose();
    this.sound.dispose();
    this.renderer.dispose();
    this.physics.dispose();
  }
}
