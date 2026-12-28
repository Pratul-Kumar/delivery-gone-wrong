# DELIVERY GONE WRONG — Performance & Optimization Plan

## 1. Targets & Budgets

| Metric | Desktop Target | Mid-Range Android Target | Hard Budget / Gate |
|---|---|---|---|
| **Frame Rate** | 60 FPS | ≥ 30 FPS (target 60 FPS) | Measured in Playwright / Dev overlay |
| **Initial Download (Compressed)** | < 8 MB | < 8 MB | Measured from `vite build` gzip output |
| **Draw Calls (Typical Frame)** | ≤ 150 | ≤ 90 | `renderer.info.render.calls` |
| **Active Dynamic Rigid Bodies** | ≤ 45 | ≤ 30 | Active non-sleeping Rapier bodies |
| **Active NPCs** | ≤ 18 total, ≤ 10 ticking full AI | ≤ 12 total, ≤ 6 ticking full AI | Distance-culled FSM updates |
| **Physics Step Time** | < 2.5 ms / tick | < 4.5 ms / tick | `performance.now()` around `world.step` |

---

## 2. Core Optimization Strategies

### Rendering
- **Instanced Rendering (`THREE.InstancedMesh`):** Trees, streetlights, fences, road markings, traffic cones, park benches, and bushes are batched into `InstancedMesh` instances rather than individual `Mesh` draw calls.
- **Material & Geometry Sharing:** All buildings, boxes, and vehicles reuse cached geometries and shared palette `MeshStandardMaterial` instances.
- **Scalable Quality Presets (`Low`, `Medium`, `High`):**
  - `Low`: `dpr <= 1.0`, shadows disabled (or blob shadow disc under player/van), `antialias: false` if needed, reduced draw/prop detail.
  - `Medium` (default mobile / balanced): `dpr <= 1.5`, single `1024×1024` `PCFShadowMap`, tight shadow frustum following the player/van (`±45m`).
  - `High` (default desktop): `dpr <= 2.0`, `2048×2048` `PCFShadowMap`, full shadow casters & particle bursts.
- **Zero Per-Frame Allocations in Hot Loops:** Pre-allocate scratch `THREE.Vector3`, `THREE.Quaternion`, `THREE.Matrix4`, and Rapier vector targets at module/class scope.

### Physics
- **Simple Colliders Only:** Use `cuboid`, `capsule`, `cylinder`, and `ball` colliders; never generate triangle-mesh colliders (`trimesh`) for dynamic bodies or complex decorative meshes.
- **Physics Sleeping:** Enable Rapier's built-in body sleeping for resting packages and knockable props; wake bodies only on interaction or nearby impulse.
- **Fixed Timestep Cap:** Clamp incoming frame `dt` to `0.05s` so tab-switching or brief GC pauses never cause runaway physics sub-steps.

### React & UI
- **Decoupled Simulation:** `requestAnimationFrame` drives the Three.js/Rapier loop directly.
- **Throttled HUD Bridge:** React state updates are pushed only when values meaningfully change or at ≤ 15 Hz, avoiding DOM layout thrashing during gameplay.

---

## 3. Instrumentation & Measurement Protocol

Every phase starting from Phase 1 includes a lightweight toggleable **Performance Monitor** (`src/game/engine/PerformanceMonitor.ts`) and headless telemetry hook exposing:
- Rolling FPS & frame time (avg / p95 ms)
- Physics step time (ms)
- `renderer.info.render.calls` & `triangles`
- `renderer.info.memory.geometries` & `textures`
- `performance.memory.usedJSHeapSize` (when supported)
- Production bundle size (raw & gzipped via `vite build`)

*Rule:* Performance targets are never marked achieved until measured and logged below after running the build.

---

## 4. Measured Benchmarks Log

| Phase | Build Gzip Size | Desktop FPS (Measured) | Mobile Viewport FPS | Draw Calls | Notes |
|---|---|---|---|---|---|
| Phase 0 | N/A | N/A | N/A | N/A | Planning baseline |
| Phase 1 | ~1.00 MB | 26 FPS (SwiftShader headless) | 20 FPS (SwiftShader headless) | 79 (High) / 40 (Med) | `physMs`: 10.6ms desktop / 0.25ms mobile (CPU WebGL bound in CI; 0 console/net errors) |
| Phase 2 | ~1.01 MB | 10–25 FPS (SwiftShader headless) | 10–20 FPS (SwiftShader headless) | 82–100 (High) / 52 (Med) | Van 14.05m @ 61 km/h desktop, 6.43m @ 43 km/h mobile; 0 console/net errors |
| Phase 3 | ~1.03 MB | 10 FPS (SwiftShader headless) | 10–12 FPS (SwiftShader headless) | 67–107 (High) / 38–57 (Med) | 6/6 E2E passed (pickup, carry, cargo load/unload, throw); 7/7 unit tests |
| Phase 4 | ~1.04 MB | 10 FPS (SwiftShader headless) | 10 FPS (SwiftShader headless) | 71–108 (High) / 38–58 (Med) | Milestone 1 E2E passed (Rating S, +$203); 10/10 unit tests passing |
| Phase 5 | ~1.05 MB | 10 FPS (SwiftShader headless) | 10–12 FPS (SwiftShader headless) | 88–130 (High) / 43–76 (Med) | NPCs, traffic, 10 weighted comedy events, Web Audio SFX; 11/11 unit tests |
| Phase 6 | ~1.06 MB | 10 FPS (SwiftShader headless) | 10–12 FPS (SwiftShader headless) | 88–130 (High) / 43–76 (Med) | Garage + IndexedDB persistence verified on desktop & mobile; 14/14 unit tests |
| Phase 7 | ~1.03 MB | 10–12 FPS (SwiftShader headless)* | 10 FPS (SwiftShader headless)* | 95–132 (High) / 48–74 (Med) | *Headless CI uses CPU SwiftShader (`10-12 FPS`); draw calls within <=150 / <=90 budget; 14/14 unit + 11/11 active E2E pass |
| Phase 8 | ~1.05 MB | 19–23 FPS (SwiftShader headless)* | 10–12 FPS (SwiftShader headless)* | 132–150 (High) / 69–84 (Med) | Expanded ~1.9x Oopsville map, 2-stage Hillside switchback + guardrails, cached CanvasTextures, vertex-gradient sky dome, instanced building details, phone HUD/touch optimization |
