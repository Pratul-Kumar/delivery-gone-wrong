import * as THREE from 'three';
import { LAKE_CENTER, LAKE_RADIUS } from '../../utils/noise';
import { SUN_DIRECTION } from './AtmosphereSystem';

export class LakeWater {
  readonly mesh: THREE.Mesh;
  private readonly geo: THREE.CircleGeometry;
  private readonly mat: THREE.ShaderMaterial;
  private readonly reflectionTarget: THREE.WebGLRenderTarget;
  private readonly reflectCam = new THREE.PerspectiveCamera();
  private readonly ripples: THREE.Vector4[] = [
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
    new THREE.Vector4(0, 0, -100, 0),
  ];
  private rippleIndex = 0;
  private ambientRippleTimer = 0;
  private planarEnabled = false;
  private elapsed = 0;
  private frameCount = 0;

  constructor(scene: THREE.Scene, enablePlanar: boolean) {
    this.planarEnabled = enablePlanar;
    this.reflectionTarget = new THREE.WebGLRenderTarget(256, 256, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });

    this.geo = new THREE.CircleGeometry(LAKE_RADIUS + 4, 48);
    this.geo.rotateX(-Math.PI / 2);

    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: {
        uTime: { value: 0 },
        uSunDir: { value: SUN_DIRECTION },
        uDeepColor: { value: new THREE.Color('#1B4965') },
        uShallowColor: { value: new THREE.Color('#4E9ED8') },
        uSkyColor: { value: new THREE.Color('#E8996E') },
        uReflectMap: { value: this.reflectionTarget.texture },
        uUsePlanar: { value: enablePlanar ? 1.0 : 0.0 },
        uRadius: { value: LAKE_RADIUS + 4 },
        uRipples: { value: this.ripples },
      },
      vertexShader: `
        uniform float uTime;
        varying vec3 vWorldPos;
        varying vec2 vLocalXZ;
        void main() {
          vec3 pos = position;
          float wave = sin(pos.x * 0.35 + uTime * 1.8) * 0.08 + cos(pos.z * 0.42 + uTime * 1.4) * 0.07;
          pos.y += wave;
          vLocalXZ = pos.xz;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyColor;
        uniform sampler2D uReflectMap;
        uniform float uUsePlanar;
        uniform float uRadius;
        uniform vec4 uRipples[4];
        varying vec3 vWorldPos;
        varying vec2 vLocalXZ;

        void main() {
          vec3 viewDir = normalize(cameraPosition - vWorldPos);
          float nx = cos(vLocalXZ.x * 0.65 + uTime * 2.1) * 0.09;
          float nz = sin(vLocalXZ.y * 0.7 + uTime * 1.7) * 0.09;

          // Interactive concentric ring ripple simulation
          float rippleGlow = 0.0;
          for (int i = 0; i < 4; i++) {
            vec4 r = uRipples[i];
            float age = uTime - r.z;
            if (age > 0.0 && age < 4.5 && r.w > 0.0) {
              vec2 dVec = vLocalXZ - r.xy;
              float dLen = length(dVec) + 0.001;
              float ringR = age * 7.5;
              float band = exp(-abs(dLen - ringR) * 0.85) * exp(-age * 0.65) * r.w;
              float waveSlope = sin((dLen - ringR) * 3.8) * band;
              nx += (dVec.x / dLen) * waveSlope * 0.35;
              nz += (dVec.y / dLen) * waveSlope * 0.35;
              rippleGlow += band * 0.25;
            }
          }

          vec3 normal = normalize(vec3(nx, 1.0, nz));
          float fresnel = pow(1.0 - max(dot(viewDir, normal), 0.0), 3.0);
          float dist = length(vLocalXZ);
          float shore = smoothstep(uRadius * 0.72, uRadius, dist);
          vec3 baseWater = mix(uDeepColor, uShallowColor, shore);

          vec3 reflCol = uSkyColor;
          if (uUsePlanar > 0.5) {
            vec2 uv = clamp(vec2(0.5) + vLocalXZ / (uRadius * 2.2) + vec2(nx, nz) * 0.35, 0.02, 0.98);
            vec3 texCol = texture2D(uReflectMap, uv).rgb;
            reflCol = mix(uSkyColor, texCol, 0.55);
          }

          vec3 col = mix(baseWater, reflCol, clamp(fresnel * 0.85 + 0.12, 0.0, 0.92));

          // Sun specular sparkle
          vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
          float spec = pow(max(dot(normal, halfVec), 0.0), 90.0);
          col += vec3(1.0, 0.86, 0.62) * spec * 1.25;

          // Shoreline + ripple crest foam
          float foam = smoothstep(uRadius - 2.2, uRadius - 0.3, dist) * (0.5 + 0.5 * sin(dist * 2.5 - uTime * 2.5));
          col = mix(col, vec3(0.95, 0.96, 0.98), clamp(foam * 0.45 + rippleGlow, 0.0, 0.85));

          gl_FragColor = vec4(col, 0.9);
        }
      `,
    });

    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.position.set(LAKE_CENTER.x, -0.35, LAKE_CENTER.z);
    scene.add(this.mesh);
  }

  spawnRipple(worldX: number, worldZ: number, strength = 1.0): void {
    const lx = worldX - LAKE_CENTER.x;
    const lz = worldZ - LAKE_CENTER.z;
    if (Math.hypot(lx, lz) > LAKE_RADIUS + 2) return;
    this.ripples[this.rippleIndex]!.set(lx, lz, this.elapsed, strength);
    this.rippleIndex = (this.rippleIndex + 1) % this.ripples.length;
  }

  setPlanarEnabled(enabled: boolean): void {
    this.planarEnabled = enabled;
    this.mat.uniforms.uUsePlanar!.value = enabled ? 1.0 : 0.0;
  }

  update(
    dt: number,
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    mainCamera: THREE.PerspectiveCamera,
    focusX?: number,
    focusZ?: number
  ): void {
    this.elapsed += dt;
    this.frameCount += 1;
    this.mat.uniforms.uTime!.value = this.elapsed;

    // Periodic ambient raindrop/fish ripples
    this.ambientRippleTimer += dt;
    if (this.ambientRippleTimer >= 1.35) {
      this.ambientRippleTimer = 0;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * (LAKE_RADIUS * 0.75);
      this.spawnRipple(LAKE_CENTER.x + Math.cos(a) * r, LAKE_CENTER.z + Math.sin(a) * r, 0.7);
    }

    if (focusX !== undefined && focusZ !== undefined && this.frameCount % 12 === 0) {
      if (Math.hypot(focusX - LAKE_CENTER.x, focusZ - LAKE_CENTER.z) < LAKE_RADIUS) {
        this.spawnRipple(focusX, focusZ, 1.15);
      }
    }

    // Only render planar reflection pass on High preset when near the lake (throttled every 2nd frame)
    if (this.planarEnabled && this.frameCount % 2 === 0) {
      const dist = Math.hypot(
        mainCamera.position.x - LAKE_CENTER.x,
        mainCamera.position.z - LAKE_CENTER.z
      );
      if (dist < 160) {
        this.mesh.visible = false;
        this.reflectCam.copy(mainCamera);
        this.reflectCam.position.y = -mainCamera.position.y - 0.7;
        this.reflectCam.lookAt(LAKE_CENTER.x, -0.35, LAKE_CENTER.z);
        this.reflectCam.updateMatrixWorld();

        const prevTarget = renderer.getRenderTarget();
        renderer.setRenderTarget(this.reflectionTarget);
        renderer.clear();
        renderer.render(scene, this.reflectCam);
        renderer.setRenderTarget(prevTarget);
        this.mesh.visible = true;
      }
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.mesh);
    this.geo.dispose();
    this.mat.dispose();
    this.reflectionTarget.dispose();
  }
}
