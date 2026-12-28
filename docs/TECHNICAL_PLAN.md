# DELIVERY GONE WRONG — Technical Architecture & Implementation Plan

## 1. Pinned Technology Stack

| Layer | Package / Tool | Version Strategy | Rationale |
|---|---|---|---|
| **3D Renderer** | `three` + `@types/three` | Latest stable (`^0.183` / verified on install) | Industry-standard WebGL2 renderer; note `PCFShadowMap` replaces deprecated `PCFSoftShadowMap` in r182+. |
| **Physics Engine** | `@dimforge/rapier3d-compat` | Latest `0.19.x` (pinned in `package.json`) | Official Rapier 3D WASM with base64-embedded binary and `await RAPIER.init()`, avoiding Vite WASM URL/worker bundling fragility. |
| **UI Framework** | `react`, `react-dom` | React `^19.0.0` | Clean declarative menus, garage, settings, and throttled HUD overlays. |
| **Build & Language** | `vite`, `typescript` | Vite `^6.x`, TS `^5.7` (`strict: true`) | Fast HMR, ES module bundling, strict type safety. |
| **Unit Testing** | `vitest` | `^3.x` | Native Vite/TS unit testing for mission rules, scoring, economy, damage math, and save serialization. |
| **E2E / Browser Testing** | `@playwright/test` | `^1.50+` | Automated desktop & mobile viewport verification, WebGL canvas assertions, console/network error gates. |
| **Persistence** | Browser `IndexedDB` | Native API (light typed wrapper) | Zero-dependency offline-capable save storage with schema validation & fallback recovery. |
| **Hosting** | Vercel Static | `vercel.json` + Vite `dist/` | Zero-backend static SPA + PWA offline cache. |

---

## 2. Simulation / React Separation Architecture

A critical performance and maintainability rule: **Three.js + Rapier simulation runs completely outside React's render tree.**

```
src/
  app/            # App.tsx, GameMount, screen router (Menu, Playing, Pause, Garage, Results)
  game/
    core/         # GameEngine, FixedTimestepLoop, StateMachine, EventBus, GameTypes
    engine/       # ThreeRenderer, LightingRig, QualityPresets, PerformanceMonitor
    world/        # OopsvilleBuilder, DistrictBuilders, RoadNetwork, PropsInstancer, WorldMarkers
    player/       # PlayerController (Rapier KinematicCharacterController), PlayerMesh, PlayerAnimator
    vehicle/      # VanVehicle (DynamicRayCastVehicleController), VanMesh, VanRecovery, UpgradeStats
    physics/      # PhysicsWorld, CollisionGroups, ImpactDamageSystem, RaycastUtils
    packages/     # PackageManager, PackageFactory, PackageTypes
    cargo/        # CargoBay (containment sensors, strap damping, load/unload slots)
    missions/     # MissionManager, MissionDefinitions, ScoringEngine
    npc/          # NpcManager, NpcStateMachine, NpcMesh
    camera/       # ThirdPersonCamera (walk/drive blend, raycast wall avoidance, touch drag)
    events/       # ComedyEventManager, EventDefinitions
    audio/        # SoundManager (procedural Web Audio synth SFX + toggleable ambient loop)
    ui/           # InputManager (Keyboard, Mouse, Mobile Touch Joysticks/Buttons), HUD snapshot publisher
  data/           # Static JSON/TS configs: missions.ts, upgrades.ts, packages.ts, townLayout.ts
  persistence/    # SaveRepository (IndexedDB), SaveSchema, Defaults
  utils/          # MathUtils, Pool, Clamping, Logger
  styles/         # Global CSS, responsive HUD & mobile touch styles
tests/
  unit/           # Vitest suites (scoring, damage, missions, economy, save validation, event weights)
  e2e/            # Playwright desktop & mobile gameplay tests
docs/             # GAME_DESIGN.md, TECHNICAL_PLAN.md, ASSET_LIST.md, PERFORMANCE.md, TESTING.md
```

### Fixed-Timestep & HUD Bridge
- **Physics step:** Fixed `dt = 1 / 60` (`0.01667s`) with frame delta clamped to `<= 0.05s` (spiral-of-death guard).
- **Render interpolation:** Vehicle chassis and dynamic packages interpolate between `prevPose` and `currPose` by `alpha = accumulator / FIXED_DT` when needed, or follow smoothed transforms.
- **HUD State Sync:** Engine publishes a lightweight `HudSnapshot` object to React at most ~15 Hz (every 66 ms) or immediately on discrete events (mission stage change, interaction prompt change, pause/result), preventing 60 FPS React re-renders.

---

## 3. Physics & Collision Design (Rapier 3D)

