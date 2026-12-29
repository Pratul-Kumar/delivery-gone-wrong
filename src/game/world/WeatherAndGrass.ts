import * as THREE from 'three';
import { poissonDiscScatter } from '../../utils/noise';
import type { QualityPreset } from '../core/GameTypes';
import { getSmokePuffTexture } from '../engine/ProceduralTextures';
import { HARBOR_CENTER } from './oopsvilleMap';

export class WeatherAndGrass {
  private readonly grassMesh: THREE.InstancedMesh;
  private readonly grassGeo: THREE.PlaneGeometry;
  private readonly grassMat: THREE.ShaderMaterial;

  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainGeo: THREE.BoxGeometry;
  private readonly rainMat: THREE.MeshBasicMaterial;
  private readonly rainDrops: Array<{ x: number; y: number; z: number; speed: number }> = [];

  private readonly mistMesh: THREE.InstancedMesh;
  private readonly mistGeo: THREE.PlaneGeometry;
  private readonly mistMat: THREE.MeshBasicMaterial;
  private readonly mistPuffs: Array<{ x: number; y: number; z: number; phase: number; scale: number }> = [];

  private readonly dummy = new THREE.Object3D();

  private elapsed = 0;
  private rainCount = 0;
  private rainActive = false;
  private quality: QualityPreset;

  constructor(scene: THREE.Scene, quality: QualityPreset) {
    this.quality = quality;

    // Instanced Wind Shader Grass (हवा में घास) — 1 InstancedMesh draw call
    const grassSpots = poissonDiscScatter({
      minX: -112,
      maxX: -70,
      minZ: 14,
      maxZ: 86,
      minDist: 2.8,
      maxPoints: 220,
      seed: 909,
      filter: (x, z) => Math.hypot(x + 92, z - 50) > 6.5,
    });

    this.grassGeo = new THREE.PlaneGeometry(0.45, 0.72, 1, 2);
    this.grassGeo.translate(0, 0.36, 0);

    this.grassMat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uBaseColor: { value: new THREE.Color('#5A8F49') },
        uTipColor: { value: new THREE.Color('#B5D97D') },
      },
      vertexShader: `
        uniform float uTime;
        varying float vH;
        void main() {
          vH = uv.y;
          vec3 pos = position;
          vec4 worldBase = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float sway = sin(uTime * 2.4 + worldBase.x * 0.28 + worldBase.z * 0.22) * 0.16;
          float gust = cos(uTime * 1.1 + worldBase.x * 0.08) * 0.08;
          pos.x += (sway + gust) * (uv.y * uv.y);
          pos.z += sway * 0.4 * (uv.y * uv.y);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uBaseColor;
        uniform vec3 uTipColor;
        varying float vH;
        void main() {
          vec3 col = mix(uBaseColor, uTipColor, vH);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.grassMesh = new THREE.InstancedMesh(
      this.grassGeo,
      this.grassMat,
      Math.max(1, grassSpots.length)
    );
    grassSpots.forEach((pt, i) => {
      this.dummy.position.set(pt.x, 0.18, pt.z);
      this.dummy.rotation.set(0, (i * 1.37) % Math.PI, 0);
      this.dummy.scale.setScalar(pt.scale);
      this.dummy.updateMatrix();
      this.grassMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.grassMesh.instanceMatrix.needsUpdate = true;
    scene.add(this.grassMesh);

    // Event-gated Rain streaks (off in clear sunset sky; only active during weather/comedy events)
    const maxRain = 140;
    this.rainGeo = new THREE.BoxGeometry(0.025, 0.55, 0.025);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: '#D8ECFF',
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(this.rainGeo, this.rainMat, maxRain);
    this.rainMesh.frustumCulled = false;

    for (let i = 0; i < maxRain; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 42,
        y: Math.random() * 14,
        z: (Math.random() - 0.5) * 42,
        speed: 20 + Math.random() * 6,
      });
    }
    scene.add(this.rainMesh);

    // Soft Mist & Spray Particles (grounded around Lake shore & rain splash)
    const mistCount = 18;
    this.mistGeo = new THREE.PlaneGeometry(3.2, 1.6);
    this.mistMat = new THREE.MeshBasicMaterial({
      map: getSmokePuffTexture(),
      color: '#F5DFD0',
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.mistMesh = new THREE.InstancedMesh(this.mistGeo, this.mistMat, mistCount);
    this.mistMesh.frustumCulled = false;

    for (let i = 0; i < mistCount; i++) {
      const a = (i / mistCount) * Math.PI * 2;
      const r = 42 + (i % 3) * 18;
      this.mistPuffs.push({
        x: HARBOR_CENTER.x + Math.cos(a) * r,
        y: 0.65 + (i % 2) * 0.35,
        z: HARBOR_CENTER.z + Math.sin(a) * r,
        phase: i * 0.8,
        scale: 0.9 + (i % 3) * 0.35,
      });
    }
    scene.add(this.mistMesh);

    this.applyQuality(quality);
  }

  setRainActive(active: boolean): void {
    if (this.rainActive === active) return;
    this.rainActive = active;
    this.applyQuality(this.quality);
  }

  applyQuality(quality: QualityPreset): void {
    this.quality = quality;
    this.grassMesh.visible = quality !== 'low';
    this.mistMesh.visible = quality !== 'low';
    if (!this.rainActive || quality === 'low') {
      this.rainCount = 0;
      this.rainMesh.count = 0;
      this.rainMesh.visible = false;
    } else {
      this.rainCount = quality === 'high' ? 140 : 75;
      this.rainMesh.count = this.rainCount;
      this.rainMesh.visible = true;
    }
  }

  update(dt: number, focusX: number, focusZ: number, cameraPos?: THREE.Vector3): void {
    this.elapsed += dt;
    if (this.grassMesh.visible) {
      this.grassMat.uniforms.uTime!.value = this.elapsed;
    }

    if (this.mistMesh.visible) {
      for (let i = 0; i < this.mistPuffs.length; i++) {
        const m = this.mistPuffs[i]!;
        const drift = Math.sin(this.elapsed * 0.6 + m.phase) * 1.4;
        this.dummy.position.set(m.x + drift, m.y + Math.cos(this.elapsed * 0.8 + m.phase) * 0.15, m.z);
        if (cameraPos) {
          this.dummy.lookAt(cameraPos);
        } else {
          this.dummy.rotation.set(0, 0, 0);
        }
        this.dummy.scale.setScalar(m.scale);
        this.dummy.updateMatrix();
        this.mistMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.mistMesh.instanceMatrix.needsUpdate = true;
    }

    if (this.rainCount > 0) {
      for (let i = 0; i < this.rainCount; i++) {
        const d = this.rainDrops[i]!;
        d.y -= d.speed * dt;
        if (d.y < 0.1) {
          d.y = 12 + Math.random() * 3;
          d.x = (Math.random() - 0.5) * 42;
          d.z = (Math.random() - 0.5) * 42;
        }
        this.dummy.position.set(focusX + d.x, d.y, focusZ + d.z);
        this.dummy.rotation.set(0.08, 0, 0.04);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, this.dummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.grassMesh);
    scene.remove(this.rainMesh);
    scene.remove(this.mistMesh);
    this.grassGeo.dispose();
    this.grassMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
    this.mistGeo.dispose();
    this.mistMat.dispose();
  }
}
