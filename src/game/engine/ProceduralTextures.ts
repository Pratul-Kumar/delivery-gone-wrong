import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

function getOrCreate(
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts?: { repeatX?: number; repeatY?: number; srgb?: boolean }
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts?.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts?.repeatX || opts?.repeatY) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  return tex;
}

function deterministicRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function getGrassTexture(repeatX = 28, repeatY = 28): THREE.CanvasTexture {
  return getOrCreate(
    `grass2:${repeatX}:${repeatY}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#5E8A47';
      ctx.fillRect(0, 0, w, h);

      const rand = deterministicRand(101);
      for (let i = 0; i < 1800; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const r = rand();
        ctx.fillStyle =
          r > 0.65
            ? 'rgba(134, 178, 92, 0.22)'
            : r > 0.3
              ? 'rgba(56, 92, 38, 0.22)'
              : 'rgba(108, 92, 62, 0.12)';
        ctx.fillRect(x, y, 2 + Math.floor(rand() * 2), 3);
      }
    },
    { repeatX, repeatY }
  );
}

export function getAsphaltTexture(repeatX = 8, repeatY = 8): THREE.CanvasTexture {
  return getOrCreate(
    `asphalt2:${repeatX}:${repeatY}`,
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#4A525D';
      ctx.fillRect(0, 0, w, h);

      const rand = deterministicRand(202);
      for (let i = 0; i < 2200; i++) {
        const x = rand() * w;
        const y = rand() * h;
        const bright = rand() > 0.55;
        ctx.fillStyle = bright ? 'rgba(255, 255, 255, 0.055)' : 'rgba(16, 20, 26, 0.14)';
        ctx.fillRect(x, y, 2, 2);
      }
      // Realistic wheel-track wear & subtle skid marks
      ctx.fillStyle = 'rgba(18, 22, 28, 0.16)';
      ctx.fillRect(w * 0.16, 0, w * 0.15, h);
      ctx.fillRect(w * 0.68, 0, w * 0.15, h);
      ctx.fillStyle = 'rgba(20, 24, 30, 0.09)';
      ctx.fillRect(w * 0.22, 0, 4, h);
      ctx.fillRect(w * 0.74, 0, 4, h);
    },
    { repeatX, repeatY }
  );
}

export function getCargoBedRibTexture(): THREE.CanvasTexture {
  return getOrCreate('cargo-bed-ribs', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#3B424C';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 12) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = 'rgba(10, 14, 18, 0.25)';
      ctx.fillRect(x + 4, 0, 4, h);
    }
  });
}

export function getHazardStripeTexture(): THREE.CanvasTexture {
  return getOrCreate('hazard-stripe', 128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#F97316';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#F8FAFC';
    for (let x = -64; x < w + 64; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 16, 0);
      ctx.lineTo(x + 48, h);
      ctx.lineTo(x + 32, h);
      ctx.closePath();
      ctx.fill();
    }
  });
}

export function getRampChevronTexture(): THREE.CanvasTexture {
  return getOrCreate('ramp-chevron', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 10;
    for (let y = 24; y < h + 20; y += 36) {
      ctx.beginPath();
      ctx.moveTo(16, y);
      ctx.lineTo(w / 2, y - 18);
      ctx.lineTo(w - 16, y);
      ctx.stroke();
    }
  });
}

export function getSidewalkTexture(repeatX = 14, repeatY = 14): THREE.CanvasTexture {
  return getOrCreate(
    `sidewalk:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#CBD3DC';
      ctx.fillRect(0, 0, w, h);

      const rand = deterministicRand(303);
      for (let i = 0; i < 240; i++) {
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,70,85,0.07)';
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }

      ctx.strokeStyle = 'rgba(90, 102, 118, 0.28)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.beginPath();
      ctx.moveTo(w / 2, 0);
      ctx.lineTo(w / 2, h);
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();
    },
    { repeatX, repeatY }
  );
}

export function getBuildingWallTexture(
  wallColor: string,
  style: 'flat' | 'gable'
): THREE.CanvasTexture {
  return getOrCreate(
    `wall:${wallColor}:${style}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = wallColor;
      ctx.fillRect(0, 0, w, h);

      if (style === 'gable') {
        // Horizontal clapboard / siding lines
        ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
        for (let y = 8; y < h; y += 10) {
          ctx.fillRect(0, y, w, 2);
        }
      } else {
        // Subtle architectural panel seams
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.07)';
        ctx.lineWidth = 2;
        for (let x = 32; x < w; x += 32) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(0, 0, w, 12);
      }
    }
  );
}

export function getSignTexture(text: string, bg: string, fg: string): THREE.CanvasTexture {
  return getOrCreate(`sign:${text}:${bg}:${fg}`, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Outer metallic border
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, w - 8, h - 8);

    // Subtle highlight strip
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(8, 8, w - 16, 10);

    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w / 2 + 1.5, h / 2 + 3.5);

    ctx.fillStyle = fg;
    ctx.fillText(text, w / 2, h / 2 + 2);
  });
}

export function getVanPanelTexture(primaryColor: string, stripeColor: string): THREE.CanvasTexture {
  return getOrCreate(`van:${primaryColor}:${stripeColor}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle panel seam & highlight
    ctx.strokeStyle = 'rgba(25, 34, 45, 0.22)';
    ctx.lineWidth = 2;
    ctx.strokeRect(3, 3, w - 6, h - 6);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(4, 4, w - 8, 8);

    ctx.fillStyle = stripeColor;
    ctx.fillRect(0, h * 0.62, w, h * 0.14);
  });
}

