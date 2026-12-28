import * as THREE from 'three';
import { CUSTOMER_DESTINATIONS } from '../../data/townLayout';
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
      { x: -124, z: -108 },
      { x: 124, z: -108 },
      { x: 124, z: 100 },
      { x: -124, z: 100 },
    ];
    const carColors = ['#F16B59', '#4E9ED8'];
    carColors.forEach((col, idx) => {
      const group = new THREE.Group();
      const bodyGeo = new THREE.BoxGeometry(1.9, 0.8, 3.6);
      const cabinGeo = new THREE.BoxGeometry(1.6, 0.6, 1.8);
      const bodyMat = new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 });
      const cabinMat = new THREE.MeshStandardMaterial({ color: '#CBE4F9', roughness: 0.3 });
      this.trafficGeos.push(bodyGeo, cabinGeo);
      this.trafficMats.push(bodyMat, cabinMat);

      const body = new THREE.Mesh(bodyGeo, bodyMat);
      body.position.y = 0.55;
      body.castShadow = true;
      const cabin = new THREE.Mesh(cabinGeo, cabinMat);
      cabin.position.set(0, 1.18, -0.1);
      group.add(body, cabin);

      const startWp = loop[(idx * 2) % loop.length]!;
      group.position.set(startWp.x, 0.06, startWp.z);
      this.scene.add(group);
      this.trafficCars.push({
        mesh: group,
        waypoints: loop,
        wpIndex: (idx * 2 + 1) % loop.length,
        pos: new THREE.Vector3(startWp.x, 0.06, startWp.z),
        yaw: 0,
        speed: 8.5,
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
        car.mesh.visible = distToPlayer <= 165;
        if (car.mesh.visible) {
          car.yaw = Math.atan2(dx, dz);
          car.mesh.position.copy(car.pos);
          car.mesh.rotation.y = car.yaw;
        }
      }
    }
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
