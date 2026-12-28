import * as THREE from 'three';

export class WorldMarkers {
  private readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly ringGeo: THREE.RingGeometry;
  private readonly beamGeo: THREE.CylinderGeometry;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.ringGeo = new THREE.RingGeometry(1.5, 2.0, 24);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);

    this.beamGeo = new THREE.CylinderGeometry(0.28, 0.55, 16, 10, 1, true);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.position.y = 8;

    this.group.add(this.ringMesh, this.beamMesh);
    this.group.visible = false;
    scene.add(this.group);
  }

  setTarget(pos: { x: number; y: number; z: number } | null, colorHex = '#F5B942'): void {
    if (!pos) {
      this.group.visible = false;
      return;
    }
    this.group.visible = true;
    this.group.position.set(pos.x, pos.y + 0.08, pos.z);
    this.ringMat.color.set(colorHex);
    this.beamMat.color.set(colorHex);
  }

  update(dt: number): void {
    if (!this.group.visible) return;
    this.elapsed += dt;
    const pulse = 1 + Math.sin(this.elapsed * 4.5) * 0.1;
    this.ringMesh.scale.set(pulse, 1, pulse);
    this.beamMesh.rotation.y += dt * 1.2;
  }

  dispose(scene: THREE.Scene): void {
    scene.remove(this.group);
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.ringMat.dispose();
    this.beamMat.dispose();
  }
}
