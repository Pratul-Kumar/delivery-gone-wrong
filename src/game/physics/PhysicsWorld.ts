import RAPIER from '@dimforge/rapier3d-compat';
import { WORLD_STATIC_GROUPS } from './CollisionGroups';

export type RapierModule = typeof RAPIER;

export interface BoxColliderOptions {
  x: number;
  y: number;
  z: number;
  hx: number;
  hy: number;
  hz: number;
  rotY?: number;
  rotX?: number;
  rotZ?: number;
  friction?: number;
  restitution?: number;
  groups?: number;
}

export class PhysicsWorld {
  readonly rapier: RapierModule;
  readonly world: RAPIER.World;
  readonly eventQueue: RAPIER.EventQueue;
  private readonly staticColliders: RAPIER.Collider[] = [];

  private constructor(rapier: RapierModule) {
    this.rapier = rapier;
    this.world = new rapier.World({ x: 0, y: -18.5, z: 0 });
    this.eventQueue = new rapier.EventQueue(true);
  }

  static async create(): Promise<PhysicsWorld> {
    await RAPIER.init();
    return new PhysicsWorld(RAPIER);
  }

  step(): number {
    const t0 = performance.now();
    this.world.step(this.eventQueue);
    return performance.now() - t0;
  }

  addStaticBox(opts: BoxColliderOptions): RAPIER.Collider {
    const desc = this.rapier.ColliderDesc.cuboid(opts.hx, opts.hy, opts.hz)
      .setTranslation(opts.x, opts.y, opts.z)
      .setFriction(opts.friction ?? 0.85)
      .setRestitution(opts.restitution ?? 0.05)
      .setCollisionGroups(opts.groups ?? WORLD_STATIC_GROUPS);

    if (opts.rotX || opts.rotY || opts.rotZ) {
      const q = eulerToQuat(opts.rotX ?? 0, opts.rotY ?? 0, opts.rotZ ?? 0);
      desc.setRotation(q);
    }

    const collider = this.world.createCollider(desc);
    this.staticColliders.push(collider);
    return collider;
  }

  addStaticTrimesh(
    vertices: Float32Array,
    indices: Uint32Array,
    friction = 0.92
  ): RAPIER.Collider {
    const desc = this.rapier.ColliderDesc.trimesh(vertices, indices)
      .setFriction(friction)
      .setRestitution(0.05)
      .setCollisionGroups(WORLD_STATIC_GROUPS);
    const collider = this.world.createCollider(desc);
    this.staticColliders.push(collider);
    return collider;
  }

  clearWorldColliders(): void {
    while (this.staticColliders.length > 0) {
      const c = this.staticColliders.pop();
      if (c && this.world.colliders.contains(c.handle)) {
        this.world.removeCollider(c, false);
      }
    }
  }

  castWorldRay(
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxDistance: number,
    filterGroups: number
  ): number | null {
    const ray = new this.rapier.Ray(origin, dir);
    const hit = this.world.castRay(ray, maxDistance, true, undefined, filterGroups);
    return hit ? hit.timeOfImpact : null;
  }

  dispose(): void {
    this.clearWorldColliders();
    this.eventQueue.free();
    this.world.free();
  }
}

function eulerToQuat(rx: number, ry: number, rz: number): { x: number; y: number; z: number; w: number } {
  const c1 = Math.cos(rx / 2);
  const c2 = Math.cos(ry / 2);
  const c3 = Math.cos(rz / 2);
  const s1 = Math.sin(rx / 2);
  const s2 = Math.sin(ry / 2);
  const s3 = Math.sin(rz / 2);

  return {
    x: s1 * c2 * c3 + c1 * s2 * s3,
    y: c1 * s2 * c3 - s1 * c2 * s3,
    z: c1 * c2 * s3 + s1 * s2 * c3,
    w: c1 * c2 * c3 - s1 * s2 * s3,
  };
}
