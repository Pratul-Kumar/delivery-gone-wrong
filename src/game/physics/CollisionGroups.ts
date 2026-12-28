export const CollisionGroup = {
  WORLD_STATIC: 0x0001,
  PLAYER: 0x0002,
  VEHICLE_BODY: 0x0004,
  PACKAGE: 0x0008,
  DYNAMIC_PROP: 0x0010,
  NPC: 0x0020,
  TRIGGER_SENSOR: 0x0040,
} as const;

export function packCollisionGroups(membership: number, filter: number): number {
  return ((membership & 0xffff) << 16) | (filter & 0xffff);
}

export const PLAYER_COLLISION_GROUPS = packCollisionGroups(
  CollisionGroup.PLAYER,
  CollisionGroup.WORLD_STATIC |
    CollisionGroup.VEHICLE_BODY |
    CollisionGroup.DYNAMIC_PROP |
    CollisionGroup.NPC
);

export const WORLD_STATIC_GROUPS = packCollisionGroups(
  CollisionGroup.WORLD_STATIC,
  0xffff
);

export const VEHICLE_COLLISION_GROUPS = packCollisionGroups(
  CollisionGroup.VEHICLE_BODY,
  CollisionGroup.WORLD_STATIC |
    CollisionGroup.PLAYER |
    CollisionGroup.PACKAGE |
    CollisionGroup.DYNAMIC_PROP |
    CollisionGroup.NPC
);

export const PACKAGE_COLLISION_GROUPS = packCollisionGroups(
  CollisionGroup.PACKAGE,
  CollisionGroup.WORLD_STATIC |
    CollisionGroup.VEHICLE_BODY |
    CollisionGroup.PACKAGE |
    CollisionGroup.DYNAMIC_PROP
);
