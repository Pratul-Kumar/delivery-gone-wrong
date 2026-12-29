import * as THREE from 'three';
import { getSurfaceHeightAt } from './oopsvilleMap';

export class WorldMarkers {
  private readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly leftPillar: THREE.Mesh;
  private readonly rightPillar: THREE.Mesh;
  private readonly crossbar: THREE.Mesh;
  private readonly beaconArrow: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly archMat: THREE.MeshStandardMaterial;

  private readonly bonusGroup = new THREE.Group();
  private readonly bonusArch: THREE.Mesh;
  private readonly bonusMat: THREE.MeshStandardMaterial;

  private readonly routeChevrons: THREE.InstancedMesh;
  private readonly chevronGeo: THREE.BoxGeometry;
  private readonly chevronMat: THREE.MeshBasicMaterial;
  private readonly dummy = new THREE.Object3D();

  private readonly ringGeo: THREE.RingGeometry;
  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly pillarGeo: THREE.CylinderGeometry;
  private readonly crossbarGeo: THREE.BoxGeometry;
  private readonly beaconGeo: THREE.ConeGeometry;
  private readonly bonusGeo: THREE.TorusGeometry;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.ringGeo = new THREE.RingGeometry(3.0, 4.2, 28);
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
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.position.y = 17;

    this.archMat = new THREE.MeshStandardMaterial({
      color: '#38BDF8',
      emissive: '#38BDF8',
      emissiveIntensity: 1.4,
      roughness: 0.25,
    });
    this.pillarGeo = new THREE.CylinderGeometry(0.26, 0.32, 6.4, 10);
    this.crossbarGeo = new THREE.BoxGeometry(10.0, 0.48, 0.48);
    this.leftPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.leftPillar.position.set(-4.8, 3.2, 0);
    this.rightPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.rightPillar.position.set(4.8, 3.2, 0);
    this.crossbar = new THREE.Mesh(this.crossbarGeo, this.archMat);
    this.crossbar.position.set(0, 6.3, 0);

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
      this.beaconArrow
    );
    this.group.visible = false;
    scene.add(this.group);

    this.bonusGeo = new THREE.TorusGeometry(4.2, 0.28, 10, 28, Math.PI);
    this.bonusMat = new THREE.MeshStandardMaterial({
      color: '#22C55E',
      emissive: '#22C55E',
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    this.bonusArch = new THREE.Mesh(this.bonusGeo, this.bonusMat);
    this.bonusGroup.add(this.bonusArch);
    this.bonusGroup.visible = false;
    scene.add(this.bonusGroup);

    this.chevronGeo = new THREE.BoxGeometry(1.1, 0.06, 2.2);
    this.chevronMat = new THREE.MeshBasicMaterial({ color: '#38BDF8', transparent: true, opacity: 0.85 });
    this.routeChevrons = new THREE.InstancedMesh(this.chevronGeo, this.chevronMat, 14);
    this.routeChevrons.count = 0;
    this.routeChevrons.frustumCulled = false;
    scene.add(this.routeChevrons);
  }

  setTarget(
    pos: [number, number, number] | null,
    mode: 'pickup' | 'destination' | 'checkpoint' = 'checkpoint',
    fromPos?: [number, number, number],
    bonusPos?: [number, number, number] | null
  ): void {
    if (!pos) {
      this.group.visible = false;
      this.bonusGroup.visible = false;
      this.routeChevrons.count = 0;
      return;
    }

    const col = mode === 'destination' ? '#22C55E' : '#FACC15';
    this.ringMat.color.set(col);
    this.beamMat.color.set(col);
    this.archMat.color.set(col);
    this.archMat.emissive.set(col);

    const groundY = Math.max(pos[1], getSurfaceHeightAt(pos[0], pos[2]));
    this.group.position.set(pos[0], groundY + 0.08, pos[2]);
    if (fromPos) {
      this.group.rotation.y = Math.atan2(pos[0] - fromPos[0], pos[2] - fromPos[2]);
    }
    this.group.visible = true;

    if (bonusPos) {
      const by = Math.max(bonusPos[1], getSurfaceHeightAt(bonusPos[0], bonusPos[2]));
      this.bonusGroup.position.set(bonusPos[0], by + 0.1, bonusPos[2]);
      if (fromPos) {
        this.bonusGroup.rotation.y = Math.atan2(bonusPos[0] - fromPos[0], bonusPos[2] - fromPos[2]);
      }
      this.bonusGroup.visible = true;
    } else {
      this.bonusGroup.visible = false;
    }

    if (fromPos) {
      const dx = pos[0] - fromPos[0];
      const dz = pos[2] - fromPos[2];
      const dist = Math.hypot(dx, dz);
      const count = Math.min(14, Math.max(0, Math.floor(dist / 12) - 1));
      const yaw = Math.atan2(dx, dz);
      for (let i = 0; i < count; i++) {
        const frac = (i + 1) / (count + 1);
        const cx = fromPos[0] + dx * frac;
        const cz = fromPos[2] + dz * frac;
        const cy = getSurfaceHeightAt(cx, cz) + 0.14;
        this.dummy.position.set(cx, cy, cz);
        this.dummy.rotation.set(0, yaw, 0);
        this.dummy.scale.set(1, 1, 1);
        this.dummy.updateMatrix();
        this.routeChevrons.setMatrixAt(i, this.dummy.matrix);
      }
      this.routeChevrons.count = count;
      this.routeChevrons.instanceMatrix.needsUpdate = true;
    } else {
      this.routeChevrons.count = 0;
    }
  }

  update(dt: number): void {
    this.elapsed += dt;
    if (this.group.visible) {
      const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.08;
      this.ringMesh.scale.setScalar(pulse);
      this.beaconArrow.position.y = 8.8 + Math.sin(this.elapsed * 5.5) * 0.45;
      this.beaconArrow.rotation.y = this.elapsed * 2.4;
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group, this.bonusGroup, this.routeChevrons);
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.pillarGeo.dispose();
    this.crossbarGeo.dispose();
    this.beaconGeo.dispose();
    this.bonusGeo.dispose();
    this.chevronGeo.dispose();
    this.ringMat.dispose();
    this.beamMat.dispose();
    this.archMat.dispose();
    this.bonusMat.dispose();
    this.chevronMat.dispose();
  }
}
