# DELIVERY GONE WRONG — Asset Pipeline & License Inventory

## 1. Asset Strategy & Priority Order

To guarantee offline reliability, sub-8 MB compressed download size, consistent stylized low-poly art direction, and zero dependency on external runtime URLs:

1. **Procedural Low-Poly Geometry (Core Guarantee):** All foundational entities (Oops Express van, player character with articulated limbs/cap/uniform, 6 package variants, Oopsville buildings, roads, trees, streetlights, cones, NPCs) are generated cleanly in TypeScript using modular Three.js geometries, vertex colors / flat-shaded stylized materials, and lightweight procedural `CanvasTexture` details (road markings, box tape/fragile icons, house numbers, Oops Express logo).
2. **Progressive Visual Polish:** Upgrade silhouettes with bevels, roof racks, awnings, wheel arches, cab interiors, animated character limbs/expressions, and particle bursts (dust puffs, cardboard confetti, stars).
3. **Optional Local GLB/GLTF Assets:** If any freely licensed (CC0 / MIT / CC-BY with attribution) `.glb` props or character animations are integrated later, they MUST be downloaded into `public/assets/`, verified for scale/orientation/polycount/size, paired with a procedural fallback, and logged in the table below. **No external asset URLs are ever fetched at runtime.**
4. **Audio Assets:** Procedural Web Audio API synthesizer generates crisp, stylized sound effects (engine idle/rev, brake screech, horn, thuds, glass clinks, UI clicks, jingles) and optional toggleable chiptune/lo-fi background loop with zero audio file download overhead.

---

## 2. Geometry & Material Standards

- **Coordinate System:** Right-handed Y-up (`1 unit = 1 meter`). Forward = `-Z` (or explicit model group alignment verified per prefab).
- **Scale Standards:**
  - Player height: `1.75 m`
  - Oops Express Van: `4.4 m (L) × 2.0 m (W) × 2.2 m (H)`, wheel radius `0.36 m`
  - Packages: `0.35 m` to `1.10 m`
  - Road lane width: `4.0 m` (2-lane street = `8.0 m` + `2.0 m` sidewalks each side)
- **Shadow Policy:** Only the primary directional sun light casts shadows. Small props/debris do not cast shadows on Low/Medium presets.
- **Material Reuse:** Shared palette `MeshStandardMaterial` instances are cached in a `MaterialLibrary` so Three.js shares shader programs and minimizes state switches.

---

## 3. Third-Party & Procedural Asset Inventory

| Asset / Category | Source | Format | License | Local Path / Module | Notes & Verification |
|---|---|---|---|---|---|
| **Player Character (Driver)** | Procedural Low-Poly Prefab | TS / Three.js | Original (Project) | `src/game/player/PlayerMesh.ts` | Articulated head, cap, torso, arms, hands, legs, shoes; `#4E9ED8` & `#F5B942` uniform. |
| **Oops Express Delivery Van** | Procedural Low-Poly Prefab | TS / Three.js | Original (Project) | `src/game/vehicle/VanMesh.ts` | Chassis, cab windows, headlights, brake lights, 4 rotating/steering wheels, openable rear cargo bed. |
| **Packages (6 Types)** | Procedural Low-Poly + Canvas Decal | TS / Three.js | Original (Project) | `src/game/packages/PackageFactory.ts` | Cardboard, Fragile Glass, Heavy Crate, Oversized Sofa Box, Cake Box, Mystery Box. |
| **Oopsville Modular Town** | Procedural Low-Poly + Instancing | TS / Three.js | Original (Project) | `src/game/world/` | 10 districts: HQ, Houses, Shops, Park, Garage, Construction, Hillside, Parking, Pickups, Doors. |
| **NPCs (Customers / Pedestrians / Shopkeepers)** | Procedural Low-Poly Prefabs | TS / Three.js | Original (Project) | `src/game/npc/NpcMesh.ts` | Distinct hats/shirts/aprons + animated arms/head reaction rigs. |
| **SFX & Background Loop** | Procedural Web Audio Synthesizer | Web Audio API | Original (Project) | `src/game/audio/SoundManager.ts` | Zero external media files; unlocked after user gesture. |
| **External GLB Assets (if added)** | *None yet (Phase 0)* | `.glb` | CC0 / MIT only | `public/assets/` | Any integrated asset in Phases 5–7 will be appended here with source URL, author, license, and byte size. |
