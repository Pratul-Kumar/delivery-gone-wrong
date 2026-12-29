import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import { getHazardStripeTexture, getRampChevronTexture, getSignTexture } from '../engine/ProceduralTextures';
import type { NpcManager } from '../npc/NpcManager';
import type { PackageManager } from '../packages/PackageManager';
import { CollisionGroup, packCollisionGroups, WORLD_STATIC_GROUPS } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { VanVehicle } from '../vehicle/VanVehicle';
import {
  MEME_STOPS,
  OBSTACLE_LAYOUTS,
  getSurfaceHeightAt,
  type MemeStopSpec,
} from '../world/oopsvilleMap';

export type ComedyEventId =
  | 'package_pop'
  | 'van_stuck_quip'
  | 'wrong_porch_prank'
  | 'jaywalker'
  | 'runaway_roll'
  | 'slippery_puddle'
  | 'cone_dominoes'
  | 'customer_chase'
  | 'prop_chain_reaction'
  | 'unexpected_detour';

export interface ComedyEventCandidate {
  id: ComedyEventId;
  weight: number;
  cooldownSec: number;
  requiresDriving?: boolean;
  requiresCargo?: boolean;
}

export const COMEDY_EVENT_TABLE: ComedyEventCandidate[] = [
  { id: 'cone_dominoes', weight: 16, cooldownSec: 75, requiresDriving: true },
  { id: 'slippery_puddle', weight: 14, cooldownSec: 80, requiresDriving: true },
  { id: 'jaywalker', weight: 14, cooldownSec: 75, requiresDriving: true },
  { id: 'package_pop', weight: 12, cooldownSec: 85, requiresDriving: true, requiresCargo: true },
  { id: 'prop_chain_reaction', weight: 12, cooldownSec: 80 },
  { id: 'unexpected_detour', weight: 10, cooldownSec: 90, requiresDriving: true },
  { id: 'runaway_roll', weight: 8, cooldownSec: 90 },
  { id: 'wrong_porch_prank', weight: 6, cooldownSec: 110 },
  { id: 'customer_chase', weight: 5, cooldownSec: 120 },
  { id: 'van_stuck_quip', weight: 5, cooldownSec: 90, requiresDriving: true },
];

export function selectWeightedEvent(
  candidates: ComedyEventCandidate[],
  nowSec: number,
  lastTriggered: Map<ComedyEventId, number>,
  ctx: { driving: boolean; hasCargo: boolean },
  rng = Math.random
): ComedyEventCandidate | null {
  const eligible = candidates.filter((c) => {
    if (c.requiresDriving && !ctx.driving) return false;
    if (c.requiresCargo && !ctx.hasCargo) return false;
    const prev = lastTriggered.get(c.id);
    if (prev !== undefined && nowSec - prev < c.cooldownSec) return false;
    return true;
  });
  if (eligible.length === 0) return null;

  const totalWeight = eligible.reduce((sum, c) => sum + c.weight, 0);
  let roll = rng() * totalWeight;
  for (const c of eligible) {
    roll -= c.weight;
    if (roll <= 0) return c;
  }
  return eligible[eligible.length - 1] ?? null;
}

interface DynamicProp {
  body: RAPIER.RigidBody;
  mesh: THREE.Mesh;
  kind: 'cone' | 'blocker';
  nearMissedAt: number;
}

interface StaticHazard {
  mesh: THREE.Object3D;
  collider?: RAPIER.Collider;
  kinematicBody?: RAPIER.RigidBody;
  position: THREE.Vector3;
  prevPos: THREE.Vector3;
  currPos: THREE.Vector3;
  radius: number;
  nearMissRadius: number;
  boostReward: number;
  kind: 'barrier' | 'ramp' | 'oil' | 'speed_bump' | 'parked_blocker' | 'moving_traffic';
  nearMissedAt: number;
  hitCooldownUntil?: number;
  patrolStart?: THREE.Vector3;
  patrolEnd?: THREE.Vector3;
}

interface MemeProp {
  spec: MemeStopSpec;
  group: THREE.Group;
  cooldownUntil: number;
}

export interface HazardStepCallbacks {
  onMemeStop?: (stop: MemeStopSpec) => void;
  onComboEvent?: (combo: number, reason: string) => void;
  onObstacleHit?: (damage: number, reason: string) => void;
}

