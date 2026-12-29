import * as THREE from 'three';
import { createHighPolySedanBodyGeometry, createHighPolySedanGlassGeometry } from '../vehicle/CarGeometry';
import type { VanVehicle } from '../vehicle/VanVehicle';
import {
  MEME_STOPS,
  OBSTACLE_LAYOUTS,
  getSurfaceHeightAt,
  type MemeStopSpec,
  type ObstacleLayoutSpec,
} from '../world/oopsvilleMap';

interface SpawnedObstacle {
  spec: ObstacleLayoutSpec;
  group: THREE.Group;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  patrolT: number;
  patrolDir: 1 | -1;
  cooldownSec: number;
  nearMissAwarded: boolean;
}

interface SpawnedMemeStop {
  spec: MemeStopSpec;
  group: THREE.Group;
  cooldownSec: number;
}

export interface EventStepOutput {
  combo: number;
  banner: string | null;
  activeMemeStopBanner: string | null;
  speedMultiplier: number;
  steeringWobble: number;
  triggeredMemeStop?: MemeStopSpec;
  impactDamage: number;
  nearMissBoost: number;
}

export class ComedyEventManager {
  private readonly scene: THREE.Scene;
  private readonly obstacles: SpawnedObstacle[] = [];
  private readonly memeStops: SpawnedMemeStop[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private combo = 1;
  private comboTimer = 0;
  private activeBanner: string | null = null;
  private bannerTimer = 0;
  private activeMemeSpec: MemeStopSpec | null = null;
  private activeMemeTimer = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.spawnObstacles();
    this.spawnMemeStops();
  }

