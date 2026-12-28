import * as THREE from 'three';

export interface NpcColors {
  shirt: string;
  pants: string;
  hat?: string;
}

export class NpcMesh {
  readonly root = new THREE.Group();
  readonly leftArm = new THREE.Group();
  readonly rightArm = new THREE.Group();
  readonly leftLeg = new THREE.Group();
  readonly rightLeg = new THREE.Group();
  readonly head = new THREE.Group();

  private phase = Math.random() * Math.PI * 2;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(colors: NpcColors) {
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.shirt, roughness: 0.75 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.pants, roughness: 0.85 }));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F2C19E', roughness: 0.7 }));

    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.5, 0.62, 0.3)), shirtMat);
    torso.position.y = 1.04;
    torso.castShadow = true;
    this.root.add(torso);

    this.head.position.set(0, 1.4, 0);
    const headBox = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.38, 0.38, 0.38)), skinMat);
    headBox.position.y = 0.2;
    this.head.add(headBox);

    const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1B1F23', roughness: 0.4 }));
    const eyeGeo = trackGeo(new THREE.BoxGeometry(0.05, 0.06, 0.04));
    for (const ex of [-0.09, 0.09]) {
      const eye = new THREE.Mesh(eyeGeo, eyeMat);
      eye.position.set(ex, 0.22, 0.19);
      this.head.add(eye);
    }

    if (colors.hat) {
      const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: colors.hat, roughness: 0.7 }));
      const hat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.44, 0.14, 0.44)), hatMat);
      hat.position.y = 0.42;
      this.head.add(hat);
    }
    this.root.add(this.head);

    const armGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.5, 0.16));
    this.leftArm.position.set(-0.35, 1.3, 0);
    const lArmMesh = new THREE.Mesh(armGeo, shirtMat);
    lArmMesh.position.y = -0.22;
    this.leftArm.add(lArmMesh);

    this.rightArm.position.set(0.35, 1.3, 0);
    const rArmMesh = new THREE.Mesh(armGeo, shirtMat);
    rArmMesh.position.y = -0.22;
    this.rightArm.add(rArmMesh);
    this.root.add(this.leftArm, this.rightArm);

    const legGeo = trackGeo(new THREE.BoxGeometry(0.2, 0.68, 0.2));
    this.leftLeg.position.set(-0.14, 0.7, 0);
    const lLegMesh = new THREE.Mesh(legGeo, pantsMat);
    lLegMesh.position.y = -0.34;
    this.leftLeg.add(lLegMesh);

    this.rightLeg.position.set(0.14, 0.7, 0);
    const rLegMesh = new THREE.Mesh(legGeo, pantsMat);
    rLegMesh.position.y = -0.34;
    this.rightLeg.add(rLegMesh);
    this.root.add(this.leftLeg, this.rightLeg);
  }

  animate(dt: number, state: 'idle' | 'walk' | 'react' | 'chase'): void {
    if (state === 'walk' || state === 'chase') {
      const freq = state === 'chase' ? 12 : 7.5;
      this.phase += dt * freq;
      const swing = Math.sin(this.phase) * (state === 'chase' ? 0.75 : 0.48);
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = state === 'chase' ? -1.4 + swing * 0.4 : -swing * 0.7;
      this.rightArm.rotation.x = state === 'chase' ? -1.4 - swing * 0.4 : swing * 0.7;
      this.head.rotation.z = 0;
    } else if (state === 'react') {
      this.phase += dt * 11;
      const wave = Math.sin(this.phase);
      this.leftArm.rotation.x = -2.3 + wave * 0.35;
      this.rightArm.rotation.x = -2.3 - wave * 0.35;
      this.leftLeg.rotation.x = 0;
      this.rightLeg.rotation.x = 0;
      this.head.rotation.z = wave * 0.14;
    } else {
      this.phase += dt * 2.2;
      this.leftLeg.rotation.x *= 0.85;
      this.rightLeg.rotation.x *= 0.85;
      this.leftArm.rotation.x = Math.sin(this.phase) * 0.06;
      this.rightArm.rotation.x = -Math.sin(this.phase) * 0.06;
      this.head.rotation.z = 0;
    }
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