### Collision Groups (16-bit membership / 16-bit filter masks)
- `WORLD_STATIC` (`0x0001`): Roads, terrain, buildings, sidewalks, static props.
- `PLAYER` (`0x0002`): Player capsule collider (`KinematicCharacterController`). Collides with `WORLD_STATIC`, `VEHICLE_BODY`, `PACKAGE`, `NPC`.
- `VEHICLE_BODY` (`0x0004`): Van chassis + cargo walls. Collides with `WORLD_STATIC`, `PLAYER`, `PACKAGE`, `DYNAMIC_PROP`, `NPC`.
- `PACKAGE` (`0x0008`): Dynamic rigid bodies for boxes. Collides with `WORLD_STATIC`, `VEHICLE_BODY`, `PACKAGE`, `DYNAMIC_PROP`. (Disabled/kinematic while held by player so carried box doesn't push player off cliffs; re-enabled on drop/throw/load.)
- `DYNAMIC_PROP` (`0x0010`): Traffic cones, trash bins, crates.
- `NPC` (`0x0020`): Pedestrian/customer capsules.
- `TRIGGER_SENSOR` (`0x0040`): Pickup zones, delivery zones, garage bay, puddles (sensor-only, no physical impulse).

### Vehicle Physics (`DynamicRayCastVehicleController`)
- Chassis: Dynamic `RigidBodyDesc.dynamic()` with compound box colliders (lower cab/bed + cargo side/front walls + rear lip, leaving cargo interior physically open for boxes!).
- 4 Wheels: `indexUpAxis = 1` (Y), forward axis `-Z` (verified against installed Rapier `setIndexForwardAxis` / `indexForwardAxis`).
- Steering applied to front wheels (`0, 1`), drive/brake force split according to drivetrain & upgrade stats.
- Anti-roll stabilization force + recovery flip (`R`) if `chassisUp.y < 0.35` and speed < 2 m/s.

### Package Impact Damage (`EventQueue`)
- Packages enable `ActiveEvents.COLLISION_EVENTS | ActiveEvents.CONTACT_FORCE_EVENTS` with a tuned `contactForceEventThreshold`.
- On `drainContactForceEvents`, map collider handle → `PackageEntity`.
- Apply damage only if `forceMagnitude > package.impactThreshold` AND `now - package.lastHitAt > 0.25s`.
- Cake/Food adds a separate tilt check (`up.y < cos(35°)` accumulated over time).

---

## 4. Technical Risks & Mitigations

| Risk | Severity | Mitigation |
|---|---|---|
| **Packages jittering or tunneling out of moving van cargo bed** | High | Use thick cargo floor/wall compound colliders (>= 0.2m), Rapier CCD (`enableCcd(true)`) on packages, tuned friction (`0.85`), and optional Package Straps spring/lock damping inside cargo volume. |
| **Rapier `DynamicRayCastVehicleController` API quirks or flippy suspension** | High | Verify exact `.d.ts` signatures on install; tune suspension stiffness/damping/maxForce per van mass; cap steering angle at high speed; provide `R` recovery action. |
| **Camera clipping inside Oopsville buildings** | Medium | Sphere/raycast from character/van pivot to desired camera position against `WORLD_STATIC` layer, pulling camera inward smoothly with distance interpolation. |
| **Mobile touch lag / accidental browser zoom/scroll** | Medium | CSS `touch-action: none; user-select: none; overscroll-behavior: none;`, multi-touch pointer ID tracking (`pointerId`) so left thumbstick and right camera drag work simultaneously. |
| **Bundle size exceeding 8 MB compressed** | Medium | Procedural low-poly geometry + instanced meshes + procedural canvas textures + Web Audio synth SFX keep initial bundle ~1–2 MB gzipped (including Rapier WASM). |
| **IndexedDB blocked in private browsing / corrupt save** | Low | Schema version + type guard validation on load, automatic fallback to in-memory default profile with non-blocking warning. |

---

## 5. Phased Implementation Plan

- **Phase 0 — Planning** *(Current)*: Inspect workspace, check docs, author `docs/*.md`, get user approval.
- **Phase 1 — 3D World & Player**: Initialize Vite/TS/React/Three/Rapier project; build Oopsville core districts, lighting, `PCFShadowMap`, third-person player model + procedural walk/run/jump animations, `KinematicCharacterController`, collision-aware camera, and mobile touch controls.
- **Phase 2 — Vehicle**: Build Oops Express 3D van + 4 wheels, `DynamicRayCastVehicleController`, driving physics, headlights/brake lights, camera mode blend, enter/exit flow, recovery, and mobile driving HUD.
- **Phase 3 — Package Physics**: Build all 6 package types, pickup/carry/drop/throw mechanics, cargo bay loading/unloading, Package Straps, CCD, and `EventQueue` impact damage + tilt damage.
- **Phase 4 — Delivery Missions (Milestone Gate)**: Build `MissionManager`, pickup/destination world markers, Mission 1–8 definitions (verifying Mission 1 First Playable Milestone end-to-end first!), timer, scoring (`S`–`F`), and Results screen.
- **Phase 5 — World, NPCs & Comedy**: Add Oopsville remaining props/districts, Customers/Pedestrians/Shopkeepers with finite-state reactions, 10 weighted random comedy events, and procedural Web Audio SFX + toggleable music.
- **Phase 6 — Progression, Garage & Save**: Add economy, Garage & Character upgrades with real stat effects, mission unlock progression, IndexedDB autosave/load, tutorial hints, and Settings/Main Menu/Pause Menu.
- **Phase 7 — Polish, Optimization & Release**: Visual/animation/vehicle polish, `InstancedMesh` & draw-call audit, Low/Medium/High quality presets, desktop + mobile Playwright test pass, PWA service worker/manifest offline support, production build, and `vercel.json` deployment readiness.
