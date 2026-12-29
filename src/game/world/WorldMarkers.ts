import * as THREE from 'three';
import { getSurfaceHeightAt } from './oopsvilleMap';

function createChevronTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 64, 64);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(14, 46);
    ctx.lineTo(32, 18);
    ctx.lineTo(50, 46);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WorldMarkers {
  private readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly leftPillar: THREE.Mesh;
  private readonly rightPillar: THREE.Mesh;
  private readonly crossbar: THREE.Mesh;
  private readonly holoPlane: THREE.Mesh;
  private readonly beaconArrow: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly archMat: THREE.MeshStandardMaterial;
  private readonly holoMat: THREE.MeshBasicMaterial;

  private readonly bonusGroup = new THREE.Group();
  private readonly bonusRingMesh: THREE.Mesh;
  private readonly bonusArch: THREE.Mesh;
  private readonly bonusRingMat: THREE.MeshBasicMaterial;

  private readonly routeDots: THREE.InstancedMesh;
  private readonly dotGeo: THREE.PlaneGeometry;
  private readonly dotMat: THREE.MeshBasicMaterial;
  private readonly chevronTex: THREE.CanvasTexture;
  private readonly dotDummy = new THREE.Object3D();

  private readonly ringGeo: THREE.RingGeometry;
  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly pillarGeo: THREE.CylinderGeometry;
  private readonly crossbarGeo: THREE.BoxGeometry;
  private readonly holoGeo: THREE.PlaneGeometry;
  private readonly beaconGeo: THREE.ConeGeometry;
  private readonly bonusArchGeo: THREE.TorusGeometry;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.ringGeo = new THREE.RingGeometry(2.8, 3.8, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);

    this.beamGeo = new THREE.CylinderGeometry(0.45, 1.1, 34, 12, 1, true);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.position.y = 17;

    // Glowing holographic checkpoint arch
    this.archMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.holoGeo = new THREE.PlaneGeometry(9.0, 5.6);
    this.holoMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.holoPlane = new THREE.Mesh(this.holoGeo, this.holoMat);
    this.holoPlane.position.y = 3.0;

    this.pillarGeo = new THREE.CylinderGeometry(0.24, 0.3, 6.4, 10);
    this.crossbarGeo = new THREE.BoxGeometry(9.8, 0.48, 0.48);
    this.leftPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.leftPillar.position.set(-4.7, 3.2, 0);
    this.rightPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.rightPillar.position.set(4.7, 3.2, 0);
    this.crossbar = new THREE.Mesh(this.crossbarGeo, this.archMat);
    this.crossbar.position.set(0, 6.3, 0);

    // Floating directional 3D beacon cone above the checkpoint gate
    this.beaconGeo = new THREE.ConeGeometry(1.15, 2.3, 4);
    this.beaconArrow = new THREE.Mesh(this.beaconGeo, this.archMat);
    this.beaconArrow.position.set(0, 8.8, 0);
    this.beaconArrow.rotation.x = Math.PI;

    this.group.add(
      this.ringMesh,
      this.beamMesh,
      this.leftPillar,
      this.rightPillar,
      this.crossbar,
      this.holoPlane,
      this.beaconArrow
    );
    this.group.visible = false;
    scene.add(this.group);

    // Bonus time gate arch (+Time)
    this.bonusRingMat = new THREE.MeshBasicMaterial({
      color: '#22C55E',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.bonusRingMesh = new THREE.Mesh(this.ringGeo, this.bonusRingMat);
    this.bonusArchGeo = new THREE.TorusGeometry(3.8, 0.24, 8, 24, Math.PI);
    const bonusMat = new THREE.MeshStandardMaterial({
      color: '#22C55E',
      emissive: '#22C55E',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    this.bonusArch = new THREE.Mesh(this.bonusArchGeo, bonusMat);
    this.bonusArch.position.y = 0.2;
    this.bonusGroup.add(this.bonusRingMesh, this.bonusArch);
    this.bonusGroup.visible = false;
    scene.add(this.bonusGroup);

    // Directional glowing ground chevron route strip
    this.chevronTex = createChevronTexture();
    this.dotGeo = new THREE.PlaneGeometry(2.2, 2.2);
    this.dotGeo.rotateX(-Math.PI / 2);
    this.dotMat = new THREE.MeshBasicMaterial({
      map: this.chevronTex,
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.routeDots = new THREE.InstancedMesh(this.dotGeo, this.dotMat, 120);
    this.routeDots.frustumCulled = false;
    this.routeDots.visible = false;
    scene.add(this.routeDots);
  }

  setTarget(pos: { x: number; y: number; z: number } | null, color = '#F5B942'): void {
    if (!pos) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    const groundY = getSurfaceHeightAt(pos.x, pos.z);
    this.group.position.set(pos.x, Math.max(pos.y, groundY) + 0.08, pos.z);
    this.ringMat.color.set(color);
    this.beamMat.color.set(color);
    this.archMat.color.set(color);
    this.archMat.emissive.set(color);
    this.holoMat.color.set(color);
  }

  setBonusTarget(pos: { x: number; y: number; z: number } | null): void {
    if (!pos) {
      this.bonusGroup.visible = false;
      return;
    }
    this.bonusGroup.visible = true;
    const groundY = getSurfaceHeightAt(pos.x, pos.z);
    this.bonusGroup.position.set(pos.x, Math.max(pos.y, groundY) + 0.1, pos.z);
  }

  setRoute(
    fromPos: { x: number; y: number; z: number } | null,
    waypoints: Array<[number, number, number]>
  ): void {
    if (!fromPos || waypoints.length === 0) {
      this.routeDots.visible = false;
      return;
    }

    const pts: THREE.Vector3[] = [new THREE.Vector3(fromPos.x, fromPos.y + 0.14, fromPos.z)];
    for (const wp of waypoints) {
      pts.push(new THREE.Vector3(wp[0], wp[1] + 0.14, wp[2]));
    }

    const targetWp = waypoints[0];
    if (targetWp) {
      const dx = targetWp[0] - fromPos.x;
      const dz = targetWp[2] - fromPos.z;
      if (dx * dx + dz * dz > 1) {
        this.group.rotation.y = Math.atan2(dx, dz);
      }
    }

    let dotCount = 0;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pts.length - 1 && dotCount < 120; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const segLen = a.distanceTo(b);
      const yaw = Math.atan2(b.x - a.x, b.z - a.z);
      const steps = Math.max(1, Math.floor(segLen / 12));
      for (let s = 1; s <= steps && dotCount < 120; s++) {
        const t = s / (steps + 1);
        if (i === 0 && t * segLen < 7.5) continue;
        tmp.lerpVectors(a, b, t);
        const surfY = getSurfaceHeightAt(tmp.x, tmp.z);
        this.dotDummy.position.set(tmp.x, Math.max(tmp.y, surfY) + 0.28, tmp.z);
        this.dotDummy.rotation.set(0, yaw, 0);
        this.dotDummy.updateMatrix();
        this.routeDots.setMatrixAt(dotCount, this.dotDummy.matrix);
        dotCount++;
      }
    }
    this.routeDots.count = dotCount;
    this.routeDots.instanceMatrix.needsUpdate = true;
    this.routeDots.visible = dotCount > 0;
  }

  update(dt: number): void {
    this.elapsed += dt;
    const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
    if (this.group.visible) {
      this.ringMesh.scale.set(pulse, 1, pulse);
      this.beamMesh.rotation.y += dt * 1.2;
      this.beaconArrow.position.y = 8.8 + Math.sin(this.elapsed * 4.0) * 0.65;
      this.beaconArrow.rotation.y += dt * 2.2;
    }
    if (this.bonusGroup.visible) {
      this.bonusRingMesh.scale.set(pulse * 0.9, 1, pulse * 0.9);
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    scene.remove(this.bonusGroup);
    scene.remove(this.routeDots);
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.pillarGeo.dispose();
    this.crossbarGeo.dispose();
    this.holoGeo.dispose();
    this.beaconGeo.dispose();
    this.bonusArchGeo.dispose();
    this.dotGeo.dispose();
    this.chevronTex.dispose();
    this.ringMat.dispose();
    this.beamMat.dispose();
    this.archMat.dispose();
    this.holoMat.dispose();
    this.bonusRingMat.dispose();
    this.dotMat.dispose();
  }
}
