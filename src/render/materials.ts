/** The studio material library: glossy, wet, near-photoreal. */
import * as THREE from 'three';

let boneTex: THREE.Texture | null = null;
function boneNoise(): THREE.Texture {
  if (boneTex) return boneTex;
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, s, s);
  // trabecular-ish speckle
  for (let i = 0; i < 2200; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 1 + Math.random() * 4;
    g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,40,40' : '220,220,220'},${0.15 + Math.random() * 0.25})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  boneTex = new THREE.CanvasTexture(c);
  boneTex.wrapS = boneTex.wrapT = THREE.RepeatWrapping;
  boneTex.repeat.set(3, 3);
  return boneTex;
}

export const clipPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 0);

export function makeMaterials() {
  const tooth = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.24,
    metalness: 0,
    transmission: 0.07,
    thickness: 2.2,
    ior: 1.62,
    attenuationColor: new THREE.Color('#f3dcb4'),
    attenuationDistance: 3.5,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    specularIntensity: 1,
    sheen: 0.15,
    sheenColor: new THREE.Color('#fff6e8'),
    side: THREE.FrontSide,
  });
  const toothGhost = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#d8f1ff'),
    roughness: 0.15,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
    emissive: new THREE.Color('#4fb8ff'),
    emissiveIntensity: 0.05,
    side: THREE.FrontSide,
  });
  // cut face of the tooth in cutaway mode: render the back faces as sectioned dentin
  const toothCap = new THREE.MeshStandardMaterial({ color: new THREE.Color('#e9c890'), roughness: 0.55, side: THREE.BackSide });
  const pulp = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b8101c'),
    roughness: 0.26,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    sheen: 1,
    sheenColor: new THREE.Color('#ff7a7a'),
    sheenRoughness: 0.35,
    emissive: new THREE.Color('#5a0008'),
    emissiveIntensity: 0.35,
  });
  const canalGlow = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ff2a36'),
    roughness: 0.25,
    // no clearcoat on the canal tubes: on thin tubes the clearcoat lobe washed them out to grey chrome
    emissive: new THREE.Color('#ff1e2d'),
    emissiveIntensity: 1.6,
  });
  const canalShaped = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#ffd1a8'),
    roughness: 0.35,
    emissive: new THREE.Color('#ff9a3c'),
    emissiveIntensity: 0.55,
  });
  const gp = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#ff7f5c'), roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, emissive: new THREE.Color('#ff5a2a'), emissiveIntensity: 0.35 });
  const gingiva = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#e9838d'),
    roughness: 0.32,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    sheen: 0.8,
    sheenColor: new THREE.Color('#ffc4cc'),
    sheenRoughness: 0.4,
    transmission: 0.05,
    thickness: 2,
    attenuationColor: new THREE.Color('#ff5a6a'),
    attenuationDistance: 1.5,
  });
  const gingivaGhost = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#ffb3bd'), transparent: true, opacity: 0.12, depthWrite: false, roughness: 0.3 });
  const bone = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#efdcc6'), roughness: 0.75, bumpMap: boneNoise(), bumpScale: 0.6, sheen: 0.2 });
  const boneGhost = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#fff0dc'), transparent: true, opacity: 0.1, depthWrite: false, roughness: 0.6 });
  const steel = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#dfe4ea'), metalness: 1, roughness: 0.16, clearcoat: 0.4 });
  const steelDark = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#9aa3ad'), metalness: 1, roughness: 0.3 });
  const niti = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e3bf6a'), metalness: 1, roughness: 0.2 });
  const dam = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#0f8a55'), roughness: 0.55, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: new THREE.Color('#9dffd0'), side: THREE.DoubleSide });
  const paper = new THREE.MeshStandardMaterial({ color: new THREE.Color('#fbfaf6'), roughness: 0.95 });
  const guide = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38f0ff'), transparent: true, opacity: 0.85, depthTest: false, toneMapped: false });
  const guideFill = new THREE.MeshBasicMaterial({ color: new THREE.Color('#38f0ff'), transparent: true, opacity: 0.18, depthTest: false, toneMapped: false, side: THREE.DoubleSide });
  return { tooth, toothGhost, toothCap, pulp, canalGlow, canalShaped, gp, gingiva, gingivaGhost, bone, boneGhost, steel, steelDark, niti, dam, paper, guide, guideFill };
}

export type Materials = ReturnType<typeof makeMaterials>;
let mats: Materials | null = null;
export function materials(): Materials {
  if (!mats) mats = makeMaterials();
  return mats;
}

export function isoColor(hex: string) {
  return new THREE.MeshPhysicalMaterial({ color: new THREE.Color(hex), roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.2 });
}
