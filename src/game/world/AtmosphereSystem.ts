import * as THREE from 'three';

export const SUN_DIRECTION = new THREE.Vector3(0.45, 0.36, -0.82).normalize();
export const EVENING_FOG_COLOR = '#D99B72';

export class AtmosphereSystem {
  private readonly skyMesh: THREE.Mesh;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;

  constructor(scene: THREE.Scene) {
    this.skyGeo = new THREE.SphereGeometry(1350, 24, 16);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uTopColor: { value: new THREE.Color('#2B4C7E') },
        uMidColor: { value: new THREE.Color('#C86D51') },
        uHorizonColor: { value: new THREE.Color('#F3B478') },
        uSunDir: { value: SUN_DIRECTION },
      },
      vertexShader: `
        varying vec3 vLocalDir;
        void main() {
          vLocalDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunDir;
        varying vec3 vLocalDir;
        void main() {
          float h = clamp(vLocalDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.24, 0.85, h));
          float sunDot = max(dot(normalize(vLocalDir), normalize(uSunDir)), 0.0);
          col += vec3(1.0, 0.78, 0.45) * pow(sunDot, 48.0) * 1.1;
          col += vec3(1.0, 0.65, 0.35) * pow(sunDot, 6.0) * 0.25;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });

    this.skyMesh = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyMesh.frustumCulled = false;
    scene.add(this.skyMesh);
  }

  update(_dt: number, camX: number, camZ: number): void {
    this.skyMesh.position.set(camX, 0, camZ);
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.skyMesh);
    this.skyGeo.dispose();
    this.skyMat.dispose();
  }
}
