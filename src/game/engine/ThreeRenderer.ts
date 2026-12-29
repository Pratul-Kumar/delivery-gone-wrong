import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { QualityPreset } from '../core/GameTypes';
import {
  AtmosphereSystem,
  EVENING_FOG_COLOR,
  SUN_DIRECTION,
} from '../world/AtmosphereSystem';
import { QUALITY_PRESETS } from './QualityPresets';

const AtmospherePostShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSunScreen: { value: new THREE.Vector2(0.5, 0.7) },
    uSunVisible: { value: 1.0 },
    uMotionBlur: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uSunScreen;
    uniform float uSunVisible;
    uniform float uMotionBlur;
    varying vec2 vUv;

    void main() {
      // 9. Heat Haze Distortion (subtle thermal shimmer near lower-mid horizon)
      float hazeMask = smoothstep(0.65, 0.12, vUv.y) * 0.0014;
      vec2 hazeUv = vUv + vec2(
        sin(vUv.y * 42.0 + uTime * 5.2) * hazeMask,
        cos(vUv.x * 36.0 + uTime * 4.1) * hazeMask * 0.5
      );

      // 11. Velocity / Per-Object Motion Blur
      vec4 baseCol = texture2D(tDiffuse, clamp(hazeUv, 0.001, 0.999));
      if (uMotionBlur > 0.01) {
        vec2 dir = (hazeUv - vec2(0.5, 0.48)) * uMotionBlur * 0.006;
        vec4 accum = baseCol;
        accum += texture2D(tDiffuse, clamp(hazeUv - dir * 0.5, 0.001, 0.999));
        accum += texture2D(tDiffuse, clamp(hazeUv - dir, 0.001, 0.999));
        baseCol = accum * 0.3333;
      }

      // 10. Volumetric God Rays (radial sun-shaft scattering)
      if (uSunVisible > 0.01) {
        vec2 delta = (hazeUv - uSunScreen) * 0.035;
        vec2 sampleUv = hazeUv;
        float shaft = 0.0;
        for (int i = 0; i < 6; i++) {
          sampleUv -= delta;
          vec3 sCol = texture2D(tDiffuse, clamp(sampleUv, 0.001, 0.999)).rgb;
          float lum = dot(sCol, vec3(0.299, 0.587, 0.114));
          shaft += smoothstep(0.68, 1.0, lum);
        }
        shaft /= 6.0;
        float sunProx = exp(-length(hazeUv - uSunScreen) * 2.1);
        baseCol.rgb += vec3(1.0, 0.78, 0.48) * shaft * sunProx * uSunVisible * 0.36;
      }

      gl_FragColor = baseCol;
    }
  `,
};

export class ThreeRenderer {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly sunLight: THREE.DirectionalLight;
  readonly farSunLight: THREE.DirectionalLight;
  readonly hemiLight: THREE.HemisphereLight;
  readonly atmosphere: AtmosphereSystem;

  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private postPass: ShaderPass | null = null;
  private cubeRenderTarget: THREE.WebGLCubeRenderTarget | null = null;
  private cubeCamera: THREE.CubeCamera | null = null;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private frameCounter = 0;
  private elapsed = 0;
  private quality: QualityPreset;
  private readonly sunWorldScratch = new THREE.Vector3();

  constructor(container: HTMLElement, initialQuality: QualityPreset) {
    this.quality = initialQuality;
    const cfg = QUALITY_PRESETS[initialQuality];

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    const swWebGL = this.isSoftwareWebGL();
    this.renderer.setPixelRatio(swWebGL ? 1 : Math.min(window.devicePixelRatio || 1, cfg.dprCap));
    this.renderer.setSize(container.clientWidth, container.clientHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled && !swWebGL;
    this.renderer.shadowMap.type = swWebGL
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(EVENING_FOG_COLOR);
    this.scene.fog = new THREE.FogExp2(EVENING_FOG_COLOR, this.getFogDensity(initialQuality));
    this.scene.environmentIntensity = 0.85;

    const aspect = Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(60, aspect, 0.2, 1600);

    // Sunset Atmospheric Scattering Sky + Volumetric Clouds
    this.atmosphere = new AtmosphereSystem(this.scene);

    // Bake initial PMREM environment map for clearcoat & glass reflections (real GPUs & phones)
    if (!swWebGL) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.envRenderTarget = pmrem.fromScene(this.scene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
      pmrem.dispose();
    }

    // Twilight bounce + Cascaded Shadow Maps (Near + Far Cascades)
    this.hemiLight = new THREE.HemisphereLight('#9CC3E8', '#52684B', 0.92);
    this.scene.add(this.hemiLight);

    // Cascade 0: High-res near shadow frustum
    this.sunLight = new THREE.DirectionalLight('#FFD29D', 1.85);
    this.sunLight.position.copy(SUN_DIRECTION).multiplyScalar(95);
    this.sunLight.castShadow = cfg.shadowsEnabled && !swWebGL;
    this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    const nearD = initialQuality === 'high' ? 28 : cfg.shadowFrustum;
    this.sunLight.shadow.camera.left = -nearD;
    this.sunLight.shadow.camera.right = nearD;
    this.sunLight.shadow.camera.top = nearD;
    this.sunLight.shadow.camera.bottom = -nearD;
    this.sunLight.shadow.bias = -0.00038;
    this.sunLight.shadow.normalBias = 0.032;
    this.sunLight.shadow.radius = cfg.shadowRadius;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Cascade 1: Wide far shadow frustum (High + hardware GPU)
    this.farSunLight = new THREE.DirectionalLight('#FFD29D', 0.25);
    this.farSunLight.position.copy(SUN_DIRECTION).multiplyScalar(120);
    this.farSunLight.castShadow = initialQuality === 'high' && !this.isSoftwareWebGL();
    this.farSunLight.shadow.mapSize.set(1024, 1024);
    this.farSunLight.shadow.camera.near = 10;
    this.farSunLight.shadow.camera.far = 280;
    const farD = 82;
    this.farSunLight.shadow.camera.left = -farD;
    this.farSunLight.shadow.camera.right = farD;
    this.farSunLight.shadow.camera.top = farD;
    this.farSunLight.shadow.camera.bottom = -farD;
    this.farSunLight.shadow.bias = -0.0006;
    this.farSunLight.shadow.normalBias = 0.05;
    this.scene.add(this.farSunLight);
    this.scene.add(this.farSunLight.target);

    // Dynamic Reflection CubeCamera + Post-Processing (Medium & High on hardware GPU)
    if (initialQuality !== 'low' && !this.isSoftwareWebGL()) {
      this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(64, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      });
      this.cubeCamera = new THREE.CubeCamera(0.5, 900, this.cubeRenderTarget);
      this.scene.add(this.cubeCamera);
      this.setupPostProcessing(container.clientWidth, container.clientHeight);
    }
  }

  private getFogDensity(preset: QualityPreset): number {
    return preset === 'low' ? 0.0017 : preset === 'medium' ? 0.00125 : 0.00095;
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

    const postPass = new ShaderPass(AtmospherePostShader);
    composer.addPass(postPass);

    const bloom = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
      0.26,
      0.45,
      0.86
    );
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    this.composer = composer;
    this.postPass = postPass;
    this.bloomPass = bloom;
  }

  applyQuality(preset: QualityPreset): void {
    this.quality = preset;
    const cfg = QUALITY_PRESETS[preset];
    const swWebGL = this.isSoftwareWebGL();
    this.renderer.setPixelRatio(swWebGL ? 1 : Math.min(window.devicePixelRatio || 1, cfg.dprCap));
    this.renderer.shadowMap.enabled = cfg.shadowsEnabled && !swWebGL;
    this.sunLight.castShadow = cfg.shadowsEnabled && !swWebGL;
    if (this.sunLight.shadow.mapSize.width !== cfg.shadowMapSize) {
      this.sunLight.shadow.mapSize.set(cfg.shadowMapSize, cfg.shadowMapSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    const nearD = preset === 'high' ? 28 : cfg.shadowFrustum;
    this.sunLight.shadow.camera.left = -nearD;
    this.sunLight.shadow.camera.right = nearD;
    this.sunLight.shadow.camera.top = nearD;
    this.sunLight.shadow.camera.bottom = -nearD;
    this.sunLight.shadow.camera.updateProjectionMatrix();
    this.sunLight.shadow.radius = cfg.shadowRadius;
    this.farSunLight.castShadow = preset !== 'low' && !this.isSoftwareWebGL();
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = this.getFogDensity(preset);
    }

    if (preset !== 'low' && !this.composer && !this.isSoftwareWebGL()) {
      const el = this.renderer.domElement;
      this.setupPostProcessing(el.clientWidth || 1280, el.clientHeight || 720);
    } else if (preset === 'low' && this.composer) {
      this.composer.dispose();
      this.composer = null;
      this.postPass = null;
      this.bloomPass = null;
    }
  }

  getQuality(): QualityPreset {
    return this.quality;
  }

  setMotionBlur(strength01: number): void {
    if (this.postPass?.uniforms.uMotionBlur) {
      this.postPass.uniforms.uMotionBlur.value = Math.max(0, Math.min(1, strength01));
    }
  }

  updateShadowFocus(x: number, z: number, dt = 0.016): void {
    this.elapsed += dt;
    this.frameCounter += 1;
    this.atmosphere.update(dt, x, z);

    if (this.postPass) {
      this.postPass.uniforms.uTime!.value = this.elapsed;
      this.sunWorldScratch
        .copy(this.camera.position)
        .addScaledVector(SUN_DIRECTION, 200)
        .project(this.camera);
      this.postPass.uniforms.uSunScreen!.value.set(
        this.sunWorldScratch.x * 0.5 + 0.5,
        this.sunWorldScratch.y * 0.5 + 0.5
      );
      this.postPass.uniforms.uSunVisible!.value =
        this.sunWorldScratch.z < 1.0 ? 1.0 : 0.0;
    }

    // Periodic dynamic CubeCamera reflection update (Medium/High hardware GPU)
    const cubeInterval = this.quality === 'high' ? 18 : 30;
    if (
      this.cubeCamera &&
      this.cubeRenderTarget &&
      this.quality !== 'low' &&
      this.frameCounter % cubeInterval === 0
    ) {
      this.cubeCamera.position.set(x, 3.2, z);
      this.cubeCamera.update(this.renderer, this.scene);
      this.scene.environment = this.cubeRenderTarget.texture;
    }

    if (this.sunLight.castShadow) {
      this.sunLight.position.set(
        x + SUN_DIRECTION.x * 95,
        SUN_DIRECTION.y * 95,
        z + SUN_DIRECTION.z * 95
      );
      this.sunLight.target.position.set(x, 0, z);
      this.sunLight.target.updateMatrixWorld();
    }

    if (this.farSunLight.castShadow) {
      this.farSunLight.position.set(
        x + SUN_DIRECTION.x * 120,
        SUN_DIRECTION.y * 120,
        z + SUN_DIRECTION.z * 120
      );
      this.farSunLight.target.position.set(x, 0, z);
      this.farSunLight.target.updateMatrixWorld();
    }
  }

  resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
      this.bloomPass?.setSize(Math.floor(w / 2), Math.floor(h / 2));
    }
  }

  render(): void {
    if (this.composer && this.quality !== 'low') {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose(): void {
    this.composer?.dispose();
    this.cubeRenderTarget?.dispose();
    this.envRenderTarget?.dispose();
    this.atmosphere.dispose(this.scene);
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
