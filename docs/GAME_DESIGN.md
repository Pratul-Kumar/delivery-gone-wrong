# DELIVERY GONE WRONG — Game Design Document

> **Tagline:** "Deliver it. Don't destroy it. Probably."

## 1. High Concept & Design Pillars

**Delivery Gone Wrong** is a humorous, stylized low-poly 3D physics-based delivery simulator set in the compact coastal-hillside town of **Oopsville**. You play as a rookie courier for **Oops Express**, a delivery company with a catastrophic reputation.

### Core Design Principle
**The journey should be more entertaining than the delivery itself.**

### Pillars
1. **Genuine 3D Physicality:** Every delivery involves real 3D movement, driving with suspension and rollover risk, physically carrying/tossing packages, and impact-based damage.
2. **Readable Slapstick Comedy:** Exaggerated physics reactions, expressive NPC personalities, and fair-but-chaotic random events turn routine errands into memorable stories.
3. **Seamless Foot-to-Wheel Loop:** Approach the van, hop in, drive, park, hop out, grab the box from the cargo bed, and walk it to the customer's door.
4. **Desktop & Mobile Parity:** Responsive controls designed natively for both keyboard/mouse and touchscreens.

---

## 2. Visual Direction & Color Palette

- **Style:** Colorful, stylized low-poly 3D with clean silhouettes, soft shadows, and expressive proportions.
- **Palette:**
  - Primary Yellow (Oops Express branding, accents): `#F5B942`
  - Secondary Blue (uniform, sky/UI accents): `#4E9ED8`
  - Environment Green (parks, hills, lawns): `#A8C98A`
  - Road Grey (asphalt streets, parking lots): `#626B75`
  - UI Dark (panels, HUD cards): `#222B36`
  - Success Green: `#50C878`
  - Failure Coral: `#F16B59`

---

## 3. Game World: Oopsville

Oopsville is a single connected, compact, optimized 3D town (~240m × 240m playable area) built from modular road, sidewalk, building, and terrain pieces so every district flows naturally into the next.

| # | District / Area | Key Landmarks & Gameplay Role |
|---|---|---|
| 1 | **Oops Express HQ** | Dispatch counter, loading dock, starting spawn, primary mission pickup hub. |
| 2 | **Residential Neighbourhood** | Colorful suburban houses with porches, fences, mailboxes, and customer drop zones. |
| 3 | **Shopping Street** | Storefronts, awnings, café tables, crosswalks, shopkeepers, and tight parallel parking. |
| 4 | **Public Park** | Winding paths, fountain, benches, trees, and pedestrian shortcuts. |
| 5 | **Garage & Upgrade Shop** | Drive-in service bay with lift/signage; triggers van & gear upgrades. |
| 6 | **Construction Zone** | Cones, barriers, ramps, uneven surfaces, and detour hazards. |
| 7 | **Hillside Road** | Elevated winding road leading to cliffside/upper homes; tests brakes, suspension, and runaway rolling packages. |
| 8 | **Small Parking Areas** | Marked bays near HQ, Shopping Street, and Park for safe (or chaotic) parking. |
| 9 | **Delivery Pickup Points** | HQ dock, bakery/restaurant counter, warehouse crate stack, and mystery locker. |
| 10 | **Customer Houses** | Distinct color-coded homes with visible house numbers, doorbells/drop mats, and waiting NPCs. |

---

## 4. Core Gameplay Loop

1. **Accept Mission:** Select an available contract at Oops Express HQ or via the Mission Board HUD.
2. **Navigate to Pickup:** Walk or drive to the marked pickup zone (guided by 3D world-space beacon + distance HUD).
3. **Collect Package:** Press Interact (`E` / Touch Interact) to pick up the 3D package.
4. **Load or Carry:** Place the package into the van's rear cargo bay (or carry it on foot for short trips). Optionally secure with Package Straps once unlocked.
5. **Drive to Destination:** Enter the van (`E`), drive through Oopsville avoiding traffic cones, pedestrians, steep drops, and wild physics mishaps.
6. **Unload & Deliver:** Park, exit the van (`E`), retrieve the package from the cargo bed, and walk it onto the customer's delivery zone (`E` or drop in zone).
7. **Score & Reward:** Receive a 0–100 score, rating (`S`–`F`), cash reward, reputation, and an entertaining reaction caption. Spend earnings at the Garage!

---

## 5. Player Character & Controls

