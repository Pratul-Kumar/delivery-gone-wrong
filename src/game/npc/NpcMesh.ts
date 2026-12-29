import * as THREE from 'three';

export class NpcMesh {
  readonly root = new THREE.Group();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  constructor(shirt: string, pants: string, hat?: string, isVendorOrCart = false) {
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.materials.push(m);
      return m;
    };

    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: shirt, roughness: 0.78 }));
    const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: pants, roughness: 0.85 }));
    const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: '#E0AC69', roughness: 0.7 }));

    const legs = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.36, 0.78, 0.24)), pantsMat);
    legs.position.y = 0.39;
    legs.castShadow = true;

    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.46, 0.56, 0.28)), shirtMat);
    torso.position.y = 1.06;
    torso.castShadow = true;

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 10, 8)), skinMat);
    head.position.y = 1.52;
    this.root.add(legs, torso, head);

    if (hat) {
      const hatMat = trackMat(new THREE.MeshStandardMaterial({ color: hat, roughness: 0.65 }));
      const cap = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.2, 0.22, 0.14, 10)), hatMat);
      cap.position.y = 1.68;
      this.root.add(cap);
    }

    if (isVendorOrCart) {
      const cartMat = trackMat(new THREE.MeshStandardMaterial({ color: '#D97706', roughness: 0.6 }));
      const cart = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.1, 0.85, 0.8)), cartMat);
      cart.position.set(0.85, 0.44, 0);
      cart.castShadow = true;
      this.root.add(cart);
    }
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}
