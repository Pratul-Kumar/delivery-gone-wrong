import * as THREE from 'three';

export class WorldMarkers {
  private readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;

  private readonly bonusGroup = new THREE.Group();
  private readonly bonusRingMesh: THREE.Mesh;
  private readonly bonusRingMat: THREE.MeshBasicMaterial;

  private readonly ringGeo: THREE.RingGeometry;
  private readonly beamGeo: THREE.CylinderGeometry;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.ringGeo = new THREE.RingGeometry(2.2, 3.1, 24);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);

    this.beamGeo = new THREE.CylinderGeometry(0.42, 0.95, 28, 12, 1, true);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.position.y = 14;

    this.group.add(this.ringMesh, this.beamMesh);
    this.group.visible = false;
    scene.add(this.group);

    this.bonusRingMat = new THREE.MeshBasicMaterial({
      color: '#22C55E',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.bonusRingMesh = new THREE.Mesh(this.ringGeo, this.bonusRingMat);
    this.bonusGroup.add(this.bonusRingMesh);
    this.bonusGroup.visible = false;
    scene.add(this.bonusGroup);
  }

  setTarget(pos: { x: number; y: number; z: number } | null, colorHex = '#F5B942'): void {
    if (!pos) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.group.position.set(pos.x, pos.y + 0.1, pos.z);
    this.ringMat.color.set(colorHex);
    this.beamMat.color.set(colorHex);
  }

  setBonusTarget(pos: { x: number; y: number; z: number } | null): void {
    if (!pos) {
      this.bonusGroup.visible = false;
      return;
    }
    this.bonusGroup.visible = true;
    this.bonusGroup.position.set(pos.x, pos.y + 0.12, pos.z);
  }

  update(dt: number): void {
    this.elapsed += dt;
    const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.12;
    if (this.group.visible) {
      this.ringMesh.scale.set(pulse, 1, pulse);
      this.beamMesh.rotation.y += dt * 1.2;
    }
    if (this.bonusGroup.visible) {
      this.bonusRingMesh.scale.set(pulse * 0.9, 1, pulse * 0.9);
    }
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    scene.remove(this.bonusGroup);
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.ringMat.dispose();
    this.beamMat.dispose();
    this.bonusRingMat.dispose();
  }
}