### Abilities
- Walk, Run, Sprint (consumes/recovers light stamina or speed boost with Sprint Shoes)
- Jump & Vault low curbs
- Smooth 3D turning & carry posture
- Pick up, carry, drop, and charge-throw packages
- Enter & exit the delivery van from driver side (with safe exit fallback if blocked)

### Control Scheme
- **Desktop Walking:** `WASD` move, `Shift` sprint, `Space` jump, `E` interact / enter van / pick up / deliver, `G` tap to drop / hold-and-release to throw, Mouse drag or pointer-lock look.
- **Desktop Driving:** `W`/`Up` accelerate, `S`/`Down` brake/reverse, `A`/`Left` & `D`/`Right` steer, `Space` handbrake, `H` horn, `E` exit van, `R` vehicle recovery (flip upright if overturned).
- **Mobile Walking:** Left virtual thumbstick, right touch-drag camera zone, dedicated `Sprint`, `Jump`, `Interact`, and `Drop/Throw` (tap/hold) touch buttons.
- **Mobile Driving:** Left steering buttons or thumbstick, right `Gas`, `Brake/Rev`, `Handbrake`, `Horn`, `Exit` touch buttons, plus upper-screen camera drag.
- Browser pull-to-refresh, pinch-zoom, and page scrolling are disabled during active gameplay (`touch-action: none`).

---

## 6. Vehicle System: The Oops Express Van

- **Construction:** Low-poly boxy yellow/blue delivery van with 4 independent raycast wheels, rotating/steering front wheels, visible suspension travel, headlights, brake/tail lights, windshield, cab doors, and an openable/accessible rear cargo compartment with side/back containment rails.
- **Physics:** Simulated via Rapier `DynamicRayCastVehicleController` (chassis rigid body + 4 suspension raycasts + tire friction/slip + brake torque + center-of-mass tuning so sharp turns feel playful and extreme crashes can roll the van).
- **Recovery:** If the van flips upside down or wedges, a `Recover Van` action (`R` / button) applies a damped upright reset at a safe clearance.

---

## 7. Package & Cargo System

### Package Types
| Type | Mass (kg) | Dimensions (m) | Fragility | Tolerance | Base Value | Special Behaviour |
|---|---|---|---|---|---|---|
| **Standard Cardboard** | 4 | 0.55 × 0.45 × 0.55 | Low (1.0×) | 100 HP | $100 | Balanced baseline box. |
| **Fragile Glassware** | 5 | 0.50 × 0.50 × 0.50 | Very High (2.6×) | 100 HP | $180 | Audible clink on bumps; shatters at 0 HP. |
| **Heavy Crate** | 22 | 0.65 × 0.60 × 0.65 | Low (0.7×) | 120 HP | $160 | Slows walking speed & throw distance; weighs down van rear. |
| **Oversized Furniture** | 16 | 1.10 × 0.75 × 0.85 | Medium (1.3×) | 100 HP | $220 | Tight fit in cargo bay; partially blocks player view while carried. |
| **Food Delivery (Cake)** | 3 | 0.45 × 0.35 × 0.45 | High (2.0×) | 100 HP | $190 | Extra penalty from sharp tilting (>35° sustained) and hard braking. |
| **Mystery Package** | 8 | 0.55 × 0.55 × 0.55 | High (1.8×) | 100 HP | $260 | Periodic wobbles/rattles inside cargo; unpredictable bounce! |

### Damage Model
- Damage triggers only when relative collision impulse exceeds a per-package minimum threshold (`impactThreshold`) and respects a per-pair cooldown (`250 ms`) so resting contacts never drain HP every frame.
- Cargo Bay Containment: The van cargo floor and walls have real colliders. Normal driving keeps boxes inside via friction; extreme impacts or sharp hill crests can bounce unsecured boxes out of the rear gate. Purchasing **Package Straps** creates a cargo restraint zone when loaded, drastically damping cargo bounce/escape.

---

## 8. Mission Progression (8 Missions)

Missions unlock sequentially after completing the prior mission (with replayability for higher ranks).

