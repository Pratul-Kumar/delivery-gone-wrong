import * as THREE from 'three';
import { createHighPolySedanBodyGeometry, createHighPolySedanGlassGeometry } from '../vehicle/CarGeometry';
import {
  CUSTOMER_DESTINATIONS,
  TOWN_NPCS,
  getRoadSplineCurve,
  getSurfaceHeightAt,
  type TownNpcRole,
} from '../world/oopsvilleMap';
import { NpcMesh } from './NpcMesh';

export type NpcRole = 'customer' | TownNpcRole;

interface NpcActor {
  id: string;
  role: NpcRole;
  mesh: NpcMesh;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  yaw: number;
  waypoints: Array<[number, number]>;
  wpIdx: number;
  speed: number;
  hornReactive: boolean;
  scatterTimer: number;
  scatterVec: THREE.Vector2;
}

interface TrafficCar {
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  t: number;
  speedT: number;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  yaw: number;
  prevYaw: number;
}

export class NpcManager {
  private readonly scene: THREE.Scene;
  private readonly npcs: NpcActor[] = [];
  private readonly cars: TrafficCar[] = [];
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(scene: THREE.Scene) {
    this.scene = scene;

    for (const spec of TOWN_NPCS) {
      const first = spec.waypoints[0] ?? [0, 0];
      const y = getSurfaceHeightAt(first[0], first[1]);
      const mesh = new NpcMesh(
        spec.shirt,
        spec.pants,
        spec.hat,
        spec.role === 'chai_vendor' || spec.role === 'blocker_cart'
      );
      mesh.root.position.set(first[0], y, first[1]);
      scene.add(mesh.root);
      this.npcs.push({
        id: spec.id,
        role: spec.role,
        mesh,
        pos: new THREE.Vector3(first[0], y, first[1]),
        prevPos: new THREE.Vector3(first[0], y, first[1]),
        yaw: 0,
        waypoints: spec.waypoints,
        wpIdx: spec.waypoints.length > 1 ? 1 : 0,
        speed: spec.speed,
        hornReactive: spec.hornReactive,
        scatterTimer: 0,
        scatterVec: new THREE.Vector2(),
      });
    }

    // Add customer greeters near porches
    for (let i = 0; i < Math.min(4, CUSTOMER_DESTINATIONS.length); i++) {
      const dest = CUSTOMER_DESTINATIONS[i]!;
      const cx = dest.x + 1.8;
      const cz = dest.z + 1.2;
      const cy = getSurfaceHeightAt(cx, cz);
      const mesh = new NpcMesh('#38BDF8', '#1E293B', '#FACC15', false);
      mesh.root.position.set(cx, cy, cz);
      scene.add(mesh.root);
      this.npcs.push({
        id: `cust-${dest.id}`,
        role: 'customer',
        mesh,
        pos: new THREE.Vector3(cx, cy, cz),
        prevPos: new THREE.Vector3(cx, cy, cz),
        yaw: 0,
        waypoints: [[cx, cz]],
        wpIdx: 0,
        speed: 0,
        hornReactive: true,
        scatterTimer: 0,
        scatterVec: new THREE.Vector2(),
      });
    }

    // Add cruising sedans on grand-oops-circuit spline
    const curve = getRoadSplineCurve('grand-oops-circuit');
    if (curve) {
      const bodyGeo = createHighPolySedanBodyGeometry();
      const glassGeo = createHighPolySedanGlassGeometry();
      const tireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.24, 14);
      tireGeo.rotateZ(Math.PI / 2);
      const glassMat = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.2, metalness: 0.4 });
      const tireMat = new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.9 });
      this.geometries.push(bodyGeo, glassGeo, tireGeo);
      this.materials.push(glassMat, tireMat);

      const colors = ['#EF4444', '#3B82F6', '#10B981', '#EAB308'];
      for (let i = 0; i < 4; i++) {
        const g = new THREE.Group();
        const bodyMat = new THREE.MeshPhysicalMaterial({
          color: colors[i]!,
          roughness: 0.35,
          metalness: 0.2,
          clearcoat: 0.85,
        });
        this.materials.push(bodyMat);
        const body = new THREE.Mesh(bodyGeo, bodyMat);
        body.castShadow = true;
        const glass = new THREE.Mesh(glassGeo, glassMat);
        g.add(body, glass);
        for (const [wx, wz] of [[-0.86, 1.3], [0.86, 1.3], [-0.86, -1.3], [0.86, -1.3]]) {
          const w = new THREE.Mesh(tireGeo, tireMat);
          w.position.set(wx!, 0.35, wz!);
          g.add(w);
        }
        const t = (0.18 + i * 0.22) % 1;
        const pt = curve.getPointAt(t);
        const tan = curve.getTangentAt(t);
        g.position.copy(pt);
        const yaw = Math.atan2(tan.x, tan.z);
        g.rotation.y = yaw;
        scene.add(g);
        this.cars.push({
          group: g,
          curve,
          t,
          speedT: 0.011 + (i % 2) * 0.002,
          pos: pt.clone(),
          prevPos: pt.clone(),
          yaw,
          prevYaw: yaw,
        });
      }
    }
  }

  capturePrevTransforms(): void {
    for (const n of this.npcs) n.prevPos.copy(n.pos);
    for (const c of this.cars) {
      c.prevPos.copy(c.pos);
      c.prevYaw = c.yaw;
    }
  }

  captureCurrTransforms(): void {
    // Current pos updated directly in step()
  }

  applyInterpolatedPose(alpha: number): void {
    const t = Math.max(0, Math.min(1, alpha));
    for (const n of this.npcs) {
      n.mesh.root.position.lerpVectors(n.prevPos, n.pos, t);
      n.mesh.root.rotation.y = n.yaw;
    }
    for (const c of this.cars) {
      c.group.position.lerpVectors(c.prevPos, c.pos, t);
      c.group.rotation.y = c.prevYaw + (c.yaw - c.prevYaw) * t;
    }
  }

  reactToHorn(vanPos: THREE.Vector3): string | null {
    let reacted: string | null = null;
    for (const n of this.npcs) {
      if (!n.hornReactive) continue;
      const dx = n.pos.x - vanPos.x;
      const dz = n.pos.z - vanPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 22) {
        const len = Math.max(0.1, dist);
        n.scatterVec.set((dx / len) * 6.5, (dz / len) * 6.5);
        n.scatterTimer = 1.6;
        reacted = n.role === 'chai_vendor' ? 'Chai Vendor: "Watch the kettle!"' : 'Watch where you honk!';
      }
    }
    return reacted;
  }

  step(dt: number, vanPos: THREE.Vector3): { pushOut?: [number, number]; bumpedCar: boolean } {
    let bumpedCar = false;
    let pushOut: [number, number] | undefined;

    for (const n of this.npcs) {
      if (n.scatterTimer > 0) {
        n.scatterTimer = Math.max(0, n.scatterTimer - dt);
        n.pos.x += n.scatterVec.x * dt;
        n.pos.z += n.scatterVec.y * dt;
        n.pos.y = getSurfaceHeightAt(n.pos.x, n.pos.z);
        n.yaw = Math.atan2(n.scatterVec.x, n.scatterVec.y);
      } else if (n.waypoints.length > 1 && n.speed > 0) {
        const target = n.waypoints[n.wpIdx]!;
        const dx = target[0] - n.pos.x;
        const dz = target[1] - n.pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.8) {
          n.wpIdx = (n.wpIdx + 1) % n.waypoints.length;
        } else {
          n.pos.x += (dx / d) * n.speed * dt;
          n.pos.z += (dz / d) * n.speed * dt;
          n.pos.y = getSurfaceHeightAt(n.pos.x, n.pos.z);
          n.yaw = Math.atan2(dx, dz);
        }
      }
    }

    for (const c of this.cars) {
      c.t = (c.t + c.speedT * dt) % 1;
      const pt = c.curve.getPointAt(c.t);
      const tan = c.curve.getTangentAt(c.t);
      c.pos.copy(pt);
      c.yaw = Math.atan2(tan.x, tan.z);

      const dx = vanPos.x - c.pos.x;
      const dz = vanPos.z - c.pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 2.9) {
        bumpedCar = true;
        const len = Math.max(0.1, dist);
        pushOut = [(dx / len) * 0.65, (dz / len) * 0.65];
      }
    }

    return { pushOut, bumpedCar };
  }

  dispose(): void {
    for (const n of this.npcs) {
      this.scene.remove(n.mesh.root);
      n.mesh.dispose();
    }
    for (const c of this.cars) {
      this.scene.remove(c.group);
    }
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
