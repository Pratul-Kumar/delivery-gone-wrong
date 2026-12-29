import React, { useEffect, useRef } from 'react';
import {
  ROAD_SPLINES,
  TOWN_BOUNDS,
  getRaceCourseForMission,
} from '../../game/world/oopsvilleMap';

export interface MinimapProps {
  missionId: string;
  vanX: number;
  vanZ: number;
  vanYaw: number;
  activeCheckpointIndex: number;
  detourActive?: boolean;
  size?: number;
}

function toCanvas(x: number, z: number, size: number, pad = 10): [number, number] {
  const spanX = TOWN_BOUNDS.maxX - TOWN_BOUNDS.minX;
  const spanZ = TOWN_BOUNDS.maxZ - TOWN_BOUNDS.minZ;
  const scale = Math.min((size - pad * 2) / spanX, (size - pad * 2) / spanZ);
  const cx = size * 0.5 + (x - (TOWN_BOUNDS.minX + TOWN_BOUNDS.maxX) * 0.5) * scale;
  const cy = size * 0.5 + (z - (TOWN_BOUNDS.minZ + TOWN_BOUNDS.maxZ) * 0.5) * scale;
  return [cx, cy];
}

export const Minimap: React.FC<MinimapProps> = ({
  missionId,
  vanX,
  vanZ,
  vanYaw,
  activeCheckpointIndex,
  detourActive = false,
  size = 124,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pure dark slate radar base — zero grass/slab bleed
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, 12);
    ctx.fill();

    for (const spline of ROAD_SPLINES) {
      if (spline.points.length < 2) continue;
      ctx.beginPath();
      spline.points.forEach((p, idx) => {
        const [px, py] = toCanvas(p.x, p.z, size);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      if (spline.closed) ctx.closePath();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = spline.id === 'grand-oops-circuit' ? 2.6 : 1.8;
      ctx.stroke();
    }

    const course = getRaceCourseForMission(missionId);
    const targetCp =
      detourActive && course.detourCheckpoint
        ? course.detourCheckpoint
        : course.checkpoints[activeCheckpointIndex];

    course.checkpoints.forEach((cp, idx) => {
      const [px, py] = toCanvas(cp.position[0], cp.position[2], size);
      ctx.beginPath();
      ctx.arc(px, py, idx === activeCheckpointIndex ? 4.2 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle =
        idx < activeCheckpointIndex ? '#22c55e' : idx === activeCheckpointIndex ? '#facc15' : '#94a3b8';
      ctx.fill();
    });

    for (const gate of course.bonusGates) {
      const [gx, gy] = toCanvas(gate.position[0], gate.position[2], size);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(gx - 2, gy - 2, 4, 4);
    }

    const [vx, vy] = toCanvas(vanX, vanZ, size);
    if (targetCp) {
      const [tx, ty] = toCanvas(targetCp.position[0], targetCp.position[2], size);
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.lineTo(tx, ty);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    ctx.save();
    ctx.translate(vx, vy);
    ctx.rotate(-vanYaw);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fillStyle = '#f59e0b';
    ctx.fill();
    ctx.restore();
  }, [missionId, vanX, vanZ, vanYaw, activeCheckpointIndex, detourActive, size]);

  return (
    <div className="minimap-shell" data-testid="minimap" aria-label="Oopsville Live Radar Minimap">
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        style={{ width: size, height: size, borderRadius: 12, display: 'block' }}
      />
    </div>
  );
};