  private spawnObstacles(): void {
    const coneGeo = new THREE.ConeGeometry(0.32, 0.72, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.55 });
    const barrierGeo = new THREE.BoxGeometry(3.2, 0.95, 0.95);
    const barrierMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.75 });
    const bumpGeo = new THREE.BoxGeometry(9.5, 0.22, 1.3);
    const bumpMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.65 });
    const rampGeo = new THREE.BoxGeometry(5.2, 0.75, 5.8);
    const rampMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.55 });
    const puddleGeo = new THREE.CircleGeometry(3.1, 18);
    puddleGeo.rotateX(-Math.PI / 2);
    const puddleMat = new THREE.MeshStandardMaterial({
      color: '#1E3A5F',
      roughness: 0.12,
      metalness: 0.4,
      transparent: true,
      opacity: 0.8,
    });
    const carBodyGeo = createHighPolySedanBodyGeometry();
    const carGlassGeo = createHighPolySedanGlassGeometry();
    const carBodyMat = new THREE.MeshPhysicalMaterial({ color: '#475569', roughness: 0.35, clearcoat: 0.8 });
    const carGlassMat = new THREE.MeshStandardMaterial({ color: '#0F172A', roughness: 0.15 });

    this.geometries.push(coneGeo, barrierGeo, bumpGeo, rampGeo, puddleGeo, carBodyGeo, carGlassGeo);
    this.materials.push(coneMat, barrierMat, bumpMat, rampMat, puddleMat, carBodyMat, carGlassMat);

    for (const spec of OBSTACLE_LAYOUTS) {
      const g = new THREE.Group();
      const y = getSurfaceHeightAt(spec.position[0], spec.position[2]);
      g.position.set(spec.position[0], y, spec.position[2]);
      g.rotation.y = spec.yaw;

      if (spec.type === 'cone_chicane') {
        for (const ox of [-1.2, 0, 1.2]) {
          const c = new THREE.Mesh(coneGeo, coneMat);
          c.position.set(ox, 0.36, ox * 0.8);
          c.castShadow = true;
          g.add(c);
        }
      } else if (spec.type === 'jersey_barrier') {
        const b = new THREE.Mesh(barrierGeo, barrierMat);
        b.position.y = 0.48;
        b.castShadow = true;
        g.add(b);
      } else if (spec.type === 'speed_bump') {
        const b = new THREE.Mesh(bumpGeo, bumpMat);
        b.position.y = 0.11;
        g.add(b);
      } else if (spec.type === 'jump_ramp') {
        const r = new THREE.Mesh(rampGeo, rampMat);
        r.position.y = 0.25;
        r.rotation.x = -0.14;
        g.add(r);
      } else if (spec.type === 'puddle_slick') {
        const p = new THREE.Mesh(puddleGeo, puddleMat);
        p.position.y = 0.05;
        g.add(p);
      } else {
        const body = new THREE.Mesh(carBodyGeo, carBodyMat);
        const glass = new THREE.Mesh(carGlassGeo, carGlassMat);
        g.add(body, glass);
      }

      this.scene.add(g);
      this.obstacles.push({
        spec,
        group: g,
        pos: new THREE.Vector3(spec.position[0], y, spec.position[2]),
        prevPos: new THREE.Vector3(spec.position[0], y, spec.position[2]),
        patrolT: 0,
        patrolDir: 1,
        cooldownSec: 0,
        nearMissAwarded: false,
      });
    }
  }

  private spawnMemeStops(): void {
    const ringGeo = new THREE.RingGeometry(2.6, 3.3, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const poleGeo = new THREE.CylinderGeometry(0.12, 0.14, 3.2, 8);
    const signGeo = new THREE.BoxGeometry(2.4, 0.9, 0.18);
    this.geometries.push(ringGeo, poleGeo, signGeo);

    for (const spec of MEME_STOPS) {
      const g = new THREE.Group();
      const y = getSurfaceHeightAt(spec.position[0], spec.position[2]);
      g.position.set(spec.position[0], y + 0.06, spec.position[2]);

      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        emissive: spec.color,
        emissiveIntensity: 0.75,
        side: THREE.DoubleSide,
      });
      this.materials.push(mat);

      const ring = new THREE.Mesh(ringGeo, mat);
      const pole = new THREE.Mesh(poleGeo, mat);
      pole.position.set(3.2, 1.6, 0);
      const sign = new THREE.Mesh(signGeo, mat);
      sign.position.set(3.2, 3.1, 0);
      g.add(ring, pole, sign);

      this.scene.add(g);
      this.memeStops.push({ spec, group: g, cooldownSec: 0 });
    }
  }

  capturePrevTransforms(): void {
    for (const obs of this.obstacles) {
      obs.prevPos.copy(obs.pos);
    }
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    for (const obs of this.obstacles) {
      if (obs.spec.type === 'moving_traffic') {
        obs.group.position.lerpVectors(obs.prevPos, obs.pos, t);
      }
    }
  }

  step(dt: number, van: VanVehicle): EventStepOutput {
    const vp = van.getPosition();
    const speedMs = van.getSpeedMs();

    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) this.combo = 1;
    }
    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) this.activeBanner = null;
    }
    if (this.activeMemeTimer > 0) {
      this.activeMemeTimer = Math.max(0, this.activeMemeTimer - dt);
      if (this.activeMemeTimer === 0) this.activeMemeSpec = null;
    }

    let impactDamage = 0;
    let nearMissBoost = 0;

    for (const obs of this.obstacles) {
      if (obs.cooldownSec > 0) obs.cooldownSec = Math.max(0, obs.cooldownSec - dt);

      if (obs.spec.type === 'moving_traffic' && obs.spec.patrolEnd) {
        obs.patrolT += obs.patrolDir * dt * 0.08;
        if (obs.patrolT >= 1) {
          obs.patrolT = 1;
          obs.patrolDir = -1;
        } else if (obs.patrolT <= 0) {
          obs.patrolT = 0;
          obs.patrolDir = 1;
        }
        const [sx, , sz] = obs.spec.position;
        const [ex, , ez] = obs.spec.patrolEnd;
        obs.pos.x = sx + (ex - sx) * obs.patrolT;
        obs.pos.z = sz + (ez - sz) * obs.patrolT;
        obs.pos.y = getSurfaceHeightAt(obs.pos.x, obs.pos.z);
        obs.group.rotation.y = Math.atan2((ex - sx) * obs.patrolDir, (ez - sz) * obs.patrolDir);
      }

      const dist = Math.hypot(vp.x - obs.pos.x, vp.z - obs.pos.z);
      const hitR = Math.max(obs.spec.width, obs.spec.length) * 0.55;
      if (dist <= hitR && obs.cooldownSec <= 0) {
        obs.cooldownSec = 1.6;
        if (obs.spec.type === 'jump_ramp') {
          nearMissBoost += obs.spec.boostReward;
          this.combo = Math.min(8, this.combo + 1);
          this.comboTimer = 5.0;
          this.activeBanner = `RAMP LAUNCH! +${obs.spec.boostReward} Boost`;
          this.bannerTimer = 2.0;
        } else {
          impactDamage += speedMs > 8 ? 5 : 2;
          this.activeBanner = `Hit ${obs.spec.type.replace('_', ' ')}!`;
          this.bannerTimer = 1.8;
        }
      } else if (
        dist > hitR &&
        dist <= obs.spec.nearMissRadius &&
        !obs.nearMissAwarded &&
        speedMs > 11
      ) {
        obs.nearMissAwarded = true;
        nearMissBoost += obs.spec.boostReward;
        this.combo = Math.min(8, this.combo + 1);
        this.comboTimer = 5.0;
        this.activeBanner = `NEAR MISS x${this.combo}! +${obs.spec.boostReward} Boost`;
        this.bannerTimer = 1.8;
      } else if (dist > obs.spec.nearMissRadius + 8) {
        obs.nearMissAwarded = false;
      }
    }

    let triggeredMemeStop: MemeStopSpec | undefined;
    for (const ms of this.memeStops) {
      if (ms.cooldownSec > 0) ms.cooldownSec = Math.max(0, ms.cooldownSec - dt);
      const dist = Math.hypot(vp.x - ms.spec.position[0], vp.z - ms.spec.position[2]);
      if (dist <= ms.spec.radius && ms.cooldownSec <= 0) {
        ms.cooldownSec = 8.0;
        this.activeMemeSpec = ms.spec;
        this.activeMemeTimer = ms.spec.durationSec;
        triggeredMemeStop = ms.spec;
        if (ms.spec.boostBonus > 0) van.addBoost(ms.spec.boostBonus);
        if (ms.spec.cargoBounce > 0.3) impactDamage += ms.spec.cargoBounce * 3;
      }
    }

    return {
      combo: this.combo,
      banner: this.activeBanner,
      activeMemeStopBanner: this.activeMemeSpec ? this.activeMemeSpec.bannerText : null,
      speedMultiplier: this.activeMemeSpec ? this.activeMemeSpec.speedMultiplier : 1.0,
      steeringWobble: this.activeMemeSpec?.type === 'khaini_break' ? 0.25 : 0,
      triggeredMemeStop,
      impactDamage,
      nearMissBoost,
    };
  }

  getCombo(): number {
    return this.combo;
  }

  resetRun(): void {
    this.combo = 1;
    this.comboTimer = 0;
    this.activeBanner = null;
    this.bannerTimer = 0;
    this.activeMemeSpec = null;
    this.activeMemeTimer = 0;
  }

  dispose(): void {
    for (const o of this.obstacles) this.scene.remove(o.group);
    for (const m of this.memeStops) this.scene.remove(m.group);
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
