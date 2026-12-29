import * as THREE from 'three';
import {
  getCarFlakeNormalMap,
  getCargoBedRibTexture,
  getSignTexture,
  getTireTreadTexture,
  getVanPanelTexture,
} from '../engine/ProceduralTextures';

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

    const panelTex = getVanPanelTexture('#F5B942', '#4E9ED8');
    const flakeNormal = getCarFlakeNormalMap();
    const yellowMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        map: panelTex,
        roughness: 0.34,
        metalness: 0.24,
        clearcoat: 1.0,
        clearcoatRoughness: 0.12,
        clearcoatNormalMap: flakeNormal,
        clearcoatNormalScale: new THREE.Vector2(0.18, 0.18),
        envMapIntensity: 1.25,
      })
    );
    const blueMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: '#4E9ED8',
        roughness: 0.36,
        metalness: 0.28,
        clearcoat: 1.0,
        clearcoatRoughness: 0.14,
        clearcoatNormalMap: flakeNormal,
        clearcoatNormalScale: new THREE.Vector2(0.16, 0.16),
        envMapIntensity: 1.25,
      })
    );
    const darkTrimMat = trackMat(new THREE.MeshStandardMaterial({ color: '#222B36', roughness: 0.72 }));
    const chromeMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#D7E0E8', roughness: 0.3, metalness: 0.45 })
    );
    const glassMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#9BD5F7', roughness: 0.18, metalness: 0.2 })
    );
    const floorMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: getCargoBedRibTexture(),
        roughness: 0.82,
        metalness: 0.15,
      })
    );
    const tireMat = trackMat(
      new THREE.MeshStandardMaterial({ map: getTireTreadTexture(), roughness: 0.88 })
    );
    const hubMat = trackMat(
      new THREE.MeshStandardMaterial({ color: '#F5B942', roughness: 0.38, metalness: 0.25 })
    );
    const signMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: getSignTexture('OOPS EXPRESS', '#2E5E8C', '#F5B942'),
        roughness: 0.45,
      })
    );

    this.brakeLightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#D63B2F',
        emissive: '#F16B59',
        emissiveIntensity: 0.25,
        roughness: 0.35,
      })
    );
    this.headlightMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#FFF9D6',
        emissive: '#FFE885',
        emissiveIntensity: 0.7,
        roughness: 0.22,
      })
    );

    // Lower underbody frame
    const frame = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.92, 0.28, 4.4)), darkTrimMat);
    frame.position.set(0, 0.22, 0);
    frame.castShadow = true;
    this.chassisGroup.add(frame);

    // Curved Wheel Arch Flares (Torus half-rings)
    const archGeo = trackGeo(new THREE.TorusGeometry(0.46, 0.08, 10, 18, Math.PI));
    archGeo.rotateY(Math.PI / 2);
    for (const side of [-0.96, 0.96]) {
      for (const wz of [-1.36, 1.46]) {
        const arch = new THREE.Mesh(archGeo, darkTrimMat);
        arch.position.set(side, 0.42, wz);
        this.chassisGroup.add(arch);
      }
    }

    // High-Poly Sculpted Beveled Front Cab (+Z is forward)
    const cabShape = new THREE.Shape();
    cabShape.moveTo(0.62, 0.34);
    cabShape.lineTo(2.26, 0.34);
    cabShape.lineTo(2.34, 0.62);
    cabShape.lineTo(2.22, 0.98);
    cabShape.lineTo(1.86, 1.08);
    cabShape.lineTo(1.62, 1.78);
    cabShape.lineTo(0.76, 1.84);
    cabShape.lineTo(0.62, 1.76);
    cabShape.closePath();

    const cabGeo = trackGeo(
      new THREE.ExtrudeGeometry(cabShape, {
        depth: 1.78,
        bevelEnabled: true,
        bevelThickness: 0.1,
        bevelSize: 0.09,
        bevelSegments: 4,
        curveSegments: 8,
      })
    );
    cabGeo.translate(0, 0, -0.89);
    cabGeo.rotateY(-Math.PI / 2);
    cabGeo.computeVertexNormals();
    const cabMesh = new THREE.Mesh(cabGeo, yellowMat);
    cabMesh.castShadow = true;
    cabMesh.receiveShadow = true;
    this.chassisGroup.add(cabMesh);

    // Sculpted Blue Nose Belt & Chrome Grille Slats
    const noseBelt = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.94, 0.32, 0.42)), blueMat);
    noseBelt.position.set(0, 0.72, 2.16);
    this.chassisGroup.add(noseBelt);

    const grille = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.3, 0.1)), darkTrimMat);
    grille.position.set(0, 0.68, 2.38);
    this.chassisGroup.add(grille);
    for (const gy of [0.61, 0.68, 0.75]) {
      const slat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.035, 0.12)), chromeMat);
      slat.position.set(0, gy, 2.38);
      this.chassisGroup.add(slat);
    }

    // Raked Windshield
    const windshield = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.62, 0.1)), glassMat);
    windshield.position.set(0, 1.44, 1.79);
    windshield.rotation.x = -0.34;
    this.chassisGroup.add(windshield);

    // Side Cab Windows + Sculpted Mirrors
    for (const side of [-1, 1]) {
      const sideWin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.5, 0.74)), glassMat);
      sideWin.position.set(side * 0.96, 1.42, 1.24);
      this.chassisGroup.add(sideWin);

      const mirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.18, 0.2, 0.12)), darkTrimMat);
      mirror.position.set(side * 1.1, 1.22, 1.66);
      this.chassisGroup.add(mirror);
    }

    // Cab Roof Sign ("OOPS EXPRESS")
    const roofBeacon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.26, 0.28, 0.36)), signMat);
    roofBeacon.position.set(0, 1.98, 1.22);
    roofBeacon.castShadow = true;
    this.chassisGroup.add(roofBeacon);

    // Headlight Lenses & Front Bumper + Exhaust Pipe
    const frontBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.22, 0.24)), darkTrimMat);
    frontBumper.position.set(0, 0.3, 2.35);
    this.chassisGroup.add(frontBumper);

    const exhaust = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 10)), chromeMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(-0.68, 0.24, -2.36);
    this.chassisGroup.add(exhaust);

    for (const side of [-0.72, 0.72]) {
      const housing = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.22, 0.08)), darkTrimMat);
      housing.position.set(side, 0.68, 2.35);
      this.chassisGroup.add(housing);

      const headLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.16, 0.09)), this.headlightMat);
      headLight.position.set(side, 0.68, 2.37);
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

    // Rear Tailgate Lip + Rear Bumper + Tail Lights + Plate
    const tailgate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.86, 0.28, 0.12)), blueMat);
    tailgate.position.set(0, 0.56, -2.18);
    tailgate.castShadow = true;
    this.chassisGroup.add(tailgate);

    const rearBumper = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.06, 0.22, 0.2)), darkTrimMat);
    rearBumper.position.set(0, 0.28, -2.28);
    this.chassisGroup.add(rearBumper);

    const plate = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.18, 0.05)), chromeMat);
    plate.position.set(0, 0.54, -2.24);
    this.chassisGroup.add(plate);

    for (const side of [-0.74, 0.74]) {
      const tailLight = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.28, 0.18, 0.08)), this.brakeLightMat);
      tailLight.position.set(side, 0.58, -2.25);
      this.chassisGroup.add(tailLight);
    }

    // Top cross-bar
    const archBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.96, 0.12, 0.16)), blueMat);
    archBar.position.set(0, 1.62, -2.15);
    this.chassisGroup.add(archBar);

    // Cargo Bed Tie-Down Straps + Wheel-Well Humps (holds parcel securely)
    const strapMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.65 }));
    const wellGeo = trackGeo(new THREE.BoxGeometry(0.32, 0.28, 0.78));
    for (const side of [-0.74, 0.74]) {
      const well = new THREE.Mesh(wellGeo, yellowMat);
      well.position.set(side, 0.54, -1.35);
      this.chassisGroup.add(well);
    }
    const strapGeo = trackGeo(new THREE.BoxGeometry(1.76, 0.04, 0.09));
    const strap1 = new THREE.Mesh(strapGeo, strapMat);
    strap1.position.set(0, 0.92, -0.85);
    strap1.rotation.y = 0.28;
    const strap2 = new THREE.Mesh(strapGeo, strapMat);
    strap2.position.set(0, 0.92, -0.85);
    strap2.rotation.y = -0.28;
    this.chassisGroup.add(strap1, strap2);

    // 4 Sculpted 3D Wheels with treaded tires, alloy dish, 5 spokes & lug hub
    const tireGeo = trackGeo(new THREE.CylinderGeometry(0.39, 0.39, 0.32, 20));
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.33, 14));
    rimGeo.rotateZ(Math.PI / 2);
    const capGeo = trackGeo(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 10));
    capGeo.rotateZ(Math.PI / 2);
    const spokeGeo = trackGeo(new THREE.BoxGeometry(0.34, 0.048, 0.055));

    for (let i = 0; i < 4; i++) {
      const steerPivot = new THREE.Group();
      const spinGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.castShadow = true;
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      const cap = new THREE.Mesh(capGeo, darkTrimMat);
      spinGroup.add(tire, rim, cap);

      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(spokeGeo, hubMat);
        const angle = (s / 5) * Math.PI * 2;
        spoke.position.set(0, Math.sin(angle) * 0.12, Math.cos(angle) * 0.12);
        spoke.rotation.x = angle;
        spinGroup.add(spoke);
      }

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
