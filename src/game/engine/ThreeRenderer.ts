import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { QualityPreset } from '../core/GameTypes';
import {
  AtmosphereSystem,
  EVENING_FOG_COLOR,
  SUN_DIRECTION,
} from '../world/AtmosphereSystem';
import { QUALITY_PRESETS } from './QualityPresets';

export class ThreeRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly sunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly atmosphere: AtmosphereSystem;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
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
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(EVENING_FOG_COLOR);
    // Volumetric-style evening haze fog
    this.scene.fog = new THREE.FogExp2(EVENING_FOG_COLOR, this.getFogDensity(initialQuality));

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 540);

    // Sunset Atmospheric Scattering Sky + Volumetric Clouds
    this.atmosphere = new AtmosphereSystem(this.scene);

    // Twilight bounce + warm golden sunset directional sun
    this.hemiLight = new THREE.HemisphereLight('#9CC3E8', '#52684B', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#FFD29D', 2.0);
    this.sunLight.position.copy(SUN_DIRECTION).multiplyScalar(95);
    this.sunLight.castShadow = cfg.shadowsEnabled;
    this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 240;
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

    if (initialQuality === 'high') {
      this.setupPostProcessing(container.clientWidth, container.clientHeight);
    }
  }

  private getFogDensity(preset: QualityPreset): number {
    return preset === 'low' ? 0.0046 : preset === 'medium' ? 0.0036 : 0.0029;
  }

  private isSoftwareWebGL(): boolean {
    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    if (!dbg) return false;
    const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '');
    return /swiftshader|llvmpipe|software/i.test(rendererStr);
  }

  private setupPostProcessing(width: number, height: number): void {
    if (this.isSoftwareWebGL()) return;
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const composer = new EffectComposer(this.renderer);
    composer.addPass(new RenderPass(this.scene, this.camera));

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.28,
      0.45,
      0.86
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.bloomPass = bloom;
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
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.getFogDensity(preset);
    }

    if (preset === 'high' && !this.composer) {
      const el = this.renderer.domElement;
      this.setupPostProcessing(el.clientWidth || 1280, el.clientHeight || 720);
    } else if (preset !== 'high' && this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.bloomPass = null;
    }
  }

  getQuality(): QualityPreset {
    return this.quality;
  }

  updateShadowFocus(x: number, z: number, dt = 0.016): void {
    this.atmosphere.update(dt, x, z);
    if (!this.sunLight.castShadow) return;
    this.sunLight.position.set(
      x + SUN_DIRECTION.x * 95,
      SUN_DIRECTION.y * 95,
      z + SUN_DIRECTION.z * 95
    );
    this.sunLight.target.position.set(x, 0, z);
    this.sunLight.target.updateMatrixWorld();
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(w, h);
    }
  }

  render(): void {
    if (this.composer && this.quality === 'high') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose(): void {
    this.composer?.dispose();
    this.atmosphere.dispose(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
