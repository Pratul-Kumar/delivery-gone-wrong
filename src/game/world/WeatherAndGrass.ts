import * as THREE from 'three';
import { poissonDiscScatter } from '../../utils/noise';
import type { QualityPreset } from '../core/GameTypes';

export class WeatherAndGrass {
  private readonly grassMesh: THREE.InstancedMesh;
  private readonly grassGeo: THREE.PlaneGeometry;
  private readonly grassMat: THREE.ShaderMaterial;

  private readonly rainMesh: THREE.InstancedMesh;
  private readonly rainGeo: THREE.BoxGeometry;
  private readonly rainMat: THREE.MeshBasicMaterial;
  private readonly rainDrops: Array<{ x: number; y: number; z: number; speed: number }> = [];
  private readonly dummy = new THREE.Object3D();

  private elapsed = 0;
  private rainCount = 0;

  constructor(scene: THREE.Scene, quality: QualityPreset) {
    // 7. Wind Shader Grass (हवा में घास) — 1 InstancedMesh draw call
    const grassSpots = poissonDiscScatter({
      minX: -112,
      maxX: -70,
      minZ: 14,
      maxZ: 86,
      minDist: 2.8,
      maxPoints: 220,
      seed: 909,
      filter: (x, z) => Math.hypot(x + 92, z - 50) > 6.5, // avoid park fountain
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

    // Rain particle streaks — 1 InstancedMesh draw call
    const maxRain = 160;
    this.rainGeo = new THREE.BoxGeometry(0.03, 0.75, 0.03);
    this.rainMat = new THREE.MeshBasicMaterial({
      color: '#D8ECFF',
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.rainMesh = new THREE.InstancedMesh(this.rainGeo, this.rainMat, maxRain);
    this.rainMesh.frustumCulled = false;

    for (let i = 0; i < maxRain; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 46,
        y: Math.random() * 22,
        z: (Math.random() - 0.5) * 46,
        speed: 19 + Math.random() * 7,
      });
    }
    scene.add(this.rainMesh);
    this.applyQuality(quality);
  }

  applyQuality(quality: QualityPreset): void {
    this.grassMesh.visible = quality !== 'low';
    this.rainCount = quality === 'high' ? 160 : quality === 'medium' ? 85 : 0;
    this.rainMesh.count = this.rainCount;
    this.rainMesh.visible = this.rainCount > 0;
  }

  update(dt: number, focusX: number, focusZ: number): void {
    this.elapsed += dt;
    if (this.grassMesh.visible) {
      this.grassMat.uniforms.uTime!.value = this.elapsed;
    }

    if (this.rainCount > 0) {
      for (let i = 0; i < this.rainCount; i++) {
        const d = this.rainDrops[i]!;
        d.y -= d.speed * dt;
        if (d.y < 0) {
          d.y = 20 + Math.random() * 4;
          d.x = (Math.random() - 0.5) * 46;
          d.z = (Math.random() - 0.5) * 46;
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
    this.grassGeo.dispose();
    this.grassMat.dispose();
    this.rainGeo.dispose();
    this.rainMat.dispose();
  }
}
