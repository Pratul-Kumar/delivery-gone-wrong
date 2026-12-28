// Deterministic 2D Perlin Noise, FBM terrain heightfield, and Poisson-disc scatter

const PERM = new Uint8Array(512);
(() => {
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  let seed = 1337;
  for (let i = 255; i > 0; i--) {
    seed = (seed * 16807) % 2147483647;
    const j = seed % (i + 1);
    const tmp = p[i]!;
    p[i] = p[j]!;
    p[j] = tmp;
  }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]!;
})();

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + t * (b - a);
}

function grad(hash: number, x: number, y: number): number {
  const h = hash & 7;
  const u = h < 4 ? x : y;
  const v = h < 4 ? y : x;
  return ((h & 1) !== 0 ? -u : u) + ((h & 2) !== 0 ? -2.0 * v : 2.0 * v);
}

export function perlin2D(x: number, y: number): number {
  const X = Math.floor(x) & 255;
  const Y = Math.floor(y) & 255;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const u = fade(xf);
  const v = fade(yf);

  const aa = PERM[PERM[X]! + Y]!;
  const ab = PERM[PERM[X]! + Y + 1]!;
  const ba = PERM[PERM[X + 1]! + Y]!;
  const bb = PERM[PERM[X + 1]! + Y + 1]!;

  const x1 = lerp(grad(aa, xf, yf), grad(ba, xf - 1, yf), u);
  const x2 = lerp(grad(ab, xf, yf - 1), grad(bb, xf - 1, yf - 1), u);
  return lerp(x1, x2, v) * 0.45; // normalized roughly to [-1, 1]
}

export function fbm2D(
  x: number,
  y: number,
  octaves = 4,
  persistence = 0.5,
  lacunarity = 2.05
): number {
  let total = 0;
  let amplitude = 1;
  let frequency = 1;
  let maxVal = 0;
  for (let i = 0; i < octaves; i++) {
    total += perlin2D(x * frequency, y * frequency) * amplitude;
    maxVal += amplitude;
    amplitude *= persistence;
    frequency *= lacunarity;
  }
  return total / maxVal;
}

export const LAKE_CENTER = { x: 162, z: 142 };
export const LAKE_RADIUS = 34;

/**
 * Computes terrain elevation at world (x, z).
 * Flat (y = 0) inside Oopsville city bounds, smoothly rising into Perlin/FBM mountains outside,
 * and dipping gently at Oopsville Lake.
 */
export function sampleTerrainHeight(x: number, z: number): number {
  // Carve lake basin near (162, 142)
  const lakeDist = Math.hypot(x - LAKE_CENTER.x, z - LAKE_CENTER.z);
  if (lakeDist < LAKE_RADIUS + 14) {
    const t = Math.max(0, Math.min(1, (lakeDist - LAKE_RADIUS * 0.55) / (LAKE_RADIUS * 0.45 + 14)));
    const smoothT = t * t * (3 - 2 * t);
    const basinDepth = -4.2 * (1 - smoothT);
    if (lakeDist < LAKE_RADIUS + 4) return basinDepth;
  }

  // Distance outside flat Oopsville core ([-188..188, -178..172])
  const dx = Math.max(0, Math.abs(x) - 186);
  const dz = Math.max(0, Math.abs(z) - 176);
  const outDist = Math.hypot(dx, dz);
  if (outDist <= 0.01) return 0;

  const blend = Math.min(1, outDist / 75);
  const smoothBlend = blend * blend * (3 - 2 * blend);

  const ridge = Math.abs(fbm2D(x * 0.0085 + 11.3, z * 0.0085 - 7.1, 4));
  const detail = fbm2D(x * 0.028 - 3.7, z * 0.028 + 5.2, 2);
  const rawHeight = (ridge * 46 + detail * 8 + 4) * smoothBlend;

  return Math.max(0, rawHeight);
}

export interface ScatterPoint {
  x: number;
  z: number;
  scale: number;
}

/**
 * Deterministic Poisson-disc scatter in a rectangular region [minX..maxX, minZ..maxZ].
 */
export function poissonDiscScatter(opts: {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minDist: number;
  maxPoints: number;
  seed?: number;
  filter?: (x: number, z: number) => boolean;
}): ScatterPoint[] {
  const { minX, maxX, minZ, maxZ, minDist, maxPoints, filter } = opts;
  let s = (opts.seed ?? 4242) % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  const cellSize = minDist / Math.SQRT2;
  const cols = Math.max(1, Math.ceil((maxX - minX) / cellSize));
  const rows = Math.max(1, Math.ceil((maxZ - minZ) / cellSize));
  const grid = new Int32Array(cols * rows).fill(-1);
  const points: ScatterPoint[] = [];
  const active: number[] = [];

  const fits = (px: number, pz: number): boolean => {
    if (px < minX || px > maxX || pz < minZ || pz > maxZ) return false;
    const gx = Math.floor((px - minX) / cellSize);
    const gz = Math.floor((pz - minZ) / cellSize);
    for (let oz = -2; oz <= 2; oz++) {
      for (let ox = -2; ox <= 2; ox++) {
        const nx = gx + ox;
        const nz = gz + oz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;
        const idx = grid[nz * cols + nx]!;
        if (idx !== -1) {
          const other = points[idx]!;
          if (Math.hypot(other.x - px, other.z - pz) < minDist) return false;
        }
      }
    }
    return true;
  };

  const addPoint = (px: number, pz: number) => {
    const idx = points.length;
    points.push({ x: px, z: pz, scale: 0.85 + rand() * 0.5 });
    active.push(idx);
    const gx = Math.floor((px - minX) / cellSize);
    const gz = Math.floor((pz - minZ) / cellSize);
    if (gx >= 0 && gx < cols && gz >= 0 && gz < rows) {
      grid[gz * cols + gx] = idx;
    }
  };

  // Try initial seed points
  for (let attempt = 0; attempt < 25 && points.length === 0; attempt++) {
    const sx = minX + rand() * (maxX - minX);
    const sz = minZ + rand() * (maxZ - minZ);
    if (!filter || filter(sx, sz)) {
      addPoint(sx, sz);
    }
  }

  while (active.length > 0 && points.length < maxPoints) {
    const aIdx = Math.floor(rand() * active.length);
    const p = points[active[aIdx]!]!;
    let found = false;
    for (let k = 0; k < 16; k++) {
      const angle = rand() * Math.PI * 2;
      const dist = minDist * (1 + rand());
      const nx = p.x + Math.cos(angle) * dist;
      const nz = p.z + Math.sin(angle) * dist;
      if (fits(nx, nz) && (!filter || filter(nx, nz))) {
        addPoint(nx, nz);
        found = true;
        break;
      }
    }
    if (!found) {
      active.splice(aIdx, 1);
    }
  }

  return points;
}
