import React, { useEffect, useRef } from 'react';
import {
  MEME_STOPS,
  RACE_COURSES,
  ROAD_SPLINES,
  ROADS,
  TOWN_BOUNDS,
} from '../../data/oopsvilleMap';

export interface MinimapProps {
  vanPos: [number, number];
  vanYaw: number;
  missionId: string | null;
  checkpointIndex: number;
  targetPosition: [number, number, number] | null;
}

const SIZE = 112;

export const Minimap: React.FC<MinimapProps> = ({
  vanPos,
  vanYaw,
  missionId,
  checkpointIndex,
  targetPosition,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== SIZE * dpr || canvas.height !== SIZE * dpr) {
      canvas.width = SIZE * dpr;
      canvas.height = SIZE * dpr;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, SIZE, SIZE);

    // Background radar circle/rounded square
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, SIZE, SIZE);

    // Map world [-320..320] centered on van or full town if zoomed out
    const [vx, vz] = vanPos;
    const viewRadius = 210;
    const scale = SIZE / (viewRadius * 2);

    const toPx = (wx: number, wz: number): [number, number] => [
      SIZE * 0.5 + (wx - vx) * scale,
      SIZE * 0.5 + (wz - vz) * scale,
    ];

    // Subtle town bounds frame
    const [bx1, bz1] = toPx(TOWN_BOUNDS.minX, TOWN_BOUNDS.minZ);
    const [bx2, bz2] = toPx(TOWN_BOUNDS.maxX, TOWN_BOUNDS.maxZ);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx1, bz1, bx2 - bx1, bz2 - bz1);

    // Urban grid roads
    ctx.fillStyle = 'rgba(100, 116, 139, 0.55)';
    for (const r of ROADS) {
      const [rx, rz] = toPx(r.x - r.width / 2, r.z - r.length / 2);
      ctx.fillRect(rx, rz, r.width * scale, r.length * scale);
    }

    // Curved ROAD_SPLINES
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.75)';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const sp of ROAD_SPLINES) {
      if (sp.points.length < 2) continue;
      ctx.lineWidth = Math.max(2, sp.width * scale);
      ctx.beginPath();
      sp.points.forEach((pt, idx) => {
        const [px, pz] = toPx(pt[0], pt[2]);
        if (idx === 0) ctx.moveTo(px, pz);
        else ctx.lineTo(px, pz);
      });
      if (sp.closed) ctx.closePath();
      ctx.stroke();
    }

    // Meme stops
    for (const ms of MEME_STOPS) {
      const [mx, mz] = toPx(ms.position[0], ms.position[2]);
      ctx.fillStyle = ms.color;
      ctx.beginPath();
      ctx.arc(mx, mz, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Active race checkpoints & bonus gates
    const course = missionId ? RACE_COURSES[missionId] : null;
    if (course) {
      for (const bg of course.bonusGates) {
        const [gx, gz] = toPx(bg.position[0], bg.position[2]);
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.arc(gx, gz, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      course.checkpoints.forEach((cp, idx) => {
        const [cx, cz] = toPx(cp.position[0], cp.position[2]);
        const isCurrent = idx === checkpointIndex;
        const isDone = idx < checkpointIndex;
        ctx.fillStyle = isDone ? '#475569' : isCurrent ? '#38BDF8' : '#94A3B8';
        ctx.beginPath();
        ctx.arc(cx, cz, isCurrent ? 4.2 : 2.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Guidance line to next target
    if (targetPosition) {
      const [tx, tz] = toPx(targetPosition[0], targetPosition[2]);
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(SIZE * 0.5, SIZE * 0.5);
      ctx.lineTo(tx, tz);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(tx, tz, 4.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Van live (x, z, yaw) directional arrow at center
    ctx.save();
    ctx.translate(SIZE * 0.5, SIZE * 0.5);
    // Forward in world is (sin(yaw), cos(yaw)), so canvas angle from -Y is -yaw + PI
    ctx.rotate(-vanYaw + Math.PI);
    ctx.fillStyle = '#FACC15';
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }, [vanPos, vanYaw, missionId, checkpointIndex, targetPosition]);

  return (
    <div className="minimap-badge" aria-label="Oopsville Live Radar Minimap">
      <canvas
        ref={canvasRef}
        style={{ width: SIZE, height: SIZE, display: 'block', borderRadius: 10 }}
      />
    </div>
  );
};