1. **Mission 1 — The First Job** *(First Playable Milestone)*: Pick up a standard box at HQ and deliver it to House #12 in the Residential Neighbourhood. Learn walking, loading, driving, and delivering.
2. **Mission 2 — Handle With Care**: Deliver fragile glassware from Shopping Street to Hillside Villa without major impacts (damage < 25%).
3. **Mission 3 — The Giant Box**: Haul an oversized furniture box across town; manage tighter handling and slower carry speed.
4. **Mission 4 — Wrong Address**: Customer moved! Initial marker leads to an empty porch where a note redirects you to the actual address in the Park district.
5. **Mission 5 — The Speed Run**: Tight 90-second timer from HQ through Construction shortcuts to the Shopping Street.
6. **Mission 6 — The Secret Package**: Deliver an unstable, vibrating Mystery Package without letting condition drop below 60%.
7. **Mission 7 — Food Emergency**: Deliver a delicate layered cake from the Bakery; excessive tilting or hard crashes ruin the frosting!
8. **Mission 8 — The Impossible Delivery**: Long multi-hazard route across the Construction Zone and Hillside Road with active cones, obstacles, tight timer, and fragile cargo.

---

## 9. NPCs & Random Comedy Events

### NPC Types & Personalities
- **Customers:** Friendly, Impatient (taps foot, checks watch), Confused (points wrong way), Angry (shakes fist if late/damaged), Extremely Dramatic (falls to knees / waves arms wildly).
- **Pedestrians & Shopkeepers:** Stroll sidewalks, jump back when honked at (`H`), point/gasp at crashes or dropped boxes.
- **Optimization:** Simple finite-state machines (`IDLE`, `WALK`, `REACT`, `FLEE`) updated by distance tiers (full animation near player, throttled outside 45m, paused beyond 90m).

### Random Comedy Events (Weighted, Cooldown-Gated)
1. **Unsecured Slide:** Sudden bump pops rear latch if straps aren't installed.
2. **Runaway Roll:** Dropped/spilled cylindrical or tilted package gets a comedic downhill nudge on hills.
3. **Jaywalker Alert:** Pedestrian steps into crosswalk ahead, forcing a brake/swerve.
4. **Cone Dominoes:** Cluster of construction cones spawns along a detour lane.
5. **Wrong Porch Prank:** Confused customer waves from across the street.
6. **Slippery Puddle:** Water/oil patch briefly reduces tire friction on a corner.
7. **Chase Reaction:** Dramatic/angry customer jogs after the van briefly if a package lands on their lawn damaged.
8. **Chain Reaction Props:** Knocking a mailbox or trash bin scatters lightweight physics props.
9. **Shortcut Detour:** Roadwork barrier nudges player toward a ramp/alley.
10. **Van Wedged Recovery Prompt:** Comedic Oops Express radio quip when stuck or rolled.

*Safeguard:* Minimum 35-second global cooldown between events, max 1 active event at a time, and disabled during Mission 1 onboarding.

---

## 10. Scoring, Economy & Upgrades

### Scoring (0–100)
- **Base Completion:** +40 pts (0 if failed/wrong package/timeout)
- **Package Condition:** up to +35 pts proportional to remaining HP%
- **Time Bonus:** up to +15 pts based on remaining time ratio
- **Special Objective Bonus:** +10 pts (e.g., low tilt on cake, no major crashes)
- **Ratings:** `S` (95–100: Perfect), `A` (85–94: Excellent), `B` (70–84: Good), `C` (50–69: Messy), `F` (<50 or failed: Absolute Disaster).

### Starting Resources & Upgrades
- **Start:** 500 Coins, Basic Oops Van, Basic Uniform, 0 Reputation, Mission 1 unlocked.
- **Vehicle Upgrades (3 tiers or targeted unlocks):**
  - *Better Engine* (250 / 500): +acceleration & top speed
  - *Better Tyres* (200 / 450): +lateral grip, less spinout
  - *Improved Suspension* (220 / 480): smoother bumps, less package bounce
  - *Stronger Chassis* (250): +impact absorption, reduced rollover impulse
  - *Larger Cargo Area* (350): wider/deeper cargo rack capacity
  - *Package Straps* (300): secures loaded packages against normal driving bumps
  - *Better Brakes* (180 / 380): shorter stopping distance
  - *Improved Handling* (240): crisper high-speed steering damping
- **Character Upgrades:**
  - *Sprint Shoes* (200): +25% sprint speed & jump responsiveness
  - *Heavy Lifter Gloves* (280): +30% carry speed with heavy/oversized boxes & throw power
  - *Delivery Scanner* (220): highlights true destination earlier (helps Wrong Address!) & shows impact warning meter.