export function getTireTreadTexture(): THREE.CanvasTexture {
  return getOrCreate(
    'tire-tread',
    64,
    64,
    (ctx, w, h) => {
      ctx.fillStyle = '#1D2228';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#101418';
      for (let y = 0; y < h; y += 8) {
        ctx.fillRect(4, y, w * 0.38, 4);
        ctx.fillRect(w * 0.56, y + 4, w * 0.38, 4);
      }
    },
    { repeatX: 2, repeatY: 2 }
  );
}

export function getPackageDecalTexture(
  bg: string,
  accent: string,
  label: string
): THREE.CanvasTexture {
  return getOrCreate(`pkg:${bg}:${accent}:${label}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle corrugated lines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.05)';
    for (let y = 4; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1.5);
    }

    ctx.strokeStyle = accent;
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);

    ctx.fillStyle = '#222B36';
    ctx.fillRect(14, 42, w - 28, 44);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(14, 42, w - 28, 44);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, w / 2, h / 2 + 1);
  });
}

export function getFoliageTexture(baseHex = '#53944F'): THREE.CanvasTexture {
  return getOrCreate(`foliage:${baseHex}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    const rand = deterministicRand(404);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle =
        rand() > 0.45 ? 'rgba(180, 232, 130, 0.18)' : 'rgba(28, 66, 32, 0.2)';
      ctx.beginPath();
      ctx.arc(rand() * w, rand() * h, 2 + rand() * 3, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getAsphaltBumpMap(repeatX = 18, repeatY = 2): THREE.CanvasTexture {
  return getOrCreate(
    `asphalt-bump:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#808080';
      ctx.fillRect(0, 0, w, h);
      const rand = deterministicRand(505);
      for (let i = 0; i < 900; i++) {
        const v = Math.floor(95 + rand() * 75);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { repeatX, repeatY, srgb: false }
  );
}

export function getAsphaltRoughnessMap(repeatX = 18, repeatY = 2): THREE.CanvasTexture {
  return getOrCreate(
    `asphalt-rough:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      // Wet-sheen puddles / tire wear variation for rain + PBR feel
      ctx.fillStyle = '#D8D8D8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#9E9E9E';
      ctx.fillRect(w * 0.16, 0, w * 0.18, h);
      ctx.fillRect(w * 0.66, 0, w * 0.18, h);
      const rand = deterministicRand(606);
      for (let i = 0; i < 180; i++) {
        ctx.fillStyle = 'rgba(110, 110, 110, 0.25)';
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 3 + rand() * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX, repeatY, srgb: false }
  );
}

export function getCarFlakeNormalMap(): THREE.CanvasTexture {
  return getOrCreate(
    'car-flake-normal',
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = 'rgb(128, 128, 255)';
      ctx.fillRect(0, 0, w, h);
      const rand = deterministicRand(707);
      for (let i = 0; i < 1400; i++) {
        const nx = Math.floor(110 + rand() * 36);
        const ny = Math.floor(110 + rand() * 36);
        ctx.fillStyle = `rgb(${nx}, ${ny}, 255)`;
        ctx.fillRect(rand() * w, rand() * h, 2, 2);
      }
    },
    { repeatX: 6, repeatY: 6, srgb: false }
  );
}

export function getPhotoscannedStoneTexture(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return getOrCreate(
    `photo-stone:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#7E848C';
      ctx.fillRect(0, 0, w, h);
      const rand = deterministicRand(808);
      for (let i = 0; i < 480; i++) {
        const v = Math.floor(92 + rand() * 68);
        const r = v + Math.floor((rand() - 0.5) * 14);
        const g = v + Math.floor((rand() - 0.5) * 10);
        const b = v + Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgba(${r},${g},${b},0.65)`;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 2 + rand() * 5, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle moss / mineral crevices
      for (let i = 0; i < 45; i++) {
        ctx.fillStyle = 'rgba(54, 68, 48, 0.25)';
        ctx.fillRect(rand() * w, rand() * h, 3 + rand() * 6, 2);
      }
    },
    { repeatX, repeatY }
  );
}

export function getPhotoscannedStoneHeightMap(repeatX = 4, repeatY = 4): THREE.CanvasTexture {
  return getOrCreate(
    `photo-stone-height:${repeatX}:${repeatY}`,
    128,
    128,
    (ctx, w, h) => {
      ctx.fillStyle = '#707070';
      ctx.fillRect(0, 0, w, h);
      const rand = deterministicRand(809);
      for (let i = 0; i < 220; i++) {
        const v = Math.floor(110 + rand() * 130);
        ctx.fillStyle = `rgba(${v},${v},${v},0.55)`;
        ctx.beginPath();
        ctx.arc(rand() * w, rand() * h, 3 + rand() * 7, 0, Math.PI * 2);
        ctx.fill();
      }
    },
    { repeatX, repeatY, srgb: false }
  );
}

export function getPhotoscannedBarkTexture(): THREE.CanvasTexture {
  return getOrCreate('photo-bark', 64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6A4B38';
    ctx.fillRect(0, 0, w, h);
    const rand = deterministicRand(909);
    for (let i = 0; i < 160; i++) {
      const shade = rand() > 0.45 ? 'rgba(42, 28, 20, 0.45)' : 'rgba(138, 102, 76, 0.35)';
      ctx.fillStyle = shade;
      ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 10 + rand() * 20);
    }
  });
}

export function getSmokePuffTexture(): THREE.CanvasTexture {
  return getOrCreate('smoke-puff', 64, 64, (ctx, w, h) => {
    const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    grad.addColorStop(0, 'rgba(255, 245, 236, 0.9)');
    grad.addColorStop(0.45, 'rgba(225, 215, 210, 0.52)');
    grad.addColorStop(1, 'rgba(200, 195, 195, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  });
}
