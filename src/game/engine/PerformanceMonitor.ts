import type * as THREE from 'three';
import type { PerfMetrics } from '../core/GameTypes';

interface PerformanceWithMemory extends Performance {
  memory?: {
    usedJSHeapSize: number;
  };
}

export class PerformanceMonitor {
  private frames = 0;
  private accumSec = 0;
  private physicsAccumMs = 0;
  private physicsSamples = 0;

  private metrics: PerfMetrics = {
    fps: 60,
    frameMs: 16.7,
    physicsMs: 0,
    drawCalls: 0,
    triangles: 0,
    geometries: 0,
    textures: 0,
    jsHeapMB: null,
  };

  recordFrame(frameDtSec: number, physicsMs: number, renderer: THREE.WebGLRenderer): void {
    this.frames += 1;
    this.accumSec += frameDtSec;
    this.physicsAccumMs += physicsMs;
    this.physicsSamples += 1;

    if (this.accumSec >= 0.5) {
      const avgFrameSec = this.accumSec / this.frames;
      const avgPhysicsMs =
        this.physicsSamples > 0 ? this.physicsAccumMs / this.physicsSamples : 0;
      const perfMem = (performance as PerformanceWithMemory).memory;

      this.metrics = {
        fps: Math.round(this.frames / this.accumSec),
        frameMs: Number((avgFrameSec * 1000).toFixed(1)),
        physicsMs: Number(avgPhysicsMs.toFixed(2)),
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        jsHeapMB: perfMem ? Math.round(perfMem.usedJSHeapSize / (1024 * 1024)) : null,
      };

      this.frames = 0;
      this.accumSec = 0;
      this.physicsAccumMs = 0;
      this.physicsSamples = 0;
    }
  }

  getMetrics(): PerfMetrics {
    return this.metrics;
  }
}
