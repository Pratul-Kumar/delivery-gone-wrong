import * as THREE from 'three';
import { getCarFlakeNormalMap } from '../engine/ProceduralTextures';
import {
  createHighPolySedanBodyGeometry,
  createHighPolySedanGlassGeometry,
} from '../vehicle/CarGeometry';
import {
  CUSTOMER_DESTINATIONS,
  TOWN_NPCS,
  getRoadSplineCurve,
  getSurfaceHeightAt,
  type TownNpcRole,
} from '../world/oopsvilleMap';
import { NpcMesh } from './NpcMesh';

export type NpcRole = 'customer' | TownNpcRole;
export type NpcState = 'idle' | 'walk' | 'react' | 'chase';

interface NpcActor {
  id: string;
  role: NpcRole;
  personality: 'friendly' | 'impatient' | 'confused' | 'angry' | 'dramatic';
  mesh: NpcMesh;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  currPos: THREE.Vector3;
  yaw: number;
  prevYaw: number;
  currYaw: number;
  waypoints: Array<{ x: number; z: number }>;
  wpIndex: number;
  state: NpcState;
  reactTimer: number;
  scatterVel: THREE.Vector2;
  speed: number;
  hornReactive: boolean;
}

interface TrafficCar {
  mesh: THREE.Group;
  wheels: THREE.Mesh[];
  waypoints: Array<{ x: number; z: number; y: number }>;
  wpIndex: number;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  currPos: THREE.Vector3;
  yaw: number;
  prevYaw: number;
  currYaw: number;
  speed: number;
  wheelSpin: number;
  prevWheelSpin: number;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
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
    const cartWoodGeo = new THREE.BoxGeometry(0.95, 0.55, 1.35);
    const cartWheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.1, 10);
    cartWheelGeo.rotateZ(Math.PI / 2);
    const cartCanopyGeo = new THREE.BoxGeometry(1.15, 0.12, 1.5);
    const cartWoodMat = new THREE.MeshStandardMaterial({ color: '#A16207', roughness: 0.85 });
    const cartWheelMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9 });
    const cartCanopyMat = new THREE.MeshStandardMaterial({ color: '#F97316', roughness: 0.6 });
    const batonGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8);
    const batonMat = new THREE.MeshStandardMaterial({
      color: '#F87171',
      emissive: '#EF4444',
      emissiveIntensity: 0.9,
    });
    this.trafficGeos.push(cartWoodGeo, cartWheelGeo, cartCanopyGeo, batonGeo);
    this.trafficMats.push(cartWoodMat, cartWheelMat, cartCanopyMat, batonMat);

    for (const spec of TOWN_NPCS) {
      const mesh = new NpcMesh({ shirt: spec.shirt, pants: spec.pants, hat: spec.hat });
      const first = spec.waypoints[0] ?? [0, 0];
      const surfY = getSurfaceHeightAt(first[0], first[1]);

      if (spec.role === 'blocker_cart') {
        const cartBody = new THREE.Mesh(cartWoodGeo, cartWoodMat);
        cartBody.position.set(0, 0.55, 1.05);
        cartBody.castShadow = true;
        const canopy = new THREE.Mesh(cartCanopyGeo, cartCanopyMat);
        canopy.position.set(0, 1.75, 1.05);
        for (const wx of [-0.52, 0.52]) {
          const w = new THREE.Mesh(cartWheelGeo, cartWheelMat);
          w.position.set(wx, 0.24, 1.05);
          mesh.root.add(w);
        }
        mesh.root.add(cartBody, canopy);
      } else if (spec.role === 'traffic_marshal') {
        const baton = new THREE.Mesh(batonGeo, batonMat);
        baton.position.set(0, -0.42, 0.14);
        baton.rotation.x = Math.PI / 3;
        mesh.rightArm.add(baton);
      }

      const pos = new THREE.Vector3(first[0], surfY, first[1]);
      mesh.root.position.copy(pos);
      this.scene.add(mesh.root);

      this.npcs.push({
        id: spec.id,
        role: spec.role,
        personality: 'friendly',
        mesh,
        pos: pos.clone(),
        prevPos: pos.clone(),
        currPos: pos.clone(),
        yaw: 0,
        prevYaw: 0,
        currYaw: 0,
        waypoints: spec.waypoints.map(([x, z]) => ({ x, z })),
        wpIndex: spec.waypoints.length > 1 ? 1 : 0,
        state: spec.waypoints.length > 1 ? 'walk' : 'idle',
        reactTimer: 0,
        scatterVel: new THREE.Vector2(),
        speed: spec.speed,
        hornReactive: spec.hornReactive,
      });
    }

    // Dedicated Mission Customer actor (positioned at active mission finish destination)
    const custMesh = new NpcMesh({ shirt: '#F5B942', pants: '#222B36', hat: '#4E9ED8' });
    custMesh.root.visible = false;
    this.scene.add(custMesh.root);
    const origin = new THREE.Vector3(0, 0, 0);
    this.npcs.push({
      id: 'active-customer',
      role: 'customer',
      personality: 'friendly',
      mesh: custMesh,
      pos: origin.clone(),
      prevPos: origin.clone(),
      currPos: origin.clone(),
      yaw: 0,
      prevYaw: 0,
      currYaw: 0,
      waypoints: [{ x: 0, z: 0 }],
      wpIndex: 0,
      state: 'idle',
      reactTimer: 0,
      scatterVel: new THREE.Vector2(),
      speed: 3.4,
      hornReactive: false,
    });
  }

  private spawnTrafficCars(): void {
    const urbanLoop = [
      { x: -164, z: -148, y: getSurfaceHeightAt(-164, -148) },
      { x: 164, z: -148, y: getSurfaceHeightAt(164, -148) },
      { x: 164, z: 140, y: getSurfaceHeightAt(164, 140) },
      { x: -164, z: 140, y: getSurfaceHeightAt(-164, 140) },
    ];
    const outerCurve = getRoadSplineCurve('outer-ring');
    const outerLoop: Array<{ x: number; z: number; y: number }> = [];
    if (outerCurve) {
      for (let i = 0; i < 24; i++) {
        const pt = outerCurve.getPointAt(i / 24);
        outerLoop.push({ x: pt.x, z: pt.z, y: pt.y });
      }
    }

    const carColors = ['#E11D48', '#2563EB', '#10B981', '#F59E0B', '#E2E8F0', '#8B5CF6'];
    const sedanBodyGeo = createHighPolySedanBodyGeometry();
    const sedanGlassGeo = createHighPolySedanGlassGeometry();
    const bumperGeo = new THREE.BoxGeometry(1.94, 0.18, 0.18);
    const mirrorGeo = new THREE.BoxGeometry(0.16, 0.12, 0.12);
    const lightGeo = new THREE.BoxGeometry(0.32, 0.14, 0.08);
    const tireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12);
    rimGeo.rotateZ(Math.PI / 2);
    const spokeGeo = new THREE.BoxGeometry(0.3, 0.04, 0.045);

    const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.12, metalness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: '#1F2937', roughness: 0.78 });
    const rimMat = new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.28, metalness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ color: '#FEF9C3', emissive: '#FDE047', emissiveIntensity: 0.85 });
    const tailMat = new THREE.MeshStandardMaterial({ color: '#DC2626', emissive: '#EF4444', emissiveIntensity: 0.65 });

    this.trafficGeos.push(
      sedanBodyGeo,
      sedanGlassGeo,
      bumperGeo,
      mirrorGeo,
      lightGeo,
      tireGeo,
      rimGeo,
      spokeGeo
    );
    this.trafficMats.push(glassMat, trimMat, rimMat, headMat, tailMat);

    const flakeNormal = getCarFlakeNormalMap();
    carColors.forEach((col, idx) => {
      const group = new THREE.Group();
      const bodyMat = new THREE.MeshPhysicalMaterial({
        color: col,
        roughness: 0.32,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.09,
        clearcoatNormalMap: flakeNormal,
        clearcoatNormalScale: new THREE.Vector2(0.18, 0.18),
        envMapIntensity: 1.35,
      });
      this.trafficMats.push(bodyMat);

      const body = new THREE.Mesh(sedanBodyGeo, bodyMat);
      body.castShadow = true;
      body.receiveShadow = true;

      const glass = new THREE.Mesh(sedanGlassGeo, glassMat);
      const frontBumper = new THREE.Mesh(bumperGeo, trimMat);
      frontBumper.position.set(0, 0.34, 2.08);
      const rearBumper = new THREE.Mesh(bumperGeo, trimMat);
      rearBumper.position.set(0, 0.34, -2.08);
      group.add(body, glass, frontBumper, rearBumper);

      for (const sx of [-0.94, 0.94]) {
        const mirror = new THREE.Mesh(mirrorGeo, bodyMat);
        mirror.position.set(sx, 0.96, 0.62);
        group.add(mirror);
      }

      for (const sx of [-0.66, 0.66]) {
        const hl = new THREE.Mesh(lightGeo, headMat);
        hl.position.set(sx, 0.6, 2.08);
        const tl = new THREE.Mesh(lightGeo, tailMat);
        tl.position.set(sx, 0.64, -2.08);
        group.add(hl, tl);
      }

      const wheels: THREE.Mesh[] = [];
      for (const [wx, wz] of [[-0.9, 1.32], [0.9, 1.32], [-0.9, -1.32], [0.9, -1.32]]) {
        const tire = new THREE.Mesh(tireGeo, trimMat);
        tire.position.set(wx!, 0.36, wz!);
        tire.castShadow = true;
        const rim = new THREE.Mesh(rimGeo, rimMat);
        tire.add(rim);
        for (let s = 0; s < 5; s++) {
          const spoke = new THREE.Mesh(spokeGeo, rimMat);
          const angle = (s / 5) * Math.PI * 2;
          spoke.position.set(0, Math.sin(angle) * 0.1, Math.cos(angle) * 0.1);
          spoke.rotation.x = angle;
          tire.add(spoke);
        }
        group.add(tire);
        wheels.push(tire);
      }

      const useOuter = idx >= 3 && outerLoop.length >= 4;
      const route = useOuter ? outerLoop : urbanLoop;
      const wpIndex = idx % route.length;
      const startWp = route[wpIndex]!;
      const nextWp = route[(wpIndex + 1) % route.length]!;
      const startPos = new THREE.Vector3(startWp.x, startWp.y + 0.04, startWp.z).lerp(
        new THREE.Vector3(nextWp.x, nextWp.y + 0.04, nextWp.z),
        (idx * 0.23) % 0.85
      );
      const yaw = Math.atan2(nextWp.x - startWp.x, nextWp.z - startWp.z);
      group.position.copy(startPos);
      group.rotation.y = yaw;
      this.scene.add(group);

      this.trafficCars.push({
        mesh: group,
        wheels,
        waypoints: route,
        wpIndex: (wpIndex + 1) % route.length,
        pos: startPos.clone(),
        prevPos: startPos.clone(),
        currPos: startPos.clone(),
        yaw,
        prevYaw: yaw,
        currYaw: yaw,
        speed: useOuter ? 14.5 + (idx % 2) * 2.5 : 9.4 + (idx % 2) * 1.4,
        wheelSpin: 0,
        prevWheelSpin: 0,
      });
    });
  }

  capturePrevTransforms(): void {
    for (const npc of this.npcs) {
      npc.prevPos.copy(npc.currPos);
      npc.prevYaw = npc.currYaw;
    }
    for (const car of this.trafficCars) {
      car.prevPos.copy(car.currPos);
      car.prevYaw = car.currYaw;
      car.prevWheelSpin = car.wheelSpin;
    }
  }

  captureCurrTransforms(): void {
    for (const npc of this.npcs) {
      npc.currPos.copy(npc.pos);
      npc.currYaw = npc.yaw;
    }
    for (const car of this.trafficCars) {
      car.currPos.copy(car.pos);
      car.currYaw = car.yaw;
    }
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible) continue;
      npc.mesh.root.position.lerpVectors(npc.prevPos, npc.currPos, t);
      npc.mesh.root.rotation.y = lerpAngle(npc.prevYaw, npc.currYaw, t);
    }
    for (const car of this.trafficCars) {
      if (!car.mesh.visible) continue;
      car.mesh.position.lerpVectors(car.prevPos, car.currPos, t);
      car.mesh.rotation.y = lerpAngle(car.prevYaw, car.currYaw, t);
      const spin = car.prevWheelSpin + (car.wheelSpin - car.prevWheelSpin) * t;
      for (const w of car.wheels) {
        w.rotation.x = spin;
      }
    }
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
    const cx = spot.x + 1.8;
    const cz = spot.z - 0.8;
    const cy = getSurfaceHeightAt(cx, cz);
    cust.pos.set(cx, cy, cz);
    cust.prevPos.copy(cust.pos);
    cust.currPos.copy(cust.pos);
    cust.waypoints = [{ x: cx, z: cz }];
    cust.state = 'idle';
    cust.mesh.root.position.copy(cust.pos);
    cust.mesh.root.visible = true;
  }

  triggerHornReaction(origin: THREE.Vector3): boolean {
    let reacted = false;
    let scatteredCarts = 0;
    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible || !npc.hornReactive) continue;
      const dx = npc.pos.x - origin.x;
      const dz = npc.pos.z - origin.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= 16 && dist > 0.05) {
        npc.state = 'react';
        npc.reactTimer = 1.8;
        reacted = true;
        // Scatter NPCs / blocker carts radially out of the lane
        const pushSpeed = npc.role === 'blocker_cart' ? 9.5 : 4.2;
        npc.scatterVel.set((dx / dist) * pushSpeed, (dz / dist) * pushSpeed);
        npc.yaw = Math.atan2(dx, dz);
        if (npc.role === 'blocker_cart') scatteredCarts++;
      }
    }
    if (scatteredCarts > 0) {
      this.showReaction('Street Cart: "Whoa! Clearing the road!"', 2.2);
    } else if (reacted) {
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
      (n) => n.role === 'pedestrian' && n.pos.distanceTo(vanPos) <= 24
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

    for (const npc of this.npcs) {
      if (!npc.mesh.root.visible) continue;
      const dist = npc.pos.distanceTo(focusPos);
      if (dist > 140) continue;

      if (npc.reactTimer > 0) {
        npc.reactTimer = Math.max(0, npc.reactTimer - dt);
        if (npc.scatterVel.lengthSq() > 0.05) {
          npc.pos.x += npc.scatterVel.x * dt;
          npc.pos.z += npc.scatterVel.y * dt;
          npc.scatterVel.multiplyScalar(Math.exp(-3.5 * dt));
        }
        if (npc.reactTimer === 0) {
          npc.scatterVel.set(0, 0);
          npc.state = npc.waypoints.length > 1 ? 'walk' : 'idle';
        }
      } else if (npc.state === 'chase') {
        const dx = focusPos.x - npc.pos.x;
        const dz = focusPos.z - npc.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.2) {
          npc.pos.x += (dx / d) * npc.speed * dt;
          npc.pos.z += (dz / d) * npc.speed * dt;
          npc.yaw = Math.atan2(dx, dz);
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
          npc.yaw = Math.atan2(dx, dz);
        }
      } else if (npc.role === 'customer' && this.activeCustomerSpotId && dist < 14) {
        const dx = focusPos.x - npc.pos.x;
        const dz = focusPos.z - npc.pos.z;
        npc.yaw = Math.atan2(dx, dz);
        if (npc.personality === 'impatient' && npc.reactTimer === 0) {
          npc.state = 'react';
        }
      }

      npc.pos.y = getSurfaceHeightAt(npc.pos.x, npc.pos.z);
      if (dist <= 75) {
        npc.mesh.animate(dt, npc.state);
      }
    }

    for (const car of this.trafficCars) {
      const target = car.waypoints[car.wpIndex]!;
      const dx = target.x - car.pos.x;
      const dz = target.z - car.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 2.0) {
        car.wpIndex = (car.wpIndex + 1) % car.waypoints.length;
      } else {
        const distToPlayer = car.pos.distanceTo(focusPos);
        const curSpeed = distToPlayer < 10 ? 0.5 : car.speed;
        car.pos.x += (dx / d) * curSpeed * dt;
        car.pos.z += (dz / d) * curSpeed * dt;
        car.pos.y = getSurfaceHeightAt(car.pos.x, car.pos.z) + 0.04;
        car.mesh.visible = distToPlayer <= 420;
        car.yaw = Math.atan2(dx, dz);
        car.wheelSpin += (curSpeed / 0.35) * dt;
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
