# DELIVERY GONE WRONG — Testing & Verification Plan

## 1. Per-Phase Quality Gate

After **every** development phase (Phases 1 through 7), the following checks must run and pass before advancing:

1. **TypeScript Validation:** `npx tsc --noEmit` (strict mode, zero errors).
2. **Unit Tests (Vitest):** `npx vitest run` (all pure logic & simulation rules passing).
3. **Production Build (Vite):** `npm run build` (clean bundle, verify gzipped total < 8 MB).
4. **Browser Verification (Playwright):**
   - Launch built/dev app in Chromium (desktop `1280×720` and mobile `390×844` with touch enabled).
   - Verify zero `console.error`, zero uncaught `pageerror`, and zero failed network/asset requests (`404`/`500`).
   - Verify WebGL canvas renders non-blank frames and responds to input.
   - Exercise phase-specific gameplay interactions (walking, driving, package pickup/cargo/delivery, mission completion, garage upgrades, persistence).
5. **Performance Snapshot:** Record FPS, draw calls, physics step ms, and bundle size in `docs/PERFORMANCE.md`.
6. **Bug & Limitation Log:** Document any discovered issues or trade-offs openly below.

---

## 2. Unit Test Coverage Plan (`tests/unit/`)

- `scoring.test.ts`: Score 0–100 clamping, `S/A/B/C/F` rating boundaries, late/damaged/wrong-package penalties, funny caption selection.
- `damage.test.ts`: Impact threshold gating, 250 ms cooldown preventing per-frame damage drain, fragility multipliers, cake tilt accumulation.
- `missions.test.ts`: Mission definitions integrity (8 missions), unlock progression, wrong-package delivery rejection, Wrong Address redirect flow.
- `economy.test.ts`: Starting balance (500), upgrade purchase validation (insufficient funds blocked, duplicate tier blocked), stat modifier computation.
- `events.test.ts`: Comedy event weights, global/per-event cooldowns, Mission 1 safety exclusion.
- `save.test.ts`: Save schema serialization, corrupt/partial data recovery, defaults hydration.

---

## 3. End-to-End Browser Test Plan (`tests/e2e/`)

- **Smoke & Boot (`boot.spec.ts`):** Main menu renders, Quality/Audio settings work, starting a New Game initializes Rapier + Three.js without console/network errors.
- **First Playable Milestone (`milestone.spec.ts`):**
  1. Accept Mission 1.
  2. Walk to pickup package & pick it up.
  3. Approach van & load package / enter van.
  4. Drive forward & steer toward destination.
  5. Exit van, carry package to customer drop zone, complete delivery.
  6. Verify Results screen displays rating, time, condition, and money reward.
- **Mobile Layout (`mobile.spec.ts`):** Emulate touch mobile viewport; verify virtual joystick, driving buttons, HUD non-overlap, and zero unwanted page scroll.
- **Garage & Persistence (`progression.spec.ts`):** Purchase an upgrade, reload page, verify IndexedDB persistence restores money, unlocked missions, and upgrades.

---

## 4. Known Bugs & Limitations Log

*(Updated honestly after each phase.)*

| ID | Phase Found | Description | Status / Mitigation |
|---|---|---|---|
| LIM-1 | Phase 1–7 | Headless Playwright runs Chromium with `--use-angle=swiftshader` (CPU software WebGL), reporting ~10–12 FPS even with low draw calls (48–132). Real hardware GPU FPS should be measured on target desktop/Android devices. | Open (hardware profiling recommended before public launch) |
| LIM-2 | Phase 4–7 | `milestone.spec.ts`, `phase5.spec.ts`, and `pwa.spec.ts` skip `mobile-chromium` in Playwright (`test.skip(isMobile)`), while mobile layout, virtual joystick, driving touch buttons, cargo/throw, and IndexedDB persistence are covered in `phase1`, `phase2`, `phase3`, and `progression` on `mobile-chromium`. | Documented scope |
