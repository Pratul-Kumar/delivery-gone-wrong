import * as THREE from 'three';

export class PlayerMesh {
  readonly root = new THREE.Group();
  readonly bodyGroup = new THREE.Group();
  private readonly leftArm: THREE.Mesh;
  private readonly rightArm: THREE.Mesh;
  private readonly leftLeg: THREE.Mesh;
  private readonly rightLeg: THREE.Mesh;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.root.name = 'CourierPlayer';
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.7 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: '#2E5E8C', roughness: 0.8 }));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E0AC69', roughness: 0.7 }));
    const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E3A5F', roughness: 0.6 }));

    // Visual offset so capsule center (y=0, bottom at -0.82) puts boot soles cleanly at -0.82
    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.28)), shirtMat);
    torso.position.y = 0.04;
    torso.castShadow = true;

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 12, 10)), skinMat);
    head.position.y = 0.5;
    head.castShadow = true;

    const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 10)), hatMat);
    cap.position.y = 0.62;
    const brim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.04, 0.22)), hatMat);
    brim.position.set(0, 0.58, 0.14);

    const armGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.44, 0.14));
    this.leftArm = new THREE.Mesh(armGeo, shirtMat);
    this.leftArm.position.set(-0.32, 0.02, 0);
    this.rightArm = new THREE.Mesh(armGeo, shirtMat);
    this.rightArm.position.set(0.32, 0.02, 0);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.52, 0.18));
    this.leftLeg = new THREE.Mesh(legGeo, pantsMat);
    this.leftLeg.position.set(-0.12, -0.54, 0);
    this.rightLeg = new THREE.Mesh(legGeo, pantsMat);
    this.rightLeg.position.set(0.12, -0.54, 0);

    this.bodyGroup.add(torso, head, cap, brim, this.leftArm, this.rightArm, this.leftLeg, this.rightLeg);
    this.root.add(this.bodyGroup);
  }

  updateAnimation(walkPhase: number, moving: boolean, carrying: boolean): void {
    const amp = moving ? 0.55 : 0.0;
    const swing = Math.sin(walkPhase) * amp;
    this.leftLeg.rotation.x = swing;
    this.rightLeg.rotation.x = -swing;
    if (carrying) {
      this.leftArm.rotation.x = -0.9;
      this.rightArm.rotation.x = -0.9;
    } else {
      this.leftArm.rotation.x = -swing * 0.7;
      this.rightArm.rotation.x = swing * 0.7;
    }
    this.bodyGroup.position.y = moving ? Math.abs(Math.sin(walkPhase * 2)) * 0.055 : 0;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