const PROP_GROUPS = packCollisionGroups(
  CollisionGroup.DYNAMIC_PROP,
  CollisionGroup.WORLD_STATIC |
    CollisionGroup.VEHICLE_BODY |
    CollisionGroup.PLAYER |
    CollisionGroup.PACKAGE |
    CollisionGroup.DYNAMIC_PROP
);

export class ComedyEventManager {
  private readonly physics: PhysicsWorld;
  private readonly scene: THREE.Scene;
  private readonly props: DynamicProp[] = [];
  private readonly hazards: StaticHazard[] = [];
  private readonly memeProps: MemeProp[] = [];
  private readonly disposables: Array<{ dispose(): void }> = [];

  private readonly coneGeo: THREE.ConeGeometry;
  private readonly coneMat: THREE.MeshStandardMaterial;
  private readonly blockerGeo: THREE.BoxGeometry;
  private readonly blockerMat: THREE.MeshStandardMaterial;
  private readonly puddleMesh: THREE.Mesh;
  private readonly puddleGeo: THREE.CircleGeometry;
  private readonly puddleMat: THREE.MeshStandardMaterial;

  private lastGlobalSec = 0;
  private readonly lastByEvent = new Map<ComedyEventId, number>();
  private slipperyTimer = 0;
  private eventBanner: string | null = null;
  private bannerTimer = 0;

  private activeMemeStop: MemeStopSpec | null = null;
  private memeEffectTimer = 0;
  private combo = 1;
  private comboTimer = 0;
  private bestCombo = 1;
  private lastDriftComboAt = 0;

