import * as THREE from 'three';
import { CUSTOMER_DESTINATIONS } from '../../data/townLayout';
import { getCarFlakeNormalMap } from '../engine/ProceduralTextures';
import { NpcMesh } from './NpcMesh';

export type NpcRole = 'customer' | 'pedestrian' | 'shopkeeper';
export type NpcState = 'idle' | 'walk' | 'react' | 'chase';

interface NpcActor {
  id: string;
  role: NpcRole;
  personality: 'friendly' | 'impatient' | 'confused' | 'angry' | 'dramatic';
  mesh: NpcMesh;
  pos: THREE.Vector3;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  state: NpcState;
  reactTimer: number;
  speed: number;
}

interface TrafficCar {
  mesh: THREE.Group;
  wheels: THREE.Mesh[];
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  pos: THREE.Vector3;
  yaw: number;
  speed: number;
}

export class NpcManager {
  private readonly scene: THREE.Scene;
  private readonly npcs: NpcActor[] = [];
  private readonly trafficCars: TrafficCar[] = [];
  private readonly trafficGeos: THREE.BufferGeometry[] = [];
  private readonly trafficMats: THREE.Material[] = [];
  private activeCustomerSpotId: string | null = null;
  private reactionBanner: string | null = null;
  private reactionTimer = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.spawnInitialNpcs();
    this.spawnTrafficCars();
  }

  private spawnInitialNpcs(): void {
    const pedRoutes: Array<{
      id: string;
      shirt: string;
      pants: string;
      hat?: string;
      pts: Array<{ x: number; z: number }>;
    }> = [
      {
        id: 'ped-1',
        shirt: '#E07A5F',
        pants: '#3D405B',
        pts: [
          { x: -65, z: -10 },
          { x: 18, z: -10 },
        ],
      },
      {
        id: 'ped-2',
        shirt: '#81B29A',
        pants: '#2B2D42',
        hat: '#F5B942',
        pts: [
          { x: 20, z: 10 },
          { x: 102, z: 10 },
        ],
      },
      {
        id: 'ped-3',
        shirt: '#F2CC8F',
        pants: '#3D405B',
        pts: [
          { x: -102, z: 26 },
          { x: -80, z: 68 },
        ],
      },
      {
        id: 'ped-4',
        shirt: '#4E9ED8',
        pants: '#222B36',
        pts: [
          { x: -10, z: -74 },
          { x: -10, z: -18 },
        ],
      },
      {
        id: 'ped-5',
        shirt: '#C06C84',
        pants: '#355C7D',
        pts: [
          { x: 10, z: 20 },
          { x: 10, z: 80 },
        ],
      },
    ];

    for (const p of pedRoutes) {
      const mesh = new NpcMesh({ shirt: p.shirt, pants: p.pants, hat: p.hat });
      const start = p.pts[0]!;
      mesh.root.position.set(start.x, 0.14, start.z);
      this.scene.add(mesh.root);
      this.npcs.push({
        id: p.id,
        role: 'pedestrian',
        personality: 'friendly',
        mesh,
        pos: new THREE.Vector3(start.x, 0.14, start.z),
        waypoints: p.pts,
        wpIndex: 1,
        state: 'walk',
        reactTimer: 0,
        speed: 2.2,
      });
    }

    // Shopkeepers outside Bakery, Tech Shop, Cafe
    const keepers = [
      { id: 'shop-1', x: 25, z: 22, shirt: '#FFFFFF', hat: '#F16B59' },
      { id: 'shop-2', x: 59, z: 22, shirt: '#4E9ED8', hat: '#222B36' },
      { id: 'shop-3', x: 93, z: 22, shirt: '#50C878', hat: '#6D4C3D' },
    ];
    for (const k of keepers) {
      const mesh = new NpcMesh({ shirt: k.shirt, pants: '#2B3A4A', hat: k.hat });
      mesh.root.position.set(k.x, 0.14, k.z);
      this.scene.add(mesh.root);
      this.npcs.push({
        id: k.id,
        role: 'shopkeeper',
        personality: 'friendly',
        mesh,
        pos: new THREE.Vector3(k.x, 0.14, k.z),
        waypoints: [{ x: k.x, z: k.z }],
        wpIndex: 0,
        state: 'idle',
        reactTimer: 0,
        speed: 0,
      });
    }

    // Dedicated Mission Customer actor (moves to active mission destination)
    const custMesh = new NpcMesh({ shirt: '#F5B942', pants: '#222B36', hat: '#4E9ED8' });
    custMesh.root.visible = false;
    this.scene.add(custMesh.root);
    this.npcs.push({
      id: 'active-customer',
      role: 'customer',
      personality: 'friendly',
      mesh: custMesh,
      pos: new THREE.Vector3(0, 0.14, 0),
      waypoints: [{ x: 0, z: 0 }],
      wpIndex: 0,
      state: 'idle',
      reactTimer: 0,
      speed: 3.4,
    });
  }

  private spawnTrafficCars(): void {
    const loop = [
      { x: -164, z: -148 },
      { x: 164, z: -148 },
      { x: 164, z: 140 },
      { x: -164, z: 140 },
    ];
    const carColors = ['#E11D48', '#2563EB', '#10B981', '#F59E0B', '#E2E8F0'];

    const chassisGeo = new THREE.BoxGeometry(1.94, 0.56, 4.1);
    const hoodGeo = new THREE.BoxGeometry(1.86, 0.22, 1.15);
    const cabinGeo = new THREE.BoxGeometry(1.66, 0.56, 1.92);
    const windshieldGeo = new THREE.BoxGeometry(1.52, 0.44, 0.1);
    const sideWinGeo = new THREE.BoxGeometry(1.7, 0.4, 1.38);
    const bumperGeo = new THREE.BoxGeometry(2.0, 0.2, 0.2);
    const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
    const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.28, 10);
    rimGeo.rotateZ(Math.PI / 2);

    const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.15, metalness: 0.4 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.78 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.6 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#FEF9C3', emissive: '#FDE047', emissiveIntensity: 0.8 });
    const tailMat = new THREE.MeshStandardMaterial({ color: '#DC2626', emissive: '#EF4444', emissiveIntensity: 0.6 });

    this.trafficGeos.push(
      chassisGeo,
      hoodGeo,
      cabinGeo,
      windshieldGeo,
      sideWinGeo,
      bumperGeo,
      lightGeo,
      tireGeo,
      rimGeo
    );
    this.trafficMats.push(glassMat, trimMat, rimMat, headMat, tailMat);

    const flakeNormal = getCarFlakeNormalMap();
    carColors.forEach((col, idx) => {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.34,
        metalness: 0.25,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        clearcoatNormalMap: flakeNormal,
        clearcoatNormalScale: new THREE.Vector2(0.18, 0.18),
        envMapIntensity: 1.3,
      });
      this.trafficMats.push(bodyMat);

      const chassis = new THREE.Mesh(chassisGeo, bodyMat);
      chassis.position.set(0, 0.56, 0);
      chassis.castShadow = true;
      chassis.receiveShadow = true;

      const hood = new THREE.Mesh(hoodGeo, bodyMat);
      hood.position.set(0, 0.82, 1.38);
      hood.rotation.x = 0.08;

      const cabin = new THREE.Mesh(cabinGeo, bodyMat);
      cabin.position.set(0, 1.12, -0.15);
      cabin.castShadow = true;

      const frontWind = new THREE.Mesh(windshieldGeo, glassMat);
      frontWind.position.set(0, 1.1, 0.82);
      frontWind.rotation.x = -0.38;

      const rearWind = new THREE.Mesh(windshieldGeo, glassMat);
      rearWind.position.set(0, 1.1, -1.12);
      rearWind.rotation.x = 0.35;

      const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
      sideWin.position.set(0, 1.12, -0.15);

      const frontBumper = new THREE.Mesh(bumperGeo, trimMat);
      frontBumper.position.set(0, 0.34, 2.04);
      const rearBumper = new THREE.Mesh(bumperGeo, trimMat);
      rearBumper.position.set(0, 0.34, -2.04);

      group.add(chassis, hood, cabin, frontWind, rearWind, sideWin, frontBumper, rearBumper);

      for (const sx of [-0.66, 0.66]) {
        const hl = new THREE.Mesh(lightGeo, headMat);
        hl.position.set(sx, 0.62, 2.05);
        const tl = new THREE.Mesh(lightGeo, tailMat);
        tl.position.set(sx, 0.62, -2.05);
        group.add(hl, tl);
      }

      const wheels: THREE.Mesh[] = [];
      const wheelCoords: Array<[number, number]> = [
        [-0.92, 1.28],
        [0.92, 1.28],
        [-0.92, -1.28],
        [0.92, -1.28],
      ];
      for (const [wx, wz] of wheelCoords) {
        const tire = new THREE.Mesh(tireGeo, trimMat);
        tire.position.set(wx, 0.35, wz);
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, rimMat);
        tire.add(rim);
        group.add(tire);
        wheels.push(tire);
      }

      const wpIndex = idx % loop.length;
      const startWp = loop[wpIndex]!;
      const nextWp = loop[(wpIndex + 1) % loop.length]!;
      const startPos = new THREE.Vector3(startWp.x, 0.06, startWp.z).lerp(
        new THREE.Vector3(nextWp.x, 0.06, nextWp.z),
        (idx * 0.23) % 0.85
      );
      group.position.copy(startPos);
      this.scene.add(group);
      this.trafficCars.push({
        mesh: group,
        wheels,
        waypoints: loop,
        wpIndex: (wpIndex + 1) % loop.length,
        pos: startPos,
        yaw: 0,
        speed: 9.2 + (idx % 2) * 1.4,
      });
    });
  }

  setMissionCustomer(
    destinationId: string | null,
    personality: NpcActor['personality'] = 'friendly'
  ): void {
    const cust = this.npcs.find((n) => n.id === 'active-customer');
    if (!cust) return;
    if (!destinationId) {
      cust.mesh.root.visible = false;
      this.activeCustomerSpotId = null;
      return;
    }
    const spot = CUSTOMER_DESTINATIONS.find((d) => d.id === destinationId);
    if (!spot) return;
    this.activeCustomerSpotId = destinationId;
    cust.personality = personality;
    cust.pos.set(spot.x + 1.8, spot.y, spot.z - 0.8);
    cust.waypoints = [{ x: cust.pos.x, z: cust.pos.z }];
    cust.state = 'idle';
    cust.mesh.root.position.copy(cust.pos);
    cust.mesh.root.visible = true;
  }

  triggerHornReaction(origin: THREE.Vector3): boolean {
    let reacted = false;
    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible) continue;
      if (npc.pos.distanceTo(origin) <= 12) {
        npc.state = 'react';
        npc.reactTimer = 1.6;
        reacted = true;
      }
    }
    if (reacted) {
      this.showReaction('Pedestrian: "HEY! Watch the sidewalk!"', 2.2);
    }
    return reacted;
  }

  triggerCrashReaction(origin: THREE.Vector3, label = 'Pedestrian: "WHOA! Careful!"'): void {
    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible) continue;
      if (npc.pos.distanceTo(origin) <= 18) {
        npc.state = 'react';
        npc.reactTimer = 2.0;
      }
    }
    this.showReaction(label, 2.5);
  }

  triggerCustomerChase(): void {
    const cust = this.npcs.find((n) => n.id === 'active-customer');
    if (!cust || !cust.mesh.root.visible) return;
    cust.state = 'chase';
    cust.reactTimer = 4.5;
    this.showReaction('Angry Customer: "HEY! Did you just launch my box?!"', 3.5);
  }

  triggerJaywalkerNear(vanPos: THREE.Vector3): boolean {
    const nearest = this.npcs.find(
      (n) => n.role === 'pedestrian' && n.pos.distanceTo(vanPos) <= 22
    );
    if (!nearest) return false;
    nearest.state = 'react';
    nearest.reactTimer = 2.2;
    this.showReaction('Jaywalker: "Wait—is that an Oops Express van?!"', 3.0);
    return true;
  }

  getReactionBanner(): string | null {
    return this.reactionTimer > 0 ? this.reactionBanner : null;
  }

  private showReaction(text: string, sec: number): void {
    this.reactionBanner = text;
    this.reactionTimer = sec;
  }

  step(dt: number, focusPos: THREE.Vector3): void {
    if (this.reactionTimer > 0) {
      this.reactionTimer = Math.max(0, this.reactionTimer - dt);
    }

    // Update NPCs with distance culling
    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible) continue;
      const dist = npc.pos.distanceTo(focusPos);
      if (dist > 85) continue; // Pause distant NPCs

      if (npc.reactTimer > 0) {
        npc.reactTimer = Math.max(0, npc.reactTimer - dt);
        if (npc.reactTimer === 0) {
          npc.state = npc.role === 'pedestrian' ? 'walk' : 'idle';
        }
      }

      if (npc.state === 'chase') {
        const dx = focusPos.x - npc.pos.x;
        const dz = focusPos.z - npc.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.2) {
          npc.pos.x += (dx / d) * npc.speed * dt;
          npc.pos.z += (dz / d) * npc.speed * dt;
          npc.mesh.root.rotation.y = Math.atan2(dx, dz);
        }
      } else if (npc.state === 'walk' && npc.waypoints.length > 1) {
        const target = npc.waypoints[npc.wpIndex]!;
        const dx = target.x - npc.pos.x;
        const dz = target.z - npc.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.4) {
          npc.wpIndex = (npc.wpIndex + 1) % npc.waypoints.length;
        } else {
          npc.pos.x += (dx / d) * npc.speed * dt;
          npc.pos.z += (dz / d) * npc.speed * dt;
          npc.mesh.root.rotation.y = Math.atan2(dx, dz);
        }
      } else if (npc.role === 'customer' && this.activeCustomerSpotId && dist < 14) {
        // Customer turns to watch approaching courier
        const dx = focusPos.x - npc.pos.x;
        const dz = focusPos.z - npc.pos.z;
        npc.mesh.root.rotation.y = Math.atan2(dx, dz);
        if (npc.personality === 'impatient' && npc.reactTimer === 0) {
          npc.state = 'react';
        }
      }

      npc.mesh.root.position.copy(npc.pos);
      if (dist <= 50) {
        npc.mesh.animate(dt, npc.state);
      }
    }

    // Update perimeter traffic cars with distance visibility culling
    for (const car of this.trafficCars) {
      const target = car.waypoints[car.wpIndex]!;
      const dx = target.x - car.pos.x;
      const dz = target.z - car.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.2) {
        car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
      } else {
        const distToPlayer = car.pos.distanceTo(focusPos);
        const curSpeed = distToPlayer < 10 ? 0.5 : car.speed;
        car.pos.x += (dx / d) * curSpeed * dt;
        car.pos.z += (dz / d) * curSpeed * dt;
        car.mesh.visible = distToPlayer <= 280;
        if (car.mesh.visible) {
          car.yaw = Math.atan2(dx, dz);
          car.mesh.position.copy(car.pos);
          car.mesh.rotation.y = car.yaw;
          const spinDelta = (curSpeed / 0.35) * dt;
          for (const w of car.wheels) {
            w.rotation.x += spinDelta;
          }
        }
      }
    }
  }

  resolveVanCollision(vanPos: THREE.Vector3, minDist = 2.85): { dx: number; dz: number } | null {
    for (const car of this.trafficCars) {
      const dx = vanPos.x - car.pos.x;
      const dz = vanPos.z - car.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < minDist && d > 0.01) {
        const push = minDist - d;
        return { dx: (dx / d) * push, dz: (dz / d) * push };
      }
    }
    return null;
  }

  dispose(): void {
    for (const npc of this.npcs) {
      this.scene.remove(npc.mesh.root);
      npc.mesh.dispose();
    }
    for (const car of this.trafficCars) {
      this.scene.remove(car.mesh);
    }
    this.trafficGeos.forEach((g) => g.dispose());
    this.trafficMats.forEach((m) => m.dispose());
  }
}
