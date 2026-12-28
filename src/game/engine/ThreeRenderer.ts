import * as THREE from 'three';
import type { QualityPreset } from '../core/GameTypes';
import { QUALITY_PRESETS } from './QualityPresets';

const HORIZON_COLOR = '#BEE5F7';
const ZENITH_COLOR = '#4E9ED8';

export class ThreeRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  private readonly skyGeo: THREE.SphereGeometry;
  private readonly skyMat: THREE.ShaderMaterial;
  private readonly skyDome: THREE.Mesh;
  private quality: QualityPreset;

  constructor(container: HTMLElement, initialQuality: QualityPreset) {
    this.quality = initialQuality;
    const cfg = QUALITY_PRESETS[initialQuality];

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.dprCap));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(HORIZON_COLOR);
    this.scene.fog = new THREE.Fog(HORIZON_COLOR, cfg.fogNear, cfg.fogFar);

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 520);

    // Lightweight procedural sky dome matched to horizon fog (gradient in vertex shader)
    this.skyGeo = new THREE.SphereGeometry(440, 14, 10);
    this.skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(ZENITH_COLOR) },
        bottomColor: { value: new THREE.Color(HORIZON_COLOR) },
      },
      vertexShader: `
        varying float vMix;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          float h = clamp(normalize(position).y, 0.0, 1.0);
          vMix = pow(h, 0.58);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        varying float vMix;
        void main() {
          gl_FragColor = vec4(mix(bottomColor, topColor, vMix), 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(this.skyGeo, this.skyMat);
    this.skyDome.frustumCulled = false;
    this.scene.add(this.skyDome);

    this.hemiLight = new THREE.HemisphereLight('#E4F5FF', '#6E8C56', 1.0);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFF5E0', 1.85);
    this.sunLight.position.set(55, 88, 46);
    this.sunLight.castShadow = cfg.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    const d = cfg.shadowFrustum;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.035;
    this.sunLight.shadow.radius = cfg.shadowRadius;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  applyQuality(preset: QualityPreset): void {
    this.quality = preset;
    const cfg = QUALITY_PRESETS[preset];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cfg.dprCap));
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.sunLight.castShadow = cfg.shadowsEnabled;
    if (this.sunLight.shadow.mapSize.width !== cfg.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    const d = cfg.shadowFrustum;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.radius = cfg.shadowRadius;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = cfg.fogNear;
      this.scene.fog.far = cfg.fogFar;
    }
  }

  getQuality(): QualityPreset {
    return this.quality;
  }

  updateShadowFocus(x: number, z: number): void {
    this.skyDome.position.set(x, 0, z);
    if (!this.sunLight.castShadow) return;
    this.sunLight.position.set(x + 54, 86, z + 44);
    this.sunLight.target.position.set(x, 0, z);
    this.sunLight.target.updateMatrixWorld();
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    this.skyGeo.dispose();
    this.skyMat.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