  constructor(physics: PhysicsWorld, scene: THREE.Scene) {
    this.physics = physics;
    this.scene = scene;

    this.coneGeo = new THREE.ConeGeometry(0.26, 0.74, 7);
    this.coneMat = new THREE.MeshStandardMaterial({ color: '#FF7A00', roughness: 0.6 });
    this.blockerGeo = new THREE.BoxGeometry(1.4, 0.9, 0.55);
    this.blockerMat = new THREE.MeshStandardMaterial({ color: '#FACC15', roughness: 0.55 });

    this.puddleGeo = new THREE.CircleGeometry(2.8, 16);
    this.puddleGeo.rotateX(-Math.PI / 2);
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: '#4E9ED8',
      roughness: 0.08,
      metalness: 0.25,
      transparent: true,
      opacity: 0.75,
    });
    this.puddleMesh = new THREE.Mesh(this.puddleGeo, this.puddleMat);
    this.puddleMesh.visible = false;
    scene.add(this.puddleMesh);

    this.spawnInitialBlockers();
    this.spawnCourseObstacles();
    this.spawnMemeStops();
  }

  private spawnInitialBlockers(): void {
    const blockerCoords: Array<[number, number]> = [
      [52, -12],
      [-46, -54],
      [88, 52],
    ];
    for (const [bx, bz] of blockerCoords) {
      this.spawnBlocker(bx, getSurfaceHeightAt(bx, bz) + 0.05, bz);
    }
  }

  private spawnCourseObstacles(): void {
    const barrierMat = new THREE.MeshStandardMaterial({ color: '#94A3B8', roughness: 0.85 });
    const stripeMat = new THREE.MeshStandardMaterial({ map: getHazardStripeTexture(), roughness: 0.65 });
    const rampTexMat = new THREE.MeshStandardMaterial({ map: getRampChevronTexture(), roughness: 0.58 });
    const oilMat2 = new THREE.MeshStandardMaterial({
      color: '#111827',
      roughness: 0.18,
      metalness: 0.25,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    const bumpMat = new THREE.MeshStandardMaterial({
      map: getHazardStripeTexture(),
      color: '#FACC15',
      roughness: 0.72,
    });
    const carMat = new THREE.MeshStandardMaterial({ color: '#E11D48', roughness: 0.4, metalness: 0.25 });
    const parkedMat = new THREE.MeshStandardMaterial({ color: '#64748B', roughness: 0.5, metalness: 0.25 });

    const barrierGeo = new THREE.BoxGeometry(2.8, 0.82, 0.75);
    const barrierTopGeo = new THREE.BoxGeometry(2.82, 0.22, 0.77);
    const rampGeo = new THREE.BoxGeometry(4.6, 0.42, 5.8);
    const oilGeo = new THREE.CircleGeometry(3.0, 16);
    oilGeo.rotateX(-Math.PI / 2);
    const bumpGeo = new THREE.BoxGeometry(10.0, 0.24, 1.4);
    const carGeo = new THREE.BoxGeometry(2.1, 1.25, 4.4);

    this.disposables.push(
      barrierMat,
      stripeMat,
      rampTexMat,
      oilMat2,
      bumpMat,
      carMat,
      parkedMat,
      barrierGeo,
      barrierTopGeo,
      rampGeo,
      oilGeo,
      bumpGeo,
      carGeo
    );

    for (const obs of OBSTACLE_LAYOUTS) {
      const [x, rawY, z] = obs.position;
      const y = Math.max(rawY, getSurfaceHeightAt(x, z));

      if (obs.type === 'cone_chicane') {
        const cosY = Math.cos(obs.yaw);
        const sinY = Math.sin(obs.yaw);
        for (const offset of [-2.2, 0, 2.2]) {
          const cx = x + sinY * offset;
          const cz = z + cosY * offset;
          this.spawnCone(cx, getSurfaceHeightAt(cx, cz) + 0.05, cz);
        }
        continue;
      }

      if (obs.type === 'jersey_barrier') {
        const group = new THREE.Group();
        group.position.set(x, y + 0.41, z);
        group.rotation.y = obs.yaw;
        const base = new THREE.Mesh(barrierGeo, barrierMat);
        base.castShadow = true;
        base.receiveShadow = true;
        const cap = new THREE.Mesh(barrierTopGeo, stripeMat);
        cap.position.y = 0.3;
        group.add(base, cap);
        this.scene.add(group);
        const collider = this.physics.addStaticBox({
          x,
          y: y + 0.41,
          z,
          hx: 1.4,
          hy: 0.41,
          hz: 0.38,
          rotY: obs.yaw,
          groups: WORLD_STATIC_GROUPS,
        });
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh: group,
          collider,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 2.3,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'barrier',
          nearMissedAt: -10,
        });
      } else if (obs.type === 'speed_bump') {
        const mesh = new THREE.Mesh(bumpGeo, bumpMat);
        mesh.position.set(x, y + 0.12, z);
        mesh.rotation.y = obs.yaw;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 2.8,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'speed_bump',
          nearMissedAt: -10,
        });
      } else if (obs.type === 'jump_ramp') {
        const mesh = new THREE.Mesh(rampGeo, rampTexMat);
        mesh.position.set(x, y + 0.32, z);
        mesh.rotation.set(-0.24, obs.yaw, 0, 'YXZ');
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        const collider = this.physics.addStaticBox({
          x,
          y: y + 0.32,
          z,
          hx: 2.3,
          hy: 0.21,
          hz: 2.9,
          rotX: -0.24,
          rotY: obs.yaw,
          groups: WORLD_STATIC_GROUPS,
        });
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh,
          collider,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 3.4,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'ramp',
          nearMissedAt: -10,
        });
      } else if (obs.type === 'puddle_slick') {
        const mesh = new THREE.Mesh(oilGeo, oilMat2);
        mesh.position.set(x, y + 0.055, z);
        this.scene.add(mesh);
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 3.0,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'oil',
          nearMissedAt: -10,
        });
      } else if (obs.type === 'parked_blocker') {
        const mesh = new THREE.Mesh(carGeo, parkedMat);
        mesh.position.set(x, y + 0.65, z);
        mesh.rotation.y = obs.yaw;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        const collider = this.physics.addStaticBox({
          x,
          y: y + 0.65,
          z,
          hx: 1.05,
          hy: 0.65,
          hz: 2.2,
          rotY: obs.yaw,
          groups: WORLD_STATIC_GROUPS,
        });
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh,
          collider,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 2.5,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'parked_blocker',
          nearMissedAt: -10,
        });
      } else if (obs.type === 'moving_traffic') {
        const mesh = new THREE.Mesh(carGeo, carMat);
        mesh.position.set(x, y + 0.65, z);
        mesh.rotation.y = obs.yaw;
        mesh.castShadow = true;
        const bodyDesc = this.physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(
          x,
          y + 0.65,
          z
        );
        const kinematicBody = this.physics.world.createRigidBody(bodyDesc);
        const colDesc = this.physics.rapier.ColliderDesc.cuboid(1.05, 0.65, 2.2).setCollisionGroups(
          WORLD_STATIC_GROUPS
        );
        const collider = this.physics.world.createCollider(colDesc, kinematicBody);
        this.scene.add(mesh);
        const posVec = new THREE.Vector3(x, y, z);
        this.hazards.push({
          mesh,
          collider,
          kinematicBody,
          position: posVec,
          prevPos: posVec.clone(),
          currPos: posVec.clone(),
          radius: 2.5,
          nearMissRadius: obs.nearMissRadius,
          boostReward: obs.boostReward,
          kind: 'moving_traffic',
          nearMissedAt: -10,
          patrolStart: posVec.clone(),
          patrolEnd: obs.patrolEnd
            ? new THREE.Vector3(...obs.patrolEnd)
            : new THREE.Vector3(x, y, z + 60),
        });
      }
    }
  }

  private createTarPatchTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 60);
      grad.addColorStop(0, 'rgba(20, 24, 30, 0.92)');
      grad.addColorStop(0.65, 'rgba(30, 35, 42, 0.72)');
      grad.addColorStop(1, 'rgba(30, 35, 42, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }
    const tex = new THREE.CanvasTexture(canvas);
    this.disposables.push(tex);
    return tex;
  }

  private spawnMemeStops(): void {
    const postGeo = new THREE.CylinderGeometry(0.1, 0.12, 2.2, 8);
    const signGeo = new THREE.BoxGeometry(1.9, 0.85, 0.14);
    const postMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7, metalness: 0.3 });
    const decalGeo = new THREE.PlaneGeometry(5.6, 5.6);
    decalGeo.rotateX(-Math.PI / 2);
    const tarTex = this.createTarPatchTexture();
    const tarMat = new THREE.MeshStandardMaterial({
      map: tarTex,
      transparent: true,
      roughness: 0.92,
      depthWrite: false,
    });
    this.disposables.push(postGeo, signGeo, postMat, decalGeo, tarMat);

    const signLabels: Record<MemeStopSpec['type'], { title: string; bg: string; fg: string }> = {
      tea_break: { title: 'CHAI STOP', bg: '#78350F', fg: '#FDE047' },
      khaini_break: { title: 'KHAINI STOP', bg: '#365314', fg: '#ECFCCB' },
      petrol_stop: { title: 'PETROL +3s', bg: '#991B1B', fg: '#FEF2F2' },
      pothole_patch: { title: 'TAR PATCH', bg: '#1E293B', fg: '#FACC15' },
    };

    for (const spec of MEME_STOPS) {
      const sy = getSurfaceHeightAt(spec.position[0], spec.position[2]);
      const group = new THREE.Group();
      group.position.set(spec.position[0], sy + 0.055, spec.position[2]);

      if (spec.type === 'pothole_patch') {
        const patch = new THREE.Mesh(decalGeo, tarMat);
        const rimGeo = new THREE.RingGeometry(2.4, 2.75, 20);
        rimGeo.rotateX(-Math.PI / 2);
        const rimMat = new THREE.MeshBasicMaterial({
          color: '#FACC15',
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
        });
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.position.y = 0.015;
        const warnCone = new THREE.Mesh(this.coneGeo, this.coneMat);
        warnCone.position.set(2.9, 0.37, 0);
        warnCone.castShadow = true;
        this.disposables.push(rimGeo, rimMat);
        group.add(patch, rim, warnCone);
      } else {
        const cfg = signLabels[spec.type];
        const decalMat = new THREE.MeshStandardMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.22,
          roughness: 0.8,
          depthWrite: false,
        });
        group.add(new THREE.Mesh(decalGeo, decalMat));

        const signTex = getSignTexture(cfg.title, cfg.bg, cfg.fg);
        const signMat = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.45 });
        this.disposables.push(decalMat, signMat);

        if (spec.type === 'tea_break') {
          const woodMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.85 });
          const roofMat = new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65 });
          const counterGeo = new THREE.BoxGeometry(2.8, 1.0, 1.1);
          const roofGeo = new THREE.BoxGeometry(3.2, 0.18, 1.8);
          const stoolGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.55, 8);
          this.disposables.push(woodMat, roofMat, counterGeo, roofGeo, stoolGeo);

          const stall = new THREE.Group();
          stall.position.set(4.5, 0, 0);
          const counter = new THREE.Mesh(counterGeo, woodMat);
          counter.position.set(0, 0.5, 0);
          counter.castShadow = true;
          const roof = new THREE.Mesh(roofGeo, roofMat);
          roof.position.set(0, 2.35, 0.1);
          roof.rotation.x = 0.12;
          roof.castShadow = true;
          const p1 = new THREE.Mesh(postGeo, postMat);
          p1.position.set(-1.3, 1.1, 0.4);
          const p2 = new THREE.Mesh(postGeo, postMat);
          p2.position.set(1.3, 1.1, 0.4);
          const sign = new THREE.Mesh(signGeo, signMat);
          sign.position.set(0, 2.75, 0.45);
          const stool1 = new THREE.Mesh(stoolGeo, woodMat);
          stool1.position.set(-0.7, 0.28, 1.0);
          const stool2 = new THREE.Mesh(stoolGeo, woodMat);
          stool2.position.set(0.7, 0.28, 1.0);
          stall.add(counter, roof, p1, p2, sign, stool1, stool2);
          group.add(stall);
          this.physics.addStaticBox({
            x: spec.position[0] + 4.5,
            y: sy + 1.1,
            z: spec.position[2],
            hx: 1.6,
            hy: 1.1,
            hz: 0.9,
            groups: WORLD_STATIC_GROUPS,
          });
        } else if (spec.type === 'petrol_stop') {
          const canopyMat = new THREE.MeshStandardMaterial({ color: '#F59E0B', roughness: 0.45 });
          const pumpMat = new THREE.MeshStandardMaterial({ color: '#DC2626', roughness: 0.4 });
          const canopyGeo = new THREE.BoxGeometry(5.2, 0.35, 3.2);
          const pumpGeo = new THREE.BoxGeometry(0.6, 1.45, 0.5);
          this.disposables.push(canopyMat, pumpMat, canopyGeo, pumpGeo);

          const station = new THREE.Group();
          station.position.set(5.0, 0, 0);
          const canopy = new THREE.Mesh(canopyGeo, canopyMat);
          canopy.position.set(0, 3.2, 0);
          canopy.castShadow = true;
          const col1 = new THREE.Mesh(postGeo, postMat);
          col1.scale.y = 1.45;
          col1.position.set(-2.0, 1.6, 0);
          const col2 = new THREE.Mesh(postGeo, postMat);
          col2.scale.y = 1.45;
          col2.position.set(2.0, 1.6, 0);
          const pump1 = new THREE.Mesh(pumpGeo, pumpMat);
          pump1.position.set(-0.8, 0.72, 0);
          const pump2 = new THREE.Mesh(pumpGeo, pumpMat);
          pump2.position.set(0.8, 0.72, 0);
          const sign = new THREE.Mesh(signGeo, signMat);
          sign.position.set(0, 3.45, 1.62);
          station.add(canopy, col1, col2, pump1, pump2, sign);
          group.add(station);
          this.physics.addStaticBox({
            x: spec.position[0] + 5.0,
            y: sy + 1.5,
            z: spec.position[2],
            hx: 2.3,
            hy: 1.5,
            hz: 0.9,
            groups: WORLD_STATIC_GROUPS,
          });
        } else {
          const boothMat = new THREE.MeshStandardMaterial({ color: '#3F6212', roughness: 0.75 });
          const boothGeo = new THREE.BoxGeometry(2.0, 2.0, 1.4);
          this.disposables.push(boothMat, boothGeo);
          const kiosk = new THREE.Group();
          kiosk.position.set(4.2, 0, 0);
          const booth = new THREE.Mesh(boothGeo, boothMat);
          booth.position.set(0, 1.0, 0);
          booth.castShadow = true;
          const sign = new THREE.Mesh(signGeo, signMat);
          sign.position.set(0, 2.45, 0.45);
          kiosk.add(booth, sign);
          group.add(kiosk);
          this.physics.addStaticBox({
            x: spec.position[0] + 4.2,
            y: sy + 1.0,
            z: spec.position[2],
            hx: 1.0,
            hy: 1.0,
            hz: 0.7,
            groups: WORLD_STATIC_GROUPS,
          });
        }
      }

      this.scene.add(group);
      this.memeProps.push({ spec, group, cooldownUntil: 0 });
    }
  }

  private spawnCone(x: number, y: number, z: number): void {
    const R = this.physics.rapier;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y + 0.37, z)
        .setLinearDamping(0.45)
        .setAngularDamping(0.5)
    );
    this.physics.world.createCollider(
      R.ColliderDesc.cylinder(0.37, 0.24)
        .setMass(1.4)
        .setFriction(0.7)
        .setRestitution(0.25)
        .setCollisionGroups(PROP_GROUPS),
      body
    );
    const mesh = new THREE.Mesh(this.coneGeo, this.coneMat);
    mesh.castShadow = true;
    mesh.position.set(x, y + 0.37, z);
    this.scene.add(mesh);
    this.props.push({ body, mesh, kind: 'cone', nearMissedAt: -10 });
  }

  private spawnBlocker(x: number, y: number, z: number): void {
    const R = this.physics.rapier;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y + 0.45, z)
        .setLinearDamping(0.6)
        .setAngularDamping(0.6)
    );
    this.physics.world.createCollider(
      R.ColliderDesc.cuboid(0.7, 0.45, 0.28)
        .setMass(3.2)
        .setFriction(0.8)
        .setRestitution(0.2)
        .setCollisionGroups(PROP_GROUPS),
      body
    );
    const mesh = new THREE.Mesh(this.blockerGeo, this.blockerMat);
    mesh.castShadow = true;
    mesh.position.set(x, y + 0.45, z);
    this.scene.add(mesh);
    this.props.push({ body, mesh, kind: 'blocker', nearMissedAt: -10 });
  }

  capturePrevTransforms(): void {
    for (const h of this.hazards) {
      h.prevPos.copy(h.currPos);
    }
  }

  captureCurrTransforms(): void {
    for (const h of this.hazards) {
      h.currPos.copy(h.position);
    }
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    for (const h of this.hazards) {
      if (h.kind === 'moving_traffic') {
        const ix = h.prevPos.x + (h.currPos.x - h.prevPos.x) * t;
        const iy = h.prevPos.y + (h.currPos.y - h.prevPos.y) * t;
        const iz = h.prevPos.z + (h.currPos.z - h.prevPos.z) * t;
        h.mesh.position.set(ix, iy + 0.65, iz);
      }
    }
  }

  onHornPressed(van: VanVehicle, npcs?: NpcManager): number {
    const vPos = van.getPosition();
    let cleared = 0;
    for (const p of this.props) {
      if (p.kind !== 'blocker') continue;
      const t = p.body.translation();
      const dx = t.x - vPos.x;
      const dz = t.z - vPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 18 && dist > 0.1) {
        p.body.applyImpulse({ x: (dx / dist) * 26, y: 10, z: (dz / dist) * 26 }, true);
        cleared++;
      }
    }
    if (npcs?.triggerHornReaction(vPos)) {
      cleared++;
    }
    if (cleared > 0) {
      van.addBoost(10 * cleared);
      this.bumpCombo(1, 'HORN SCATTER!');
      this.showBanner(`HONK! Cleared ${cleared} blocker (+${10 * cleared}% Boost)!`, 2.2);
    }
    return cleared;
  }

  private bumpCombo(amount: number, reason: string, callbacks?: HazardStepCallbacks): void {
    this.combo = Math.min(8, this.combo + amount);
    this.comboTimer = 4.5;
    if (this.combo > this.bestCombo) {
      this.bestCombo = this.combo;
    }
    callbacks?.onComboEvent?.(this.combo, reason);
  }

  getCombo(): number {
    return this.combo;
  }

  getBestCombo(): number {
    return this.bestCombo;
  }

  resetRunState(): void {
    this.combo = 1;
    this.comboTimer = 0;
    this.bestCombo = 1;
    this.activeMemeStop = null;
    this.memeEffectTimer = 0;
    this.slipperyTimer = 0;
    this.bannerTimer = 0;
    this.eventBanner = null;
  }

  getEventBanner(): string | null {
    return this.bannerTimer > 0 ? this.eventBanner : null;
  }

  getActiveMemeStopBanner(): string | null {
    return this.memeEffectTimer > 0 && this.activeMemeStop
      ? this.activeMemeStop.bannerText
      : null;
  }

  getActiveEffects(): { speedMultiplier: number; steeringWobble: number } {
    let speedMultiplier = this.slipperyTimer > 0 ? 0.78 : 1.0;
    let steeringWobble = this.slipperyTimer > 0 ? 0.25 : 0;

    if (this.memeEffectTimer > 0 && this.activeMemeStop) {
      speedMultiplier *= this.activeMemeStop.speedMultiplier;
      if (this.activeMemeStop.type === 'khaini_break') {
        steeringWobble += 0.32;
      }
    }
    return { speedMultiplier, steeringWobble };
  }

  isSlipperyActive(): boolean {
    return this.slipperyTimer > 0;
  }

  step(
    dt: number,
    nowSec: number,
    missionId: string | null,
    driving: boolean,
    van: VanVehicle,
    packages: PackageManager,
    npcs: NpcManager,
    callbacks?: HazardStepCallbacks
  ): void {
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.memeEffectTimer > 0) {
      this.memeEffectTimer = Math.max(0, this.memeEffectTimer - dt);
      if (this.memeEffectTimer === 0) {
        this.activeMemeStop = null;
      }
    }
    if (this.comboTimer > 0) {
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      if (this.comboTimer === 0) {
        this.combo = 1;
      }
    }
    if (this.slipperyTimer > 0) {
      this.slipperyTimer = Math.max(0, this.slipperyTimer - dt);
      if (this.slipperyTimer === 0) {
        this.puddleMesh.visible = false;
      }
    }

    const vPos = van.getPosition();
    const speedKmh = van.getSpeedKmh();

    for (const p of this.props) {
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (driving && speedKmh > 42 && nowSec - p.nearMissedAt > 4) {
        const dist = Math.hypot(t.x - vPos.x, t.z - vPos.z);
        if (dist > 1.75 && dist < 3.4) {
          p.nearMissedAt = nowSec;
          van.addBoost(8);
          this.bumpCombo(1, 'NEAR MISS!', callbacks);
        }
      }
    }

    for (const h of this.hazards) {
      if (h.kind === 'moving_traffic' && h.patrolStart && h.patrolEnd && h.kinematicBody) {
        const pingPong = 0.5 - 0.5 * Math.cos(nowSec * 0.45);
        h.position.lerpVectors(h.patrolStart, h.patrolEnd, pingPong);
        h.position.y = getSurfaceHeightAt(h.position.x, h.position.z);
        h.kinematicBody.setNextKinematicTranslation({
          x: h.position.x,
          y: h.position.y + 0.65,
          z: h.position.z,
        });
      }
    }

    if (driving) {
      for (const h of this.hazards) {
        const dist = Math.hypot(h.position.x - vPos.x, h.position.z - vPos.z);
        if (h.kind === 'oil' && dist < h.radius && this.slipperyTimer <= 0) {
          this.slipperyTimer = 2.1;
          this.showBanner('OIL SLICK! Hold steering steady!', 2.2);
          callbacks?.onObstacleHit?.(3, 'oil_slick');
        } else if (
          h.kind === 'speed_bump' &&
          dist < h.radius &&
          speedKmh > 35 &&
          nowSec > (h.hitCooldownUntil ?? 0)
        ) {
          h.hitCooldownUntil = nowSec + 2.5;
          callbacks?.onObstacleHit?.(4, 'speed_bump');
          this.showBanner('SPEED BUMP! Watch your suspension!', 1.5);
        } else if (
          (h.kind === 'barrier' || h.kind === 'parked_blocker' || h.kind === 'moving_traffic') &&
          speedKmh > 42 &&
          nowSec - h.nearMissedAt > 4
        ) {
          if (dist > h.radius && dist < h.nearMissRadius) {
            h.nearMissedAt = nowSec;
            van.addBoost(h.boostReward);
            this.bumpCombo(1, 'NEAR MISS!', callbacks);
          }
        }
      }

      if (van.isDrifting() && van.getDriftChargeSec() > 0.7 && nowSec - this.lastDriftComboAt > 2.2) {
        this.lastDriftComboAt = nowSec;
        this.bumpCombo(1, 'CLEAN DRIFT!', callbacks);
      }

      for (const mp of this.memeProps) {
        if (nowSec < mp.cooldownUntil) continue;
        const dx = vPos.x - mp.spec.position[0];
        const dz = vPos.z - mp.spec.position[2];
        if (dx * dx + dz * dz <= mp.spec.radius * mp.spec.radius) {
          mp.cooldownUntil = nowSec + 9;
          this.activeMemeStop = mp.spec;
          this.memeEffectTimer = mp.spec.durationSec;
          if (mp.spec.boostBonus > 0) {
            van.addBoost(mp.spec.boostBonus);
          }
          if (mp.spec.cargoBounce > 0) {
            callbacks?.onObstacleHit?.(mp.spec.cargoBounce, mp.spec.type);
          }
          this.showBanner(mp.spec.bannerText, 2.8);
          callbacks?.onMemeStop?.(mp.spec);
        }
      }
    }

    if (nowSec - this.lastGlobalSec < 42) return;

    const cargo = packages.getAllPackages().filter((p) => p.state === 'loaded');
    const chosen = selectWeightedEvent(
      COMEDY_EVENT_TABLE,
      nowSec,
      this.lastByEvent,
      { driving, hasCargo: cargo.length > 0 }
    );
    if (!chosen) return;

    this.lastGlobalSec = nowSec;
    this.lastByEvent.set(chosen.id, nowSec);

    switch (chosen.id) {
      case 'cone_dominoes': {
        const yaw = van.getHeadingYaw();
        const fwdX = Math.sin(yaw);
        const fwdZ = Math.cos(yaw);
        const rightX = Math.cos(yaw);
        const rightZ = -Math.sin(yaw);
        for (let i = -1; i <= 1; i++) {
          const cx = vPos.x + fwdX * 15 + rightX * i * 1.4;
          const cz = vPos.z + fwdZ * 15 + rightZ * i * 1.4;
          this.spawnCone(cx, getSurfaceHeightAt(cx, cz) + 0.05, cz);
        }
        this.showBanner('CHAOS EVENT: Surprise Cone Chicane!');
        break;
      }
      case 'slippery_puddle': {
        const yaw = van.getHeadingYaw();
        const px = vPos.x + Math.sin(yaw) * 14;
        const pz = vPos.z + Math.cos(yaw) * 14;
        this.puddleMesh.position.set(px, getSurfaceHeightAt(px, pz) + 0.05, pz);
        this.puddleMesh.visible = true;
        this.slipperyTimer = 2.6;
        this.showBanner('CHAOS EVENT: Mystery Puddle! Grip reduced!');
        break;
      }
      case 'jaywalker': {
        if (npcs.triggerJaywalkerNear(vPos)) {
          this.showBanner('CHAOS EVENT: Pedestrian spotted on the shoulder!');
        }
        break;
      }
      case 'package_pop': {
        const first = cargo[0];
        if (first) {
          this.showBanner(`CHAOS EVENT: Cargo jostled (${first.spec.name})!`);
        }
        break;
      }
      case 'customer_chase': {
        npcs.triggerCustomerChase();
        this.showBanner('CHAOS EVENT: Customer is charging toward the van!');
        break;
      }
      case 'van_stuck_quip': {
        if (speedKmh < 4) {
          this.showBanner('Dispatcher: "Shift out of park, courier!"');
        }
        break;
      }
      default: {
        if (missionId) {
          this.showBanner('Oops Dispatch: Watch the switchbacks ahead!');
        }
        break;
      }
    }
  }

  private showBanner(text: string, sec = 2.8): void {
    this.eventBanner = text;
    this.bannerTimer = sec;
  }

  dispose(): void {
    this.scene.remove(this.puddleMesh);
    for (const p of this.props) {
      this.scene.remove(p.mesh);
    }
    for (const h of this.hazards) {
      this.scene.remove(h.mesh);
    }
    for (const m of this.memeProps) {
      this.scene.remove(m.group);
    }
    this.coneGeo.dispose();
    this.coneMat.dispose();
    this.blockerGeo.dispose();
    this.blockerMat.dispose();
    this.puddleGeo.dispose();
    this.puddleMat.dispose();
    this.disposables.forEach((d) => d.dispose());
  }
}
