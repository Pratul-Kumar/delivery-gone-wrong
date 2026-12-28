import * as THREE from 'three';

export class WorldMarkers {
  private readonly group = new THREE.Group();
  private readonly ringMesh: THREE.Mesh;
  private readonly beamMesh: THREE.Mesh;
  private readonly leftPillar: THREE.Mesh;
  private readonly rightPillar: THREE.Mesh;
  private readonly crossbar: THREE.Mesh;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly beamMat: THREE.MeshBasicMaterial;
  private readonly archMat: THREE.MeshStandardMaterial;

  private readonly bonusGroup = new THREE.Group();
  private readonly bonusRingMesh: THREE.Mesh;
  private readonly bonusRingMat: THREE.MeshBasicMaterial;

  private readonly routeLine: THREE.Line;
  private readonly routeGeo: THREE.BufferGeometry;
  private readonly routeMat: THREE.LineBasicMaterial;
  private readonly routeDots: THREE.InstancedMesh;
  private readonly dotGeo: THREE.CircleGeometry;
  private readonly dotMat: THREE.MeshBasicMaterial;
  private readonly dotMatrix = new THREE.Matrix4();

  private readonly ringGeo: THREE.RingGeometry;
  private readonly beamGeo: THREE.CylinderGeometry;
  private readonly pillarGeo: THREE.CylinderGeometry;
  private readonly crossbarGeo: THREE.BoxGeometry;
  private elapsed = 0;

  constructor(scene: THREE.Scene) {
    this.ringGeo = new THREE.RingGeometry(2.6, 3.6, 28);
    this.ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    this.ringMesh = new THREE.Mesh(this.ringGeo, this.ringMat);

    this.beamGeo = new THREE.CylinderGeometry(0.55, 1.15, 34, 12, 1, true);
    this.beamMat = new THREE.MeshBasicMaterial({
      color: '#F5B942',
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.beamMesh = new THREE.Mesh(this.beamGeo, this.beamMat);
    this.beamMesh.position.y = 17;

    // Visible Checkpoint Archway
    this.archMat = new THREE.MeshStandardMaterial({
      color: '#F5B942',
      emissive: '#F5B942',
      emissiveIntensity: 0.95,
      roughness: 0.3,
    });
    this.pillarGeo = new THREE.CylinderGeometry(0.28, 0.34, 6.2, 10);
    this.crossbarGeo = new THREE.BoxGeometry(8.8, 0.65, 0.65);
    this.leftPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.leftPillar.position.set(-4.1, 3.1, 0);
    this.rightPillar = new THREE.Mesh(this.pillarGeo, this.archMat);
    this.rightPillar.position.set(4.1, 3.1, 0);
    this.crossbar = new THREE.Mesh(this.crossbarGeo, this.archMat);
    this.crossbar.position.set(0, 6.1, 0);

    this.group.add(this.ringMesh, this.beamMesh, this.leftPillar, this.rightPillar, this.crossbar);
    this.group.visible = false;
    scene.add(this.group);

    this.bonusRingMat = new THREE.MeshBasicMaterial({
      color: '#22C55E',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    this.bonusRingMesh = new THREE.Mesh(this.ringGeo, this.bonusRingMat);
    this.bonusGroup.add(this.bonusRingMesh);
    this.bonusGroup.visible = false;
    scene.add(this.bonusGroup);

    // Glowing 3D GPS Route Line & Ground Breadcrumbs
    this.routeGeo = new THREE.BufferGeometry();
    this.routeMat = new THREE.LineBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.95,
    });
    this.routeLine = new THREE.Line(this.routeGeo, this.routeMat);
    this.routeLine.frustumCulled = false;
    this.routeLine.visible = false;
    scene.add(this.routeLine);

    this.dotGeo = new THREE.CircleGeometry(0.65, 10);
    this.dotGeo.rotateX(-Math.PI / 2);
    this.dotMat = new THREE.MeshBasicMaterial({
      color: '#38BDF8',
      transparent: true,
      opacity: 0.85,
      side: THREE.DoubleSide,
    });
    this.routeDots = new THREE.InstancedMesh(this.dotGeo, this.dotMat, 80);
    this.routeDots.frustumCulled = false;
    this.routeDots.visible = false;
    scene.add(this.routeDots);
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
    this.archMat.color.set(colorHex);
    this.archMat.emissive.set(colorHex);
  }

  setBonusTarget(pos: { x: number; y: number; z: number } | null): void {
    if (!pos) {
      this.bonusGroup.visible = false;
      return;
    }
    this.bonusGroup.visible = true;
    this.bonusGroup.position.set(pos.x, pos.y + 0.12, pos.z);
  }

  setRoute(
    fromPos: { x: number; y: number; z: number } | null,
    waypoints: Array<[number, number, number]>
  ): void {
    if (!fromPos || waypoints.length === 0) {
      this.routeLine.visible = false;
      this.routeDots.visible = false;
      return;
    }

    const pts: THREE.Vector3[] = [new THREE.Vector3(fromPos.x, fromPos.y + 0.35, fromPos.z)];
    for (const wp of waypoints) {
      pts.push(new THREE.Vector3(wp[0], wp[1] + 0.35, wp[2]));
    }
    this.routeGeo.setFromPoints(pts);
    this.routeLine.visible = true;

    // Orient checkpoint archway toward incoming direction
    const targetWp = waypoints[0];
    if (targetWp) {
      const dx = targetWp[0] - fromPos.x;
      const dz = targetWp[2] - fromPos.z;
      if (dx * dx + dz * dz > 1) {
        this.group.rotation.y = Math.atan2(dx, dz);
      }
    }

    // Place glowing breadcrumb markers every ~10m along the route
    let dotCount = 0;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pts.length - 1 && dotCount < 80; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const segLen = a.distanceTo(b);
      const steps = Math.max(1, Math.floor(segLen / 10));
      for (let s = 1; s <= steps && dotCount < 80; s++) {
        tmp.lerpVectors(a, b, s / (steps + 1));
        this.dotMatrix.makeTranslation(tmp.x, tmp.y - 0.15, tmp.z);
        this.routeDots.setMatrixAt(dotCount, this.dotMatrix);
        dotCount++;
      }
    }
    this.routeDots.count = dotCount;
    this.routeDots.instanceMatrix.needsUpdate = true;
    this.routeDots.visible = dotCount > 0;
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
    scene.remove(this.routeLine);
    scene.remove(this.routeDots);
    this.ringGeo.dispose();
    this.beamGeo.dispose();
    this.pillarGeo.dispose();
    this.crossbarGeo.dispose();
    this.routeGeo.dispose();
    this.dotGeo.dispose();
    this.ringMat.dispose();
    this.beamMat.dispose();
    this.archMat.dispose();
    this.bonusRingMat.dispose();
    this.routeMat.dispose();
    this.dotMat.dispose();
  }
}
