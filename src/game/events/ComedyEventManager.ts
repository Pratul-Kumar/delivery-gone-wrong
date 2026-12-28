import type RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';
import type { NpcManager } from '../npc/NpcManager';
import type { PackageManager } from '../packages/PackageManager';
import { CollisionGroup, packCollisionGroups } from '../physics/CollisionGroups';
import type { PhysicsWorld } from '../physics/PhysicsWorld';
import type { VanVehicle } from '../vehicle/VanVehicle';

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
  private readonly coneGeo: THREE.ConeGeometry;
  private readonly coneMat: THREE.MeshStandardMaterial;
  private readonly puddleMesh: THREE.Mesh;
  private readonly puddleGeo: THREE.CircleGeometry;
  private readonly puddleMat: THREE.MeshStandardMaterial;

  private lastGlobalSec = 0;
  private readonly lastByEvent = new Map<ComedyEventId, number>();
  private slipperyTimer = 0;
  private eventBanner: string | null = null;
  private bannerTimer = 0;

  constructor(physics: PhysicsWorld, scene: THREE.Scene) {
    this.physics = physics;
    this.scene = scene;

    this.coneGeo = new THREE.ConeGeometry(0.24, 0.7, 7);
    this.coneMat = new THREE.MeshStandardMaterial({ color: '#FF7A00', roughness: 0.65 });

    this.puddleGeo = new THREE.CircleGeometry(2.6, 16);
    this.puddleGeo.rotateX(-Math.PI / 2);
    this.puddleMat = new THREE.MeshStandardMaterial({
      color: '#4E9ED8',
      roughness: 0.08,
      metalness: 0.2,
      transparent: true,
      opacity: 0.75,
    });
    this.puddleMesh = new THREE.Mesh(this.puddleGeo, this.puddleMat);
    this.puddleMesh.visible = false;
    scene.add(this.puddleMesh);

    this.spawnInitialProps();
  }

  private spawnInitialProps(): void {
    // Knockable traffic cones in Construction Zone + HQ edge
    const coneCoords: Array<[number, number]> = [
      [34, -18],
      [35.5, -18],
      [37, -18],
      [44, -22],
      [46, -22],
    ];
    for (const [cx, cz] of coneCoords) {
      this.spawnCone(cx, 0.16, cz);
    }
  }

  private spawnCone(x: number, y: number, z: number): void {
    if (this.props.length >= 14) {
      const oldest = this.props.shift();
      if (oldest) {
        this.scene.remove(oldest.mesh);
        this.physics.world.removeRigidBody(oldest.body);
      }
    }
    const R = this.physics.rapier;
    const body = this.physics.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y + 0.35, z)
        .setLinearDamping(0.4)
        .setAngularDamping(0.5)
    );
    this.physics.world.createCollider(
      R.ColliderDesc.cylinder(0.35, 0.22)
        .setMass(1.5)
        .setFriction(0.7)
        .setRestitution(0.25)
        .setCollisionGroups(PROP_GROUPS),
      body
    );
    const mesh = new THREE.Mesh(this.coneGeo, this.coneMat);
    mesh.castShadow = true;
    mesh.position.set(x, y + 0.35, z);
    this.scene.add(mesh);
    this.props.push({ body, mesh });
  }

  getEventBanner(): string | null {
    return this.bannerTimer > 0 ? this.eventBanner : null;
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
    npcs: NpcManager
  ): void {
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);
    if (this.slipperyTimer > 0) {
      this.slipperyTimer = Math.max(0, this.slipperyTimer - dt);
      if (this.slipperyTimer === 0) {
        this.puddleMesh.visible = false;
      }
    }

    // Sync knockable dynamic props
    for (const p of this.props) {
      const t = p.body.translation();
      const r = p.body.rotation();
      p.mesh.position.set(t.x, t.y, t.z);
      p.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }

    // Safeguard: never interrupt Mission 1 onboarding or trigger more often than every 35s
    if (!missionId || missionId === 'm1') return;
    if (nowSec - this.lastGlobalSec < 35) return;

    const cargoLoaded = packages.getAllPackages().filter((p) => p.state === 'loaded');
    const chosen = selectWeightedEvent(COMEDY_EVENT_TABLE, nowSec, this.lastByEvent, {
      driving,
      hasCargo: cargoLoaded.length > 0,
    });
    if (!chosen) return;

    this.lastGlobalSec = nowSec;
    this.lastByEvent.set(chosen.id, nowSec);
    this.triggerEvent(chosen.id, van, packages, npcs);
  }

  private triggerEvent(
    id: ComedyEventId,
    van: VanVehicle,
    packages: PackageManager,
    npcs: NpcManager
  ): void {
    const vPos = van.getPosition();
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(
      new THREE.Quaternion(
        van.chassis.rotation().x,
        van.chassis.rotation().y,
        van.chassis.rotation().z,
        van.chassis.rotation().w
      )
    );

    switch (id) {
      case 'cone_dominoes': {
        for (let i = -1; i <= 1; i++) {
          this.spawnCone(
            vPos.x + fwd.x * 14 + i * 1.1,
            0.08,
            vPos.z + fwd.z * 14 + i * 0.5
          );
        }
        this.showBanner('Oops Event: Surprise Cone Formation Ahead!', 3.2);
        break;
      }
      case 'slippery_puddle': {
        this.puddleMesh.position.set(vPos.x + fwd.x * 10, 0.08, vPos.z + fwd.z * 10);
        this.puddleMesh.visible = true;
        this.slipperyTimer = 4.0;
        this.showBanner('Oops Event: Mystery Soap Spill! Watch Your Grip!', 3.5);
        break;
      }
      case 'jaywalker': {
        npcs.triggerJaywalkerNear(vPos);
        this.showBanner('Oops Event: Distracted Pedestrian Near Road!', 3.0);
        break;
      }
      case 'package_pop': {
        const cargo = packages.getAllPackages().find((p) => p.state === 'loaded');
        if (cargo && !packages.areStrapsEnabled()) {
          cargo.rigidBody.applyImpulse({ x: 0, y: 12, z: -4 }, true);
          this.showBanner('Oops Event: Cargo Latch Rattled Loose!', 3.2);
        }
        break;
      }
      case 'runaway_roll': {
        const loose = packages.getAllPackages().find((p) => p.state === 'world');
        if (loose) {
          loose.rigidBody.applyImpulse({ x: 6, y: 2, z: 4 }, true);
          this.showBanner('Oops Event: Package Making a Run For It!', 3.0);
        }
        break;
      }
      case 'customer_chase': {
        npcs.triggerCustomerChase();
        break;
      }
      case 'wrong_porch_prank': {
        this.showBanner('Radio: "Customer says check the house with the weird mailbox!"', 3.5);
        break;
      }
      case 'prop_chain_reaction': {
        this.spawnCone(vPos.x + 6, 0.14, vPos.z + 2);
        this.spawnCone(vPos.x + 7, 0.14, vPos.z + 2.8);
        this.showBanner('Oops Event: Sidewalk Obstacle Course!', 3.0);
        break;
      }
      case 'unexpected_detour': {
        this.spawnCone(vPos.x + fwd.x * 12, 0.08, vPos.z + fwd.z * 12);
        this.showBanner('Oops Event: Pop-up Roadwork!', 3.0);
        break;
      }
      case 'van_stuck_quip': {
        this.showBanner('Dispatch Radio: "Remember: R flips the van, not your career."', 3.5);
        break;
      }
    }
  }

  private showBanner(text: string, sec: number): void {
    this.eventBanner = text;
    this.bannerTimer = sec;
  }

  dispose(): void {
    for (const p of this.props) {
      this.scene.remove(p.mesh);
      this.physics.world.removeRigidBody(p.body);
    }
    this.scene.remove(this.puddleMesh);
    this.coneGeo.dispose();
    this.coneMat.dispose();
    this.puddleGeo.dispose();
    this.puddleMat.dispose();
  }
}
