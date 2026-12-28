import * as THREE from 'three';

export interface PlayerAnimState {
  speed: number;
  maxRunSpeed: number;
  grounded: boolean;
  sprinting: boolean;
  carrying: boolean;
  dt: number;
}

export class PlayerMesh {
  readonly root = new THREE.Group();
  readonly bodyPivot = new THREE.Group();
  readonly headPivot = new THREE.Group();
  readonly leftArmPivot = new THREE.Group();
  readonly rightArmPivot = new THREE.Group();
  readonly leftLegPivot = new THREE.Group();
  readonly rightLegPivot = new THREE.Group();
  readonly carrySocket = new THREE.Group();

  private walkPhase = 0;
  private idlePhase = 0;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.root.name = 'OopsPlayer';
    this.root.add(this.bodyPivot);

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const uniformBlue = trackMat(new THREE.MeshStandardMaterial({ color: '#4E9ED8', roughness: 0.7 }));
    const accentYellow = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.6 }));
    const pantsDark = trackMat(new THREE.MeshStandardMaterial({ color: '#2B3A4A', roughness: 0.8 }));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F3C6A5', roughness: 0.65 }));
    const bootMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1F242B', roughness: 0.85 }));
    const eyeMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1B1F23', roughness: 0.4 }));

    // Torso & High-vis vest + belt
    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.56, 0.66, 0.34)), uniformBlue);
    torso.position.y = 1.08;
    torso.castShadow = true;
    this.bodyPivot.add(torso);

    const vest = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.59, 0.46, 0.37)), accentYellow);
    vest.position.y = 1.08;
    vest.castShadow = true;
    this.bodyPivot.add(vest);

    const stripeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.35 })
    );
    const reflectStripe = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.61, 0.07, 0.39)),
      stripeMat
    );
    reflectStripe.position.y = 1.02;
    this.bodyPivot.add(reflectStripe);

    const belt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.58, 0.09, 0.36)), bootMat);
    belt.position.y = 0.78;
    this.bodyPivot.add(belt);

    // Small courier satchel on back
    const satchel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.4, 0.42, 0.16)), pantsDark);
    satchel.position.set(0, 1.08, 0.23);
    satchel.castShadow = true;
    this.bodyPivot.add(satchel);

    // Head + Cap (character faces -Z locally)
    this.headPivot.position.set(0, 1.44, 0);
    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.42, 0.42)), skinMat);
    head.position.y = 0.22;
    head.castShadow = true;
    this.headPivot.add(head);

    for (const ex of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.06, 0.07, 0.05)), eyeMat);
      eye.position.set(ex, 0.25, -0.21);
      this.headPivot.add(eye);
    }

    const capDome = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.45, 0.15, 0.46)), accentYellow);
    capDome.position.set(0, 0.44, 0);
    capDome.castShadow = true;
    this.headPivot.add(capDome);

    const capPatch = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.08, 0.04)), uniformBlue);
    capPatch.position.set(0, 0.45, -0.23);
    this.headPivot.add(capPatch);

    const capVisor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.06, 0.22)), uniformBlue);
    capVisor.position.set(0, 0.39, -0.26);
    this.headPivot.add(capVisor);
    this.bodyPivot.add(this.headPivot);

    // Arms + Hands
    const armGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 0.18));
    const handGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.16, 0.16));

    this.leftArmPivot.position.set(-0.39, 1.34, 0);
    const leftArm = new THREE.Mesh(armGeo, uniformBlue);
    leftArm.position.y = -0.24;
    leftArm.castShadow = true;
    const leftHand = new THREE.Mesh(handGeo, skinMat);
    leftHand.position.y = -0.54;
    this.leftArmPivot.add(leftArm, leftHand);
    this.bodyPivot.add(this.leftArmPivot);

    this.rightArmPivot.position.set(0.39, 1.34, 0);
    const rightArm = new THREE.Mesh(armGeo, uniformBlue);
    rightArm.position.y = -0.24;
    rightArm.castShadow = true;
    const rightHand = new THREE.Mesh(handGeo, skinMat);
    rightHand.position.y = -0.54;
    this.rightArmPivot.add(rightArm, rightHand);
    this.bodyPivot.add(this.rightArmPivot);

    // Legs + Boots
    const legGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.56, 0.24));
    const bootGeo = trackGeo(new THREE.BoxGeometry(0.23, 0.18, 0.32));

    this.leftLegPivot.position.set(-0.15, 0.74, 0);
    const leftLeg = new THREE.Mesh(legGeo, pantsDark);
    leftLeg.position.y = -0.28;
    leftLeg.castShadow = true;
    const leftBoot = new THREE.Mesh(bootGeo, bootMat);
    leftBoot.position.set(0, -0.64, -0.04);
    leftBoot.castShadow = true;
    this.leftLegPivot.add(leftLeg, leftBoot);
    this.bodyPivot.add(this.leftLegPivot);

    this.rightLegPivot.position.set(0.15, 0.74, 0);
    const rightLeg = new THREE.Mesh(legGeo, pantsDark);
    rightLeg.position.y = -0.28;
    rightLeg.castShadow = true;
    const rightBoot = new THREE.Mesh(bootGeo, bootMat);
    rightBoot.position.set(0, -0.64, -0.04);
    rightBoot.castShadow = true;
    this.rightLegPivot.add(rightLeg, rightBoot);
    this.bodyPivot.add(this.rightLegPivot);

    // Carry socket in front of chest for packages (used in Phase 3+)
    this.carrySocket.position.set(0, 1.08, -0.55);
    this.bodyPivot.add(this.carrySocket);
  }

  updateAnimation(state: PlayerAnimState): void {
    const { speed, maxRunSpeed, grounded, sprinting, carrying, dt } = state;
    const moveRatio = Math.min(1, speed / Math.max(0.1, maxRunSpeed));

    if (!grounded) {
      // Airborne jump pose
      this.leftLegPivot.rotation.x = 0.45;
      this.rightLegPivot.rotation.x = -0.35;
      if (carrying) {
        this.leftArmPivot.rotation.x = -1.2;
        this.rightArmPivot.rotation.x = -1.2;
      } else {
        this.leftArmPivot.rotation.x = -0.9;
        this.rightArmPivot.rotation.x = -0.9;
      }
      this.bodyPivot.position.y = 0;
      return;
    }

    if (moveRatio > 0.08) {
      const freq = sprinting ? 13.5 : 9.5;
      this.walkPhase += dt * freq * (0.5 + 0.5 * moveRatio);
      const swing = Math.sin(this.walkPhase) * (sprinting ? 0.85 : 0.62) * moveRatio;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;

      if (carrying) {
        this.leftArmPivot.rotation.x = -1.25;
        this.rightArmPivot.rotation.x = -1.25;
        this.leftArmPivot.rotation.z = -0.15;
        this.rightArmPivot.rotation.z = 0.15;
      } else {
        this.leftArmPivot.rotation.x = -swing * 0.85;
        this.rightArmPivot.rotation.x = swing * 0.85;
        this.leftArmPivot.rotation.z = 0;
        this.rightArmPivot.rotation.z = 0;
      }

      this.bodyPivot.position.y = Math.abs(Math.sin(this.walkPhase)) * 0.07 * moveRatio;
      this.bodyPivot.rotation.x = sprinting ? -0.1 : -0.04;
      this.headPivot.rotation.y = Math.sin(this.walkPhase * 0.5) * 0.05;
    } else {
      this.idlePhase += dt * 2.4;
      const breathe = Math.sin(this.idlePhase);
      this.leftLegPivot.rotation.x *= 0.8;
      this.rightLegPivot.rotation.x *= 0.8;
      if (carrying) {
        this.leftArmPivot.rotation.x = -1.2;
        this.rightArmPivot.rotation.x = -1.2;
      } else {
        this.leftArmPivot.rotation.x = breathe * 0.04;
        this.rightArmPivot.rotation.x = -breathe * 0.04;
      }
      this.bodyPivot.position.y = breathe * 0.015;
      this.bodyPivot.rotation.x = 0;
      this.headPivot.rotation.y = Math.sin(this.idlePhase * 0.5) * 0.08;
    }
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
