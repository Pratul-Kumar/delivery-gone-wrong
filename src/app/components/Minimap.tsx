import React, { useEffect, useRef } from 'react';

export interface MinimapProps {
  vanPos: [number, number];
  vanYaw: number;
  missionId: string | null;
  checkpointIndex: number;
  targetPosition: [number, number, number] | null;
}

const SIZE = 112;

export const Minimap: React.FC<MinimapProps> = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.width = SIZE;
    canvas.height = SIZE;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(0, 0, SIZE, SIZE);
  }, []);

  return (
    <div className="minimap-shell" data-testid="minimap">
      <canvas ref={canvasRef} style={{ width: SIZE, height: SIZE, display: 'block' }} />
    </div>
  );
};
