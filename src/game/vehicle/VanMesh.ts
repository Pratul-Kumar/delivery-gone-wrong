import * as THREE from 'three';
import { getSignTexture } from '../engine/ProceduralTextures';

export interface VanWheelNode {
  steerPivot: THREE.Group;
  spinGroup: THREE.Group;
}

export class VanMesh {
  readonly root = new THREE.Group();
  readonly wheels: VanWheelNode[] = [];
  readonly strapsGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly brakeMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;

  constructor() {
    this.root.name = 'OopsExpressVan';

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const yellowMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#F5B942',
        roughness: 0.34,
        metalness: 0.16,
        clearcoat: 0.85,
      })
    );
    const blueTrimMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#2E5E8C', roughness: 0.42, metalness: 0.25 })
    );
    const bedMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.9 })
    );
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#1F2D3D', roughness: 0.15, metalness: 0.45 })
    );
    const bumperMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.8 })
    );
    this.brakeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#991B1B', emissive: '#EF4444', emissiveIntensity: 0.3 })
    );
    this.headlightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#FEF9C3', emissive: '#FDE047', emissiveIntensity: 1.4 })
    );

    // Lower chassis skirt
    const chassis = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.56, 4.48)), yellowMat);
    chassis.position.set(0, 0.64, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.root.add(chassis);

    // Racing stripe
    const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.32, 0.58, 4.52)), blueTrimMat);
    stripe.position.set(0, 0.65, 0);
    this.root.add(stripe);

    // Forward cab
    const cab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 1.05, 1.75)), yellowMat);
    cab.position.set(0, 1.42, 1.18);
    cab.castShadow = true;
    cab.receiveShadow = true;
    this.root.add(cab);

    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.72, 0.64, 0.12)), glassMat);
    windshield.position.set(0, 1.52, 2.04);
    windshield.rotation.x = -0.14;
    this.root.add(windshield);

    // OOPS EXPRESS rooftop sign
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: getSignTexture('OOPS EXPRESS', '#2E5E8C', '#FACC15'),
        roughness: 0.45,
      })
    );
    const roofSign = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.42, 0.34, 0.46)), signMat);
    roofSign.position.set(0, 2.12, 1.15);
    this.root.add(roofSign);

    // Open rear cargo bed & side rails
    const bedFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.1, 2.4)), bedMat);
    bedFloor.position.set(0, 0.94, -0.92);
    bedFloor.receiveShadow = true;
    this.root.add(bedFloor);

    const railGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.54, 2.42));
    const leftRail = new THREE.Mesh(railGeo, yellowMat);
    leftRail.position.set(-0.94, 1.24, -0.92);
    const rightRail = new THREE.Mesh(railGeo, yellowMat);
    rightRail.position.set(0.94, 1.24, -0.92);
    const tailgate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.44, 0.12)), blueTrimMat);
    tailgate.position.set(0, 1.18, -2.14);
    this.root.add(leftRail, rightRail, tailgate);

    // Orange elastic cargo straps across bed
    const strapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#EA580C', roughness: 0.55 }));
    const strapGeo = trackGeo(new THREE.BoxGeometry(1.82, 0.05, 0.08));
    for (const rotY of [0.34, -0.34]) {
      const s = new THREE.Mesh(strapGeo, strapMat);
      s.position.set(0, 1.42, -0.95);
      s.rotation.y = rotY;
      this.strapsGroup.add(s);
    }
    this.strapsGroup.visible = false;
    this.root.add(this.strapsGroup);

    // Bumpers & lights
    const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.08, 0.24, 0.2)), bumperMat);
    frontBumper.position.set(0, 0.44, 2.28);
    const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.08, 0.24, 0.2)), bumperMat);
    rearBumper.position.set(0, 0.44, -2.28);
    this.root.add(frontBumper, rearBumper);

    const lampGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.2, 0.1));
    for (const sx of [-0.72, 0.72]) {
      const hl = new THREE.Mesh(lampGeo, this.headlightMat);
      hl.position.set(sx, 0.74, 2.24);
      const tl = new THREE.Mesh(lampGeo, this.brakeMat);
      tl.position.set(sx, 0.74, -2.24);
      this.root.add(hl, tl);
    }

    // 4 Articulated Wheels (steerPivot -> spinGroup -> tire + rim)
    const tireGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 18));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 12));
    rimGeo.rotateZ(Math.PI / 2);
    const lugGeo = trackGeo(new THREE.BoxGeometry(0.31, 0.08, 0.38));
    const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: '#18181B', roughness: 0.9 }));
    const rimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#CBD5E1', roughness: 0.3, metalness: 0.65 }));

    const coords: Array<[number, number]> = [
      [-0.92, 1.46],
      [0.92, 1.46],
      [-0.92, -1.36],
      [0.92, -1.36],
    ];
    for (const [wx, wz] of coords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, 0.38, wz);
      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, rimMat);
      const spoke = new THREE.Mesh(lugGeo, rimMat);
      spinGroup.add(tire, rim, spoke);
      steerPivot.add(spinGroup);
      this.root.add(steerPivot);
      this.wheels.push({ steerPivot, spinGroup });
    }
  }

  setLights(braking: boolean, _honking: boolean): void {
    this.brakeMat.emissiveIntensity = braking ? 2.4 : 0.3;
  }

  setCargoLoaded(hasCargo: boolean): void {
    this.strapsGroup.visible = hasCargo;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
