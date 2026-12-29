import * as THREE from 'three';

export const SUN_DIRECTION = new THREE.Vector3(-0.68, 0.25, -0.69).normalize();
export const EVENING_FOG_COLOR = '#D49A7A';
export const SHARED_WIND_UNIFORM = { value: 0 };

interface CloudPuff {
  baseX: number;
  y: number;
  baseZ: number;
  sx: number;
  sy: number;
  sz: number;
  speed: number;
}

export class AtmosphereSystem {
  readonly skyDome: THREE.Mesh;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;

  private readonly cloudMesh: THREE.InstancedMesh;
  private readonly cloudGeo: THREE.IcosahedronGeometry;
  private readonly cloudMat: THREE.MeshStandardMaterial;
  private readonly puffs: CloudPuff[] = [];
  private readonly dummy = new THREE.Object3D();
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    // 9. Atmospheric Scattering Sky Dome (Sunset / शाम का आसमान)
    this.skyGeo = new THREE.SphereGeometry(1350, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        uSunDir: { value: SUN_DIRECTION },
        uZenithColor: { value: new THREE.Color('#274472') },
        uHorizonColor: { value: new THREE.Color('#E8996E') },
        uSunGlowColor: { value: new THREE.Color('#FFD68A') },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 wp = modelMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunGlowColor;
        varying vec3 vDir;

        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y, 0.0, 1.0);
          // Rayleigh-like vertical sky scatter
          vec3 sky = mix(uHorizonColor, uZenithColor, pow(h, 0.52));
          // Mie-like forward sun scatter + disc
          float sunDot = max(dot(d, normalize(uSunDir)), 0.0);
          float mie = pow(sunDot, 10.0) * 0.48 + pow(sunDot, 160.0) * 1.1;
          sky += uSunGlowColor * mie;
          // Warm twilight band near horizon
          float band = exp(-abs(d.y) * 7.5) * 0.22;
          sky += vec3(0.95, 0.52, 0.28) * band;
          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.frustumCulled = false;
    scene.add(this.skyDome);

    // 8. Volumetric-style Layered Clouds (बादल) — 1 InstancedMesh draw call
    const cloudCount = 36;
    this.cloudGeo = new THREE.IcosahedronGeometry(1, 1);
    this.cloudMat = new THREE.MeshStandardMaterial({
      color: '#FCE7D6',
      emissive: '#E07A5F',
      emissiveIntensity: 0.22,
      roughness: 0.92,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.cloudMesh = new THREE.InstancedMesh(this.cloudGeo, this.cloudMat, cloudCount);
    this.cloudMesh.frustumCulled = false;

    let seed = 707;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let i = 0; i < 12; i++) {
      const cx = (rand() - 0.5) * 340;
      const cz = (rand() - 0.5) * 340;
      const cy = 62 + rand() * 24;
      const spd = 1.6 + rand() * 1.4;
      for (let p = 0; p < 3; p++) {
        this.puffs.push({
          baseX: cx + (p - 1) * (8 + rand() * 5),
          y: cy + (p === 1 ? 2.5 : 0),
          baseZ: cz + (rand() - 0.5) * 6,
          sx: 11 + rand() * 8,
          sy: 4.5 + rand() * 2.5,
          sz: 8 + rand() * 5,
          speed: spd,
        });
      }
    }
    this.update(0, 0, 0);
    scene.add(this.cloudMesh);
  }

  update(dt: number, focusX: number, focusZ: number): void {
    this.elapsed += dt;
    SHARED_WIND_UNIFORM.value = this.elapsed;
    this.skyDome.position.set(focusX, 0, focusZ);

    for (let i = 0; i < this.puffs.length; i++) {
      const p = this.puffs[i]!;
      const wrapSpan = 360;
      const xOff = ((p.baseX + this.elapsed * p.speed + wrapSpan / 2) % wrapSpan) - wrapSpan / 2;
      this.dummy.position.set(focusX + xOff, p.y, focusZ + p.baseZ);
      this.dummy.scale.set(p.sx, p.sy, p.sz);
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, this.dummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.skyDome);
    scene.remove(this.cloudMesh);
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.cloudGeo.dispose();
    this.cloudMat.dispose();
  }
}
