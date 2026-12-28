import * as THREE from 'three';

export interface WheelVisual {
  steerPivot: THREE.Group;
  spinGroup: THREE.Group;
}

export class VanMesh {
  readonly root = new THREE.Group();
  readonly chassisGroup = new THREE.Group();
  readonly wheels: WheelVisual[] = [];
  private readonly brakeLightMat: THREE.MeshStandardMaterial;
  private readonly headlightMat: THREE.MeshStandardMaterial;
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor() {
    this.root.name = 'OopsExpressVan';
    this.root.add(this.chassisGroup);

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const yellowMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.5 }));
    const blueMat = trackMat(new THREE.MeshStandardMaterial({ color: '#4E9ED8', roughness: 0.55 }));
    const darkTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.75 }));
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#9BD5F7', roughness: 0.2, metalness: 0.15 })
    );
    const floorMat = trackMat(new THREE.MeshStandardMaterial({ color: '#58626E', roughness: 0.85 }));
    const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: '#1E2329', roughness: 0.9 }));
    const hubMat = trackMat(new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.45 }));

    this.brakeLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D63B2F',
        emissive: '#F16B59',
        emissiveIntensity: 0.25,
        roughness: 0.4,
      })
    );
    this.headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFF9D6',
        emissive: '#FFE885',
        emissiveIntensity: 0.7,
        roughness: 0.3,
      })
    );

    // Lower underbody frame
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.28, 4.4)), darkTrimMat);
    frame.position.set(0, 0.22, 0);
    frame.castShadow = true;
    this.chassisGroup.add(frame);

    // Front Cab (+Z is forward)
    const cabLower = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.98, 0.8, 1.55)), yellowMat);
    cabLower.position.set(0, 0.72, 1.48);
    cabLower.castShadow = true;
    cabLower.receiveShadow = true;
    this.chassisGroup.add(cabLower);

    // Front Nose / Hood
    const hood = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.9, 0.56, 0.68)), blueMat);
    hood.position.set(0, 0.6, 2.02);
    hood.castShadow = true;
    this.chassisGroup.add(hood);

    // Cab Upper & Windshield
    const cabUpper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 0.78, 1.15)), yellowMat);
    cabUpper.position.set(0, 1.48, 1.24);
    cabUpper.castShadow = true;
    this.chassisGroup.add(cabUpper);

    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.58, 0.12)), glassMat);
    windshield.position.set(0, 1.48, 1.82);
    windshield.rotation.x = -0.18;
    this.chassisGroup.add(windshield);

    // Side Cab Windows + Mirrors
    for (const side of [-1, 1]) {
      const sideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.52, 0.78)), glassMat);
      sideWin.position.set(side * 0.94, 1.48, 1.26);
      this.chassisGroup.add(sideWin);

      const mirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.12)), darkTrimMat);
      mirror.position.set(side * 1.07, 1.25, 1.68);
      this.chassisGroup.add(mirror);
    }

    // Cab Roof Sign ("OOPS")
    const roofBeacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.24, 0.36)), blueMat);
    roofBeacon.position.set(0, 1.99, 1.3);
    roofBeacon.castShadow = true;
    this.chassisGroup.add(roofBeacon);

    // Headlights & Front Bumper
    const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.22, 0.2)), darkTrimMat);
    frontBumper.position.set(0, 0.3, 2.34);
    this.chassisGroup.add(frontBumper);

    for (const side of [-0.66, 0.66]) {
      const headLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.3, 0.2, 0.08)), this.headlightMat);
      headLight.position.set(side, 0.64, 2.35);
      this.chassisGroup.add(headLight);
    }

    // Open-Top Cargo Bay (z = -2.22 .. +0.68)
    const cargoFloor = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.14, 2.88)), floorMat);
    cargoFloor.position.set(0, 0.4, -0.78);
    cargoFloor.receiveShadow = true;
    this.chassisGroup.add(cargoFloor);

    // Cargo Side Walls & Blue Branding Stripes
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 1.15, 2.88)), yellowMat);
      wall.position.set(side * 0.94, 1.02, -0.78);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.chassisGroup.add(wall);

      const stripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.14, 0.22, 2.7)), blueMat);
      stripe.position.set(side * 0.94, 0.92, -0.78);
      this.chassisGroup.add(stripe);
    }

    // Cargo Front Bulkhead (behind cab)
    const bulkhead = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.88, 1.25, 0.12)), yellowMat);
    bulkhead.position.set(0, 1.05, 0.62);
    bulkhead.castShadow = true;
    this.chassisGroup.add(bulkhead);

    // Rear Tailgate Lip + Rear Bumper + Tail Lights
    const tailgate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.28, 0.12)), blueMat);
    tailgate.position.set(0, 0.56, -2.18);
    tailgate.castShadow = true;
    this.chassisGroup.add(tailgate);

    const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.04, 0.22, 0.18)), darkTrimMat);
    rearBumper.position.set(0, 0.28, -2.28);
    this.chassisGroup.add(rearBumper);

    for (const side of [-0.74, 0.74]) {
      const tailLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.18, 0.08)), this.brakeLightMat);
      tailLight.position.set(side, 0.58, -2.25);
      this.chassisGroup.add(tailLight);
    }

    // Top cross-bars for stylized van silhouette without blocking camera visibility into cargo
    const archBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.12, 0.16)), blueMat);
    archBar.position.set(0, 1.62, -2.15);
    this.chassisGroup.add(archBar);

    // 4 Wheel Visuals (created at root level, positioned in world/local each step)
    const tireGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 14));
    tireGeo.rotateZ(Math.PI / 2);
    const hubGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 10));
    hubGeo.rotateZ(Math.PI / 2);

    for (let i = 0; i < 4; i++) {
      const steerPivot = new THREE.Group();
      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const hub = new THREE.Mesh(hubGeo, hubMat);
      spinGroup.add(tire, hub);
      steerPivot.add(spinGroup);
      this.chassisGroup.add(steerPivot);
      this.wheels.push({ steerPivot, spinGroup });
    }
  }

  setLights(braking: boolean, hornFlash: boolean): void {
    this.brakeLightMat.emissiveIntensity = braking ? 2.1 : 0.25;
    this.headlightMat.emissiveIntensity = hornFlash ? 2.4 : 0.7;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
